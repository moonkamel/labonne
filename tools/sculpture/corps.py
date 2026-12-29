# corps.py <modèle.mdl> <sortie.npz> <pièces> <niveau> <triangles> [triangles2 …] : arrondit, sculpte et allège les pièces souples (mains, corps)
import sys,os,numpy as np,time; sys.path.insert(0,'.')
from outils import *; from lire import lire; from peaux import QUI; from scipy.spatial import cKDTree
import bpy
J=os.environ['NSR_JEU']; SOUPLE=int(os.environ.get('SOUPLE','0')); RETRAIT=float(os.environ.get('RETRAIT','.25')); BOMBE=float(os.environ.get('BOMBE','.5')); MINCE=float(os.environ.get('MINCE','0')); RENTRE=float(os.environ.get('RENTRE','.75'))
def aretes_(F):
    e=np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1); u,i,c=np.unique(e,axis=0,return_inverse=True,return_counts=True); return u,i.ravel().reshape(3,-1).T,c
def decoupe(F,n):
    E,fe,c=aretes_(F); A,B,C=F.T; p,r,q=(n+fe).T; return n+len(E),np.concatenate([np.stack(t,1) for t in((A,p,q),(B,r,p),(C,q,r),(p,r,q))])
def courbe(X,F,N,B,qui,g):
    """facette courbe (triangle PN) : passe par les points d'origine et suit leurs normales, sans déplacer la peinture"""
    p=X[F]; court=np.median(np.linalg.norm(p-np.roll(p,1,1),axis=2)) # une longue arête ne bombe pas plus qu'une arête ordinaire
    def e(i,j): h=((p[:,j]-p[:,i])*N[:,i]).sum(1); x=np.maximum(BOMBE*np.minimum(np.linalg.norm(p[:,j]-p[:,i],axis=1),court),1e-6); return (2*p[:,i]+p[:,j]-(g*x*np.tanh(h/x))[:,None]*N[:,i])/3
    b=[e(0,1),e(1,0),e(1,2),e(2,1),e(2,0),e(0,2)]; E_=sum(b)/6; V=p.mean(1); c=E_+(E_-V)/2; u,v,w=B[...,0:1],B[...,1:2],B[...,2:3]; b=[x[qui][:,None] for x in b]; P=[p[qui,i][:,None] for i in range(3)]
    return P[0]*u**3+P[1]*v**3+P[2]*w**3+3*(b[0]*u*u*v+b[1]*u*v*v+b[2]*v*v*w+b[3]*v*w*w+b[4]*w*w*u+b[5]*w*u*u)+6*c[qui][:,None]*u*v*w
def coins(U):
    a,b,c=U[:,0],U[:,1],U[:,2]; p,r,s=(a+b)/2,(b+c)/2,(c+a)/2; return np.concatenate([np.stack(t,1) for t in((a,p,s),(b,r,p),(c,s,r),(p,r,s))])
def lit_h(H,u):
    T=H.shape[0]; return map_coordinates(H,[np.clip(u[...,1]*T-.5,0,T-1).ravel(),np.clip(u[...,0]*T-.5,0,T-1).ravel()],order=1).reshape(u.shape[:-1])
