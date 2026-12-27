import numpy as np,sys
for f in sys.argv[1:]:
    a=np.loadtxt(f); a=a[(a[:,0]>160)&(a[:,0]<400)]; t=a[:,0]; dt=np.diff(t); print(f,'images',len(a),'dt min/max',dt.min().round(4),dt.max().round(4))
    P=a[:,2:5]; v=np.diff(P,axis=0); n=np.linalg.norm(v,axis=1); y=(np.diff(a[:,6])+180)%360-180; z=v[:,2]
    print(' images immobiles au milieu du mouvement:',int(((n[1:-1]<.02)&(n[:-2]>2)&(n[2:]>2)).sum()),' sauts >40:',[round(float(x),1) for x in t[1:][n>40]][:40])
    print(' acc. pos (|d2|) p50/p90/p99:',np.percentile(np.linalg.norm(np.diff(v,axis=0),axis=1),[50,90,99]).round(2),' vit p50',np.median(n).round(2))
    print(' |dz|>6 :',int((abs(z)>6).sum()),' lacet p99',np.percentile(abs(y),99).round(1),'d2 lacet p90/99',np.percentile(abs(np.diff(y)),[90,99]).round(2))
    i=np.searchsorted(t,197); print(' ex vitesse horiz:',np.linalg.norm(v[i:i+40,:2],axis=1).round(1)); print(' ex lacet:',y[i:i+40].round(1)); print(' ex z:',P[i:i+40,2].round(1))
    # trous d'horloge communs
