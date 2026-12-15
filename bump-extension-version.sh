#!/bin/bash
# Set the extension version in both manifests (they must always match).
#   ./bump-extension-version.sh 0.0.8
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
NEW="${1:-}"
if ! [[ "$NEW" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
    echo "Usage: $0 <major.minor.patch>   e.g. $0 0.0.8" >&2
    exit 1
fi
for f in manifest.json manifest.production.json; do
    sed -i -E "0,/\"version\": *\"[^\"]*\"/s//\"version\": \"$NEW\"/" "$ROOT/extension/$f"
    echo "$f -> $(python3 -c "import json,sys; print(json.load(open(sys.argv[1]))['version'])" "$ROOT/extension/$f")"
done
