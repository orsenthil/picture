# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

"Picture of the Day": a Django + DRF backend (`backend/` project, `pictures/` app) that aggregates NASA APOD, Wikipedia POTD and Bing POD, plus a browser extension (`extension/`) that shows them on every new tab. The same UI is also served by Django at the site root. Part of a multi-repo workspace in `/home/senthil/git`; keep changes inside this project.

## Commands

`./dev.sh {setup|fetch|run|test|extension|all}` wraps the local workflow below (venv in `venv/`, SQLite, `.env` created from `.env.example`).

Python (config via `.env`, see `.env.example`; SQLite by default, Postgres via `DB_*` vars):

```bash
pip install -r requirements.txt
python manage.py migrate
python manage.py init_sources            # create SourceConfiguration rows
python manage.py runserver               # http://localhost:8000
python manage.py test pictures           # all Python tests
python manage.py test pictures.tests.test_fetchers.SomeClass.test_name   # single test
python manage.py fetch_picture --source {apod|wikipedia|bing} [--date YYYY-MM-DD] [--force] [--download-image] [--fetch-all]
python manage.py cleanup_old_pictures [--days 90] [--keep-min 10] [--source S] [--dry-run]   # production runs --days 7 --keep-min 3
python manage.py audit_captions
```

Extension JS tests (Jest + jsdom) live in `tests/`, not `extension/`:

```bash
cd tests && npm install && npm test
npx jest -t "test name"                  # single test
```

`./sync-ui.sh` copies `ui/` into `extension/ui/` (needed for unpacked loading). `./package-extension.sh [chrome|edge|brave|firefox]` builds store packages into `dist/` (`./bump-extension-version.sh X.Y.Z` sets the version in both manifests). CI is `.github/workflows/ci.yml`; releases are made by hand with `.github/workflows/release.yml` — see `docs/PUBLISHING.md`. `k8s/deploy.sh [--apply|--apply-only]` deploys to Kubernetes (namespace `pictureoftheday`).

## Architecture

- **Ingestion pipeline** (`fetch_picture` command, `--skip-text` skips captions; it exits non-zero on any failure so the k8s Job fails): `fetchers.py` (one `BasePictureFetcher` subclass per source, chosen via `get_fetcher`) → `processors.py` (`ImageProcessor` for download/metadata; `TextProcessor` uses OpenRouter (through the `openai` client library; only `OPENROUTER_API_KEY` is needed) to write a short caption with place context) → saved as `PictureOfTheDay`. Bing supports multiple images per run (`--fetch-all`, `fetch_all_available`). Adding a source means: a `PictureSource` choice, a fetcher, a `get_fetcher` entry, and a `SourceConfiguration` row.
- **Models** (`models.py`): `PictureOfTheDay` is unique on `(source, date)`; `save()` sanitizes HTML entities in all text fields; `display_explanation`/`display_image_url` encode the fallback order (processed → simplified → original; local → HD → regular). `SourceConfiguration` toggles sources at runtime; a source with no config row counts as enabled.
- **API** (`views.py`, mounted at `/api/`): a single read-only `PictureOfTheDayViewSet` with custom actions (today, by date, latest, sources, all_recent, by source). Views filter by enabled sources; `list/<source>/` returns only the 10 newest pictures (the extension's dropdown). `/` and `/privacy/` render templates in `pictures/templates/`.
- **Production**: public Docker Hub image `skumaran/picture` (built by `.github/workflows/docker.yml` on push to `main`) running gunicorn, static files via WhiteNoise; `k8s/` has a Postgres deployment and CronJobs (daily fetch of all three sources at 06:00 UTC, using the UTC date even though Django's TIME_ZONE is Pacific, since APOD for a UTC day is published at 04:00-05:00 UTC; daily cleanup at 03:00 UTC keeping 7 days, min 3 per source).

## Gotchas

- The new-tab UI has a single source of truth: `ui/styles.css` and `ui/js/*.js` (plain classic scripts loaded in the order listed in the `<script>` tags: dom → storage → api → sources → cache → display → settings → settings-button → description-autohide → tv-mode → pull-refresh → main). Django serves `ui/` as `pictures/...` static files (`STATICFILES_DIRS`); the extension uses a generated, git-ignored copy at `extension/ui/` — run `./sync-ui.sh` after editing `ui/` and before loading the extension unpacked (`package-extension.sh` does it automatically). Only the two thin HTML shells (`extension/newtab.html`, `pictures/templates/pictures/picture_of_the_day.html`) and the config (`extension/config*.js`, `pictures/static/pictures/config.js`) are per-platform; Jest checks their bodies stay identical.
- Extension has dev vs production variants: `config.js` / `manifest.json` point at localhost; `config.production.js` / `manifest.production.json` are what `package-extension.sh` packages. Edit both when changing the API URL or manifest permissions.
- Extension pages may not load remote scripts (Chrome Manifest V3 rejects a CSP that allows them, and the Web Store bans remote code), so there is no gtag.js or CSP block in the extension. Usage statistics are one GA4 `page_view` per new tab sent by `extension/analytics.js` to the Measurement Protocol, using `ANALYTICS_API_SECRET` from `config.production.js` (empty in dev, so nothing is sent). The website keeps its normal gtag in its own templates.
- Sentry (backend only): `backend/settings.py` initialises `sentry_sdk` only when `SENTRY_DSN` is set (project `uthcode/picture-server`; user info and IPs are not sent; traces 1.0 in DEBUG, 0.1 otherwise via `SENTRY_TRACES_SAMPLE_RATE`). In k8s the DSN is an optional key `SENTRY_DSN` in the `pictureoftheday-secrets` secret. The extension and Fire TV apps have no Sentry.
- Display: `calculateOptimalDisplay` in `ui/js/display.js` fills the screen (cover) only when at most 25% of the picture would be cropped; otherwise it shows the whole picture on black (contain).
- TV mode (`ui/js/tv-mode.js`, for the Fire TV apps): on with `?tv=1` (or a Fire TV user agent, `AFT<model>`), off with `?tv=0`. It runs a slideshow over `all_recent`, skipping pictures that would be enlarged more than 1.25x on the screen's real pixels (all sources currently give 4K-class images: Bing UHD 3840x2160, APOD `hdurl`, Wikipedia originals) (interval in the `tv_slideshow_seconds` setting, default 60 s, 0 = off), maps the remote (left/right = previous/next, up/down = show/hide description, OK/Menu = settings, play/pause = pause) and makes the settings reachable with the D-pad (checkboxes are focusable and get a focus ring; Enter toggles them). `window.tvHandleBack()` lets a native app's Back button close the settings first. Elements with `.tv-hide` are hidden and `.tv-only` shown in TV mode; both HTML shells must stay identical.
- Fire TV apps live in `firetv/` (see `firetv/README.md`), separate from everything else and excluded from the Docker image: `android/` (Fire OS, Java WebView, Gradle, needs JDK 21) and `vega/` (Vega OS, React Native for Vega, needs the Vega SDK). Both just show `https://picture.learntosolveit.com/?tv=1`, so TV behaviour changes go in `ui/js/tv-mode.js`. Wikimedia answers 403 to the stock WebView user agent, so both apps send a plain Chrome one. The Vega Virtual Device has no WebView module: the Vega app can only be run on a physical Fire TV Stick.
