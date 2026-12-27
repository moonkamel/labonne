"""planche.py <W> <E> [i0 i1] : 8 vignettes par plan, après étalonnage"""
import sys; sys.path.insert(0,'py'); a=sys.argv[1:]; W=int(a[0]); E=float(a[1]); E=int(E) if E>=1 else E; sys.argv=['monte.py',str(W),str(round(W*9/16)),str(1),'en','x']
import numpy as np,cv2,monte as M; M.E=E
R=[]; P=M.MP.PLANS; i0,i1=(int(a[2]),int(a[3])) if len(a)>2 else (0,len(P))
for i,p in list(enumerate(P))[i0:i1]:
    r=M.Rush(p); L=[]
    for k in range(8):
        u=p.n/60*(k+.5)/8; im=r.image(p.src_a(u),p.src_a(u+1/60)); T=M.traite(p,im,u).copy()
        if p.fx.get('hud'): T=M.feed.pose(T,p,u,M.K,M.W,M.Y,M.h)
        L.append(cv2.resize(T,(240,135),interpolation=cv2.INTER_AREA))
    r.fin(); l=np.hstack(L); cv2.putText(l,f'{i} {p.sc} {p.t}+{p.n/60:.1f}',(4,130),0,.45,(255,255,0),1); R.append(l)
for q in range(0,len(R),12): cv2.imwrite(f'vig/P{(i0+q)//12}.jpg',np.vstack(R[q:q+12])[...,::-1])
