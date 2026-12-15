#!/bin/bash
# Copy the shared UI (ui/) into extension/ui/ so the extension can be loaded unpacked
# or packaged. extension/ui is generated and git-ignored; edit files in ui/ only.
set -e
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
rm -rf "$ROOT/extension/ui"
cp -r "$ROOT/ui" "$ROOT/extension/ui"
echo "Synced ui/ -> extension/ui/"
