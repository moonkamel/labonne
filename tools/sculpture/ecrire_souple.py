# ecrire_souple.py <modèle.mdl> <dossier> <résultat.pkl | niveau0.npz niveau1.npz …> : fichiers .nsm à quatre os par point
import sys,os,struct,pickle,numpy as np; from lire import lire
m=lire(sys.argv[1]); nom=os.path.basename(sys.argv[1])[:-4]; multi=len(m['pieces'])>1
def bloc(o,k):
    F=o['F'][k]; P=o['P'][F].reshape(-1,3); U=o['UV'][k].reshape(-1,2); N=o['N'][k].reshape(-1,3); v=F.ravel()
    _,ia,iv=np.unique(np.c_[v,U.round(5),N.round(1)],axis=0,return_index=True,return_inverse=True); G=iv.ravel().reshape(-1,3)[:,::-1]; q,pr=np.unique(G.ravel(),return_index=True); od=np.argsort(pr); r=np.empty(len(ia),int); r[od]=np.arange(len(ia)); G=r[G]; ia=ia[od]
    W=o['W'][v[ia]]; W=np.pad(W,((0,0),(0,max(0,4-W.shape[1])))); j=np.argsort(-W,1)[:,:4]; w=np.take_along_axis(W,j,1); w=w/w.sum(1,keepdims=True); wi=np.round(w*255).astype(int); wi[:,0]+=255-wi.sum(1); j=np.where(wi>0,j,0)
    a=np.zeros(len(ia),np.dtype([('p','<f4',3),('u','<f4',2),('n','<f4',3),('b','u1',4),('w','u1',4)])); a['p']=P[ia];a['u']=U[ia];a['n']=N[ia];a['b']=j;a['w']=wi; assert (a['w'].astype(int).sum(1)==255).all() and np.isfinite(P).all() and np.isfinite(N).all() and wi.min()>=0
    return struct.pack('<2i',len(a),G.size)+a.tobytes()+G.astype('<u4').tobytes(),len(G)
def fichier(p,T,L,cible=None):
    t=p if cible is None else cible; b=struct.pack('<4s5i',b'NSM1',m['pts'][t],int((m['mesh']==t).sum()),len(T),len(L),0)+np.linalg.inv(T)[:,:3].astype('<f4').tobytes(); B=[bloc(o,o['M']==p) for o in L]; f='%s/%s%s.nsm'%(sys.argv[2],nom,'.%d'%t if multi else ''); open(f,'wb').write(b+b''.join(x[0] for x in B)); print(os.path.basename(f),[x[1] for x in B],'triangles',(len(b)+sum(len(x[0]) for x in B))//1024,'Ko')
if sys.argv[3].endswith('.pkl'):
    for o in pickle.load(open(sys.argv[3],'rb')): fichier(int(o['M'][0]),o['T'],[o])
else:
    L=[dict(np.load(f)) for f in sys.argv[3:]]; faits=np.unique(L[0]['M'])
    for t in range(len(m['pieces'])): # une variante identique (marine avec ou sans réacteur) reprend la même sculpture
        for p in faits:
            a,b=m['mesh']==t,m['mesh']==p
            if a.sum()==b.sum() and m['pieces'][t]==m['pieces'][p] and np.abs(m['P'][m['tri'][a]]-m['P'][m['tri'][b]]).max()<.01: fichier(p,m['T'],L,t); break
        else: print('piece',t,'sans sculpture')