def alleger(P,F,UV,n):
    bpy.ops.wm.read_factory_settings(use_empty=True); me=bpy.data.meshes.new('m'); me.vertices.add(len(P)); me.vertices.foreach_set('co',P.astype('f').ravel()); me.loops.add(len(F)*3); me.loops.foreach_set('vertex_index',F.astype('i').ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start',np.arange(0,len(F)*3,3,dtype='i')); me.update(calc_edges=True)
    u=me.uv_layers.new(); u.data.foreach_set('uv',UV.astype('f').ravel()); o=bpy.data.objects.new('m',me); bpy.context.scene.collection.objects.link(o); q=o.modifiers.new('d','DECIMATE'); q.ratio=min(1,n/len(F)); q.use_collapse_triangulate=True; r=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    p=np.empty(len(r.vertices)*3,'f'); r.vertices.foreach_get('co',p); f=np.empty(len(r.loops),'i'); r.loops.foreach_get('vertex_index',f); v=np.empty(len(r.loops)*2,'f'); r.uv_layers[0].data.foreach_get('uv',v); assert len(f)==3*len(r.polygons); return p.reshape(-1,3).astype(float),f.reshape(-1,3),v.reshape(-1,3,2)
def ouvre(f):
    m=lire(f); m['fichier']=f; return m
def refait(m,piece,niv,cibles,rel=1.):
    t0=time.time(); k=m['mesh']==piece; F0=m['tri'][k][:,::-1]; UV=m['uv'][k][:,::-1]; tn=m['tn'][k][:,::-1]; os_=m['os']
    vv,iv=np.unique(F0,return_inverse=True); cle=np.c_[np.round(m['P'][vv]*50),os_[vv]]; _,ia,ib=np.unique(cle,axis=0,return_index=True,return_inverse=True); X=m['P'][vv][ia]; B=os_[vv][ia]; F=ib.ravel()[iv.ravel()].reshape(-1,3)
    ok=(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,2]!=F[:,0]); F,UV,tn=F[ok],UV[ok],tn[ok]; _,u=np.unique(np.sort(F,1),axis=0,return_index=True); u=np.sort(u); perdu=len(F)-len(u); F,UV,tn=F[u],UV[u],tn[u]; n=len(X)
    # plis : là où l'original coupe l'ombrage, ou angle de plus de 75 degrés
    E,fe,c=aretes_(F); Nc=m['N'][tn]; Nc=Nc/np.maximum(np.linalg.norm(Nc,axis=2,keepdims=True),1e-9); nf=np.cross(X[F[:,1]]-X[F[:,0]],X[F[:,2]]-X[F[:,0]]); nf/=np.maximum(np.linalg.norm(nf,axis=1),1e-9)[:,None]; viv=[]
    d={}
    for f in range(len(F)):
        for j in range(3): d.setdefault(fe[f,j],[]).append((f,j))
    for e,l in d.items():
        if len(l)==2:
            (f,j),(g,h)=l; q={F[g,z]:Nc[g,z] for z in(h,(h+1)%3)}; coupe=min(Nc[f,z]@q.get(F[f,z],Nc[f,z]) for z in(j,(j+1)%3))
            if nf[f]@nf[g]<np.cos(np.radians(75)) or coupe<.75: viv.append(E[e,0]*n+E[e,1])
    f=F; uv=UV; k_=n; B_=np.broadcast_to(np.eye(3),(len(F),3,3)).copy(); qui0=np.arange(len(F)); Ns=Nc
    for l in range(niv): k_,f=decoupe(f,k_); uv=coins(uv); B_=coins(B_); qui0=np.tile(qui0,4)
    util=np.bincount(f.ravel(),minlength=k_); som=lambda v:np.stack([np.bincount(f.ravel(),v.reshape(-1,v.shape[-1])[:,j],k_) for j in range(v.shape[-1])],1)/np.maximum(util,1)[:,None]
    Ns=np.nan_to_num(Ns); S=som(courbe(X,F,Ns,B_,qui0,.9)); W1=np.eye(len(m['T']))[B][F]; W=som(np.einsum('nij,njk->nik',B_,W1[qui0])); W[W<.02]=0; W/=np.maximum(W.sum(1,keepdims=True),1e-9)
    droit_=som(np.einsum('nij,njk->nik',B_,X[F][qui0]))
    # les raccords entre facettes s'adoucissent ; plis et bords restent en place
    ee,fe1,c1=aretes_(f); fixe=np.zeros(k_,bool); fixe[ee[c1!=2]]=True; vb=np.zeros(n,bool); vb[[int(v)//n for v in viv]]=True; vb[[int(v)%n for v in viv]]=True; sur=som(((B_>1e-6).sum(2)==2)[...,None].astype(float))[:,0]>.5
    if viv:
        dv={}; [dv.setdefault(x,1) for x in viv]; pl=np.zeros((len(F),3),bool)
        for j in range(3): x=np.sort(F[:,[j,(j+1)%3]],1); pl[:,j]=np.isin(x[:,0]*n+x[:,1],viv)
        on=np.stack([(B_[...,2]<1e-6)&pl[qui0,0][:,None],(B_[...,0]<1e-6)&pl[qui0,1][:,None],(B_[...,1]<1e-6)&pl[qui0,2][:,None]],-1).any(-1); fixe[f[on]]=True
    K=csr_matrix((np.ones(2*len(ee)),(np.r_[ee[:,0],ee[:,1]],np.r_[ee[:,1],ee[:,0]])),shape=(k_,k_)); K=csr_matrix(K.multiply(1/np.maximum(np.asarray(K.sum(1)),1)))
    for _ in range(2*niv*niv//3):
        for la in(.5,-.52): S=np.where(fixe[:,None],S,S+la*(K@S-S))
    # l'arrondi passe à moitié dedans, à moitié dehors : la silhouette garde sa taille
    if SOUPLE:
        for _ in range(SOUPLE): W=.5*W+.5*(K@W)
        W[W<.02]=0; W/=np.maximum(W.sum(1,keepdims=True),1e-9)
    N=normales(S,f); gonfle=((S-droit_)*N).sum(1)[:,None]
    for _ in range(16*4**(niv-2)): gonfle=np.where(fixe[:,None],gonfle,.5*gonfle+.5*(K@gonfle))
    S=S-N*gonfle*RENTRE; N=normales(S,f)
    nom=m['peintures'][m['pieces'][piece]][:-4]; dos=os.path.dirname(os.path.relpath(m['fichier'],J)); base=os.path.basename(m['fichier'])[:-4]; peau=QUI[nom.lower()]('%s/materials/%s/%s/%s.tga'%(J,dos,base,nom)); H=peau.flou(peau.H,.8)*rel
    calme=np.zeros(len(S)) # vers le bout d'une dent, l'épaisseur s'annule : ni relief, ni retrait, ni retour de bord
    if getattr(peau,'ivoire',None) is not None:
        from pointes import pointes,peinture
        q=np.maximum(np.bincount(f.ravel(),minlength=len(S)),1); iv=np.bincount(f.ravel(),lit_h(peau.ivoire,uv).ravel(),len(S))/q; S,_z,calme,info=pointes(S,f,X,F,iv); N=normales(S,f); uv,nb_=peinture(uv,_z[f],peau.email,qui0); print(nom,len(info),'pointes, coins de peinture ramenés',nb_,'(longueur, rayon, déplacement, part)',[tuple(float(y) for y in np.round(x,2)) for x in info])
    hu=lit_h(H,uv); q=np.bincount(f.ravel(),minlength=len(S)); h=np.bincount(f.ravel(),hu.ravel(),len(S))/np.maximum(q,1)
    # un relief ne dépasse pas une part de l'épaisseur du membre ; il s'éteint sur les bords ouverts
    tr=cKDTree(S); ep=np.full(len(S),9.)
    assert np.isfinite(S).all(),(nom,"S")
    for r in((.05,.1) if MINCE else ())+(.2,.4,.8,1.3,2.,3.): z,_=tr.query(S-N*r,distance_upper_bound=r*.7,workers=2); ep=np.minimum(ep,np.where(np.isfinite(z),r,9.))
    lim=np.where(h>0,.30,.22)*ep; h=np.tanh(h/lim)*lim; h-=np.average(h)*0
    # la surface vue de tous côtés doit rester celle de l'original : on rentre la peau de ce qu'il faut
    from silhouette import mesure
    Ng=N.copy()
    for _ in range(6*4**(niv-2)): Ng=K@Ng; Ng/=np.maximum(np.linalg.norm(Ng,axis=1),1e-6)[:,None]
    h-=np.average(h,weights=np.minimum(ep,2)); h*=1-calme
    Ng/=np.maximum(np.linalg.norm(Ng,axis=1),1e-6)[:,None]; frein=np.minimum(1,ep/1.2)*(1-calme); Q0=S+N*h[:,None]; x0,x1=0.,min(.06,RETRAIT); ecart=lambda x:mesure(X,F,Q0-Ng*(x*frein)[:,None],f,450,2)[:,0].mean(); y0,y1=ecart(x0),ecart(x1)
    for _ in range(2):
        x2=float(np.clip(x1-y1*(x1-x0)/((y1-y0) or 1),0,RETRAIT)); x0,y0,x1=x1,y1,x2; y1=ecart(x1)
        if abs(y1)<.3 or x1==x0: break
    Q=Q0-Ng*(x1*frein)[:,None]
    if MINCE: # membranes : les deux faces, découpées autrement, ne doivent pas se croiser
        Nm=normales(droit_,f); ar=cKDTree(np.c_[droit_,Nm]); d_,jj=ar.query(np.c_[droit_,-Nm],workers=2); mi=d_<MINCE*4; tenu=fixe&(d_<.02); tot=np.zeros(len(Q))
        for _ in range(12):
            t=((Q-Q[jj])*Nm).sum(1); a=np.where(mi,np.maximum(MINCE-t,0)/2,0); a=np.maximum(a,.9*(K@a)); a[tenu]=0; a*=1-np.minimum(1,calme*1.5); Q=Q+Nm*a[:,None]; tot+=a
        print('membrane',int(mi.sum()),'points, écart moyen %.3f max %.3f'%(tot[mi].mean() if mi.any() else 0,tot.max()))
    ND=normales(Q,f)
    if calme.any():
        fk=f[calme[f].min(1)>.5]; n0=np.cross(droit_[fk[:,1]]-droit_[fk[:,0]],droit_[fk[:,2]]-droit_[fk[:,0]]); n1=np.cross(Q[fk[:,1]]-Q[fk[:,0]],Q[fk[:,2]]-Q[fk[:,0]]); print(nom,'pointes : facettes retournées %.2f %%'%(100*np.linalg.norm(n0,axis=1)[(n0*n1).sum(1)<0].sum()/np.linalg.norm(n0,axis=1).sum()))
    # bords ouverts : un retour vers l'intérieur donne une épaisseur à la tôle ou au tissu
    e,fe2,c2=aretes_(f); s=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]); bo=(c2==1)[np.concatenate([fe2[:,0],fe2[:,1],fe2[:,2]])]; s=s[bo]; Ub=np.concatenate([uv[:,[0,1]],uv[:,[1,2]],uv[:,[2,0]]])[bo]
    out=[]
    fr=f.ravel(); ur=uv.reshape(-1,2); i1=np.full(len(Q),-1); i2=i1.copy(); i1[fr]=np.arange(len(fr)); i2[fr[::-1]]=np.arange(len(fr))[::-1]; ii=np.r_[i1,i2]; qui=fr[ii]; pu=np.sqrt(np.linalg.norm(np.cross(Q[f[:,1]]-Q[f[:,0]],Q[f[:,2]]-Q[f[:,0]]),axis=1).sum()/max(np.abs((uv[:,1,0]-uv[:,0,0])*(uv[:,2,1]-uv[:,0,1])-(uv[:,1,1]-uv[:,0,1])*(uv[:,2,0]-uv[:,0,0])).sum(),1e-9)); arbre=cKDTree(np.c_[Q[qui],ur[ii]*pu])
    cl=np.round(uv.reshape(-1,2)*8192); _,iz,iu_=np.unique(np.c_[fr,cl],axis=0,return_index=True,return_inverse=True); fu=iu_.ravel().reshape(-1,3); nz=len(iz)
    from scipy.sparse.csgraph import connected_components
    _,lz=connected_components(csr_matrix((np.ones(2*len(fu)),(np.r_[fu[:,0],fu[:,1]],np.r_[fu[:,1],fu[:,2]])),shape=(nz,nz)),directed=False); zone=lz[fu[:,0]]; fc=Q[f].mean(1); fn_=np.cross(Q[f[:,1]]-Q[f[:,0]],Q[f[:,2]]-Q[f[:,0]]); fn_/=np.maximum(np.linalg.norm(fn_,axis=1),1e-9)[:,None]; zface=cKDTree(np.c_[fc,fn_*.25])
    ztree={y:(cKDTree(Q[fr[iz[lz==y]]]),ur[iz[lz==y]]) for y in range(lz.max()+1)}
    for cible in cibles:
        p,g,w=alleger(Q,f,uv,cible); gr=g.ravel(); _,z=arbre.query(np.c_[p[gr],w.reshape(-1,2)*pu],workers=2); zc=z; z=qui[z]
        # chaque triangle garde sa zone de peinture : sinon la couleur d'à côté déborde aux coutures
        gc,gn=p[g].mean(1),np.cross(p[g[:,1]]-p[g[:,0]],p[g[:,2]]-p[g[:,0]]); gn/=np.maximum(np.linalg.norm(gn,axis=1),1e-9)[:,None]; il=zone[zface.query(np.c_[gc,gn*.25],workers=2)[1]]; wv=w.reshape(-1,2).copy(); ic=np.repeat(il,3)
        for y in np.unique(il):
            k=np.flatnonzero(ic==y); t_,iu=ztree[y]; _,j=t_.query(p[gr[k]],workers=2); un=iu[j]; gl=np.abs(wv[k]-un).max(1)>.006; wv[k]=np.where(gl[:,None],un,wv[k])
        w=wv.reshape(-1,3,2); r=np.full(len(p),-1); r[gr[::-1]]=z[::-1]; Np=ND[r]; Wp=W[r]
        # retour des bords
        a=np.sort(np.concatenate([g[:,[0,1]],g[:,[1,2]],g[:,[2,0]]]),1); _,inv,cc=np.unique(a,axis=0,return_inverse=True,return_counts=True); bb=(cc==1)[inv.ravel()]; t=np.concatenate([g[:,[0,1]],g[:,[1,2]],g[:,[2,0]]])[bb]; tu=np.concatenate([w[:,[0,1]],w[:,[1,2]],w[:,[2,0]]])[bb]
        ex=(.55 if nom.lower()=='hands' else .16) if len(t) else 0; nb=len(p); P2=p-Np*ex*(1-np.minimum(1,calme[r]*1.5))[:,None]; g2=np.concatenate([np.stack([t[:,1],t[:,0],t[:,0]+nb],1),np.stack([t[:,1],t[:,0]+nb,t[:,1]+nb],1)]); u2=np.concatenate([np.stack([tu[:,1],tu[:,0],tu[:,0]],1),np.stack([tu[:,1],tu[:,0],tu[:,1]],1)])
        x=np.concatenate([p,P2])
        fn=np.cross(x[g2[:,1]]-x[g2[:,0]],x[g2[:,2]]-x[g2[:,0]]); fn/=np.maximum(np.linalg.norm(fn,axis=1),1e-9)[:,None]
        out.append(dict(P=x,F=np.concatenate([g,g2]),UV=np.concatenate([w,u2]),N=np.concatenate([Np[g],np.repeat(fn[:,None],3,1)]),W=np.concatenate([Wp,Wp]).astype(np.float32),M=np.full(len(g)+len(g2),piece)))
    t1=time.time(); print(nom,piece,n,'pts',len(viv),'plis',perdu,'doublons ->',len(f),'->',[len(o['F']) for o in out],'retrait %.3f surface %+.2f %%'%(x1,y1),'relief',np.percentile(h,[1,50,99]).round(2),round(time.time()-t0,1),'s'); return out
if __name__=='__main__':
    m=ouvre(sys.argv[1]); taille=float(os.environ.get('TAILLE','0')); k_e=taille/(m['P'].max(0)-m['P'].min(0)).max() if taille else 1.; m['P']=m['P']*k_e; niv=int(sys.argv[4]); cibles=[int(x) for x in sys.argv[5:]]; L=[]
    pieces=[i for i,t in enumerate(m['pieces']) if m['peintures'][t].lower().startswith('hands')] if sys.argv[3]=='mains' else [] if sys.argv[3]=='tout' else [int(x) for x in sys.argv[3].split(',')]
    if sys.argv[3]=='tout': pieces=list(range(len(m['pieces'])))
    tot={p:(m['mesh']==p).sum() for p in pieces}; ref=max(tot.values()) # triangles donnés au prorata de la pièce principale
    for p in pieces: L.append(refait(m,p,niv,[int(c*tot[p]/ref) for c in cibles]))
    for l in range(len(cibles)):
        o=np.cumsum([0]+[len(x[l]['P']) for x in L]); np.savez(sys.argv[2] if l==0 else sys.argv[2][:-4]+'_%d.npz'%l,P=np.concatenate([x[l]['P'] for x in L])/k_e,F=np.concatenate([x[l]['F']+o[i] for i,x in enumerate(L)]),UV=np.concatenate([x[l]['UV'] for x in L]),N=np.concatenate([x[l]['N'] for x in L]),W=np.concatenate([x[l]['W'] for x in L]),M=np.concatenate([x[l]['M'] for x in L]))
