# silhouette.py <modèle.mdl> <npz> : surface vue de 12 directions, originale puis refaite (pose de repos)
import sys,numpy as np; from PIL import Image,ImageDraw; from lire import lire
def masque(P,F,d,S,c,e):
    r=np.cross(d,[0,0,1.]); r/=np.linalg.norm(r); u=np.cross(r,d); x=S/2+(P-c)@r*S/e; y=S/2-(P-c)@u*S/e; im=Image.new('1',(S,S)); D=ImageDraw.Draw(im); X=np.stack([x[F],y[F]],-1)
    for t in X: D.polygon([tuple(q) for q in t],fill=1)
    return np.array(im)
def mesure(P,F,P2,F2,S=900,saut=1):
    c=(P[F.ravel()].min(0)+P[F.ravel()].max(0))/2; e=np.linalg.norm(P[F.ravel()].max(0)-P[F.ravel()].min(0))*1.05; o=[]
    for a in range(0,12,saut):
        d=np.array([np.cos(a*np.pi/6),np.sin(a*np.pi/6),(-.4,0,.4)[a//saut%3]]); d/=np.linalg.norm(d); A=masque(P,F,d,S,c,e); B=masque(P2,F2,d,S,c,e); o.append((B.sum()/A.sum()-1,(B&~A).sum()/A.sum(),(A&~B).sum()/A.sum()))
    return 100*np.array(o)
if __name__=='__main__':
    m=lire(sys.argv[1]); d=np.load(sys.argv[2]); o=mesure(m['P'],m['tri'][np.isin(m['mesh'],np.unique(d['M']))],d['P'],d['F']); print(sys.argv[2],'surface %+.2f %% (de %+.2f à %+.2f), en plus %.2f, en moins %.2f'%(o[:,0].mean(),o[:,0].min(),o[:,0].max(),o[:,1].mean(),o[:,2].mean()))
