# Concerts loop: three new stubs drop onto the pile one by one, each landing a little
# askew like the stubs under it (rotation + offset), each with its own soft contact shadow.
import numpy as np
from PIL import Image, ImageFilter
SRC='concerts-base.png'  # the untouched first frame (git: icons-src/anim/concerts-anim-0.png before this script)
OUT='/home/claude/ooo/gallery/icons-src/anim/concerts-anim-%d.png'
base=Image.open(SRC).convert('RGB')
m=np.load('concerts-stubmask.npy')  # top stub of the base frame, cut by colour
src=np.asarray(base).astype(np.float32)
lum=src.mean(2); mean=lum[m].mean()
C=1200; OX,OY=88,150  # bigger square canvas so dropping stubs stay in frame; frames.py re-fits
def stub(color):
    rgb=np.clip((lum/mean)[...,None]*np.array(color,np.float32)[None,None,:],0,255)
    a=np.zeros(m.shape+(4,),np.uint8); a[...,:3]=rgb.astype(np.uint8); a[...,3]=m*255
    im=Image.fromarray(a); return im.crop(im.getbbox()), im.getbbox()
TH=23  # one stub's thickness in the pile
# colour (from the pile's own palette), resting rotation, resting x offset
NEW=[((214,184,92),  4.5, 16),
     ((122,160,196), -3.5,-14),
     ((198,120,96),  6.0,  8)]
def put(canvas, st, bb, ang, dx, dy, shadow=.32, blur=7, sdy=6):
    r=st.rotate(ang, resample=Image.BICUBIC, expand=True)
    cx=(bb[0]+bb[2])/2+OX+dx; cy=(bb[1]+bb[3])/2+OY+dy
    pos=(round(cx-r.width/2), round(cy-r.height/2))
    if shadow:
        sh=Image.new('RGBA',r.size,(30,20,20,0)); sa=r.getchannel('A').point(lambda v:int(v*shadow))
        sh.putalpha(sa); sh=sh.filter(ImageFilter.GaussianBlur(blur))
        canvas.alpha_composite(sh,(pos[0],pos[1]+sdy))
    canvas.alpha_composite(r,pos)
def frame(n_landed, falling=None):
    c=Image.new('RGBA',(C,C),(255,255,255,255)); c.paste(base,(OX,OY))
    for i in range(n_landed):
        st,bb=stub(NEW[i][0]); put(c,st,bb,NEW[i][1],NEW[i][2],-TH*(i+1))
    if falling is not None:
        i=falling; st,bb=stub(NEW[i][0])
        # mid-drop: higher, tipped further, shadow faint and wide on the pile
        put(c,st,bb,NEW[i][1]*2.6+(-5 if NEW[i][1]>0 else 5), NEW[i][2]*1.8, -TH*(i+1)-95, shadow=.12, blur=14, sdy=95)
    return c.convert('RGB')
frames=[frame(0), frame(0,0), frame(1), frame(1,1), frame(2), frame(2,2), frame(3)]
for k,f in enumerate(frames): f.save(OUT%k)
W=Image.new('RGB',(300*7,300),'white')
for k,f in enumerate(frames): W.paste(f.resize((300,300)),(300*k,0))
W.save('/tmp/stubs.png')
# crop every frame to one square around their union, so the pile keeps its grid size
box=None
for f in frames:
    b=f.convert('L').point(lambda v:255 if v<200 else 0).getbbox()
    box=b if box is None else (min(box[0],b[0]),min(box[1],b[1]),max(box[2],b[2]),max(box[3],b[3]))
side=round(max(box[2]-box[0],box[3]-box[1])/0.84); cx=(box[0]+box[2])/2; cy=(box[1]+box[3])/2
sq=(round(cx-side/2),round(cy-side/2),round(cx-side/2)+side,round(cy-side/2)+side)
print('union',box,'square',sq)
for k,f in enumerate(frames):
    c=Image.new('RGB',(side,side),'white'); c.paste(f,(-sq[0],-sq[1])); c.save(OUT%k)
