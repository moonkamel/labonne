import sys,numpy as np,time; sys.path.insert(0,'.')
from outils import *; from lire import lire; from PIL import Image
import os; JEU=os.environ['NSR_JEU'] # dossier « ns » installé avec les textures refaites
NIV=int(sys.argv[1]) if len(sys.argv)>1 else 5; t0=time.time()
m=lire(JEU+'/models/player/alien1/alien1.mdl'); P,F,UV=m['P'],m['tri'][:,::-1],m['uv'][:,::-1]; n0=len(P)
A=np.asarray(Image.open(JEU+'/materials/models/player/alien1/alien1/alien_level1.tga').convert('RGB'),np.float32)/255; A=A**(2/2.95); T=2048
L=A@np.float32([.3,.59,.11]); g=lambda x,s:G(x,s); mx=A.max(2); sat=(mx-A.min(2))/np.maximum(mx,.04)
yy,xx=np.mgrid[0:T,0:T].astype(np.float32); boite=lambda x0,y0,x1,y1,f=12:pas(xx,x0-f,x0+f)*pas(-xx,-x1-f,-x1+f)*pas(yy,y0-f,y0+f)*pas(-yy,-y1-f,-y1+f)
ivoire=boite(1820,775,2048,1330); bouche=np.zeros((T,T),np.float32); from PIL import ImageDraw
def poly(pts,f=3): i=Image.new('L',(T,T)); ImageDraw.Draw(i).polygon(pts,fill=255); return g(np.asarray(i,np.float32)/255,f)
bouche=poly([(1555,735),(1945,735),(1800,1125),(1685,1125)]); peau=np.clip(1-ivoire-bouche,0,1)
mousse=g(pas(A[...,1]-A[...,0]*.97,-.02,.05)*pas(sat,.2,.4),6)*peau; mousse*=1-.8*poly([(230,1700),(420,1500),(470,1540),(400,1720)],10)
# --- hauteur sculptée, en unités du jeu -------------------------------------------------
H=np.zeros((T,T),np.float32); tube=np.zeros((T,T),np.float32)
Lb=g(L,1.5); norme=lambda b,s:np.tanh(b/(1.5*np.sqrt(g(b*b,s*4))+.02))
# muscles, plis, écailles : la peinture est éclairée d'en haut, le clair ressort
for s,w in((60,.42),(28,.30),(13,.17),(6,.085),(2.6,.04)): H+=w*norme(g(Lb,s)-g(Lb,s*2.3),s)
H*=peau*(1-.35*mousse)
def tuyau(pts,h,anneau=0,creux=.30):
    """tuyau annelé posé sur la peau, avec le sillon qui le borde"""
    global H; t=Trait(pts); k=t.d/t.r; c=np.sqrt(np.clip(1-np.minimum(k,1)**2,0,1)); m1=pas(-k,-1.12,-.92); a=H[t.sl]
    sil=np.exp(-((k-1.22)/.24)**2)*creux; base=a*(1-m1); det=(g(Lb,2)-g(Lb,7))[t.sl]; det=np.tanh(det/.035)*.17*np.sqrt(c)
    x=c*h*(t.r/np.max(t.r))+det; H[t.sl]=np.where(k<1.02,np.maximum(base-sil,base*.3+x*m1),base-sil); tube[t.sl]=np.maximum(tube[t.sl],m1)
