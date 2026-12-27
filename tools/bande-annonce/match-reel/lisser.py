import numpy as np,struct
out=open('lisse.bin','wb'); PAS=1/120
def gauss(x,s):
    r=int(4*s)+1; k=np.exp(-.5*(np.arange(-r,r+1)/s)**2); n=len(x); o=np.zeros_like(x)
    w=np.convolve(np.ones(n),k,'full')[r:r+n]
    for c in range(x.shape[1]): o[:,c]=np.convolve(x[:,c],k,'full')[r:r+n]/w
    return o
for p in range(2,9):
    a=np.loadtxt(f'reg{p}.txt'); a=a[a[:,0]>89]; m=np.concatenate([[True],a[1:,0]>np.maximum.accumulate(a[:,0])[:-1]+1e-4]); a=a[m]; t=a[:,0]
    P=a[:,2:5]; A=np.stack([a[:,5],np.degrees(np.unwrap(np.radians(a[:,6]))),a[:,7]],1)
    g=np.arange(t[0],t[-1],PAS); i=np.clip(np.searchsorted(t,g,side='right')-1,0,len(t)-2); f=((g-t[i])/(t[i+1]-t[i]))[:,None]
    saut=(np.linalg.norm(P[i+1]-P[i],axis=1)>32)|(abs(A[i+1,2]-A[i,2])>20); f2=np.where(saut[:,None],(f>=.5)*1.,f)
    X=np.hstack([P[i]+(P[i+1]-P[i])*f2,A[i]+(A[i+1]-A[i])*f2])
    d=np.linalg.norm(np.diff(X[:,:3],axis=0),axis=1); c=np.where((d>32)|(abs(np.diff(X[:,5]))>20))[0]+1; B=[0,*c,len(X)]
    Y=X.copy()
    for u,v in zip(B[:-1],B[1:]):
        if v-u<4: continue
        Y[u:v,:2]=gauss(X[u:v,:2],.022/PAS); Y[u:v,2:3]=gauss(X[u:v,2:3],.040/PAS); Y[u:v,3:5]=gauss(X[u:v,3:5],.014/PAS)
    q=(g>160)&(g<398); e=np.linalg.norm(Y-X,axis=1)[q]; j=lambda Z:np.percentile(np.linalg.norm(np.diff(Z[q][::2,:3],2,axis=0),axis=1),[90,98]).round(2); l=lambda Z:np.percentile(abs(np.diff(Z[q][::2,4],2)),[90,98]).round(2)
    print(p,'coupures',len(c),'écart visée p99 °',np.percentile(abs(Y-X)[q][:,3:5].max(1),99).round(2),'à-coups pos',j(X),'->',j(Y),' lacet',l(X),'->',l(Y),' reculs',[round(float(x),1) for x in a[:-1,0][np.diff(np.loadtxt(f"reg{p}.txt")[-len(a):,0])<0]][:3])
    out.write(struct.pack('<iiff',p,len(Y),g[0],PAS)+Y.astype('<f4').tobytes())
