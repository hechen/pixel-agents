#!/bin/bash
# Run against the final ZIP, after stapling. Upload both files to the same stable release.
set -euo pipefail
cd "$(dirname "$0")/.."
archive=${1:?Pass the path to PixelDesk-macOS.zip from the repository root}
[[ "$(basename "$archive")" = PixelDesk-macOS.zip && -f "$archive" ]]
output=$(dirname "$archive")/appcast.xml
account=app.hechen.pixeldesk
tools=.build/package-arm64/artifacts/sparkle/Sparkle/bin
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
ditto -x -k "$archive" "$work"
app="$work/Pixel Desk.app"
plist="$app/Contents/Info.plist"
codesign --verify --strict --deep "$app"
xcrun stapler validate "$app"
value() { plutil -extract "$1" raw "$plist"; }
[[ "$(value CFBundleIdentifier)" = "$account" ]]
[[ "$(value SUPublicEDKey)" = "$(cat script/sparkle-public-key.txt)" ]]
[[ "$(value SUPublicEDKey)" = "$("$tools/generate_keys" --account "$account" -p)" ]]
version=$(value CFBundleShortVersionString)
build=$(value CFBundleVersion)
minimum=$(value LSMinimumSystemVersion)
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ && "$build" =~ ^[1-9][0-9]*$ && "$minimum" =~ ^[0-9]+\.[0-9]+$ ]]
base=https://github.com/hechen/pixel-desk/releases
[[ "$(value SUFeedURL)" = "$base/latest/download/appcast.xml" ]]
signature=$("$tools/sign_update" --account "$account" -p "$archive")
"$tools/sign_update" --account "$account" --verify "$archive" "$signature"
length=$(stat -f%z "$archive")
cat > "$work/appcast.xml" <<XML
<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0" xmlns:sparkle="http://www.andymatuschak.org/xml-namespaces/sparkle">
  <channel>
    <title>Pixel Desk</title>
    <sparkle:bundleIdentifier>$account</sparkle:bundleIdentifier>
    <item>
      <title>Pixel Desk $version</title>
      <link>$base/tag/v$version</link>
      <pubDate>$(LC_ALL=C date -u '+%a, %d %b %Y %H:%M:%S +0000')</pubDate>
      <sparkle:version>$build</sparkle:version>
      <sparkle:shortVersionString>$version</sparkle:shortVersionString>
      <sparkle:minimumSystemVersion>$minimum</sparkle:minimumSystemVersion>
      <enclosure url="$base/download/v$version/PixelDesk-macOS.zip" length="$length" type="application/octet-stream" sparkle:edSignature="$signature"/>
    </item>
  </channel>
</rss>
XML
"$tools/sign_update" --account "$account" "$work/appcast.xml"
"$tools/sign_update" --account "$account" --verify "$work/appcast.xml"
cp "$work/appcast.xml" "$output"
echo "Signed $output for Pixel Desk $version ($build)"
