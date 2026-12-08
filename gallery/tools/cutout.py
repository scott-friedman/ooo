#!/usr/bin/env python3
"""Give a white-background clay render a real alpha channel, for a white page.

BiRefNet (~/.u2net/birefnet-general.onnx) decides what is object (mask m). Each
pixel's own darkness d = max(255 - R, G, B) / 255 is the least alpha that can
still reproduce it over white. So:

    alpha  A = max(m, d)
    colour C = 255 - (255 - original) / A     (so C*A + white*(1-A) = original)

On a white page every pixel then looks exactly like the render. The floor shadow
stays soft grey alpha, and object edges never clip. (The first cut used
A = max(m, d*(1-m)), which fell below d where object meets shadow: C clipped to
black and a pale seam showed along the bottom of every object.)

Save with save(): alpha_quality=100 (quantised alpha bands the shadows into rings).

Usage: ~/me/site-redesign/.venv3d/bin/python cutout.py <white.png|webp> [...] --out <dir>
"""
import sys
from pathlib import Path

import numpy as np
import onnxruntime as ort
from PIL import Image

MODEL = Path.home() / '.u2net' / 'birefnet-general.onnx'
SIZE = 1024
MEAN = np.array([0.485, 0.456, 0.406], np.float32)
STD = np.array([0.229, 0.224, 0.225], np.float32)
_session = None


def mask_of(img):
    global _session
    if _session is None:
        _session = ort.InferenceSession(str(MODEL), providers=['CPUExecutionProvider'])
    x = np.asarray(img.convert('RGB').resize((SIZE, SIZE), Image.BICUBIC), np.float32) / 255.0
    x = ((x - MEAN) / STD).transpose(2, 0, 1)[None]
    y = _session.run(None, {_session.get_inputs()[0].name: x})[0][0, 0]
    y = 1.0 / (1.0 + np.exp(-y))
    m = Image.fromarray((y * 255).astype(np.uint8)).resize(img.size, Image.BICUBIC)
    return np.asarray(m, np.float32) / 255.0


def cutout(img):
    img = img.convert('RGB')
    rgb = np.asarray(img, np.float32)
    d = (255.0 - rgb).max(axis=2) / 255.0
    a = np.clip(np.maximum(mask_of(img), d), 0.0, 1.0)
    col = np.clip(255.0 - (255.0 - rgb) / np.maximum(a, 1e-3)[..., None], 0, 255)
    return Image.fromarray(np.dstack([col, a * 255.0]).round().astype(np.uint8), 'RGBA')


def save(im, dst):
    im.save(dst, 'WEBP', quality=90, alpha_quality=100, method=6)


if __name__ == '__main__':
    argv = sys.argv
    out = Path(argv[argv.index('--out') + 1]); out.mkdir(parents=True, exist_ok=True)
    for f in map(Path, argv[1:argv.index('--out')]):
        save(cutout(Image.open(f)), out / (f.stem + '.webp'))
        print(f.name, flush=True)
