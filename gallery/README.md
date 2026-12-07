# gallery (prototype)

Icon-gallery redesign prototype. Not linked from the live site.

- `index.html#sections` / `#mixed` / `#atlas`: three layouts over the same items.
- `items.js`: the content. `kind` is `me` or `place`; an item has `glb` (real model), `model` (procedural placeholder in `models.js`) or `png` (flat 2D icon).
- `sprites/<id>.webp`: 15-frame turntable strips (±40°) the grid uses so icons turn toward the cursor without a WebGL context per tile. Regenerate after changing a model:
  `THREE_DIR=<path to three@0.170.0> node gallery/tools/render-sprites.mjs [id ...]` (needs playwright + Chrome).
- The detail view shows the icon big; angle shots (or a placeholder sprite strip) turn as you drag. No runtime 3D: models.js and three.js are only used offline to render placeholder sprites.
