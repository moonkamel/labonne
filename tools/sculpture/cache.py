# cache.py : part d'écran cachée par l'arme, originale puis refaite, vue depuis l'œil (pose de repos, plusieurs positions d'œil)
import sys,numpy as np; from PIL import Image,ImageDraw; from lire import lire
m=lire(sys.argv[1]); d=np.load(sys.argv[2]); k=np.isin(m['mesh'],np.unique(d['M'])); A=(m['P'],m['tri'][k]); B=(d['P'],d['F'])
def masque(P,F,o,v,S=1400,f=1.0):
    v=v/np.linalg.norm(v); r=np.cross(v,[0,0,1.]); r/=np.linalg.norm(r); u=np.cross(r,v); q=P-o; z=q@v; x=S/2+q@r/np.maximum(z,.05)*S/2*f; y=S/2-q@u/np.maximum(z,.05)*S/2*f
    im=Image.new('1',(S,S)); D=ImageDraw.Draw(im)
    for t in F:
        if z[t].min()>.3: D.polygon([(x[i],y[i]) for i in t],fill=1)
    return np.array(im)
c=A[0][np.unique(A[1])].mean(0)
for o in ([0,4,2],[1,4,1],[2,3,3],[0,6,0],[3,2,0]):
    o=np.array(o,float); a=masque(*A,o,c-o); b=masque(*B,o,c-o); print(o,'original %.2f %%  refaite %.2f %%  en plus %.2f %%  en moins %.2f %%'%tuple(100*x.mean() for x in(a,b,b&~a,a&~b)))
