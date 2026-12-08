import numpy as np, cv2
from PIL import Image
G='/home/claude/ooo/gallery/icons/'
ld=lambda i: np.array(Image.open(f'{G}lifting-plates-anim-{i}.webp').convert('RGBA'))
A, B = ld(4), ld(5)
H, W = A.shape[:2]
r,g,b,al = [A[...,k].astype(int) for k in range(4)]
# left blue plate: blue-ish pixels, then everything inside its outline
blue = ((b > r + 12) & (b > g) & (al > 128)); blue[:, 300:] = False
blue = cv2.morphologyEx(blue.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((7,7),np.uint8))
cs,_ = cv2.findContours(blue, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
c = max(cs, key=cv2.contourArea)
plate = np.zeros((H,W),np.uint8); cv2.drawContours(plate,[c],-1,1,-1)
plate = cv2.dilate(plate, np.ones((3,3),np.uint8))
x,y,w,h = cv2.boundingRect(c); print('blue bbox', x,y,w,h)
# sleeve (left): low-saturation pixels near the bar line, left of the plate's centre
gray = (abs(r-g)<16)&(abs(g-b)<18)&(al>128)
HUB = (157, 372)
U = np.array([-1.0, 0.25]); U /= np.linalg.norm(U)
yy, xx = np.mgrid[0:H, 0:W]
# distance from the bar axis through HUB
d = np.abs((xx-HUB[0])*U[1] - (yy-HUB[1])*U[0])
sleeveband = (d < 20) & (xx < 175) & (xx > 40)
sleeve = (gray & sleeveband).astype(np.uint8)
sleeve = cv2.morphologyEx(sleeve, cv2.MORPH_CLOSE, np.ones((5,5),np.uint8))
np.save('plate.npy', plate); np.save('sleeve.npy', sleeve)
def over(dst, src, m):
    m = m.astype(bool); dst[m] = src[m]; return dst
# debug: show masks
dbg = A.copy(); dbg[plate.astype(bool)] = [0,255,0,255]; dbg[sleeve.astype(bool)] = [255,0,255,255]
Image.fromarray(dbg).crop((30,220,330,500)).resize((600,560)).save('dbg.png')
