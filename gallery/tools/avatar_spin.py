#!/usr/bin/env python3
"""Scott's avatar turnaround -> icons/scott-avatar-spin.webp (prompts/avatar.md).

Reads icons-src/avatar/avatar-yaw<deg>.png (Gemini views on white), cuts the white away
(flood fill from the border, so white-ish skin and highlights inside the bust stay), lines
every view up on one scale and one shoulder line, and writes one horizontal strip of square
frames in yaw order. --mirror fills 225/270/315 by flipping 135/90/45 when missing.
Usage: avatar_spin.py [--mirror] [--size 288]  (288 px frames, shown at 48 px: sharp on retina)"""
import sys, os, glob, re
from PIL import Image, ImageDraw, ImageFilter, ImageChops

here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SIZE = int(sys.argv[sys.argv.index('--size') + 1]) if '--size' in sys.argv else 288
src = {int(re.search(r'yaw(\d+)', p).group(1)): p for p in glob.glob(f'{here}/icons-src/avatar/avatar-yaw*.png')}
views = {d: Image.open(p).convert('RGB') for d, p in src.items()}
if '--mirror' in sys.argv:
    for a, b in ((225, 135), (270, 90), (315, 45)):
        if a not in views and b in views: views[a] = views[b].transpose(Image.FLIP_LEFT_RIGHT)
assert 0 in views, 'need at least avatar-yaw0.png'

def cut(im):
    """RGBA with the background (near-white, connected to the border) made transparent."""
    w, h = im.size
    g = im.convert('L').point(lambda v: 255 if v >= 238 else 0)   # candidate background
    for x, y in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)):
        if g.getpixel((x, y)) == 255: ImageDraw.floodfill(g, (x, y), 128)
    bg = g.point(lambda v: 255 if v == 128 else 0)
    a = ImageChops.invert(bg).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.2))
    out = im.convert('RGBA'); out.putalpha(a); return out

cuts = {d: cut(v) for d, v in views.items()}
# one scale for all views: the tallest bust fills 92% of the frame; every view sits on the same bottom line
boxes = {d: c.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox() for d, c in cuts.items()}
tall = max(b[3] - b[1] for b in boxes.values()); k = SIZE * 0.92 / tall
frames = []
for d in sorted(cuts):
    b = boxes[d]; c = cuts[d].crop(b); c = c.resize((max(1, round(c.width * k)), max(1, round(c.height * k))), Image.LANCZOS)
    f = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
    f.alpha_composite(c, (round((SIZE - c.width) / 2), SIZE - round(SIZE * 0.04) - c.height))
    frames.append(f)
strip = Image.new('RGBA', (SIZE * len(frames), SIZE), (0, 0, 0, 0))
for i, f in enumerate(frames): strip.paste(f, (i * SIZE, 0))
dst = f'{here}/icons/scott-avatar-spin.webp'
strip.save(dst, quality=85, alpha_quality=100, method=6)
print(dst, len(frames), 'frames', sorted(cuts), os.path.getsize(dst), 'bytes')
print(f'CSS: background-size:{len(frames) * 48}px 48px; animation:av-spin {len(frames) * 0.3:.1f}s steps({len(frames)}) infinite;'
      f' @keyframes av-spin{{to{{background-position:-{len(frames) * 48}px 0}}}}')
