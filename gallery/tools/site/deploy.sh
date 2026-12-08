#!/bin/sh
# Build the gallery into gallery/tools/site/dist and deploy it to
# gallery.scottfriedman.ooo. The live copy fetches real data (no snapshot).
set -e
S=$(cd "$(dirname "$0")" && pwd); G=$(cd "$S/../.." && pwd); D="$S/dist"
rm -rf "$D"; mkdir -p "$D"
cp "$G"/index.html "$G"/upload.html "$G"/*.css "$G"/*.js "$D"/
cp "$G"/*.webp "$D"/ 2>/dev/null || true
rm -f "$D"/models.js
cp -r "$G"/icons "$G"/sprites "$D"/
# Unlisted: keep search engines out.
sed -i.bak 's|<head>|<head>\n<meta name="robots" content="noindex, nofollow">|' "$D"/index.html && rm "$D"/index.html.bak
printf '/*\n  X-Robots-Tag: noindex, nofollow\n' > "$D"/_headers
cd "$S" && npx --yes wrangler@4 deploy