tuyau([(745,1385,34),(690,1420,42),(640,1455,43),(590,1500,42),(540,1552,41),(495,1602,38),(452,1652,34),(405,1702,28),(345,1745,21),(270,1777,15),(190,1790,9)],.95)
tuyau([(665,150,14),(668,215,24),(684,300,30),(708,400,30),(690,480,29),(662,560,27),(645,640,26),(640,740,25),(648,850,27),(652,930,40),(652,985,34)],.80)
tuyau([(1010,520,24),(1035,470,32),(1090,430,30),(1170,362,30),(1260,292,30),(1340,232,29),(1420,186,28),(1500,160,28),(1580,158,28),(1660,178,28),(1740,205,26),(1810,240,18)],.80)
tuyau([(265,310,16),(240,328,28),(180,366,29),(100,408,29),(20,445,29)],.6)
tuyau([(372,300,16),(345,345,28),(290,395,26),(210,455,26),(145,520,26),(102,600,25),(72,690,22),(55,790,15)],.70)
def bourrelet(pts,h):
    global H; t=Trait(pts); H[t.sl]+=h*np.exp(-(t.d/t.r)**2*1.6)*pas(t.f,0,.12)*pas(-t.f,-1,-.88)
# tête : arcade, paupières, œil, narine, lèvres, gencives
bourrelet([(225,1712,12),(290,1655,24),(350,1610,30),(405,1562,30),(450,1520,22)],.75)      # arcade au-dessus de l'œil
bourrelet([(240,1690,5),(300,1632,7),(345,1595,7),(395,1540,7),(430,1512,5)],-.35)           # sillon noir de l'arcade
oeil=poly([(262,1702),(300,1668),(350,1640),(392,1626),(398,1640),(370,1680),(325,1705),(285,1712)],5); H=H*(1-oeil)-.42*oeil
ox=(xx-333)*np.cos(.62)-(yy-1674)*np.sin(.62); oy=(xx-333)*np.sin(.62)+(yy-1674)*np.cos(.62); H+=.62*np.sqrt(np.clip(1-(ox/62)**2-(oy/27)**2,0,1))   # globe
bourrelet([(262,1722,7),(320,1724,11),(372,1696,11),(408,1650,8)],.38)                        # paupière basse
narine=poly([(102,1808),(134,1862),(132,1884),(84,1902),(72,1884)],4); H=H*(1-narine)-1.0*narine; H+=.38*np.clip(poly([(100,1785),(152,1862),(148,1900),(78,1920),(52,1888)],7)-narine*1.2,0,1)
bourrelet([(20,1700,14),(100,1712,18),(190,1716,14)],.22); bourrelet([(30,1655,14),(110,1665,18),(200,1690,14)],.24); bourrelet([(60,1755,14),(130,1752,18),(205,1745,12)],.26) # rides du museau
bourrelet([(140,1905,8),(230,1845,17),(320,1822,24),(400,1822,26),(470,1845,15)],.34)          # gencive haute
bourrelet([(70,1962,8),(200,1948,13),(320,1908,14),(430,1903,14),(540,1950,12)],.34)          # lèvre basse
H-=.55*poly([(160,1936),(215,1905),(330,1885),(440,1872),(480,1888),(420,1897),(320,1898),(215,1938)],4)
# grands volumes : épaule, cuisse, jointures
def masse(x,y,rx,ry,h,a=0):
    global H; c,s=np.cos(a),np.sin(a); u=((xx-x)*c+(yy-y)*s)/rx; v=(-(xx-x)*s+(yy-y)*c)/ry; H+=h*np.exp(-(u*u+v*v)*1.4)
