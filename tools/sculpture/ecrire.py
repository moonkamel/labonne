# ecrire.py <modèle.mdl> <npz> <dossier> : un fichier <modèle>.<n>.nsm par pièce refaite (n = rang de la pièce dans le modèle)
import sys,os,struct,numpy as np; from lire import lire
m=lire(sys.argv[1]); d=np.load(sys.argv[2]); nom=os.path.basename(sys.argv[1])[:-4]; inv=np.linalg.inv(m['T'])[:,:3].astype('<f4').tobytes()
for t in np.unique(d['M']):
    k=d['M']==t; n=m['pieces'].index(t); P=d['P'][d['F'][k]].reshape(-1,3); U=d['UV'][k].reshape(-1,2); N=d['N'][k].reshape(-1,3); O=np.repeat(d['O'][k],3)
    _,ia,iv=np.unique(np.c_[P.round(4),U.round(5),N.round(2),O],axis=0,return_index=True,return_inverse=True); F=iv.ravel().reshape(-1,3)[:,::-1]
    # ordre des points suivant les triangles : plus rapide à lire
    vu=np.full(len(ia),-1); _,pr=np.unique(F.ravel(),return_index=True); o=np.argsort(pr); vu[o]=np.arange(len(ia)); F=vu[F]; ia=ia[o]
    r=np.zeros(len(ia),np.dtype([('p','<f4',3),('u','<f4',2),('n','<f4',3),('b','u1',4),('w','u1',4)])); r['p']=P[ia];r['u']=U[ia];r['n']=N[ia];r['b'][:,0]=O[ia];r['w'][:,0]=255
    b=struct.pack('<4s5i',b'NSM1',len(m['P']),int((m['mat']==t).sum()),len(m['T']),1,0)+inv+struct.pack('<2i',len(r),F.size)+r.tobytes()+F.astype('<u4').tobytes()
    open('%s/%s.%d.nsm'%(sys.argv[3],nom,n),'wb').write(b); print(nom,n,m['peintures'][t],len(r),'pts',len(F),'tris',len(b)//1024,'Ko')
