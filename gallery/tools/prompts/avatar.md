# Scott's avatar, a real turnaround (Scott 12/8: "truly 3d, rebuilt with gemini")

Reference: gallery/icons/scott-avatar.webp (his 3D cartoon bust: curly brown hair, full
beard, smiling, blue crew-neck shirt). Run on the Mac. Antigravity (Nano Banana) is $0
within its ~14 images / 5 h cap; the paid key (gemini_image.py) is ~$0.07 a call, so 8
views ≈ $0.55 plus retries. Give every call the reference AND the front view once it exists,
so later views match it.

Save each view as gallery/icons-src/avatar/avatar-yaw<deg>.png, deg in 0 45 90 135 180 225 270 315
(0 = facing the camera; the number is how far the bust has turned to its own left). Then run
  python3 gallery/tools/avatar_spin.py
which cuts the white away, lines every view up on the shoulders and writes
icons/scott-avatar-spin.webp (one strip, played as a stop-motion spin in the resume header).

Shared text for EVERY view (then add the view line):
  The same character as the reference image: a glossy 3D cartoon bust of a man, head and
  shoulders only, curly brown hair, full brown beard, warm smile, blue crew-neck t-shirt,
  identical proportions, materials, colors and render style. Orthographic-looking camera at
  eye level, same distance and framing as the reference, the whole bust in frame with space
  around it. Pure white background, soft even studio light, NO floor shadow, nothing else.

View lines:
  yaw0   : facing the camera straight on, exactly like the reference (re-render it clean).
  yaw45  : the bust turned 45 degrees to its left, three-quarter view, right ear visible.
  yaw90  : the bust turned 90 degrees to its left, full side profile facing screen-right.
  yaw135 : turned 135 degrees, seen three-quarters from behind, back of the curly hair, a hint of beard and ear.
  yaw180 : seen straight from behind: back of the curly hair and the back of the blue shirt only.
  yaw225 : mirror of yaw135 (three-quarters from behind, the other side).
  yaw270 : mirror of yaw90 (full side profile facing screen-left).
  yaw315 : mirror of yaw45 (three-quarter view, left ear visible).

Mirrors are allowed: if a side looks right, yaw225/270/315 may be horizontal flips of
yaw135/90/45 (avatar_spin.py --mirror does this and saves 3 calls). His hair parting and
smile are near-symmetric, so a flip reads fine at 48 px.
