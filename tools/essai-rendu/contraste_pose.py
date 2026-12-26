# contraste_pose.py <original> <remaster> … : un modèle posé dans une vue, écart avec ce qui l'entoure. La 1re pose de la liste est la vue vide.
import sys,numpy as np; from scipy import ndimage as nd
def raw(p,i):
    d=open(f'mes/{p}-{i}.raw','rb').read(); w,h=np.frombuffer(d,'<i4',2); n=w*h
    f=lambda k:np.frombuffer(d,'u1',n*3,8+n*3*k).reshape(h,w,3).astype(float)
    return f(0),f(1),np.frombuffer(d,'<f4',n*4,8+n*6).reshape(h,w,4)[...,2]>1.5   # rendu nouveau, ancien, et pixels d'un modèle
R=[]
for a,b in zip(sys.argv[1::2],sys.argv[2::2]):
    L=[l.split() for l in open(f'mes/{b}-liste.txt')]; x0,y0=raw(a,L[0][0]),raw(b,L[0][0])
    for l in L[1:]:
        x,y=raw(a,l[0]),raw(b,l[0]); o=[]
        m=nd.binary_opening((np.abs(x[1]-x0[1]).max(2)>3)&x[2],iterations=2); lab,k=nd.label(m)
        if not k: print(b,l[1],l[3],"caché, ignoré"); continue
        q=lab==1+int(np.argmax([(lab==i).sum() for i in range(1,k+1)])); q=nd.binary_fill_holes(q)
        r=nd.binary_dilation(q,iterations=20)&~nd.binary_dilation(q,iterations=4)
        for im in (x[1],y[0]): u=im@[.3,.59,.11]; o+=[np.linalg.norm(im[q].mean(0)-im[r].mean(0)),abs(u[q].mean()-u[r].mean())]
        R.append(o); print(b,l[1].split('/')[-1],l[3],'%d px'%q.sum(),'couleur %.1f -> %.1f  lumiere %.1f -> %.1f'%(o[0],o[2],o[1],o[3]))
R=np.array(R); q=R[:,2]/np.maximum(R[:,0],1); print(len(R),'mesures, mediane couleur x%.2f, min x%.2f max x%.2f'%(np.median(q),q.min(),q.max()))
