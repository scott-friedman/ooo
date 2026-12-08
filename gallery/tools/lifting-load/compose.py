import numpy as np, cv2
from PIL import Image
G='/home/claude/ooo/gallery/icons/'
ld=lambda i: np.array(Image.open(f'{G}lifting-plates-anim-{i}.webp').convert('RGBA'))
A, B = ld(4), ld(5)
H, W = A.shape[:2]
plate = np.load('plate.npy').astype(bool); sleeve = np.load('sleeve.npy').astype(bool)
U = np.array([-1.0, 0.25]); U /= np.linalg.norm(U)
HUB = np.array([162.0, 377.0])

def shifted(img, mask, dx, dy, scale=1.0, center=None):
    """move (and scale about center) an RGBA layer cut by mask"""
    layer = img.copy(); layer[~mask] = 0
    c = center if center is not None else (0, 0)
    M = np.array([[scale, 0, c[0] - scale*c[0] + dx], [0, scale, c[1] - scale*c[1] + dy]], np.float32)
    return cv2.warpAffine(layer, M, (W, H), flags=cv2.INTER_LINEAR, borderValue=(0,0,0,0))
def over(dst, src):
    a = src[..., 3:4].astype(float)/255; out = dst.astype(float)
    da = out[..., 3:4]/255
    oa = a + da*(1-a)
    rgb = (src[..., :3]*a + out[..., :3]*da*(1-a)) / np.maximum(oa, 1e-6)
    return np.concatenate([rgb, oa*255], -1).clip(0,255).astype(np.uint8)
def hue(layer, deg, sat=1.0, val=1.0):
    rgb = cv2.cvtColor(layer[..., :3], cv2.COLOR_RGB2HSV).astype(float)
    rgb[..., 0] = (rgb[..., 0] + deg/2) % 180; rgb[..., 1] *= sat; rgb[..., 2] = np.clip(rgb[..., 2]*val, 0, 255)
    out = layer.copy(); out[..., :3] = cv2.cvtColor(rgb.astype(np.uint8), cv2.COLOR_HSV2RGB); return out

# the blue 25 with its "25 lb" lettering smoothed away, for the smaller plates
r,g,b = [A[...,k].astype(int) for k in range(3)]
def plain_plate():
    img = A.copy()
    # lettering sits left and right of the hub: inpaint those boxes inside the plate face
    m = np.zeros((H,W), np.uint8)
    cv2.rectangle(m, (118, 352), (150, 378), 1, -1)   # "25"
    cv2.rectangle(m, (172, 362), (200, 395), 1, -1)   # "lb"
    m &= plate.astype(np.uint8)
    rgb = cv2.inpaint(np.ascontiguousarray(img[..., :3]), m, 6, cv2.INPAINT_TELEA)
    img[..., :3] = rgb; return img

def frame(base, plates, right=None):
    """plates: list of (layer) drawn in order outward; then the sleeve on top"""
    out = base.copy()
    if right is not None: out = over(right, out)   # behind the far plates
    for L in plates: out = over(out, L)
    return out

d25 = (-6, 1.5)
blue = shifted(A, plate, *d25)
# far side: the blue rim that peeks out behind the far 45s
rmask = np.zeros((H,W), bool); rmask[150:330, 600:700] = ((b > r + 12) & (b > g))[150:330, 600:700]
rmask = cv2.dilate(rmask.astype(np.uint8), np.ones((3,3),np.uint8)).astype(bool)
farblue = shifted(A, rmask, 14, -3.5)
hub25 = HUB + d25
rB,gB,bB,aB = [B[...,k].astype(int) for k in range(4)]
yy, xx = np.mgrid[0:H, 0:W]
band = (np.abs((xx-HUB[0])*U[1] - (yy-HUB[1])*U[0]) < 20) & (xx < 175) & (xx > 40)
sleeveB = cv2.morphologyEx(((abs(rB-gB)<16)&(abs(gB-bB)<18)&(aB>128)&band).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5,5),np.uint8)).astype(bool)
def sleeve_from(hub):
    # the bar's own end, only the part that sticks out past the outermost plate's face
    beyond = ((xx - hub[0])*U[0] + (yy - hub[1])*U[1]) > -3
    return shifted(B, sleeveB & beyond, 0, 0)
F275 = frame(B, [blue, sleeve_from(hub25)])
P = plain_plate()
T25 = 20.0  # how far one 25 moves the next face outward, in px along the bar
hub10 = hub25 + U*T25
ten = hue(shifted(P, plate, 0, 0), 262, 0.8, 1.02)  # blue -> green
ten = shifted(ten, ten[...,3] > 0, hub10[0]-HUB[0], hub10[1]-HUB[1], 0.70, tuple(HUB))
F295 = frame(B, [blue, ten, sleeve_from(hub10)])
T10 = 13.0
hub5 = hub10 + U*T10
five = hue(shifted(P, plate, 0, 0), 196, 0.95, 1.12)  # blue -> warm yellow
five = shifted(five, five[...,3] > 0, hub5[0]-HUB[0], hub5[1]-HUB[1], 0.55, tuple(HUB))
F305 = frame(B, [blue, ten, five, sleeve_from(hub5)])
C2, C0 = ld(2), ld(0)
F135 = C2.copy()
F135[:, :127] = C0[:, :127]                            # short bar, left
F135[:, 668:] = C0[:, 668:]                            # short bar, right
# frame 5's own bar end and hub (no collar), blended in with a feathered mask so no seam shows
hubm = np.zeros((H,W), np.uint8)
cv2.ellipse(hubm, (166, 371), (30, 36), 0, 0, 360, 1, -1)
hubm = (hubm.astype(bool) | cv2.dilate(sleeveB.astype(np.uint8), np.ones((9,9),np.uint8)).astype(bool)).astype(np.float32)
hubm = cv2.GaussianBlur(hubm, (0,0), 3)[..., None]
F135 = (F135*(1-hubm) + B*hubm).astype(np.uint8)
F0, F225 = C0, B
for n, f in (('000', F0), ('135', F135), ('225', F225), ('275', F275), ('295', F295), ('305', F305)):
    Image.fromarray(f).save(f'f{n}.png')
sheet = Image.new('RGB', (1800, 300), 'white')
for i, n in enumerate(('000','135','225','275','295','305')):
    im = Image.open(f'f{n}.png'); bg = Image.new('RGBA', im.size, 'white'); bg.alpha_composite(im)
    sheet.paste(bg.convert('RGB').crop((30,110,730,640)).resize((300,227)), (i*300, 0))
sheet.save('sheet.png')