masse(290,600,95,130,.55,.3); masse(425,700,45,170,.35); masse(210,880,55,120,.25); masse(520,640,18,200,-.45,.05); masse(355,760,16,110,-.30,.25)
masse(1250,480,150,95,.45,.3); masse(1330,1050,110,140,.40,.6); masse(1190,560,70,18,-.35,.8)
for x,y,r in((1985,1372,34),(1500,1560,44),(1845,1480,26),(1345,1905,42),(1225,1715,60)): masse(x,y,r,r,.38)
for i in range(7): bourrelet([(740+i*62,700-i*12,8),(775+i*62,790-i*14,13),(800+i*62,880-i*20,8)],.26) # côtes
# mousse : mottes
rng=np.random.default_rng(5); br=lambda s:(lambda n:n/n.std())(G(rng.standard_normal((T,T)).astype(np.float32),s,mode='wrap'))
H+=mousse*(1-tube)*(.16*np.clip(br(16),-1.5,2)+.09*np.clip(br(6),-1.5,2)+.12+.10*np.tanh((g(Lb,1.5)-g(Lb,6))/.05))
H=H*peau+bouche*(.10*norme(g(Lb,3)-g(Lb,12),6)); 
i=(xx>1935)&(yy<730); an=norme(g(Lb,3)-g(Lb,12),5)*.13; H=np.where(i,an,H) # queues annelées
# griffes : arête et stries
H+=ivoire*.05*norme(g(Lb,2)-g(Lb,8),5)
if __name__=='__main__': Image.fromarray(np.uint8(np.clip(H*.4+.45,0,1)*255)).resize((1024,1024)).save('H.png')
# --- surface ----------------------------------------------------------------------------
X,f,Ap=lisse(F,P,NIV); print('surface',len(X),'pts',len(f),'tris',round(time.time()-t0,1),'s')
cle=np.concatenate([F.reshape(-1,1),np.round(UV.reshape(-1,2)*2048*2)],1); _,ia,iv=np.unique(cle,axis=0,return_index=True,return_inverse=True); Fu=iv.ravel().reshape(-1,3); U0=UV.reshape(-1,2)[ia]
coin=np.zeros(len(U0),bool)
Uv,fu,Au=lisse(Fu,U0,NIV,colle=.85); assert len(fu)==len(f); Ud=droit(Fu,U0,NIV); z=np.linalg.norm(Uv-Ud,axis=1)[:,None]*T; Uv=Ud+(Uv-Ud)*np.minimum(1,7/np.maximum(z,1e-6)) # la peinture ne glisse jamais de plus de 7 points
ech=lambda M,u,o=1:map_coordinates(M,[np.clip(u[:,1]*T-.5,0,T-1),np.clip(u[:,0]*T-.5,0,T-1)],order=o)
from scipy.sparse.csgraph import connected_components
_,ilot=connected_components(csr_matrix((np.ones(len(fu)*2),(np.r_[fu[:,0],fu[:,1]],np.r_[fu[:,1],fu[:,2]])),shape=(len(Uv),)*2),directed=False)
mx_=np.full(ilot.max()+1,9.); np.minimum.at(mx_,ilot,Uv[:,0]); griffe=mx_[ilot]*T>1815; griffe&=~((Uv[:,0]*T>1925)&(Uv[:,1]*T<735)) # griffes et crocs : seulement des stries
hu=ech(g(H,1.2),Uv); hu=np.where(griffe,np.clip(hu,-.03,.03),hu); som=np.zeros(len(X)); cnt=np.zeros(len(X)); np.add.at(som,f.ravel(),hu[fu.ravel()]); np.add.at(cnt,f.ravel(),1); h=som/cnt
W=np.zeros((n0,len(m['T']))); W[np.arange(n0),m['os']]=1; W=Ap@W; W=np.clip(W,0,None); W/=W.sum(1,keepdims=True)
N=normales(X,f)
# épaisseur locale : un relief ne dépasse jamais 30 % de la patte ou de l'oreille qui le porte
from scipy.spatial import cKDTree
tr=cKDTree(X); ep=np.full(len(X),9.); 
for r in(.4,.8,1.3,2.,3.):
    d,_=tr.query(X-N*r,distance_upper_bound=r*.75); ep=np.minimum(ep,np.where(np.isfinite(d),r,9.))
