#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
bundle="$1"
node script/icon.js
iconutil -c icns -o "$bundle/Contents/Resources/Pixel.icns" dist/Pixel.iconset
if [[ -n "${SIGNING_IDENTITY:-}" ]]; then
  framework="$bundle/Contents/Frameworks/Sparkle.framework"
  version="$framework/Versions/Current"
  for helper in "$version"/XPCServices/*.xpc "$version/Autoupdate" "$version/Updater.app" "$framework"; do
    codesign --force --sign "$SIGNING_IDENTITY" --options runtime --timestamp \
      --preserve-metadata=entitlements "$helper"
  done
  codesign --force --sign "$SIGNING_IDENTITY" --options runtime --timestamp \
    --entitlements script/release.entitlements "$bundle"
else
  codesign --force --sign - "$bundle"
fi
codesign --verify --strict --deep "$bundle"
