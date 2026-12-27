"""morts affichées à droite et nom du joueur en bas à gauche, comme dans les vidéos de l'époque. Icônes d'origine, noms inventés."""
import functools,math,sys; sys.path.insert(0,'py'); import numpy as np,cv2
from PIL import Image,ImageDraw,ImageFont
from outils import S,journal
import re
NM=['Vega','Rook','Talon','Kilo','Brass','Dozer']; NA=['Skarn','Vhex','Ixion','Nyx','Rasp','Thorn','Morrow','Zerk']
HEROS=dict(r01='Vega',r02='Rook',r03='Talon',r04='Kilo',r05='Brass',r06='Dozer',r07='Vega',r08='Rook',r09='Brass',r10='Talon',r11='Dozer',r12='Kilo',r13='Brass',r14='Dozer',r15='Vega',r16='Dozer',r17='Rook',s01='Vega',s02='Rook',s03='Dozer',s04='Brass',s05='Dozer',s06='Talon',s07='Brass',s08='Kilo',s09='Rook',s10='Dozer',s11='Brass',s12='Vega')
FEED='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
def z(sc): return int(re.sub(r'\D','',sc) or 0)
def noms(sc):
    N={}; h=HEROS.get(sc) or NA[z(sc)%8]; m=[n for n in NM if n!=h]; a=[n for n in NA if n!=h]; k=z(sc)
    for l in open(f'{S}/film2/scenes/{sc}.txt'):
        w=l.split()
        if w[0]=='A': N[w[1]]=(h if w[1]=='H' else (m if w[2]=='1' else a)[(k+int(re.sub(r'\D','',w[1]) or 0))%(len(m) if w[2]=='1' else len(a))],int(w[2]),w[3],w[10])
    return N
@functools.lru_cache(None)
def morts(sc):
    """[(temps absolu, tueur, victime, icône)]"""
    N=noms(sc); J=journal(sc); R=[]
    for v,a in J.items():
        i=np.where(a[:,6]<=0)[0]; T0=float(open(f'{S}/film2/scenes/{sc}.txt').readline().split()[1]); i=[k for k in i if a[k,0]>T0+.3]
        if not i or v not in N: continue
        t=a[i[0],0]; P=a[i[0],1:4]; best=None
        for q,b in J.items():
            if q not in N or N[q][1]==N[v][1]: continue
            k=min(len(b)-1,np.searchsorted(b[:,0],t-.05)); d=P-b[k,1:4]; e=abs((math.degrees(math.atan2(d[1],d[0]))-b[k,5]+180)%360-180)+np.linalg.norm(d)/60-(12 if q=='H' else 0)
            if b[k,6]>0 and (best is None or e<best[0]): best=(e,q)
        if best: q=best[1]; ic={'skulk':'d_bitegun','fade':'d_swipe','onos':'d_claws'}.get(N[q][2]) or {'weapon_shotgun':'d_shotgun','weapon_heavymachinegun':'d_heavymachinegun','weapon_pistol':'d_pistol'}.get(N[q][3],'d_machinegun'); R.append((t,N[q],N[v],ic))
    return sorted(R,key=lambda r:r[0])
@functools.lru_cache(None)
def icone(n,k): im=cv2.imread(f'{S}/film2/icones/{n}.png',0).astype(np.float32)/255; return np.clip(cv2.resize(im,None,fx=k,fy=k,interpolation=cv2.INTER_CUBIC),0,1)
@functools.lru_cache(None)
def bande(tu,vi,ic,K):
    """une ligne : (couleurs, alpha)"""
    f=ImageFont.truetype(FEED,max(7,round(26*K))); I=icone(ic,1.6*K); a,b=f.getlength(tu[0]),f.getlength(vi[0]); g=16*K; L=int(a+b+I.shape[1]+2*g+4); h=int(46*K); C=np.zeros((h,L,3),np.float32); A=np.zeros((h,L),np.float32)
    col={1:(110,190,235),2:(238,214,66)}
    for x,n in((0,tu),(a+I.shape[1]+2*g,vi)):
        m=Image.new('L',(L,h)); ImageDraw.Draw(m).text((x,h/2),n[0],font=f,fill=255,anchor='lm'); m=np.asarray(m).astype(np.float32)/255; A=np.maximum(A,m); C+=m[...,None]*np.array(col[n[1]],np.float32)
    x=int(a+g); y=(h-I.shape[0])//2; C[y:y+I.shape[0],x:x+I.shape[1]]+=np.clip(I[...,None]*np.array([330,132,34],np.float32),0,255); A[y:y+I.shape[0],x:x+I.shape[1]]=np.maximum(A[y:y+I.shape[0],x:x+I.shape[1]],I)
    return C,A
def pose(T,p,u,K,W,Y,h):
    ts=p.T0()+p.src_a(u); L=[(t,)+m[1:] for m in morts(p.sc) for t in [m[0]] if ts-4.6*max(.3,1)<t<=ts][-4:]; y=Y+int(118*K)
    for t,tu,vi,ic in L:
        C,A=bande(tu,vi,ic,K); x=W-int(46*K)-C.shape[1]; w=T[y:y+C.shape[0],x:x+C.shape[1]].astype(np.float32); o=cv2.GaussianBlur(A,(0,0),2.5*K)[...,None]*.6; T[y:y+C.shape[0],x:x+C.shape[1]]=np.clip(w*(1-o)*(1-A[...,None]*.6)+C,0,255).astype(np.uint8); y+=int(46*K)
    n=noms(p.sc)['H'][0]; f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',max(8,round(30*K))); m=Image.new('L',(int(300*K),int(60*K))); ImageDraw.Draw(m).text((0,30*K),n,font=f,fill=255,anchor='lm'); A=np.asarray(m).astype(np.float32)/255*min(1,u/.15+.3)
    y=Y+h-int(78*K); x=int(44*K); w=T[y:y+A.shape[0],x:x+A.shape[1]].astype(np.float32); o=cv2.GaussianBlur(A,(0,0),4*K)[...,None]*.6; T[y:y+A.shape[0],x:x+A.shape[1]]=np.clip(w*(1-o)+A[...,None]*np.array([255,240,222])*.92,0,255).astype(np.uint8)
    return T
if __name__=='__main__':
    for s in sys.argv[1:]: print(s,[(round(t-42,2),a[0],i,b[0]) for t,a,b,i in morts(s)])
