#!/bin/bash
# vois.sh "scène:début:durée …" : rejoue vite et fait une planche (5 images/s)
cd /tmp/claude-0/s/890200121774/scratchpad/film2; export SC="$1" PLAN=essai5; timeout ${2:-100} python3 tourner_rush.py 480 204 .2 3 
python3 - <<'P'
import sys,os; sys.path.insert(0,'py'); import cv2,numpy as np,essai5 as M
for p in M.PLANS:
    f=f'rush/{p.cle(480,.2)}.ok'
    if not os.path.exists(f): print('absent',p.sc); continue
    nom,k=open(f).read().split(); c=cv2.VideoCapture(f'rush/{nom}.mp4'); q=[]
    while 1:
        o,i=c.read()
        if not o: break
        q.append(i)
    n=len(q); print(p.sc,n); q=[q[int(j)] for j in np.linspace(0,n-1,min(n,55))]
    for j,i in enumerate(q): cv2.putText(i,'%.1f'%(p.t+p.d*j/len(q)),(4,16),0,.5,(0,255,255),1)
    q=[cv2.resize(i,(384,163)) for i in q]; q+=[q[0]*0]*(-len(q)%5); cv2.imwrite(f'vig/{p.sc}.jpg',np.clip(np.concatenate([np.concatenate(q[i:i+5],1) for i in range(0,len(q),5)])*1.25,0,255).astype(np.uint8))
P
