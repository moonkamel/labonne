# pointes.py : dents, griffes et cornes ; une pyramide à trois, quatre ou cinq pans devient une pointe à section ovale, le long du même axe
import numpy as np; from scipy.sparse import csr_matrix; from scipy.sparse.csgraph import dijkstra; from scipy.ndimage import gaussian_filter1d as lis; from scipy.spatial import cKDTree
from outils import aretes,normales,pas
def sommets(X,F,iv,seuil=112):
    """points d'origine où les facettes se referment en pointe, sur de l'ivoire"""
    p=X[F]; a=np.zeros(len(X))
    for j in range(3):
        u=p[:,(j+1)%3]-p[:,j]; v=p[:,(j+2)%3]-p[:,j]; a+=np.bincount(F[:,j],np.degrees(np.arccos(np.clip((u*v).sum(1)/np.maximum(np.linalg.norm(u,axis=1)*np.linalg.norm(v,axis=1),1e-9),-1,1))),len(X))
    E,_,c=aretes(F); bord=np.zeros(len(X),bool); bord[E[c==1]]=True; v1=np.maximum(np.bincount(F.ravel(),iv[:len(X)][np.roll(F,1,1)].ravel(),len(X)),0)/np.maximum(np.bincount(F.ravel(),minlength=len(X)),1); k=np.flatnonzero((a>1)&(a<np.where(bord,75,seuil))); return k[np.maximum(iv[k],v1[k])>.38]
def base(d):
    a=np.where(np.abs(d[:,2:3])<.9,[[0,0,1.]],[[1.,0,0]]); a=a[:1].repeat(len(d),0); u=np.cross(d,a); u/=np.maximum(np.linalg.norm(u,axis=1),1e-9)[:,None]; return u,np.cross(d,u)
