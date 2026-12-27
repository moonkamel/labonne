"""icônes de mort d'origine, tirées des sprites du jeu"""
import struct,sys; sys.path.insert(0,'py'); import numpy as np,cv2
from outils import S
def spr(n):
    b=open(f'{S}/jeu/ns/sprites/{n}.spr','rb').read(); id_,v,t,tf,r,w,h,nf,bl,sy=struct.unpack_from('<4siiifiiifi',b); n_=struct.unpack_from('<h',b,40)[0]; pal=np.frombuffer(b,np.uint8,n_*3,42).reshape(-1,3); o=42+n_*3; g,ox,oy,fw,fh=struct.unpack_from('<iiiii',b,o); return pal[np.frombuffer(b,np.uint8,fw*fh,o+20).reshape(fh,fw)],tf
R=[]
for l in open(f'{S}/jeu/ns/sprites/hud.txt'):
    w=l.split()
    if len(w)>=7 and w[1]=='640' and w[0] in('d_machinegun','d_pistol','d_heavymachinegun','d_shotgun','d_bitegun','d_swipe','d_claws','d_leap','d_skull','d_knife'):
        im,tf=spr(w[2]); x,y,c,h=map(int,w[3:7]); q=im[y:y+h,x:x+c]; m=q.max(2); ys,xs=np.where(m>20); print(w[0],tf,q.shape,q.reshape(-1,3).max(0)); q=q[ys.min():ys.max()+1,xs.min():xs.max()+1]; cv2.imwrite(f'icones/{w[0]}.png',q[...,::-1]); R.append(cv2.copyMakeBorder(q[...,::-1],0,34-q.shape[0],0,110-q.shape[1],0))
cv2.imwrite('vig/icones.png',cv2.resize(np.concatenate(R),None,fx=4,fy=4,interpolation=cv2.INTER_CUBIC))
