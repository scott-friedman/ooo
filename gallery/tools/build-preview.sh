#!/bin/sh
# Copy the files the gallery serves into $1 (default /tmp/gallery-preview), for publishing
# as a claude.ai artifact preview. Usage: sh gallery/tools/build-preview.sh [out]
set -e
G=$(cd "$(dirname "$0")/.." && pwd); O=${1:-/tmp/gallery-preview}
rm -rf "$O"; mkdir -p "$O"
cp "$G"/index.html "$G"/*.css "$G"/*.js "$G"/*.webp "$O"/
rm -f "$O"/models.js
cp -r "$G"/icons "$G"/sprites "$O"/
echo "$O"