def pointes(S,f,X,F,iv,M=26):
    T=sommets(X,F,iv); S=S.copy(); nS=len(S); iv=iv.copy(); e0=np.full(len(X),1e9); [np.minimum.at(e0,F[:,j],np.linalg.norm(X[F[:,j]]-X[F[:,(j+1)%3]],axis=1)) or np.minimum.at(e0,F[:,(j+1)%3],np.linalg.norm(X[F[:,j]]-X[F[:,(j+1)%3]],axis=1)) for j in range(3)]
    for t in T: k=np.linalg.norm(S-S[t],axis=1)<.45*e0[t]; iv[k]=1 # le bout, souvent peint plus sombre, fait partie de la pointe
    E,_,_=aretes(f); iw=iv.copy()
    for _ in range(9): y=iw.copy(); np.maximum.at(iw,E[:,0],y[E[:,1]]); np.maximum.at(iw,E[:,1],y[E[:,0]]) # les bords, peints plus sombres, suivent leur dent
    k=(iw[E]>.30).all(1); E=E[k]; l=np.linalg.norm(S[E[:,0]]-S[E[:,1]],axis=1)+1e-6; g=csr_matrix((l,(E[:,0],E[:,1])),shape=(nS,nS)); Z=np.zeros(nS); calme=np.zeros(nS); info=[]
    if not len(T): return S,Z,calme,info
    D=dijkstra(g,directed=False,indices=T); D=D.reshape(len(T),-1); pres=np.argmin(D,0); a=S[f]; ar=np.bincount(f.ravel(),np.repeat(np.linalg.norm(np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]),axis=1),3),nS)+1e-9
    for q,t in enumerate(T):
        v=np.flatnonzero(np.isfinite(D[q])&(pres==q)); 
        if len(v)<60: continue
        P=S[v]; w=ar[v]; s=D[q][v]; L=np.quantile(s,.985)
        if L<1e-6: continue
        s0=s.copy()
        for tour in range(4):
            x=np.linspace(0,L,M); sg=L/M*1.5; C=np.array([np.average(P,axis=0,weights=w*np.exp(-((s-y)/sg)**2)+1e-30) for y in x]); C[0]=S[t]; C=lis(C,1.6,axis=0,mode='nearest'); C[0]=S[t]
            d=np.gradient(C,axis=0); d=lis(d,1.5,axis=0,mode='nearest'); d/=np.maximum(np.linalg.norm(d,axis=1),1e-9)[:,None]; u,b=base(d)
            # centre du cercle le plus proche : juste même quand la pointe est ouverte derrière
            if tour:
                for j in range(3,M):
                    r=P-C[j]; W=np.sqrt(w*np.exp(-((s-x[j])/sg)**2)); y_,z_=(r*u[j]).sum(1),(r*b[j]).sum(1); R0=np.sqrt(np.average(y_**2+z_**2,weights=W**2)); A=np.c_[2*y_,2*z_,np.ones(len(P))]*W[:,None]; A=np.r_[A,np.diag([1,1,0])*np.sqrt((W**2).sum())*R0*.5]; m=np.linalg.lstsq(A,np.r_[(y_**2+z_**2)*W,0,0,0],rcond=None)[0]; e=m[:2]*min(1,.8*R0/max(np.hypot(*m[:2]),1e-9)); C[j]=C[j]+u[j]*e[0]+b[j]*e[1]
                C=lis(C,1.4,axis=0,mode='nearest'); C[0]=S[t]
            fin=np.linspace(0,M-1,400); Cf=np.stack([np.interp(fin,np.arange(M),C[:,i]) for i in range(3)],1); lo=np.r_[0,np.cumsum(np.linalg.norm(np.diff(Cf,axis=0),axis=1))]
            # chaque point garde à peu près son rang : une corne très courbe ne se replie pas
            lim=np.interp(s0/L,np.linspace(0,1,400),lo); near=cKDTree(np.c_[Cf,lo*.6]).query(np.c_[P,lim*.6])[1]; s=lo[near]; L=lo[-1]; s0=lim if tour==0 else s0*L/max(s0.max(),1e-9)
        x=np.linspace(0,L,M); sg=L/M*1.5; xf=np.interp(np.arange(M),fin,lo); d=np.gradient(C,axis=0); d=lis(d,1.5,axis=0,mode='nearest'); d/=np.maximum(np.linalg.norm(d,axis=1),1e-9)[:,None]; I=lambda G:np.stack([np.interp(s,xf,G[:,i]) for i in range(G.shape[1])],1)
        c,dd=I(C),I(d); dd/=np.maximum(np.linalg.norm(dd,axis=1),1e-9)[:,None]; r=P-c; ax=(r*dd).sum(1)[:,None]*dd; r=r-ax; u,b=base(dd); y_,z_=(r*u).sum(1),(r*b).sum(1); R=np.hypot(y_,z_); th=np.arctan2(z_,y_)
        H=np.zeros((M,5))
        for j in range(M):
            W=np.sqrt(w*np.exp(-((s-xf[j])/sg)**2)); tot=(W**2).sum()
            if tot<1e-20: H[j]=H[j-1]; continue
            A=np.c_[np.ones(len(P)),np.cos(th),np.sin(th),np.cos(2*th),np.sin(2*th),(s-xf[j])/sg]*W[:,None]; A=np.r_[A,np.diag([0,.25,.25,.2,.2,.05])*np.sqrt(tot)]; H[j]=np.linalg.lstsq(A,np.r_[R*W,np.zeros(6)],rcond=None)[0][:5]
        H=lis(H,1.,axis=0,mode='nearest'); H[0]=0; h=I(H); R2=h[:,0]+h[:,1]*np.cos(th)+h[:,2]*np.sin(th)+h[:,3]*np.cos(2*th)+h[:,4]*np.sin(2*th); R2=np.maximum(R2,.25*np.abs(h[:,0]))
        j_=np.clip((s/L*24).astype(int),0,24); mo=lis(np.bincount(j_,w*iv[v],25)/np.maximum(np.bincount(j_,w,25),1e-12),1.); p=pas(-s/L,-1.,-.80)*pas(np.interp(s/L*24,np.arange(25)+.5,mo),.25,.50); # par tranche : un bord peint plus sombre ne se déchire pas
        n2=r/np.maximum(R,1e-9)[:,None]; dep=(n2*R2[:,None]-r)*p[:,None]; lim=.25*np.abs(h[:,0])+1e-6; dn=np.linalg.norm(dep,axis=1)+1e-12; dep*=(np.tanh(dn/lim)*lim/dn)[:,None] # une dent mince ou ouverte derrière garde sa forme
        fv=f[np.isin(f,v).all(1)]; n0=np.cross(S[fv[:,1]]-S[fv[:,0]],S[fv[:,2]]-S[fv[:,0]]); a0=np.linalg.norm(n0,axis=1)
        for part in (1.,.8,.6,.45,.3,.2,.1,0.): # feuille presque plate : l'arrondi se réduit tant qu'un côté traverse l'autre
            Y=S.copy(); Y[v]=P+dep*part; n1=np.cross(Y[fv[:,1]]-Y[fv[:,0]],Y[fv[:,2]]-Y[fv[:,0]]); tourne=a0[(n0*n1).sum(1)<.3*a0*np.linalg.norm(n1,axis=1)].sum()/max(a0.sum(),1e-9)
            if tourne<.01: break
        S=Y; Z[v]=np.maximum(Z[v],p*pas(-s/L,-.85,-.65)); calme[v]=np.maximum(calme[v],p*(1-.2*pas(s/L,.2,.6))); info.append((L,H[M//2,0],part*np.linalg.norm(dep,axis=1).max(),part))
    return S,Z,calme,info
def peinture(uv,ou,masque,face):
    """la peinture d'à côté débordait sur le bout des pointes : sur une facette d'ivoire, chaque coin revient au point d'ivoire le plus proche ; une facette peinte sombre dans l'original le reste"""
    from scipy.ndimage import distance_transform_edt as edt
    n=masque.shape[0]; d,(iy,ix)=edt(masque<.6,return_indices=True); x=np.clip((uv[...,0]*n).astype(int),0,n-1); y=np.clip((uv[...,1]*n).astype(int),0,n-1); mal=d[y,x]>0; q=np.bincount(face,minlength=face.max()+1); claire=np.bincount(face,(~mal).mean(1),len(q))/np.maximum(q,1)>.5
    k=mal&(ou>.4)&claire[face][:,None]&(d[y,x]<n*.12); u=uv.copy(); u[k]=np.stack([(ix[y,x]+.5)/n,(iy[y,x]+.5)/n],-1)[k]; return u,int(k.sum())
