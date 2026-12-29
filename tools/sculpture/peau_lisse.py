# peau_lisse.py <couleur> <relief_nsr.png> <relief lissé.png> [couleur lissée.jpg] [aperçu.png] : peau humaine sans grain d'écailles (relief.py est fait pour les aliens) ; armure, cuir et tissu intacts
import sys,numpy as np; from PIL import Image; from scipy.ndimage import gaussian_filter as G, binary_opening, binary_closing
R=Image.open(sys.argv[2]).convert('RGBA'); W=R.width; k=W/2048; a=np.asarray(Image.open(sys.argv[1]).convert('RGB').resize(R.size,Image.LANCZOS),np.float32)/255
s=np.stack([G(a[...,c],5*k) for c in range(3)],-1); r,g,b=s[...,0],s[...,1],s[...,2]; rg,gb=r/np.maximum(g,.02),g/np.maximum(b,.02)
m=(r>.34)&(rg>1.10)&(rg<2.6)&(gb>.97)&(gb<1.75)&(r-b>.07); m=binary_opening(m,iterations=max(1,int(8*k))); m=binary_closing(np.pad(m,64),iterations=max(1,int(22*k)))[64:-64,64:-64]&(r>.3)&(rg>1.02); m=np.clip(G(m.astype(np.float32),6*k)*1.6-.3,0,1)[...,None]
x=np.asarray(R,np.float32); l=np.stack([G(x[...,c],7*k) for c in range(4)],-1); y=l.copy(); y[...,:2]=127.5+(l[...,:2]-127.5)*.8 # formes gardées, grain retiré
y[...,2]=np.minimum(l[...,2],.34*255); Image.fromarray(np.uint8((x*(1-m)+y*m+.5).clip(0,255)),'RGBA').save(sys.argv[3]); print(sys.argv[3],W,'peau %.1f %%'%(100*m.mean()))
if len(sys.argv)>4: # la couleur aussi perd ses mouchetures
    from scipy.ndimage import uniform_filter as U
    C=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32); kc=C.shape[1]/2048*(1 if C.shape[1]>1500 else 1.6); q=C/255
    for _ in range(2): # filtre guidé : les traits du visage et les plis restent, le grain part
        g_=q.mean(2); n=int(15*kc)|1; mg=U(g_,n); vg=U(g_*g_,n)-mg*mg; e=.0045
        def f(p): mp=U(p,n); A=(U(p*g_,n)-mg*mp)/(vg+e); return U(A,n)*g_+U(mp-A*mg,n)
        q=np.stack([f(q[...,c]) for c in range(3)],-1)
    q=np.clip(q*255+(C-np.stack([G(C[...,c],1.2) for c in range(3)],-1))*.15,0,255)
    mm=np.asarray(Image.fromarray(np.uint8(m[...,0]*255)).resize(C.shape[1::-1]),np.float32)[...,None]/255; Image.fromarray(np.uint8((C*(1-mm)+q*mm+.5).clip(0,255))).save(sys.argv[4],quality=95,subsampling=0)
if len(sys.argv)>5: Image.fromarray(np.uint8(np.hstack([a*255,a*255*(1-m*.85)]))).resize((1600,800)).save(sys.argv[5])
