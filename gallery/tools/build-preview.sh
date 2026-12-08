#!/bin/sh
# Copy the files the gallery serves into $1 (default /tmp/gallery-preview), for publishing
# as a claude.ai artifact preview. Usage: sh gallery/tools/build-preview.sh [out]
set -e
G=$(cd "$(dirname "$0")/.." && pwd); O=${1:-/tmp/gallery-preview}
rm -rf "$O"; mkdir -p "$O"
cp "$G"/index.html "$G"/*.css "$G"/*.js "$G"/*.webp "$O"/
rm -f "$O"/models.js
cp -r "$G"/icons "$G"/sprites "$G"/showcases "$O"/
# A preview can't reach other hosts: save every panel's data (and record
# covers, guitar clips) under data/ and point live.js at it.
node "$G"/tools/snapshot-data.mjs "$O"
sed -i.bak 's|<html lang="en">|<html lang="en" data-snapshot="data/">|' "$O"/index.html && rm "$O"/index.html.bak
grep -q 'data-snapshot="data/"' "$O"/index.html
echo "$O"
