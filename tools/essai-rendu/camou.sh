#!/bin/bash
# camou.sh <préfixe> <port> <carte> "vue" : aliens camouflés contre décor vide ; compare la visibilité avant / après rendu
cd "$(dirname "$0")"; export NSR_SANSARME=1 NSR_SANSROBOT=1; P=models/player
timeout 86 xvfb-run -a -s "-screen 0 1280x720x24" ./objets.sh $1 $2 1 $3 "$4" "$P/alien1/alien1.mdl 1 110 20 1;$P/alien1/alien1.mdl 1 110 20 30;$P/alien4/alien4.mdl 1 150 38 30;$P/alien5/alien5.mdl 1 230 55 30;$P/alien4/alien4.mdl 1 150 38 90;$P/alien1/alien1.mdl 1 110 21 1" > /dev/null 2>&1
python3 - $1 <<'F'
import sys,numpy as np
p=sys.argv[1]; L=[l.split() for l in open(f'mes/{p}-liste.txt')]
def raw(i,k):
    d=open(f'mes/{p}-{i}.raw','rb').read(); w,h=np.frombuffer(d,'<i4',2); n=w*h
    return np.frombuffer(d,'u1',n*3,8+(n*3 if k==0 else 0)).reshape(h,w,3).astype(float)
def m(i,j,k,z=None):
    d=np.abs(raw(i,k)-raw(j,k)).max(2)
    from PIL import Image,ImageFilter
    d=np.asarray(Image.fromarray(np.clip(d,0,255).astype('u1')).filter(ImageFilter.BoxBlur(2)),float)
    return d
v=L[0][0]; print(p,'bruit vide/vide: avant %.2f apres %.2f'%tuple(np.percentile(m(v,L[-1][0],k),99) for k in(0,1)))
for l in L[1:-1]:
    a,b=m(l[0],v,0),m(l[0],v,1); q=[np.sort(x.ravel())[-20000:].mean() for x in(a,b)]
    print(p,l[1].split('/')[-1],'opacite',l[5],'visibilite avant %.2f apres %.2f rapport %.2f'%(q[0],q[1],q[1]/max(q[0],.01)))
F
