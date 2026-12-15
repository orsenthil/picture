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
python manage.py cleanup_old_pictures
python manage.py audit_captions
```

Extension JS tests (Jest + jsdom) live in `tests/`, not `extension/`:

```bash
cd tests && npm install && npm test
npx jest -t "test name"                  # single test
```

`./sync-ui.sh` copies `ui/` into `extension/ui/` (needed for unpacked loading). `./package-extension.sh [chrome|edge|brave|firefox]` builds store packages into `dist/` (`./bump-extension-version.sh X.Y.Z` sets the version in both manifests). CI is `.github/workflows/ci.yml`; releases are made by hand with `.github/workflows/release.yml` — see `docs/PUBLISHING.md`. `k8s/deploy.sh [--apply|--apply-only]` deploys to Kubernetes (namespace `pictureoftheday`).

## Architecture

- **Ingestion pipeline** (`fetch_picture` command): `fetchers.py` (one `BasePictureFetcher` subclass per source, chosen via `get_fetcher`) → `processors.py` (`ImageProcessor` for download/metadata; `TextProcessor` uses OpenRouter (through the `openai` client library; only `OPENROUTER_API_KEY` is needed) to write a short caption with place context) → saved as `PictureOfTheDay`. Bing supports multiple images per run (`--fetch-all`, `fetch_all_available`). Adding a source means: a `PictureSource` choice, a fetcher, a `get_fetcher` entry, and a `SourceConfiguration` row.
- **Models** (`models.py`): `PictureOfTheDay` is unique on `(source, date)`; `save()` sanitizes HTML entities in all text fields; `display_explanation`/`display_image_url` encode the fallback order (processed → simplified → original; local → HD → regular). `SourceConfiguration` toggles sources at runtime; a source with no config row counts as enabled.
- **API** (`views.py`, mounted at `/api/`): a single read-only `PictureOfTheDayViewSet` with custom actions (today, by date, latest, sources, all_recent, by source). Views filter by enabled sources. `/` and `/privacy/` render templates in `pictures/templates/`.
- **Production**: public Docker Hub image `skumaran/picture` (built by `.github/workflows/docker.yml` on push to `main`) running gunicorn, static files via WhiteNoise; `k8s/` has a Postgres deployment and CronJobs (daily fetch of all three sources, and cleanup of old pictures).

## Gotchas

- The new-tab UI has a single source of truth: `ui/styles.css` and `ui/js/*.js` (plain classic scripts loaded in the order listed in the `<script>` tags: dom → storage → api → sources → cache → display → settings → main). Django serves `ui/` as `pictures/...` static files (`STATICFILES_DIRS`); the extension uses a generated, git-ignored copy at `extension/ui/` — run `./sync-ui.sh` after editing `ui/` and before loading the extension unpacked (`package-extension.sh` does it automatically). Only the two thin HTML shells (`extension/newtab.html`, `pictures/templates/pictures/picture_of_the_day.html`) and the config (`extension/config*.js`, `pictures/static/pictures/config.js`) are per-platform; Jest checks their bodies stay identical.
- Extension has dev vs production variants: `config.js` / `manifest.json` point at localhost; `config.production.js` / `manifest.production.json` are what `package-extension.sh` packages. Edit both when changing the API URL or manifest permissions.
