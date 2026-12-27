import sys; sys.path.insert(0,'py'); import cv2,numpy as np
from outils import *; import montage_plan as M
from PIL import Image
def img(a,z):
    p=[p for p in M.PLANS if p.a==a][0]; nom,k=open(f'rush/{p.cle(1920,3)}.ok').read().split(); I=[i for i,l in enumerate(open(f'rush/{nom}.txt')) if l.split()[0]==k]; c=cv2.VideoCapture(f'rush/{nom}.mp4'); c.set(1,I[int(len(I)*z)]); return cv2.cvtColor(c.read()[1],cv2.COLOR_BGR2RGB)
def fait(a,z,cx,g,sortie,lx=140,ly=398):
    f=img(a,z); h=816; w=round(h*16/9); x=int(np.clip(cx*1920-w/2,0,1920-w)); f=cv2.resize(f[:,x:x+w],(1280,720),interpolation=cv2.INTER_AREA).astype(np.float32)/255
    f=np.clip(f*g,0,4); f=np.where(f>.8,.8+.2*np.tanh((f-.8)/.2),f)**.85; m=f.mean(2,keepdims=True); f=np.clip(m+(f-m)*1.15,0,1)
    yy,xx=np.mgrid[0:720,0:1280]; s=np.exp(-(((xx-lx-330)/420)**2+((yy-ly-120)/170)**2)*1.2)[...,None]; b=np.clip((yy-310)/210,0,1)[...,None]; b=b*b*(3-2*b); f=f*(1-.93*b)
    L=Image.open('logo_nsr.png').convert('RGBA'); L=L.resize((1000,round(1000*L.height/L.width)),Image.LANCZOS); L=np.asarray(L).astype(np.float32)/255; c=np.zeros((720,1280,3),np.float32); A=np.zeros((720,1280,1),np.float32); hh,ww=L.shape[:2]
    c[ly:ly+hh,lx:lx+ww]=L[...,:3]*L[...,3:]; A[ly:ly+hh,lx:lx+ww]=L[...,3:]; f=f*(1-A)+c*1.35+cv2.GaussianBlur(c,(0,0),16)*.8
    Image.fromarray((np.clip(f,0,1)*255).astype(np.uint8)).save(sortie,quality=94)
if __name__=='__main__':
    V=((88,.12,.45,1.6),(88,.92,.6,1.4),(88,.3,.5,1.6),(82,.05,.4,2.2))
    for i,(a,z,cx,g) in enumerate(V): fait(a,z,cx,g,f'vig/m{i}.jpg')
    I=[cv2.imread(f'vig/m{i}.jpg') for i in range(4)]; cv2.imwrite('vig/mini.jpg',cv2.resize(np.concatenate([np.concatenate(I[:2],1),np.concatenate(I[2:],1)]),(1600,900)))
