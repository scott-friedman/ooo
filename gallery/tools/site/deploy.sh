#!/bin/sh
# Build the gallery into gallery/tools/site/dist and deploy it to
# gallery.scottfriedman.ooo (unlisted, noindex), or with PROD=1 to
# scottfriedman.ooo itself (wrangler.prod.toml). Both fetch real data.
set -e
S=$(cd "$(dirname "$0")" && pwd); G=$(cd "$S/../.." && pwd); D="$S/dist"
# Never ship a half-finished merge: unmerged files or conflict markers stop the deploy.
if [ -n "$(git -C "$G" diff --name-only --diff-filter=U)" ] || grep -lq '^<<<<<<< ' "$G"/*.html "$G"/*.css "$G"/*.js; then
  echo "deploy.sh: unfinished merge in gallery/; finish it first" >&2; exit 1
fi
rm -rf "$D"; mkdir -p "$D"
cp "$G"/index.html "$G"/*.css "$G"/*.js "$D"/
cp "$G"/*.webp "$D"/ 2>/dev/null || true
cp "$G"/favicon.ico "$G"/favicon.png "$G"/apple-touch-icon.png "$G"/og.jpg "$G"/og-resume.jpg "$D"/
rm -f "$D"/models.js
# Scott: no PDFs published. Never ship one, whatever gets copied above.
find "$D" -iname "*.pdf" -delete
cp -r "$G"/icons "$G"/sprites "$G"/showcases "$D"/
# Icon names carry no content hash, so they can't be immutable: a browser keeps
# them a day, then shows the cached copy while it fetches any newer one.
printf '/icons/*\n  Cache-Control: public, max-age=86400, stale-while-revalidate=604800\n/sprites/*\n  Cache-Control: public, max-age=86400, stale-while-revalidate=604800\n' > "$D"/_headers
if [ -n "$PROD" ]; then
  cd "$S" && exec npx --yes wrangler@4 deploy -c wrangler.prod.toml
fi
# Test copy only: design trials for Scott to compare (gallery.scottfriedman.ooo/showcase-trial/).
[ -d "$G"/tools/showcase-trial ] && cp -r "$G"/tools/showcase-trial "$D"/showcase-trial
# the open-to-work button trials (gallery.scottfriedman.ooo/simmer/)
[ -d "$G"/tools/simmer ] && cp -r "$G"/tools/simmer "$D"/simmer
# Unlisted: keep search engines out.
sed -i.bak 's|<head>|<head>\n<meta name="robots" content="noindex, nofollow">|' "$D"/index.html && rm "$D"/index.html.bak
printf '/*\n  X-Robots-Tag: noindex, nofollow\n' >> "$D"/_headers
cd "$S" && npx --yes wrangler@4 deploy
