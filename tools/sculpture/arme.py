# arme.py : outils communs pour refaire une arme en volume à partir du modèle d'origine et de sa peinture
#   A=Arme(mdl) ; détails peints : A.add(peinture, hauteur, biseau, formes…) en points de peinture 1024 x 1024 (creux < 0 < relief), A.vis(…) ;
#   A.cylindre(pièces, axe) arrondit une pièce à facettes ; A.sauter(pièces) l'enlève ; A.tour(…) ajoute une pièce tournée ; A.finir(npz)
import sys,time,numpy as np,bpy,bmesh; from mathutils import Vector; from mathutils.geometry import delaunay_2d_cdt
from shapely.geometry import Polygon,LineString,Point,box; from shapely import affinity; from shapely.strtree import STRtree; import shapely
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components; from scipy.spatial import cKDTree
from lire import lire
def rond(x,y,r): return Point(x,y).buffer(r,quad_segs=6)
def pave(x0,y0,x1,y1,r=0): return box(x0+r,y0+r,x1-r,y1-r).buffer(r,quad_segs=3) if r else box(x0,y0,x1,y1)
def trait(l,p): return LineString(p).buffer(l/2,quad_segs=2,cap_style='flat')
def poly(*c,r=0): q=Polygon(c); return q.buffer(-r).buffer(r) if r else q
def incline(x0,x1,dx,y,e): return poly((x0,y),(x1,y),(x1+dx,y+e),(x0+dx,y+e))
def ovale(x,y,a,b): return affinity.scale(rond(x,y,1),a,b)
class Arme:
    def __init__(A,mdl,sauf=('hands',)):
        A.t0=time.time(); A.m=m=lire(mdl); A.D={}; A.cyl=[]; A.saut=set(); A.large={}; A.ajouts=[]
        ar=np.array([not m['peintures'][t].lower().startswith(sauf) for t in m['mat']]); A.P=m['P']; A.F=m['tri'][ar][:,::-1]; A.UV=m['uv'][ar][:,::-1]*1024; A.M=m['mesh'][ar]
        # pièces : triangles qui se touchent et suivent le même os
        _,w=np.unique(np.c_[A.P.round(2),m['os']],axis=0,return_inverse=True); A.w=w.ravel(); f=A.w[A.F]; n=A.w.max()+1
        _,c=connected_components(coo_matrix((np.ones(len(f)*2),(np.r_[f[:,0],f[:,1]],np.r_[f[:,1],f[:,2]])),shape=(n,n)),False); c=c[f[:,0]]; d={k:i for i,k in enumerate(dict.fromkeys(c))}; A.c=np.array([d[k] for k in c]); A.dec={}
        # armure lourde : mêmes pièces, parfois numérotées et posées autrement ; on reprend les numéros du modèle de base et on note le déplacement de chacune
        if mdl.endswith('_hv.mdl'):
            B=Arme(mdl[:-7]+'.mdl',sauf); fi=lambda Z,k:(lambda s:(len(s),*Z.UV[s].mean((0,1)).round(0),*np.ptp(Z.P[Z.F[s]].reshape(-1,3),axis=0).round(1)))(np.where(Z.c==k)[0]); fb=[fi(B,k) for k in range(B.c.max()+1)]; neuf=-np.ones(A.c.max()+1,int)
            for k in range(len(neuf)):
                f=fi(A,k); i=min((i for i in range(len(fb)) if i not in neuf and fb[i][0]==f[0]),key=lambda i:np.abs(np.subtract(fb[i],f)).sum()); assert np.abs(np.subtract(fb[i],f)).max()<30,(k,f,fb[i]); neuf[k]=i
            A.c=neuf[A.c]
            for k in range(len(neuf)): A.dec[k]=(A.P[A.F[A.c==k]].reshape(-1,3).mean(0)-B.P[B.F[B.c==k]].reshape(-1,3).mean(0))
    def mat(A,nom): # rang de la pièce peinte avec cette peinture
        return next(i for i,t in enumerate(A.m['pieces']) if A.m['peintures'][t].lower().startswith(nom.lower()))
    ech=1024/1288 # les formes sont relevées sur une planche de 1288 points
    def add(A,t,h,b,*f): A.D.setdefault(t,[]).extend((affinity.scale(q,A.ech,A.ech,origin=(0,0)),h,b) for q in f)
    def vis(A,t,r,*c,h=.035): # tête de vis dans son logement, avec sa fente
        for x,y in c: A.add(t,-h*.85,1.5,rond(x,y,r*1.35)); A.add(t,h,1.5,rond(x,y,r)); A.add(t,-h*.85,1,box(x-r*.75,y-r*.17,x+r*.75,y+r*.17))
    def sauter(A,*k): A.saut|=set(k)
    def biseau(A,l,*k): A.large.update({i:l for i in k})
    def cylindre(A,pieces,axe,centre=None,n=48,rmin=0,rmax=1e9,zone=None,tout=False,bord=False): # axe : vecteur, 'long' ou 'plat' (direction la plus longue ou la plus courte de la pièce) ; tout : surface entièrement tournée ; bord : le tour du couvercle peint reste au bord
        if isinstance(axe,str): X=np.unique(A.P[A.F[np.isin(A.c,pieces)]].reshape(-1,3).round(2),axis=0); axe=np.linalg.svd(X-X.mean(0),full_matrices=False)[2][0 if axe=='long' else 2]
        A.cyl.append((pieces,np.array(axe,float)/np.linalg.norm(axe),centre,n,rmin,rmax,zone,tout,bord))
    def boite(A,*k): X=A.P[A.F[np.isin(A.c,k)]].reshape(-1,3); return X.min(0),X.max(0)
    def os(A,k): return int(np.bincount(A.m['os'][A.F[A.c==k]].ravel()).argmax())
    def _cyl(A,T,axe,centre,n,rmin,rmax,zone,tout,bord): # T : [(points, peinture, matière)] ; coupe suivant des plans passant par l'axe, puis remet les points au rayon
        e1=np.cross(axe,[0,0,1.] if abs(axe[2])<.9 else [1.,0,0]); e1/=np.linalg.norm(e1); e2=np.cross(axe,e1); dedans=[zone is None or bool(zone(t[0].mean(0))) for t in T]; X=np.concatenate([t[0] for t,z in zip(T,dedans) if z]); q=np.c_[X@e1,X@e2]
        if centre is None: q0=np.unique(q.round(3),axis=0); s=np.linalg.lstsq(np.c_[2*q0,np.ones(len(q0))],(q0**2).sum(1),rcond=None)[0]; C=s[:2]
        else: C=np.array([np.dot(centre,e1),np.dot(centre,e2)])
        pol=lambda x:np.c_[x@e1,x@e2]-C; cle=lambda a,b:tuple(sorted((tuple(a.round(2)),tuple(b.round(2))))); bords=set(); rad=[]
        for (x,u,m),z in zip(T,dedans):
            nf=np.cross(x[1]-x[0],x[2]-x[0]); nf/=max(np.linalg.norm(nf),1e-9); p=pol(x); g=pol(x.mean(0)[None])[0]; l=np.linalg.norm(g); pr=np.linalg.norm(p,axis=1); ra=z and l>1e-6 and (tout or abs(np.dot(nf,(g[0]*e1+g[1]*e2)/l))>.35) and pr.min()>rmin and pr.max()<rmax; rad.append(ra)
            if ra: bords|={cle(x[i],x[(i+1)%3]) for i in range(3)}
        R=[]
        for (x,u,m),ra in zip(T,rad):
            bo=[cle(x[i],x[(i+1)%3]) in bords for i in range(3)]
            if not ra and not any(bo): R.append((x,u,m)); continue
            L=[np.eye(3)] # morceaux, en coordonnées barycentriques
            for k in range(n//2):
                a=np.pi*k*2/n+1e-4; h=pol(x)@np.array([-np.sin(a),np.cos(a)])
                if h.min()>-1e-6 or h.max()<1e-6: continue
                N=[]
                for b in L:
                    d=b@h; 
                    if d.min()>-1e-7 or d.max()<1e-7: N.append(b); continue
                    for sg in(1,-1):
                        o=[]
                        for i in range(len(b)):
                            j=(i+1)%len(b); 
                            if sg*d[i]>=0: o.append(b[i])
                            if d[i]*d[j]<0: s=d[i]/(d[i]-d[j]); o.append(b[i]*(1-s)+b[j]*s)
                        if len(o)>2: N.append(np.array(o))
                L=N
            p=pol(x); r=np.linalg.norm(p,axis=1); bo=[cle(x[i],x[(i+1)%3]) in bords for i in range(3)]
            for b in L:
                y=b@x; py=pol(y); ry=np.maximum(np.linalg.norm(py,axis=1),1e-9); rv=b@r; bouge=np.full(len(b),ra)
                if not ra:
                    for i in range(3): bouge|=bo[i]&(b[:,(i+2)%3]<1e-6)
                f=np.where(bouge,rv/ry,1); py2=py*(f-1)[:,None]; y=y+py2[:,:1]*e1+py2[:,1:]*e2; v=b@u if ra or bord else np.linalg.lstsq(np.c_[x,np.ones(3)].T,np.c_[y,np.ones(len(y))].T,rcond=1e-6)[0].T@u # couvercle : la peinture suit le point déplacé, sans déformation
                R+=[(y[[0,i,i+1]],v[[0,i,i+1]],m) for i in range(1,len(b)-1)]
        return R
    def _arrondi(A,T,larg):
        ms=[t[2] for t in T]; bm=bmesh.new(); u=bm.loops.layers.uv.new(); vs={}
        for x,v,m in T:
            L=[vs.setdefault(tuple(y.round(3)),None) or vs.__setitem__(tuple(y.round(3)),bm.verts.new(y)) or vs[tuple(y.round(3))] for y in x]
            if len(set(L))<3 or bm.faces.get(L): continue
            q=bm.faces.new(L); q.material_index=int(m)
            for a in range(3): q.loops[a][u].uv=v[a]
        bmesh.ops.dissolve_limit(bm,angle_limit=.01,use_dissolve_boundaries=False,verts=bm.verts[:],edges=bm.edges[:],delimit={'UV','MATERIAL'})
        bm.normal_update(); E=[e for e in bm.edges if len(e.link_faces)==2 and .45<e.calc_face_angle(0)<2.9]
        if E and larg: bmesh.ops.bevel(bm,geom=E,offset=larg,offset_type='OFFSET',segments=2,profile=.55,affect='EDGES',clamp_overlap=True,loop_slide=True,material=-1)
        bmesh.ops.triangulate(bm,faces=bm.faces[:],quad_method='BEAUTY',ngon_method='BEAUTY'); bm.normal_update(); bm.verts.index_update(); bm.faces.index_update()
        FN=[np.array(q.normal) for q in bm.faces]; S=[q.calc_area() for q in bm.faces]
        for q in bm.faces:
            if S[q.index]<1e-7: continue
            N=[]
            for l in q.loops: # direction de creusement : moyenne pondérée des faces voisines
                s=sum(FN[z.index]*S[z.index] for z in l.vert.link_faces if FN[z.index]@FN[q.index]>.3); N.append(s/max(np.linalg.norm(s),1e-9))
            yield np.array([l.vert.co for l in q.loops]),np.array([l[u].uv for l in q.loops]),np.array(N),(q.material_index if q.material_index in ms else ms[0])
        bm.free()
    def tour(A,prof,centre,uv,mat,os_,n=64,axe=1): # profil [(position sur l'axe, rayon)], uv(i, angle, position, rayon) ; axe : 0 1 2 ou (origine, direction)
        a=np.linspace(0,2*np.pi,n+1); prof=np.array(prof,float); y,r=prof[:,0],prof[:,1]; d=np.diff(prof[:,:2],axis=0); nn=np.c_[-d[:,1],d[:,0]]; nn=nn/np.maximum(np.linalg.norm(nn,axis=1),1e-9)[:,None]
        if np.ndim(axe): O=np.array(centre,float); D=np.array(axe,float)/np.linalg.norm(axe); e1=np.cross(D,[0,0,1.] if abs(D[2])<.9 else [1.,0,0]); e1/=np.linalg.norm(e1); e2=np.cross(D,e1)
        else: D=np.eye(3)[axe]; o=[k for k in range(3) if k!=axe]; O=np.zeros(3); O[o]=centre; e1,e2=np.eye(3)[o[0]],np.eye(3)[o[1]]
        for i in range(len(prof)-1):
            for j in range(n):
                Q=[];U=[];N=[]
                for ii,jj in((i,j),(i+1,j),(i+1,j+1),(i,j+1)): e=np.cos(a[jj])*e1+np.sin(a[jj])*e2; Q.append(O+y[ii]*D+r[ii]*e); N.append(nn[i,0]*D+nn[i,1]*e); U.append(np.array(uv(ii,a[jj],y[ii],r[ii]))*A.ech)
                for t in((0,1,2),(0,2,3)):
                    t=list(t); q=np.array([Q[k] for k in t]); nf=np.cross(q[1]-q[0],q[2]-q[0])
                    if np.linalg.norm(nf)<1e-9: continue
                    if nf@(N[t[0]]+N[t[1]]+N[t[2]])<0: t=t[::-1]; q=q[::-1]
                    A.ajouts.append((q,np.array([U[k] for k in t]),np.array([N[k] for k in t]),mat,os_))
    def finir(A,sortie_npz,larg=.05):
        m=A.m; S=[]
        for q in range(A.c.max()+1):
            if q in A.saut: continue
            sel=np.where(A.c==q)[0]; X=A.P[A.F[sel]].reshape(-1,3); T=[(A.P[A.F[j]],A.UV[j],A.M[j]) for j in sel]; bs=m['os'][A.F[sel]].ravel(); ob=np.unique(bs); ar=cKDTree(X) if len(ob)>1 else None
            for p,ax,ce,n,r0,r1,zo,to,bo in A.cyl:
                v=A.dec.get(q,np.zeros(3))
                if q in p: T=A._cyl(T,ax,None if ce is None else np.array(ce)+v,n,r0,r1,zo and (lambda c,zo=zo,v=v:zo(c-v)),to,bo)
            ep=np.sort(np.ptp(X,axis=0)); l=A.large.get(q,larg if ep[0]>.5 else min(larg*.5,ep[0]*.12+.003))
            for r in A._arrondi(T,l): S.append((*r,ob[0] if ar is None else bs[ar.query(r[0])[1]]))
        S+=A.ajouts; cont={}
        for t in A.D:
            L=[]
            for q,h,b in A.D[t]:
                for z in getattr(q,'geoms',[q]): L.append(z.exterior); L+=list(z.interiors)
                i=q.buffer(-b,join_style='mitre')
                for g in ([] if i.is_empty else getattr(i,'geoms',[i])): L.append(g.exterior); L+=list(g.interiors)
            cont[t]=(STRtree(L),L,STRtree([q for q,_,_ in A.D[t]]))
        def hauteur(t,X):
            h=np.zeros(len(X)); pts=shapely.points(X)
            for k in np.unique(cont[t][2].query(box(*X.min(0),*X.max(0)))): q,d,b=A.D[t][k]; h+=d*np.clip(shapely.distance(pts,q.boundary)*shapely.contains(q,pts)/b,0,1)
            return h
        # découpe : chaque triangle est redécoupé le long des contours, puis chaque point est posé à sa hauteur
        RP,RU,RM,RO=[],[],[],[]
        for X,U,N,t,o in S:
            a=(U[1]-U[0])[0]*(U[2]-U[0])[1]-(U[1]-U[0])[1]*(U[2]-U[0])[0]; tri=[(0,1,2)]; Q=U; Y=X; o=np.broadcast_to(o,3)
            if abs(a)>.5 and t in cont:
                T=Polygon(U); arb,L,_=cont[t]; seg=[]; T2=T.buffer(.4,join_style='mitre',mitre_limit=3)
                for k in arb.query(T):
                    r=L[k].intersection(T2)
                    for g in getattr(r,'geoms',[r]):
                        if g.geom_type=='LineString' and g.length>1e-3: y=np.array(g.coords); seg+=[(y[i],y[i+1]) for i in range(len(y)-1)]
                if seg:
                    pts=[Vector(x) for x in U]; ed=[]
                    for p,q in seg: ed.append((len(pts),len(pts)+1)); pts+=[Vector(p),Vector(q)]
                    vv,_,ff,*_=delaunay_2d_cdt(pts,ed,[[0,1,2] if a>0 else [2,1,0]],1,1e-3); Q=np.array([(x.x,x.y) for x in vv]); tri=[tuple(x) if a>0 else tuple(x)[::-1] for x in ff]
                b=np.clip(np.c_[Q,np.ones(len(Q))]@np.linalg.inv(np.c_[U,np.ones(3)]),0,1); b/=b.sum(1)[:,None]; n=b@N; n/=np.maximum(np.linalg.norm(n,axis=1),1e-9)[:,None]; Y=b@X+n*hauteur(t,Q)[:,None]; oq=o[b.argmax(1)]
            else: oq=o
            for f in tri: f=list(f); RP.append(Y[f]);RU.append(Q[f]);RM.append(t);RO.append(oq[f])
        RP,RU,RM,RO=map(np.array,(RP,RU,RM,RO)); nf=np.cross(RP[:,1]-RP[:,0],RP[:,2]-RP[:,0]); ok=np.linalg.norm(nf,axis=1)>1e-8; RP,RU,RM,RO,nf=RP[ok],RU[ok],RM[ok],RO[ok],nf[ok]
        # normales : lisses sous 38 degrés, pondérées par la surface (les grandes faces restent planes)
        AR=np.linalg.norm(nf,axis=1); nu=nf/AR[:,None]; _,iv=np.unique(np.c_[RP.reshape(-1,3).round(3),RO.ravel()],axis=0,return_inverse=True); iv=iv.ravel(); order=np.argsort(iv,kind='stable'); dep=np.searchsorted(iv[order],np.arange(iv.max()+2)); NC=np.empty((len(RP)*3,3))
        for i in range(iv.max()+1):
            s=order[dep[i]:dep[i+1]]; q=s//3; v=(nu[q]@nu[q].T>.788)@(nu[q]*AR[q,None]); NC[s]=v/np.maximum(np.linalg.norm(v,axis=1),1e-12)[:,None]
        np.savez(sortie_npz,P=RP.reshape(-1,3),F=np.arange(len(RP)*3).reshape(-1,3),UV=RU/1024,N=NC.reshape(-1,3,3),M=RM,O=RO); print(sortie_npz,{int(t):int((RM==t).sum()) for t in np.unique(RM)},len(RM),'triangles',round(time.time()-A.t0,1),'s')
