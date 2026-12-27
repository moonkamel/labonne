"""controle.py : pour chaque plan HD fini, images manquantes / doublons / temps irréguliers"""
import sys,os; sys.path.insert(0,'py'); import numpy as np, montage_plan as M
for i,p in enumerate(M.PLANS):
    f=f'rush/{p.cle(1920,1)}.ok'
    if not os.path.exists(f): continue
    n,k=open(f).read().split(); t=np.array([float(l.split()[1]) for l in open(f'rush/{n}.txt') if l.split()[0]==k]); d=np.diff(t)
    u=np.arange(p.n)/60; S=np.array([p.src_a(x) for x in u]+[p.fin()]); vide=sum(1 for a,b in zip(S[:-1],S[1:]) if not ((t>=a-1e-4)&(t<b-1e-4)).any())
    print(i,p.sc,p.t,'images',p.n,'filmées',len(t),'sans image neuve',vide,'pas ms',(d.min()*1000).round(1),(d.max()*1000).round(1),n,k)
