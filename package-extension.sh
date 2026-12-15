#!/bin/bash
# Build store-ready extension packages into dist/.
#
#   ./package-extension.sh              all browsers
#   ./package-extension.sh chrome       one or more of: chrome edge brave firefox
#
# Output: dist/picture-of-the-day-<version>-<browser>.zip
# Chrome, Edge and Brave use the same Chromium package (without the Firefox-only
# manifest keys); Firefox keeps browser_specific_settings. Every package uses the
# production manifest and config (extension/*.production.*), never the localhost ones.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
EXT="$ROOT/extension"
DIST="$ROOT/dist"

# What goes into the package (everything else in extension/, e.g. store-assets, stays out)
FILES=(newtab.html analytics.js favicon.ico icons ui)

targets=("$@")
if [ ${#targets[@]} -eq 0 ] || [ "${targets[0]}" = all ]; then
    targets=(chrome edge brave firefox)
fi
for t in "${targets[@]}"; do
    case "$t" in chrome|edge|brave|firefox) ;; *) echo "Unknown browser: $t (use chrome, edge, brave, firefox)" >&2; exit 1 ;; esac
done

json_get() { python3 -c "import json,sys; print(json.load(open(sys.argv[1]))[sys.argv[2]])" "$1" "$2"; }

VERSION="$(json_get "$EXT/manifest.production.json" version)"
DEV_VERSION="$(json_get "$EXT/manifest.json" version)"
if [ "$VERSION" != "$DEV_VERSION" ]; then
    echo "Version mismatch: manifest.json is $DEV_VERSION but manifest.production.json is $VERSION." >&2
    echo "Run ./bump-extension-version.sh <version> to update both." >&2
    exit 1
fi

# extension/ui is generated from the shared ui/ directory
"$ROOT/sync-ui.sh" >/dev/null
mkdir -p "$DIST"

for target in "${targets[@]}"; do
    stage="$(mktemp -d)"
    for f in "${FILES[@]}"; do cp -r "$EXT/$f" "$stage/"; done
    cp "$EXT/manifest.production.json" "$stage/manifest.json"
    cp "$EXT/config.production.js" "$stage/config.js"

    if [ "$target" != firefox ]; then
        # Chromium browsers do not use (and the stores warn about) the Firefox-only settings
        python3 - "$stage/manifest.json" <<'PY'
import json, sys
path = sys.argv[1]
manifest = json.load(open(path))
manifest.pop('browser_specific_settings', None)
json.dump(manifest, open(path, 'w'), indent=2)
PY
    fi

    out="$DIST/picture-of-the-day-$VERSION-$target.zip"
    rm -f "$out"
    (cd "$stage" && zip -qr -X "$out" .)
    rm -rf "$stage"

    # Sanity checks on what was actually packaged
    listing="$(unzip -Z1 "$out")"
    for required in manifest.json config.js newtab.html ui/styles.css ui/js/main.js icons/icon-128.png analytics.js; do
        grep -qx "$required" <<<"$listing" || { echo "$out is missing $required" >&2; exit 1; }
    done
    if unzip -p "$out" config.js | grep -q localhost; then
        echo "$out contains a localhost config" >&2; exit 1
    fi
    if unzip -p "$out" manifest.json | grep -q localhost; then
        echo "$out manifest allows localhost" >&2; exit 1
    fi
    if ! unzip -p "$out" config.js | grep -Eq "ANALYTICS_API_SECRET: '[^']+'"; then
        echo "WARNING: $out has no ANALYTICS_API_SECRET in config.production.js, so it will send no usage statistics" >&2
    fi
    echo "Built $out ($(du -h "$out" | cut -f1))"
done