Q=h; lim=np.where(h>0,.55,.28)*ep; h=np.tanh(h/lim)*lim
E,_,_=aretes(f); K=csr_matrix((np.ones(2*len(E)),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),shape=(len(X),)*2); K=csr_matrix((1/np.asarray(K.sum(1)).ravel()[K.nonzero()[0]],K.nonzero()),shape=K.shape)
Nl=N.copy()
for _ in range(10): Nl=K@Nl
Nl/=np.linalg.norm(Nl,axis=1)[:,None]
ret=float(sys.argv[3]) if len(sys.argv)>3 else .8; champ=ret*np.clip(ep/3,0,1)*pas(ep,.3,1.2); tete=np.zeros(len(X)); tete[f.ravel()]=((Uv[fu.ravel(),0]*T<790)&(Uv[fu.ravel(),1]*T>1255)); champ*=1-.75*tete
Ng=N.copy(); pas_=int(9*4**(NIV-3)) # retrait doux : pas de pli, la tête garde ses traits
for _ in range(pas_): champ=K@champ; Ng=K@Ng
Ng/=np.maximum(np.linalg.norm(Ng,axis=1),1e-6)[:,None]; champ=np.minimum(champ,.22*ep)
for _ in range(6): champ=K@champ
Y=X+Nl*h[:,None]-Ng*champ[:,None]
print('hauteur',np.percentile(h,[0,5,50,95,100]).round(2),round(time.time()-t0,1),'s')

# --- pièces ajoutées : dents, globes, feuilles de mousse ---------------------------------
Pn=normales(Y,f); PF=[f]; PP=[Y]; PU=[Uv[fu]]; PW=[W]; nb=len(Y); sommet_uv=np.zeros((len(X),2)); sommet_uv[f.ravel()]=Uv[fu.ravel()]; ku=cKDTree(sommet_uv)
def lieu(x,y):
    """les deux points du corps (gauche, droite) peints à cet endroit"""
    d,i=ku.query([x/T,y/T],k=60); o=[]
    for c in(X[i,0]>.2,X[i,0]<.2):
        k=i[c&(d<.006)]
        if len(k): o.append(k[0])
    return o
def ajoute(P_,F_,U_,w):
    global nb; PP.append(P_); PF.append(F_+nb); PU.append(U_[F_]); PW.append(np.broadcast_to(w,(len(P_),W.shape[1]))); nb+=len(P_)
