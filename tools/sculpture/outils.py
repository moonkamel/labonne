# outils de sculpture : surface lissée qui passe par les points d'origine, traits sculptés sur la peinture
import numpy as np
from scipy.ndimage import gaussian_filter as G, map_coordinates, distance_transform_edt
from scipy.sparse import csr_matrix
def aretes(F):
    e=np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1); u,inv,c=np.unique(e,axis=0,return_inverse=True,return_counts=True); return u,inv.ravel().reshape(3,-1).T,c
def boucle(F,n,raide=None):
    """un pas de subdivision de Loop : matrice n -> n+aretes, nouvelles faces ; bords et points raides gardés droits"""
    E,fe,c=aretes(F); m=len(E); opp=np.zeros((m,2),int)-1
    for k in range(3):
        o=F[:,(k+2)%3]; e=fe[:,k]; libre=opp[e,0]<0; # deux passages : une face par arete et par tour
        for f in np.array_split(np.arange(len(F)),1):
            idx=np.arange(len(F)); first=np.full(m,-1); first[e[::-1]]=idx[::-1]
            a=first[e]==idx; s=np.where(opp[e[a],0]<0,0,1); opp[e[a],s]=o[a]; b=~a; opp[e[b],1]=o[b]
    bord=c!=2; R=[];C=[];W=[]
    def add(r,cc,w): R.append(np.broadcast_to(r,np.shape(cc)).ravel()); C.append(np.ravel(cc)); W.append(np.broadcast_to(w,np.shape(cc)).ravel().astype(float))
    i=np.arange(m); q=~bord
    add(n+i[q],E[q,0],.375); add(n+i[q],E[q,1],.375); add(n+i[q],opp[q,0],.125); add(n+i[q],opp[q,1],.125); add(n+i[bord],E[bord,0],.5); add(n+i[bord],E[bord,1],.5)
    val=np.bincount(E.ravel(),minlength=n); fixe=np.zeros(n,bool); fixe[E[bord].ravel()]=True
    if raide is not None: fixe|=raide
    beta=np.where(val==3,3/16,3/(8*np.maximum(val,1))); beta[fixe]=0; v=np.arange(n)
    add(v,v,1-val*beta); add(E[:,0],E[:,1],beta[E[:,0]]); add(E[:,1],E[:,0],beta[E[:,1]])
    M=csr_matrix((np.concatenate(W),(np.concatenate(R),np.concatenate(C))),shape=(n+m,n))
    a,b,d=F.T; x,y,z=(n+fe).T; return M,np.concatenate([np.stack(t,1) for t in((a,x,z),(b,y,x),(d,z,y),(x,y,z))])
def lisse(F,X,niveau,colle=.85,raide=None):
    n=len(X); Ms=[]; f=F; k=n
    for l in range(niveau):
        r=None
        if raide is not None: r=np.zeros(k,bool); r[:n]=raide
        M,f=boucle(f,k,r); Ms.append(M); k=M.shape[0]
    A=Ms[0]
    for M in Ms[1:]: A=M@A
    Y=X.copy()
    for _ in range(12): Y=Y+colle*(X-(A@Y)[:n]) # rappel vers les points d'origine
    return A@Y,f,A
def normales(P,F):
    a=P[F]; f=np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]); N=np.zeros_like(P)
    for k in range(3):
        for c in range(3): N[:,c]+=np.bincount(F[:,k],f[:,c],len(P))
    return N/np.maximum(np.linalg.norm(N,axis=1),1e-9)[:,None]
def pas(x,a,b): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
class Trait:
    def __init__(s,pts,T=2048):
        p=np.array(pts,float); t=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,:2],axis=0).T))]
        from scipy.interpolate import PchipInterpolator as I
        u=np.arange(0,t[-1],1.5); q=I(t,p)(u); s.q=q; r=q[:,2].max()*2.6+8
        s.x0,s.y0=np.maximum(np.floor(q[:,:2].min(0)-r).astype(int),0); s.x1,s.y1=np.minimum(np.ceil(q[:,:2].max(0)+r).astype(int),T)
        from scipy.spatial import cKDTree
        yy,xx=np.mgrid[s.y0:s.y1,s.x0:s.x1]; d,i=cKDTree(q[:,:2]).query(np.stack([xx,yy],-1).reshape(-1,2)); s.d=d.reshape(xx.shape); i=i.reshape(xx.shape); s.r=q[i,2]; s.t=u[i]; s.f=u[i]/u[-1]
        s.sl=(slice(s.y0,s.y1),slice(s.x0,s.x1)); s.fin=(i==0)|(i==len(q)-1)

def droit(F,X,niveau):
    """même découpe, sans lissage"""
    f=F; Y=X
    for _ in range(niveau):
        E,_i,_c=aretes(f); _,g=boucle(f,len(Y)); Y=np.concatenate([Y,(Y[E[:,0]]+Y[E[:,1]])/2]); f=g
    return Y
