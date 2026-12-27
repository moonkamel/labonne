"""logo de la chaîne : l'œil de Natural Selection agrandi, titre haute définition + REMASTERED, tout tient dans le rond"""
import numpy as np
from PIL import Image,ImageDraw,ImageFont
from scipy.ndimage import gaussian_filter as G, map_coordinates
import logo as L
N=1600
def oeil(ech,cx,cy,px,py):
    a=np.asarray(Image.open('av/x4.png')).astype(float)/255; b=np.asarray(Image.open('av/src.png').resize((a.shape[1],a.shape[0]),3)).astype(float)/255; a=a*.8+b*.2
    s=ech*N/a.shape[1]; w,h=round(a.shape[1]*s),round(a.shape[0]*s); im=np.asarray(Image.fromarray((a*255).astype(np.uint8)).resize((w,h),3)).astype(float)/255
    y0,x0=round(py*N-cy*h),round(px*N-cx*w); yy=np.clip(np.arange(N)-y0,0,None); xx=np.arange(N)-x0
    f=lambda i,n:np.clip(np.where(i<0,-i,np.where(i>=n,2*n-2-i,i)),0,n-1)
    c=im[f(np.arange(N)-y0,h)][:,f(xx,w)]
    c=np.clip(c+(c-G(c,(5,5,0)))*.55+(c-G(c,(30,30,0)))*.22,0,1)          # netteté et relief
    m=c.mean(2,keepdims=True); c=np.clip(m+(c-m)*1.0,0,1)**1.22
    Y,X=np.mgrid[0:N,0:N]/N; u,v=X-(.5+.028*ech/1.16),Y-(py-.002); t=np.radians(-14); p,q=u*np.cos(t)-v*np.sin(t)*-1,v*np.cos(t)-u*np.sin(t); k=np.exp(-((p/.040)**2+(q/.098)**2)**2)*np.clip((.62-c[...,0])/.25,0,1); c=c*(1-.72*G(k,4))[...,None]
    hl=np.clip(c-.62,0,1); return c+G(hl,(22,22,0))*.22+G(hl,(70,70,0))*.22
def remastered(w,h):
    f=ImageFont.truetype(L.f,400); t='REMASTERED'; e=150; W=[f.getlength(q) for q in t]; i=Image.new('L',(int(sum(W)+e*9+80),560)); d=ImageDraw.Draw(i); x=30
    for q,v in zip(t,W): d.text((x,40),q,font=f,fill=255,stroke_width=4,stroke_fill=255); x+=v+e
    i=i.crop(i.getbbox()).resize((w,h),3); p=np.pad(np.asarray(i)/255.,24); A,c=L.matiere(p,(.32,.31,.30),(.80,.78,.75),3,9); return np.dstack([c,A])
def fait(sortie,ech=1.16,py=.345):
    c=oeil(ech,.52,.385,.5,py); yy,xx=np.mgrid[0:N,0:N]/N
    b=np.clip((yy-.585)/.10,0,1); b=(b*b*(3-2*b))[...,None]; c=c*(1-b)+np.array([.028,.012,.010])*b
    r=np.hypot(xx-.5,yy-.5); c=c*np.clip(1.55-np.clip(r-.30,0,1)*3.3,.25,1)[...,None]
    l=Image.open('logo_ns.png').convert('RGBA'); l=l.crop(l.getbbox()); w=1210; h=round(w*l.height/l.width*1.06); l=np.asarray(l.resize((w,h),3)).astype(float)/255
    R=remastered(760,64); q=np.zeros((N,N,3)); A=np.zeros((N,N,1))
    for o,y in ((l,1015),(R,1015+h+20)):
        x=(N-o.shape[1])//2; q[y:y+o.shape[0],x:x+o.shape[1]]+=o[...,:3]*o[...,3:]; A[y:y+o.shape[0],x:x+o.shape[1]]+=o[...,3:]
    A=np.clip(A,0,1); c=c*(1-.7*np.clip(G(A,(14,14,0))*1.6,0,1)); c=c*(1-A)+q*1.3+G(q,(26,26,0))*.5
    Image.fromarray((np.clip(c,0,1)*255).astype(np.uint8)).resize((800,800),3).save(sortie)
if __name__=='__main__':
    fait('av/a.png'); e=Image.open('av/a.png'); P=Image.new('RGB',(1160,820),(24,24,24)); P.paste(e,(10,10))
    for s,y in ((300,10),(176,330),(88,520),(48,620),(32,680)):
        m=Image.new('L',(s*4,s*4)); ImageDraw.Draw(m).ellipse((0,0,s*4-1,s*4-1),fill=255); P.paste(e.resize((s,s),3),(830,y),m.resize((s,s),3))
    P.save('av/p.png')
