"""miniature : les deux camps face à face, images tirées du film"""
import numpy as np, sys
from PIL import Image
from scipy.ndimage import gaussian_filter as G
W,H=1280,720
def vue(f,x,larg,y=0,g=1.,sat=1.15,flip=False):
    im=Image.open(f).convert('RGB'); h=larg*H/W
    im=im.crop((x,y,x+larg,y+h)).resize((W,H),3); a=np.asarray(im).astype(float)/255
    a=np.clip(a*g,0,None); a=np.where(a>.8,.8+.2*np.tanh((a-.8)/.2),a)**.85; m=a.mean(2,keepdims=True); return np.clip(m+(a-m)*sat,0,1)
def fait(L,R,out):
    yy,xx=np.mgrid[0:H,0:W]; d=(xx-(W*.5+(H*.42-yy)*.20)); k=np.clip(d/3+.5,0,1)[...,None]; c=L*(1-k)+R*k
    c=c*(1-.5*np.exp(-(d/60)**2))[...,None]
    e=np.exp(-(d/3.2)**2)[...,None]; h=np.exp(-np.abs(d)/26)[...,None]; c=c+e*np.array([1,.85,.6])+h*np.array([.55,.22,.06])
    b=np.clip((yy-330)/150,0,1); b=(b*b*(3-2*b))[...,None]; c=c*(1-.95*b)
    l=Image.open('logo_nsr.png').convert('RGBA'); w=900; l=l.resize((w,round(w*l.height/l.width)),3); l=np.asarray(l).astype(float)/255; q=np.zeros((H,W,3)); A=np.zeros((H,W,1)); x,y=0,H-l.shape[0]-2
    x=(W-w)//2; q[y:y+l.shape[0],x:x+w]=l[...,:3]*l[...,3:]; A[y:y+l.shape[0],x:x+w]=l[...,3:]
    c=c*(1-A)+q*1.35+G(q,(16,16,0))*.8; Image.fromarray((np.clip(c,0,1)*255).astype(np.uint8)).save(out,quality=94)
G1=vue('vig/t_g.png',690,1230,0,1.35,.85)
for i,(f,x,l) in enumerate((('vig/t_d1.png',-180,1330),('vig/t_d2.png',-330,1450))): fait(G1,vue(f,x,l,0,1.35),f'vig/mini{i}.jpg')
