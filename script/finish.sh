#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
bundle="$1"
node script/icon.js
iconutil -c icns -o "$bundle/Contents/Resources/Pixel.icns" dist/Pixel.iconset
if [[ -n "${SIGNING_IDENTITY:-}" ]]; then
  codesign --force --sign "$SIGNING_IDENTITY" --options runtime --timestamp \
    --entitlements script/release.entitlements "$bundle"
else
  codesign --force --sign - "$bundle"
fi
codesign --verify --strict --deep "$bundle"
