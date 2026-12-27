"""sauts d'orientation réelle des corps (jambes) d'une image à l'autre : sauts.py <largeur> <E>"""
from outils import *; import montage_plan as M, sys, os
W,E=int(sys.argv[1]),int(sys.argv[2]); dy=lambda a,b: abs((b-a+180)%360-180)
for p in M.PLANS:
    f=f'rush/{p.cle(W,E)}.ok'
    if not os.path.exists(f): continue
    nom,k=open(f).read().split(); D={}; q=f'rush/{nom}-pivot.txt'
    if not os.path.exists(q): continue
    for l in open(q):
        w=l.split()
        if len(w)==10 and w[0]==k and w[5]=='0': D.setdefault(w[2],[]).append([float(w[1]),float(w[4]),float(w[9])])
    J=[(round(b[0]-p.T0(),2),int(i),int(dy(a[2],b[2]))) for i,L in D.items() for a,b in zip(L,L[1:]) if dy(a[2],b[2])>25]
    ec=max([dy(a[1],a[2]) for L in D.values() for a in L] or [0])
    if D: print(p.a,p.sc,'sauts',len(J),J[:4],'écart max %d'%ec)
