# mains.py ref <dossier> : sculpte les mains ouvertes (nue et armure lourde) ; mains.py <arme> <dossier> : les pose sur les os d'une arme
import os,sys,numpy as np
os.environ.setdefault('RETRAIT','.06'); os.environ.setdefault('SOUPLE','60'); os.environ.setdefault('BOMBE','.4')
from corps import *; from scipy.sparse.csgraph import connected_components
MD=J+'/models/v_%s.mdl'; NT=int(os.environ.get('NT','24000'))
def deux(m,p):
    """les deux mains d'une pièce : points (dans l'ordre du fichier) et faces"""
    F=m['tri'][m['mesh']==p]; v,i=np.unique(F,return_inverse=True); G=i.reshape(-1,3); _,l=connected_components(csr_matrix((np.ones(len(G)*2),(np.r_[G[:,0],G[:,1]],np.r_[G[:,1],G[:,2]])),shape=(len(v),)*2),directed=False)
    # un morceau isolé rejoint la main la plus grosse qui partage ses os
    n=np.bincount(l); g=np.argsort(-n)[:2] if len(n)>1 and np.sort(n)[-2]>150 else np.argsort(-n)[:1]; B=m['os'][v]
    for c in range(len(n)):
        if c not in g: l[l==c]=max(g,key=lambda h:np.isin(B[l==c],B[l==h]).mean())
    return [v[l==h] for h in sorted(g,key=lambda h:np.flatnonzero(l==h)[0])]
def ordre(r,pr,u,m,pm,v):
    """range les points v comme les points u : mêmes triangles de peinture, ordre des fichiers différent"""
    x,y=[(z['tri'][k],z['uv'][k]) for z,k in((r,(r['mesh']==pr)&np.isin(r['tri'],u).all(1)),(m,(m['mesh']==pm)&np.isin(m['tri'],v).all(1)))]
    Y=np.concatenate([np.roll(y[1],-q,1).reshape(-1,6) for q in range(3)]); T=np.concatenate([np.roll(y[0],-q,1) for q in range(3)]); d,i=cKDTree(Y).query(x[1].reshape(-1,6)); V=np.zeros((len(u),len(v)))
    ok=d<.02; np.add.at(V,(np.searchsorted(u,x[0][ok]).ravel(),np.searchsorted(v,T[i[ok]]).ravel()),1); return v[V.argmax(1)],V.max(1)>0
def pieces(m,noms): return [i for i,t in enumerate(m['pieces']) if m['peintures'][t].lower() in noms]
def soigne(m):
    """un ou deux points égarés sur l'os voisin : rendus à l'os principal de la main"""
    for p in pieces(m,('hands.bmp','hands_heavy1.bmp')):
        for v in deux(m,p):
            n=np.bincount(m['os'][v]); 
            for z in np.flatnonzero((n>0)&(n<3)): m['os'][v[m['os'][v]==z]]=n.argmax()
    return m
