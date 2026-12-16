# https://picture.learntosolveit.com

## Understand the Picture of the Day

A browser extension and web application that displays beautiful pictures from
NASA APOD, Wikipedia POD, and Bing POD on every new tab, with a short AI-written
caption that says what the picture shows and where it is.


### Video 

https://www.youtube.com/watch?v=6l7RlQi3rDg


**Credits**

- Images from NASA's Astronomy Picture of the Day
- Wikipedia Picture of the Day
- Bing Picture of the Day

**Copyright**

2026 Senthil Kumaran <orsenthil@gmail.com>
## Run it locally

Needs Python 3 (and Node.js for the JavaScript tests). Everything goes through `./dev.sh`:

```bash
./dev.sh setup        # venv, dependencies, .env (SQLite), migrations, sources
./dev.sh fetch        # today's NASA APOD, Wikipedia and Bing pictures (or: ./dev.sh fetch bing)
./dev.sh run          # web app at http://localhost:8000 (PORT=9000 ./dev.sh run to change)
./dev.sh test         # Python and JavaScript tests
./dev.sh extension    # sync ui/ into extension/ui and print how to load it unpacked
./dev.sh all          # setup + fetch + run
```

AI captions need `OPENROUTER_API_KEY` in `.env`; without it they are skipped and the original
descriptions are shown. No NASA API key is needed (APOD comes from NASA's public
`science.nasa.gov` feed). The web UI lives in `ui/`; edit it there and reload the page. For the extension, re-run `./dev.sh extension` after changes.

## How it is put together

- `backend/`, `pictures/`: Django + DRF API and the web page. Fetchers collect the daily pictures,
  `TextProcessor` writes the captions through OpenRouter. API at `/api/`.
- `ui/`: the new-tab UI (HTML shells are in `extension/` and `pictures/templates/`). Shared by the
  website and the extension.
- `extension/`: the browser extension (Chrome, Edge, Brave, Firefox). Its usage statistics go to Google
  Analytics from `extension/analytics.js`; the website uses the normal Google tag.
- `k8s/`: Kubernetes manifests. A daily job fetches the pictures at 06:00 UTC, and a daily job at
  03:00 UTC deletes pictures older than 7 days (keeping at least 3 per source).
- `docs/PUBLISHING.md`: how to release a new extension version.
- `CLAUDE.md`: a developer-oriented tour of the code and the gotchas.

## Docker image

The image is public on Docker Hub: `skumaran/picture`. The `Build and push Docker image`
GitHub Action publishes `latest` and a `sha-<commit>` tag on every push to `main`
(needs the repository secrets `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN`). To deploy the new image run `k8s/deploy.sh`.
