# surface visible du skulk sculpté par rapport à l'original, 24 directions, pose de repos
import numpy as np; from PIL import Image,ImageDraw
import sys; b=b'' if len(sys.argv)>1 else open('alien1.nsm','rb').read(); m=__import__('lire').lire(__import__('os').environ['NSR_JEU']+'/models/player/alien1/alien1.mdl'); a=dict(P=m['P'],F=m['tri']); at=24+48*38
def lod():
    global at; n,m=np.frombuffer(b,'<i4',2,at); at+=8; v=np.frombuffer(b,np.dtype([('p','<f4',3),('r','V28')]),n,at); at+=n*40; f=np.frombuffer(b,'<u4',m,at).reshape(-1,3); at+=m*4; return v['p'],f
import sys
L=[(a['P'],a['F'])]+([(t['P'],t['F']) for t in [np.load(sys.argv[1])]*3] if len(sys.argv)>1 else [lod() for _ in range(3)]) # rapide : un .npz
def aire(P,F,d):
    d=d/np.linalg.norm(d); x=np.cross(d,[.1,.2,1]); x/=np.linalg.norm(x); y=np.cross(d,x); q=np.c_[P@x,P@y]*6+320; I=Image.new('1',(640,640)); D=ImageDraw.Draw(I)
    for t in q[F]: D.polygon(t.ravel().tolist(),fill=1)
    return np.asarray(I).sum()
A=[]; r=np.random.default_rng(1).standard_normal((12,3)); A=np.array([[aire(P,F,d) for d in r] for P,F in(L[0],L[2],L[3])]); 
for k,n in((1,'moyen'),(2,'loin')): q=A[k]/A[0]; print(n,'moyenne %.3f  min %.3f max %.3f'%(q.mean(),q.min(),q.max()))
