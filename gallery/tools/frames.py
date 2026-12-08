#!/usr/bin/env python3
"""Turn stop-motion frames into served webps: icons-src/anim/<slug>-anim-N.png -> icons/<slug>-anim-N.webp.

Gemini's white backgrounds aren't perfectly white: soft floor shadows and faint gradients
run off the edge of the square, which shows as a box on the page. So each frame is
nudged to pure white near white, and faded to white toward its edges with the same mask
for every frame (no flicker), then cut to transparent by cutout.py.
Usage: ~/me/site-redesign/.venv3d/bin/python frames.py [slug ...]  (default: every slug)."""
import sys, glob, os, re
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cutout import cutout, save  # needs onnxruntime: run with ~/me/site-redesign/.venv3d/bin/python

SIZE, FADE, KEEP = 768, 0.10, 0.075  # fade band, and the margin the object itself must stay inside (fractions of the side)

def mask(n):
    d = np.minimum.outer(np.minimum(np.arange(n), np.arange(n)[::-1]), np.minimum(np.arange(n), np.arange(n)[::-1])) / n
    t = np.clip(d / FADE, 0, 1)
    return (t * t * (3 - 2 * t))[..., None]  # smoothstep

def fit(srcs):
    """One placement per item, from the union of its frames' object bounds (shadows excluded):
    centre it and shrink it just enough to keep it out of the faded edge band."""
    box = None
    for s in srcs:
        g = Image.open(s).convert('L'); w = g.size[0]
        b = g.point(lambda v: 255 if v < 200 else 0).getbbox()
        box = b if box is None else (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
    room = w * (1 - 2 * KEEP)
    k = min(1.0, room / (box[2] - box[0]), room / (box[3] - box[1]))
    cx, cy = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2
    return w, k, cx, cy

def place(im, w, k, cx, cy):
    # Fade the source's own edges to white first: when an item is shrunk to fit, the
    # source square's border lands inside the frame and a floor shadow running off it
    # would show as a hard straight edge.
    a = np.asarray(im).astype(np.float32)
    im = Image.fromarray((255 - (255 - a) * mask(im.size[0])).round().astype(np.uint8))
    out = Image.new('RGB', (w, w), 'white')
    sm = im.resize((round(w * k), round(w * k)), Image.LANCZOS)
    out.paste(sm, (round(w / 2 - cx * k), round(w / 2 - cy * k)))
    return out

def white(src, m, f):
    im = place(Image.open(src).convert('RGB'), *f); im.thumbnail((SIZE, SIZE), Image.LANCZOS)
    a = np.asarray(im).astype(np.float32)
    a = np.clip(a * (255 / 247), 0, 255)          # near-white -> white
    a = 255 - (255 - a) * m[:a.shape[0], :a.shape[1]]  # fade the edges to white
    return Image.fromarray(a.round().astype(np.uint8))

def convert(src, dst, m, f):
    # The page wants transparent frames: cut the white frame straight from the
    # lossless source, so the webp is encoded once (re-encoding a served webp
    # leaves blocky edges).
    save(cutout(white(src, m, f)), dst)

here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
srcs = sorted(glob.glob(f'{here}/icons-src/anim/*-anim-*.png'))
want = set(sys.argv[1:])
m = mask(SIZE)
groups = {}
for s in srcs:
    slug, k = re.match(r'(.+)-anim-(\d+)\.png$', os.path.basename(s)).groups()
    if not want or slug in want: groups.setdefault(slug, []).append((k, s))
for slug, fs in groups.items():
    f = fit([s for _, s in fs])
    for k, s in fs: convert(s, f'{here}/icons/{slug}-anim-{k}.webp', m, f)
    print(slug, len(fs), 'scale %.2f' % f[1])
