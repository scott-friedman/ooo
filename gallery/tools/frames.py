#!/usr/bin/env python3
"""Turn stop-motion frames into served webps: icons-src/anim/<slug>-anim-N.png -> icons/<slug>-anim-N.webp.

Gemini's white backgrounds aren't perfectly white: soft floor shadows and faint gradients
run off the edge of the square, which shows as a box on the page. So each frame is
nudged to pure white near white, and faded to white toward its edges with the same mask
for every frame (no flicker). Usage: frames.py [slug ...]  (default: every slug)."""
import sys, glob, os, re
import numpy as np
from PIL import Image

SIZE, FADE = 640, 0.13  # fade band, as a fraction of the side

def mask(n):
    d = np.minimum.outer(np.minimum(np.arange(n), np.arange(n)[::-1]), np.minimum(np.arange(n), np.arange(n)[::-1])) / n
    t = np.clip(d / FADE, 0, 1)
    return (t * t * (3 - 2 * t))[..., None]  # smoothstep

def convert(src, dst, m):
    im = Image.open(src).convert('RGB'); im.thumbnail((SIZE, SIZE), Image.LANCZOS)
    a = np.asarray(im).astype(np.float32)
    a = np.clip(a * (255 / 247), 0, 255)          # near-white -> white
    a = 255 - (255 - a) * m[:a.shape[0], :a.shape[1]]  # fade the edges to white
    Image.fromarray(a.round().astype(np.uint8)).save(dst, quality=88)

here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
srcs = sorted(glob.glob(f'{here}/icons-src/anim/*-anim-*.png'))
want = set(sys.argv[1:])
m = mask(SIZE)
for s in srcs:
    slug, k = re.match(r'(.+)-anim-(\d+)\.png$', os.path.basename(s)).groups()
    if want and slug not in want: continue
    convert(s, f'{here}/icons/{slug}-anim-{k}.webp', m)
    print(slug, k)
