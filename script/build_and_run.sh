#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
npm run build
version=$(node -p 'require("./package.json").version')
identifier=app.hechen.pixeldesk.dev
if [[ -n "${SIGNING_IDENTITY:-}" ]]; then identifier=app.hechen.pixeldesk; fi
bundle="${APP_OUTPUT:-$PWD/dist/PixelDesk.app}"
[[ "$bundle" = *.app && ! -L "$bundle" ]] || exit 1
if [[ -e "$bundle" && ! -f "$bundle/Contents/MacOS/PixelDesk" ]]; then
  echo "Refusing to replace an unrelated bundle" >&2
  exit 1
fi
mkdir -p "$(dirname "$bundle")"
stage=$(mktemp -d "$(dirname "$bundle")/.package.XXXXXX")
trap 'rm -rf "$stage"' EXIT
contents="$stage/Pixel Desk.app/Contents"
mkdir -p "$contents/MacOS" "$contents/Resources"
architectures=("$(uname -m)")
if [[ "${UNIVERSAL:-0}" == 1 ]]; then architectures=(arm64 x86_64); fi
binaries=()
for arch in "${architectures[@]}"; do
  flags=(--scratch-path ".build/package-$arch" --arch "$arch" -c release)
  swift build "${flags[@]}" -j 2 -Xswiftc -gnone
  binaries+=("$(swift build "${flags[@]}" --show-bin-path)/PixelDesk")
done
lipo -create "${binaries[@]}" -output "$contents/MacOS/PixelDesk"
strip -S "$contents/MacOS/PixelDesk"
cp dist/{codex,claude,team}-{done,error,work}.gif dist/Studio.html dist/Activity.js LICENSE "$contents/Resources/"
cp node_modules/gifenc/LICENSE.md "$contents/Resources/gifenc-LICENSE.md"
cat > "$contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleName</key><string>Pixel Desk</string>
<key>CFBundleIdentifier</key><string>$identifier</string>
<key>CFBundleVersion</key><string>10</string>
<key>CFBundleURLTypes</key><array><dict>
<key>CFBundleURLName</key><string>$identifier.marketplace</string>
<key>CFBundleURLSchemes</key><array><string>pixeldesk</string></array>
<key>CFBundleTypeRole</key><string>Viewer</string>
</dict></array>
<key>CFBundleShortVersionString</key><string>$version</string>
<key>CFBundleExecutable</key><string>PixelDesk</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>LSMinimumSystemVersion</key><string>14.0</string>
<key>NSPrincipalClass</key><string>NSApplication</string>
<key>NSCalendarsFullAccessUsageDescription</key><string>Show the next timed calendar event on your clock. Pixel Desk only reads events. Titles stay hidden unless you turn them on.</string>
<key>NSAppleEventsUsageDescription</key><string>Read playback state from the music player you choose. Pixel Desk never changes playback.</string>
<key>NSLocalNetworkUsageDescription</key><string>Identify your TC002 and send animations directly over your local network.</string>
<key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>

<key>CFBundleIconFile</key><string>Pixel</string>
</dict></plist>
PLIST
./script/finish.sh "$stage/Pixel Desk.app"
if [[ -d "$bundle" ]]; then mv "$bundle" "$stage/old.app"; fi
mv "$stage/Pixel Desk.app" "$bundle"
if [[ "${1:-}" == --build-only ]]; then exit 0; fi
open "$bundle"
if [[ "${1:-}" == --verify ]]; then sleep 2; ps -axo command= | grep -F "$bundle/Contents/MacOS/PixelDesk" | grep -v grep; fi
