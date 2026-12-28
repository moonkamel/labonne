# leger.py : allège la sculpture en trois niveaux et écrit le fichier lu par le jeu
import bpy,sys,numpy as np,struct,time; sys.path.insert(0,'.')
from outils import normales; from lire import lire; from scipy.spatial import cKDTree
import os; JEU=os.environ['NSR_JEU'] # dossier « ns » installé avec les textures refaites; t0=time.time()
c,d,l=[np.load(x) for x in('corps.npz','dents.npz','feuilles.npz')]; m=lire(JEU+'/models/player/alien1/alien1.mdl')
Nh=normales(c['P'],c['F']); fr=c['F'].ravel(); ur=c['UV'].reshape(-1,2); i1=np.full(len(c['P']),-1); i2=i1.copy(); i1[fr]=np.arange(len(fr)); i2[fr[::-1]]=np.arange(len(fr))[::-1]; ii=np.r_[i1,i2]; qui=fr[ii]; arbre=cKDTree(np.c_[c['P'][qui],ur[ii]*50]); Nd=normales(d['P'],d['F'])
def alleger(n):
    bpy.ops.wm.read_factory_settings(use_empty=True); me=bpy.data.meshes.new('m'); P,F=c['P'],c['F']
    me.vertices.add(len(P)); me.vertices.foreach_set('co',P.astype('f').ravel()); me.loops.add(len(F)*3); me.loops.foreach_set('vertex_index',F.astype('i').ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start',np.arange(0,len(F)*3,3,dtype='i')); me.update()
    u=me.uv_layers.new(); u.data.foreach_set('uv',c['UV'].astype('f').ravel()); o=bpy.data.objects.new('m',me); bpy.context.scene.collection.objects.link(o)
    q=o.modifiers.new('d','DECIMATE'); q.ratio=n/len(F); q.use_collapse_triangulate=True; r=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    p=np.empty(len(r.vertices)*3,'f'); r.vertices.foreach_get('co',p); f=np.empty(len(r.loops),'i'); r.loops.foreach_get('vertex_index',f); v=np.empty(len(r.loops)*2,'f'); r.uv_layers[0].data.foreach_get('uv',v); assert len(f)==3*len(r.polygons)
    return p.reshape(-1,3),f.reshape(-1,3),v.reshape(-1,3,2)
out=[]
for n,garde in((int(sys.argv[1]) if len(sys.argv)>1 else 52000,.7),(16000,.3),(5000,0)):
    p,f,uv=alleger(n)
    # un sommet par point et par coordonnée de peinture
    cle=np.concatenate([f.reshape(-1,1),np.round(uv.reshape(-1,2)*32768)],1); _,ia,iv=np.unique(cle,axis=0,return_index=True,return_inverse=True); g=f.reshape(-1)[ia]; ug=uv.reshape(-1,2)[ia]; _,k=arbre.query(np.c_[p[g],ug*50],workers=4); k=qui[k]
    # les deux côtés d'une couture de peinture partagent normale et os
    r=np.full(len(p),-1); r[g[::-1]]=k[::-1]; k=r[g]
    V=[p[g]];NN=[Nh[k]];UU=[uv.reshape(-1,2)[ia]];WW=[c['W'][k]];FF=[iv.ravel().reshape(-1,3)]; nb=len(g)
    if garde:
        i=d['F'].ravel(); V.append(d['P'][i]);NN.append(Nd[i]);UU.append(d['UV'].reshape(-1,2));WW.append(d['W'][i]); cl=np.concatenate([i[:,None],np.round(UU[-1]*32768)],1); _,ia,iv=np.unique(cl,axis=0,return_index=True,return_inverse=True)
        for a in(V,NN,UU,WW): a[-1]=a[-1][ia]
        FF.append(iv.ravel().reshape(-1,3)+nb); nb+=len(ia)
        q=int(len(l['F'])*garde)//2*2; ff=l['F'][:q]; nv=ff.max()+1; u=np.zeros((len(l['P']),2)); u[l['F'].ravel()]=l['UV'].reshape(-1,2); V.append(l['P'][:nv]);NN.append(l['Nv'][:nv]);UU.append(u[:nv]);WW.append(l['W'][:nv]); FF.append(np.concatenate([ff,ff[:,::-1]])+nb); nb+=nv
    V,NN,UU,WW,FF=map(np.concatenate,(V,NN,UU,WW,FF)); o=np.argsort(-WW,1)[:,:4]; w=np.take_along_axis(WW,o,1); w/=w.sum(1,keepdims=True); wi=np.round(w*255).astype(int); wi[:,0]+=255-wi.sum(1)
    out.append((V,NN,UU,o,wi,FF[:,::-1])); print(len(V),'pts',len(FF),'tris',round(time.time()-t0,1),'s')
b=struct.pack('<4s5i',b'NSM1',len(m['P']),len(m['tri']),len(m['T']),len(out),0); inv=np.linalg.inv(m['T'])[:,:3]; b+=inv.astype('<f4').tobytes()
for V,NN,UU,o,w,FF in out:
    r=np.zeros(len(V),np.dtype([('p','<f4',3),('u','<f4',2),('n','<f4',3),('b','u1',4),('w','u1',4)])); r['p']=V;r['u']=UU;r['n']=NN;r['b']=o;r['w']=w; b+=struct.pack('<2i',len(V),FF.size)+r.tobytes()+FF.astype('<u4').tobytes()
open('alien1.nsm','wb').write(b); print(len(b)//1024,'Ko')