def loc(m,T,v): return np.einsum('nij,nj->ni',np.linalg.inv(T)[m['os'][v]],np.c_[m['P'][v],np.ones(len(v))])[:,:3]
if __name__=='__main__':
    qui,D=sys.argv[1:3]
    if qui=='ref':
        for lourd_ in(0,1):
            m=soigne(ouvre(MD%('mg_hv' if lourd_ else 'mg'))); T=lire(MD%'mg_hv')['T']; R=T@np.linalg.inv(m['T']); a=m['os'][m['tri']]; N=m['N'][m['tn']]; m['N']=np.einsum('fkij,fkj->fki',R[a][...,:3,:3],N).reshape(-1,3); m['tn']=np.arange(len(m['N'])).reshape(-1,3)
            m['P']=np.einsum('nij,nj->ni',R[m['os']],np.c_[m['P'],np.ones(len(m['P']))])[:,:3]; m['T']=T; p=pieces(m,('hands.bmp','hands_heavy1.bmp'))[0]
            o=refait(m,p,4,[NT])[0]; h=deux(m,p); cen=[m['P'][v].mean(0) for v in h]; os_=[np.unique(m['os'][v]) for v in h]; w=np.stack([o['W'][:,b].sum(1) for b in os_],1); np.savez(D+'/main%d.npz'%lourd_,**o,cote=w.argmax(1))
    else:
        m=soigne(ouvre(MD%qui)); lo='_hv' in qui; r=soigne(ouvre(MD%('mg_hv' if lo else 'mg'))); T0=lire(MD%'mg_hv')['T']; d=np.load(D+'/main%d.npz'%lo); hr=deux(r,pieces(r,('hands.bmp','hands_heavy1.bmp'))[0]); G=[]
        # pose de repos ouverte de l'arme, os par os
        Tn=m['T'].copy()
        for p in pieces(m,('hands.bmp','hands_heavy1.bmp')):
            if qui=='gg_hv' and (m['mesh']==p).sum()<380: o=refait(m,p,4,[NT//2])[0]; o['T']=m['T']; G.append(o); continue # main sans manchette, déjà ouverte dans son fichier
            P=np.zeros_like(d['P']); Rn=np.broadcast_to(np.eye(3),(len(P),3,3)).copy(); W=np.zeros((len(P),len(m['T'])),np.float32); fait=np.zeros(len(P),bool); err=[]
            for v in deux(m,p):
                # quelle main de référence ? celle dont les groupes d'os se superposent le mieux
                best=None
                v0=v; vus={}; pr=pieces(r,('hands.bmp','hands_heavy1.bmp'))[0]
                for c,u in enumerate(hr):
                    if abs(len(u)-len(v0))>30: continue
                    v,vu=ordre(r,pr,u,m,p,v0)
                    if vu.mean()<.7: continue
                    vus[c]=vu; a,b=loc(r,r['T'],u),loc(m,m['T'],v); M={}; e=0
                    for z in np.unique(r['os'][u]):
                        k=(r['os'][u]==z)&vu
                        if not k.any(): e=9e9; break # os sans point commun : ce n'est pas cette main
                        y=np.bincount(m['os'][v][k]).argmax(); k&=m['os'][v]==y; A,Bb=a[k],b[k]; g_=np.ones(len(A),bool); q=np.eye(3)
                        for _ in range(4): # accord rigide, sans les quelques points mal appariés
                            ca,cb=A[g_].mean(0),Bb[g_].mean(0)
                            if g_.sum()>2: U,s_,V=np.linalg.svd((A[g_]-ca).T@(Bb[g_]-cb)); q=V.T@np.diag([1,1,np.sign(np.linalg.det(V.T@U.T))])@U.T
                            res=np.linalg.norm((A-ca)@q.T+cb-Bb,axis=1); g_=res<=max(np.median(res)*2.5,.03)
                        X=np.eye(4); X[:3,:3]=q; X[:3,3]=cb-q@ca; M[z]=(y,X); e=max(e,np.median(res))
                    if best is None or e<best[0]: best=(e,c,M)
                e,c,M=best; vu=vus[c]; u=hr[c]; err.append((round(float(e),3),c,int((~vu).sum()))); k=d['cote']==c; q=d['P'][k]; L=sorted(M); ys=[M[z][0] for z in L]; h=np.c_[q,np.ones(len(q))]
                if len(set(ys))==len(ys): # mêmes articulations : pose ouverte
                    for z in L: Tn[M[z][0]]=T0[z]@np.linalg.inv(M[z][1])
                    P[k]=q
                    for z in L: W[k,M[z][0]]+=d['W'][k][:,z]
                else:                     # main figée dans le fichier d'origine : la pose est appliquée aux points
                    s=0; R=0
                    for z in L: y,X=M[z]; Q_=m['T'][y]@X@np.linalg.inv(T0[z]); s=s+d['W'][k][:,z:z+1]*(h@Q_.T)[:,:3]; R=R+d['W'][k][:,z][:,None,None]*Q_[:3,:3]; W[k,y]+=d['W'][k][:,z]
                    P[k]=s; Rn[k]=R
                fait|=k
            g=fait[d['F']].all(1); x=np.full(len(P),-1); x[fait]=np.arange(fait.sum())
            # normales suivant la même pose que les points
            Nn=np.einsum('fkij,fkj->fki',Rn[d['F'][g]],d['N'][g]); G.append(dict(P=P[fait],F=x[d['F'][g]],UV=d['UV'][g],N=Nn,W=W[fait],M=np.full(g.sum(),p),T=Tn.copy())); print(qui,p,'mains',len(err),'ecart de pose',err,'triangles',g.sum(),'dont figees %d'%(np.abs(Rn-np.eye(3)).max((1,2))>.01).any())
        for p in pieces(m,('hands_arm.bmp','hands_heavy2.bmp')): o=refait(m,p,4 if (m['mesh']==p).sum()<150 else 3,[int(NT/778*(m['mesh']==p).sum())])[0]; o['T']=m['T']; G.append(o)
        # tout exprimé dans la pose de repos d'origine de l'arme, pour vérifier ; le fichier du jeu garde la pose ouverte
        for o in G:
            T1=o['T']; A=np.einsum('nb,bij->nij',o['W'],m['T']@np.linalg.inv(T1)); o['P0']=np.einsum('nij,nj->ni',A,np.c_[o['P'],np.ones(len(o['P']))])[:,:3]; n=np.einsum('fkij,fkj->fki',A[o['F']][...,:3,:3],o['N']); o['N0']=n/np.maximum(np.linalg.norm(n,axis=2,keepdims=True),1e-9)
        import pickle; pickle.dump(G,open(D+'/m_%s.pkl'%qui,'wb')); o=np.cumsum([0]+[len(x['P']) for x in G]); np.savez(D+'/m_%s.npz'%qui,P=np.concatenate([x['P0'] for x in G]),F=np.concatenate([x['F']+o[i] for i,x in enumerate(G)]),UV=np.concatenate([x['UV'] for x in G]),N=np.concatenate([x['N0'] for x in G]),W=np.concatenate([x['W'] for x in G]),M=np.concatenate([x['M'] for x in G]))
