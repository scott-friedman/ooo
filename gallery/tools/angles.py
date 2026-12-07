# Convert angle shots in icons-src/angles/<slug>-yaw<deg>.png (deg -30,-15,0,+15,+30)
# into 640px webps at icons/<slug>-a<0..4>.webp, ordered left to right.
# Usage: python3 -I gallery/tools/angles.py [slug ...]
import sys, glob, os, re
from PIL import Image
G = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
files = glob.glob(os.path.join(G, 'icons-src/angles/*-yaw*.png'))
by = {}
for f in files:
    m = re.match(r'(.+)-yaw([+-]?\d+)\.png$', os.path.basename(f))
    if m: by.setdefault(m[1], []).append((int(m[2]), f))
for slug, fs in sorted(by.items()):
    if sys.argv[1:] and slug not in sys.argv[1:]: continue
    for k, (deg, f) in enumerate(sorted(fs)):
        Image.open(f).convert('RGB').resize((640, 640), Image.LANCZOS).save(os.path.join(G, f'icons/{slug}-a{k}.webp'), 'WEBP', quality=86)
    print(slug, [d for d, _ in sorted(fs)])
