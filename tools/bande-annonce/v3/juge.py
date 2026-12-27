"""juge.py <scène…> : chiffres d'une prise (allure, souris, morts, tir)"""
import sys,math,numpy as np
from outils import journal
def T0(n): return float(open(f'scenes/{n}.txt').readline().split()[1])
for n in sys.argv[1:]:
    J={}
    for l in open(f'mes/{n}-journal.txt'):
        w=l.split()
        if len(w)>=12 and w[1]!='SPEC':
            try: J.setdefault(w[1],[]).append([float(w[0])]+[float(x) for x in w[3:10]]+[int(w[11])])
            except ValueError: pass
    t0=T0(n); H=np.array(J['H']); H=H[(H[:,0]>=t0+.2)&(H[:,0]<t0+13)]; dt=np.diff(H[:,0]); ok=dt>0; v=np.hypot(np.diff(H[:,2]),np.diff(H[:,3]))[ok]/dt[ok]; r=np.hypot((np.diff(H[:,6])+180)%360-180,np.diff(H[:,5]))[ok]/dt[ok]
    m=[]
    for k,a in J.items():
        a=np.array(a); d=a[(a[:,8]>0)]
        if len(d): m.append((round(d[0,0]-t0,2),k))
    print(n,'allure méd %.0f'%np.median(v),'arrêt %.0f%%'%(100*(v<40).mean()),'| souris méd %.0f p75 %.0f p95 %.0f'%tuple(np.percentile(r,(50,75,95))),'| morts',sorted(m),'| fin',[round(x) for x in H[-1,2:5]])
