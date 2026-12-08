#!/usr/bin/env python3
"""Paint out the pale seam where an icon's object meets its floor shadow.

Some frames were made by editing an earlier, seamed cut, so the seam is baked into
their sources and a fresh cutout keeps it. This finds it in the finished RGBA icon:
a thin line lighter than what is on both sides of it, sitting in the soft band
right at the object's edge (alpha < 250 next to opaque object pixels). Those pixels
are filled from their surroundings (cv2 inpaint, on the icon as seen on white) and
made opaque with that colour, so on the page they read as part of the object's base.
Interior highlights are untouched: they are fully opaque, outside the band.

Usage: python3 seam_fix.py icons/a.webp [...]   (rewrites in place; prints counts)
"""
import sys
import numpy as np, cv2
from PIL import Image

RIDGE = 6

def fix(path):
    im = Image.open(path).convert('RGBA'); a = np.asarray(im).astype(np.float32)
    A = a[..., 3]; al = A[..., None] / 255
    W = a[..., :3] * al + 255 * (1 - al)                      # as seen on white
    L = W.mean(-1)
    k = np.ones((3, 3), np.uint8)
    solid = (A >= 250).astype(np.uint8)
    band = (A < 250) & (A > 8) & (cv2.dilate(solid, k, iterations=3) > 0)
    # a real seam sits where the object rests on its floor shadow: solid object just above
    # it, the shadow's soft, grey, substantial alpha just below, and the seam pixel lighter
    # than both. Edges against the white page and see-through details have no shadow below.
    sat = a[..., :3].max(-1) - a[..., :3].min(-1)
    above = np.zeros_like(band); below = np.zeros_like(band)
    for k in (1, 2, 3):
        above |= np.roll(A, k, 0) >= 250
        Ab = np.roll(A, -k, 0)
        below |= (Ab > 90) & (Ab < 245) & (np.roll(sat, -k, 0) < 40)
    ridge = L > np.maximum(np.roll(L, 2, 0), np.roll(L, -2, 0)) + RIDGE
    seam = (band & (A < 245) & above & below & ridge).astype(np.uint8)
    n = int(seam.sum())
    if n < 12: return path, n, 0
    m = cv2.dilate(seam, np.ones((3, 1), np.uint8)) & band.astype(np.uint8)   # and its fringe above/below
    Wf = cv2.inpaint(np.clip(W, 0, 255).astype(np.uint8), m, 3, cv2.INPAINT_TELEA).astype(np.float32)
    out = a.copy(); sel = m > 0
    out[sel, :3] = Wf[sel]; out[sel, 3] = 255
    Image.fromarray(np.clip(out + .5, 0, 255).astype(np.uint8), 'RGBA').save(path, 'WEBP', quality=90, alpha_quality=100, method=6)
    return path, n, int(sel.sum())

if __name__ == '__main__':
    for p in sys.argv[1:]: print(*fix(p))