def dent(base,dir,courbe,l,r,w,os_=True):
    dir=dir/np.linalg.norm(dir); a=np.cross(dir,courbe); a/=np.linalg.norm(a); b=np.cross(a,dir); teinte=rng.uniform(1872,1912); t=np.linspace(0,1,8); th=np.linspace(0,2*np.pi,9)[:-1]; p=[];u=[]
    for q in t:
        c=base+dir*l*(q-.18)+b*l*.22*q*q; e=r*(1-q**1.6)**.75*(1+.25*np.exp(-(q/.12)**2))+.004
        for z in th: p.append(c+a*np.cos(z)*e+b*np.sin(z)*e*.85); u.append(((teinte+np.sin(z)*10)/T,(790+q*330)/T))
    F_=[]; n=len(th)
    for i in range(len(t)-1):
        for j in range(n): x0,x1=i*n+j,i*n+(j+1)%n; F_+=[(x0,x1,x1+n),(x0,x1+n,x0+n)]
    p=np.array(p); F_=np.array(F_); c=p.mean(0); f0=p[F_[len(F_)//2]]; 
    if np.dot(np.cross(f0[1]-f0[0],f0[2]-f0[0]),f0.mean(0)-(base+dir*l*.3))<0: F_=F_[:,::-1]
    ajoute(p,F_,np.array(u),w)
hautes=[(212,1882,.55),(232,1868,.95),(258,1862,.7),(282,1856,1.15),(303,1852,.75),(322,1849,1.0),(343,1847,.7),(361,1846,1.05),(380,1845,.65),(398,1846,.9),(416,1848,.7),(434,1851,.85),(450,1856,.55)]
basses=[(150,1958,.6),(178,1950,.85),(207,1941,.6),(236,1932,.95),(264,1923,.65),(292,1914,.8),(322,1907,.6),(354,1904,.8),(388,1902,.55),(420,1902,.6)]
for L_,s_ in((hautes,-1),(basses,1)):
    for x,y,l in L_:
        for v in lieu(x,y):
            cote=np.sign(X[v,0]-.2); dent(Y[v]+Pn[v]*.02,np.array([cote*(.20 if s_<0 else .28),.45*(rng.random()-.6),s_]),np.array([-cote,.4,0.]),l*rng.uniform(.72,1.0),.13+.12*l,W[v])
# mousse : petites feuilles posées sur les mottes
cen=Y[f].mean(1); uc=Uv[fu].mean(1); mm=ech(mousse*(1-tube),uc); ar=np.linalg.norm(np.cross(Y[f[:,1]]-Y[f[:,0]],Y[f[:,2]]-Y[f[:,0]]),axis=1)
pr=ar*pas(mm,.12,.5)*~griffe[fu[:,0]]*(ep[f[:,0]]>.6); NF=int(sys.argv[2]) if len(sys.argv)>2 else 5200; NF=min(NF,int((pr>0).sum()));k=rng.choice(len(f),NF,p=pr/pr.sum(),replace=False); fp=[];fF=[];fu_=[];fw=[];fn=[]
for q in k:
    v=f[q,0]; n=Pn[v]; a=np.cross(n,rng.standard_normal(3)); a/=np.linalg.norm(a); b=np.cross(n,a); le=rng.uniform(.24,.50); la=le*rng.uniform(.30,.48); up=rng.uniform(.25,.75); d=a*np.cos(up)+n*np.sin(up); o=cen[q]-n*.06
    c=np.array([o,o+d*le*.5+b*la*.5+n*.04,o+d*le+a*le*.12-n*le*.10,o+d*le*.5-b*la*.5+n*.04]); u0=uc[q]; ta=rng.uniform(0,6.28); e1=np.array([np.cos(ta),np.sin(ta)])*18/T; e2=np.array([-e1[1],e1[0]])*.4
    B=len(fp); fp+=list(c); fu_+=[u0,u0+e1*.5+e2,u0+e1,u0+e1*.5-e2]; fw+=[W[v]]*4; nn=n+d*.35; fn+=[nn/np.linalg.norm(nn)]*4; fF+=[(B,B+1,B+2),(B,B+2,B+3)]
fF=np.array(fF); feu=(np.array(fp),fF,np.array(fu_),np.array(fw))
np.savez('feuilles.npz',P=feu[0],F=feu[1],UV=feu[2][feu[1]],W=feu[3].astype(np.float32),Nv=np.array(fn))
print('dents',len(PP)-1,'feuilles',NF)
np.savez((sys.argv[4]+'c.npz' if len(sys.argv)>4 else 'corps.npz'),P=Y,F=f,UV=Uv[fu],W=W.astype(np.float32),lisse=X)
np.savez('dents.npz',P=np.concatenate(PP[1:]),F=np.concatenate(PF[1:])-len(Y),UV=np.concatenate(PU[1:]),W=np.concatenate(PW[1:]).astype(np.float32))
f2=np.concatenate([fF,fF[:,::-1]]); z=[np.load(a) for a in((sys.argv[4]+'c.npz' if len(sys.argv)>4 else 'corps.npz'),'dents.npz')]; P_=[z[0]['P'],z[1]['P'],feu[0]]; o=np.cumsum([0]+[len(a) for a in P_])
np.savez((sys.argv[4] if len(sys.argv)>4 else 'tout.npz'),P=np.concatenate(P_),F=np.concatenate([z[0]['F'],z[1]['F']+o[1],f2+o[2]]),UV=np.concatenate([z[0]['UV'],z[1]['UV'],feu[2][f2]]),N=np.concatenate([Pn[z[0]['F']],normales(z[1]['P'],z[1]['F'])[z[1]['F']],np.array(fn)[f2]]))
