# silhouette.py <sans affinage> <avec affinage> : surface visible de chaque modèle ; la 1re pose de la liste (alpha 1) est le décor vide
import sys,numpy as np; from scipy.ndimage import binary_opening,distance_transform_edt as D
def raw(p,i,k):
    d=open(f'mes/{p}-{i}.raw','rb').read(); w,h=np.frombuffer(d,'<i4',2); n=w*h
    return np.frombuffer(d,'u1',n*3,8+(n*3 if k==0 else 0)).reshape(h,w,3).astype(float)
P=sys.argv[1:3]; L=[[l.split() for l in open(f'mes/{p}-liste.txt')] for p in P]; V=[raw(p,l[0][0],0) for p,l in zip(P,L)]; R=[]
for j in range(1,min(map(len,L))):
    m=[binary_opening(np.abs(raw(p,l[j][0],0)-v).max(2)>4) for p,l,v in zip(P,L,V)]
    a=[x.sum() for x in m]; e=D(~m[0])[m[1]&~m[0]]; R.append(a[1]/a[0]); print(L[0][j][1].split('/')[-1],*L[0][j][3:],'surface x%.3f'%R[-1],'dépassement 99%% : %.1f px'%np.percentile(e,99))
print('moyenne x%.3f'%np.mean(R))
