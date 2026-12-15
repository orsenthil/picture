#!/bin/bash
# Local development helper: set up, fetch pictures, run the web app, test the extension.
#
#   ./dev.sh setup            create venv, install deps, create .env, migrate, init sources
#   ./dev.sh fetch [source…]  fetch today's pictures (apod, wikipedia, bing; default: all)
#   ./dev.sh run              start the web app at http://localhost:8000
#   ./dev.sh test             run the Python and JavaScript tests
#   ./dev.sh extension        sync the shared UI into extension/ui for loading it unpacked
#   ./dev.sh all              setup + fetch + run
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"
VENV="$ROOT/venv"
PORT="${PORT:-8000}"

py() { "$VENV/bin/python" "$@"; }

need_setup() {
    [ -x "$VENV/bin/python" ] || { echo "Run ./dev.sh setup first." >&2; exit 1; }
}

cmd_setup() {
    command -v python3 >/dev/null || { echo "python3 is required." >&2; exit 1; }
    [ -d "$VENV" ] || python3 -m venv "$VENV"
    "$VENV/bin/pip" install -q -r requirements.txt
    if [ ! -f .env ]; then
        cp .env.example .env
        echo "Created .env (local defaults: debug on, SQLite; add OPENROUTER_API_KEY for AI captions)."
    fi
    py manage.py migrate --noinput
    py manage.py init_sources
    echo "Setup complete. Next: ./dev.sh fetch && ./dev.sh run"
}

cmd_fetch() {
    need_setup
    local sources=("$@")
    # Without an OpenRouter key, skip AI captions instead of printing an error per picture
    local extra=()
    grep -Eq '^OPENROUTER_API_KEY=.+' .env 2>/dev/null \
        && ! grep -q 'your_openrouter_api_key_here' .env || extra=(--skip-text)
    [ ${#sources[@]} -gt 0 ] || sources=(apod wikipedia bing)
    for s in "${sources[@]}"; do
        echo "== Fetching $s =="
        if [ "$s" = bing ]; then
            py manage.py fetch_picture --source bing --fetch-all "${extra[@]}" || echo "(bing fetch failed)"
        else
            py manage.py fetch_picture --source "$s" "${extra[@]}" || echo "($s fetch failed)"
        fi
    done
    [ ${#extra[@]} -eq 0 ] || echo "AI captions skipped (set OPENROUTER_API_KEY in .env to enable them)."
}

cmd_run() {
    need_setup
    echo "Web app: http://localhost:$PORT   Admin: http://localhost:$PORT/admin/ (create a user with: venv/bin/python manage.py createsuperuser)"
    py manage.py runserver "$PORT"
}

cmd_test() {
    need_setup
    py manage.py test pictures
    (cd tests && { [ -d node_modules ] || npm install --silent; } && npm test)
}

cmd_extension() {
    "$ROOT/sync-ui.sh"
    cat <<MSG

Load the extension (it talks to http://localhost:8000/api, so keep './dev.sh run' going):
  Chrome/Brave/Edge: open chrome://extensions, enable Developer mode, "Load unpacked", pick: $ROOT/extension
  Firefox:           open about:debugging#/runtime/this-firefox, "Load Temporary Add-on", pick extension/manifest.json
Then open a new tab. Re-run './dev.sh extension' after editing anything in ui/.
MSG
}

case "${1:-}" in
    setup) cmd_setup ;;
    fetch) shift; cmd_fetch "$@" ;;
    run) cmd_run ;;
    test) cmd_test ;;
    extension) cmd_extension ;;
    all) cmd_setup; cmd_fetch; cmd_run ;;
    *) sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'; exit 1 ;;
esac
