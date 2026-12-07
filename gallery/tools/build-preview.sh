#!/bin/sh
# Build the claude.ai artifact preview of the gallery into $1 (default /tmp/gallery-preview).
# The artifact viewer can't serve .glb and blocks CDN scripts, so: vendor three.js,
# and ship each model as base64 text (.b64.txt), which gallery.js decodes.
# Usage: THREE_DIR=<three@0.170.0> sh gallery/tools/build-preview.sh [out]
set -e
G=$(cd "$(dirname "$0")/.." && pwd); O=${1:-/tmp/gallery-preview}; T=${THREE_DIR:?set THREE_DIR}
rm -rf "$O"; mkdir -p "$O/models" "$O/vendor/addons"
cp "$G"/index.html "$G"/gallery.css "$G"/gallery.js "$G"/items.js "$G"/models.js "$O"/
cp -r "$G"/icons "$G"/sprites "$O"/
for m in $(grep -o "models/[a-z0-9-]*\.glb" "$G/items.js" | sort -u); do base64 -w0 "$G/$m" > "$O/${m%.glb}.b64.txt"; done
sed -i 's#models/\([a-z0-9-]*\)\.glb#models/\1.b64.txt#g' "$O/items.js"
cp "$T/build/three.module.min.js" "$O/vendor/three.module.js"
for f in loaders/GLTFLoader.js controls/OrbitControls.js environments/RoomEnvironment.js geometries/RoundedBoxGeometry.js utils/BufferGeometryUtils.js libs/meshopt_decoder.module.js; do
  mkdir -p "$O/vendor/addons/$(dirname $f)"; cp "$T/examples/jsm/$f" "$O/vendor/addons/$f"; done
sed -i 's#https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js#./vendor/three.module.js#; s#https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/#./vendor/addons/#' "$O/index.html"
echo "$O"
