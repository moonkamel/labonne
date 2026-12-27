"""logo de la chaîne : monogramme NS, matière du logo officiel, lisible en rond et en tout petit"""
import numpy as np
from PIL import Image,ImageDraw,ImageFont
from scipy.ndimage import gaussian_filter as G
import logo as L
N=1600; f=L.f
def lettre(c,h,x,y,sx=1,gras=9):
    F=ImageFont.truetype(f,1600); i=Image.new('L',(2600,2400)); ImageDraw.Draw(i).text((400,200),c,font=F,fill=255,stroke_width=gras,stroke_fill=255); i=i.crop(i.getbbox())
    w=round(i.width*h/i.height*sx); i=i.resize((w,h),3); a=Image.new('L',(N,N)); a.paste(i,(round(x-w/2),round(y-h/2))); return np.asarray(a)/255.
def fait(v):
    yy,xx=np.mgrid[0:N,0:N]/N-.5; r=np.hypot(xx,yy)
    n=L.bruit((N,N),((10,.5),(40,1),(130,1.5)),7)
    bg=np.array([.030,.026,.028])+np.array([.30,.035,.02])*(np.exp(-(r/.33)**2)*(1+.16*n))[...,None]*.62
    if v==0: A=lettre('N',660,N*.375,N*.5,.92,22); B=lettre('S',700,N*.70,N*.5,1.12,24)
    else: A=lettre('N',900,N*.44,N*.46,1.0,24); B=lettre('S',640,N*.70,N*.63,1.1,24)
    A,ca=L.matiere(A,(.22,0,0),(1,.13,.08),1,34); B,cb=L.matiere(B,(.25,.07,0),(1,.60,.22),2,30)
    c=bg
    for m,q,g in ((A,ca,(1,.1,.05)),(B,cb,(1,.5,.15))):
        o=G(m,26); c=c*(1-.8*np.clip(np.roll(o,14,0)*1.3,0,1))[...,None]; c=c+(G(m,60)*.22)[...,None]*np.array(g); c=c*(1-m[...,None])+q*m[...,None]*1.12
    b=np.exp(-((r-.468)/.0065)**2)[...,None]; ang=np.arctan2(-yy,-xx*0.6); c=c+b*np.array([1,.55,.22])*(.45+.4*np.sin(ang))[...,None]
    c=c*np.clip(1.25-r*.75,0,1)[...,None]
    return Image.fromarray((np.clip(c,0,1)*255).astype(np.uint8)).resize((800,800),3)
for v in (0,1): fait(v).save(f'vig/e{v}.png')
P=Image.new('RGB',(1700,900),(24,24,24)); x=0
for v in (0,1):
    e=Image.open(f'vig/e{v}.png'); 
    for s,px,py in ((600,v*850+20,20),(176,v*850+640,20),(88,v*850+640,220),(48,v*850+640,330),(32,v*850+640,400)):
        q=e.resize((s,s),3); m=Image.new('L',(s*4,s*4)); ImageDraw.Draw(m).ellipse((0,0,s*4-1,s*4-1),fill=255); P.paste(q,(px,py),m.resize((s,s),3))
P.save('vig/e.png')
