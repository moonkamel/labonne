"""logo officiel reconstruit en haute définition : lettres calées sur l'original (splash.bmp), matière rouge et or biseautée"""
import numpy as np
from PIL import Image,ImageFont,ImageDraw
from scipy.ndimage import gaussian_filter as G, distance_transform_edt as DT, zoom
S='/tmp/claude-0/s/890200121774/scratchpad/'
K=8; W0,H0=350,112
H=[(9,46),(66,94),(104,134),(151,185),(203,229),(250,278),(296,322)];B=[(45,55),(69,83),(98,113),(127,141),(153,171),(183,201),(214,219),(234,254),(265,283)]
im=np.asarray(Image.open(S+'jeu/ns/gfx/shell/splash.bmp').convert('RGB')).astype(float)[10:90,18:348]
m=np.clip((im[...,0]-im[...,1]*.55-im[...,2]*.3-30)/90,0,1)
f=S+'film2/polices/cardo/cardo-latin-400-normal.ttf'
def lettre(c,x0,x1,y0,y1):
    F=ImageFont.truetype(f,900);i=Image.new('L',(1500,1500));ImageDraw.Draw(i).text((250,200),c,font=F,fill=255);b=i.getbbox();i=i.crop(b)
    return i.resize((max(1,round((x1-x0)*K)),max(1,round((y1-y0)*K))),Image.LANCZOS)
def compose():
    a=np.zeros((H0*K,W0*K));o=np.zeros_like(a)
    for t,(c,(x0,x1)) in [(0,q) for q in zip('NATURAL',H)]+[(1,q) for q in zip('SELECTION',B)]:
        r=(4,42) if t==0 else (44,72)
        ys=np.where(m[r[0]:r[1],x0:x1].max(1)>.4)[0];y0,y1=r[0]+ys[0]-.3,r[0]+ys[-1]+1.3
        if c=='L' and t==0: y0,y1=yA
        if c=='T' and t==0: yA=(y0,y1)
        L=np.asarray(lettre(c,x0-.3,x1+.3,y0,y1)).astype(float)/255;X,Y=round((x0-.3+8)*K),round((y0+2)*K)
        (a if t==0 else o)[Y:Y+L.shape[0],X:X+L.shape[1]]+=L
    return np.clip(a,0,1),np.clip(o,0,1)
def bruit(s,g,seed):
    r=np.random.default_rng(seed);n=sum(zoom(r.normal(size=(s[0]//d+2,s[1]//d+2)),d,order=1)[:s[0],:s[1]]*w for d,w in g);return n/n.std()
def matiere(a,sombre,clair,seed,ep):
    # légère usure des bords puis biseau éclairé d'en haut à gauche
    n=bruit(a.shape,((4,.5),(9,1),(24,.8)),seed);a=np.clip((G(a,1.6)-.5+n*.028)*5+.5,0,1)
    d=DT(a>.5);h=np.minimum(d,ep)/ep;h=G(h,1.5)+n*.02*(a>.5);gy,gx=np.gradient(h);k=ep*1.0
    nz=1/np.sqrt(1+(gx*k)**2+(gy*k)**2);l=(-gx*k*.45-gy*k*.75)*nz;l=np.clip(.52+l*.75,0,1.4)
    n2=bruit(a.shape,((6,1),(16,1.2),(48,1)),seed+5);l=l*(1+.13*n2)
    c=np.array(sombre)[None,None]*(1-np.clip(l,0,1))[...,None]+np.array(clair)[None,None]*np.clip(l,0,1)[...,None]
    sp=np.clip(l-.93,0,1)[...,None]*2.2;c=c+sp*np.array([1,.8,.68]);return a,np.clip(c,0,1)
def logo(remaster=True):
    a,o=compose();A,ca=matiere(a,(.16,.0,.0),(1.0,.13,.08),1,17);O,co=matiere(o,(.2,.05,.0),(1.0,.58,.22),2,11)
    al=np.clip(A+O,0,1);c=ca*A[...,None]+co*O[...,None]
    if remaster:
        F=ImageFont.truetype(f,15*K);i=Image.new('L',(W0*K,H0*K));d=ImageDraw.Draw(i);t='REMASTERED';e=11.5*K;w=[d.textlength(q,font=F) for q in t];x=(9+322)/2*K+8*K-(sum(w)+e*(len(t)-1))/2
        for q,v in zip(t,w): d.text((x,84*K),q,font=F,fill=255);x+=v+e
        r=np.asarray(i).astype(float)/255;R,cr=matiere(r,(.2,.2,.2),(.86,.84,.80),3,7);c=c*(1-R[...,None])+cr*R[...,None];al=np.clip(al+R,0,1)
    return np.dstack([c,al])
if __name__=='__main__':
    for n,r in (('logo_ns',0),('logo_nsr',1)): L=logo(r);Image.fromarray((L*255).astype('uint8'),'RGBA').save(f'{n}.png')
    L=Image.open('logo_nsr.png');bg=Image.new('RGB',L.size,(12,10,9));bg.paste(L,(0,0),L);q=Image.open('vig/logo_a.png').convert('RGB');C=Image.new('RGB',(1400,360+448));C.paste(q,(0,0));C.paste(bg.resize((1400,448),3),(0,360));C.save('vig/logo2.png')
