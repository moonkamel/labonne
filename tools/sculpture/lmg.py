# lmg.py <modèle.mdl> <sortie.npz> : refait la mitrailleuse (v_mg) en volume, à partir du modèle d'origine et de sa peinture
#   arêtes arrondies, détails peints découpés en creux ou en relief, lunette et canon reconstruits en pièces rondes et creuses
import sys,time,numpy as np,bpy,bmesh; from mathutils import Vector; from mathutils.geometry import delaunay_2d_cdt
from shapely.geometry import Polygon,LineString,Point,box; from shapely.strtree import STRtree; import shapely
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
from lire import lire
t0=time.time(); m=lire(sys.argv[1]); B1,B2,V=[m['peintures'].index(x) for x in('lmg_black1.bmp','lmg_black2.bmp','lmg_green.bmp')]
# ---- détails, en points de la peinture 1024 x 1024 : (forme, hauteur en unités du jeu, largeur du biseau en points)
D={B1:[],B2:[],V:[]}
def rond(x,y,r): return Point(x,y).buffer(r,quad_segs=6)
def pave(x0,y0,x1,y1,r=0): return box(x0+r,y0+r,x1-r,y1-r).buffer(r,quad_segs=3) if r else box(x0,y0,x1,y1)
def trait(l,p): return LineString(p).buffer(l/2,quad_segs=2,cap_style='flat')
def add(t,h,b,*f): D[t]+=[(q,h,b) for q in f]
def vis(t,r,*c): # tête de vis dans son logement, avec sa fente
    for x,y in c: add(t,-.03,1.5,rond(x,y,r*1.35)); add(t,.035,1.5,rond(x,y,r)); add(t,-.03,1,box(x-r*.75,y-r*.17,x+r*.75,y+r*.17))
# garde-main du bas et du haut : lamelles
add(B1,-.12,5,*[pave(425.5+33.9*i,55,451+33.9*i,424,10) for i in range(16)]); add(B1,-.085,4.5,*[pave(22+28.75*i,689,44+28.75*i,861,7) for i in range(18)])
add(B1,-.07,2,*[pave(x,y,x+w,y+12,2) for y in(917,938) for x,w in((36,62),(118,61),(201,62),(283,60))]); vis(B1,7,(158,662),(236,663),(315,663),(389,664),(479,667),(367,33),(370,111))
add(B1,-.05,2.5,trait(8,[(393,3),(393,424)])); add(B1,-.05,2,*[pave(x,-9,x+73,25,3) for x in(474,585,695)]); add(B1,-.03,1.5,trait(5,[(0,891),(560,891)]))
add(B1,-.05,3,pave(108,288,202,320,4),Polygon([(112,354),(203,354),(203,556),(190,570),(63,570),(108,430)]).buffer(-3).buffer(3)); add(B1,-.045,2,trait(6,[(225,236),(225,612)]))
P7=Polygon([(858,763),(970,763),(970,965),(764,965),(764,852)]); add(B1,.05,3,P7.buffer(-3).buffer(3)); vis(B1,9,(872,783),(949,786),(784,858),(785,946),(951,946))
G=Polygon([(668,655),(666,606),(677,577),(700,564),(724,561),(740,535),(758,517),(795,513),(893,513),(916,528),(929,565),(935,612),(925,655)]); add(B1,-.045,4,G.buffer(-4).buffer(4)); vis(B1,9,(889,541))
add(B1,-.03,2,*[trait(4,[(690+14*i,600+0*i),(712+14*i,645)]) for i in range(12)]) # stries de la poignée
# écran de munitions, bouton, support de lunette
add(B2,.045,3,pave(637,379,836,498,6)); add(B2,-.11,3,pave(650,392,824,487,3)); add(B2,.05,3,rond(561,425,33)); add(B2,-.05,2,rond(561,425,25)); add(B2,.10,5,rond(561,425,19))
add(B2,-.055,2.5,pave(657,256,922,282,8),Polygon([(661,299),(915,299),(858,334),(661,334)]).buffer(-3).buffer(3)); add(B2,-.04,1.5,trait(5,[(973,235),(973,442)])); vis(B2,6,(994,324),(958,346),(960,424),(1000,404),(648,537),(837,537),(955,649),(955,713))
add(B2,.035,2.5,pave(889,629,974,731,4)); add(B2,-.07,2.5,pave(911,643,938,718,4)); add(B2,-.075,2.5,*[pave(540+30*i,634,555+30*i,722,2) for i in range(11)]) # rail
add(B2,-.03,4,Polygon([(588,868),(700,838),(935,862),(932,975),(700,985),(592,955)])); add(B2,-.05,4,Polygon([(603,888),(714,862),(713,970),(690,976),(603,951)]).buffer(-4).buffer(4),Polygon([(752,868),(765,864),(927,886),(929,954),(765,975),(752,968)]).buffer(-4).buffer(4))
add(B2,-.03,2,trait(4,[(54,440),(54,518)]),trait(4,[(222,440),(222,518)])); vis(B2,7,(40,181),(169,181),(305,180))
# lunette : filets, aérations, molette crantée, vis
add(B2,-.035,2,*[box(-20,y-4,500,y+4) for y in(615,739)]); add(B2,-.06,2,*[box(135,y-3.5,220,y+3.5) for y in(757,774,794,811)]); vis(B2,8,(144,678),(143,876),(140,992)); add(B2,-.03,2,trait(6,[(-10,959),(90,958),(150,941),(210,902),(260,858),(290,834)]))
add(B2,-.03,2.5,*[box(4+16.857*i,551,12+16.857*i,573) for i in range(28)])
# carcasse verte
add(V,-.04,3,Polygon([(648,116),(656,109),(751,109),(768,127),(712,131),(676,162),(652,162),(647,155)])); add(V,-.045,3,Polygon([(511,181),(674,181),(716,147),(786,146),(821,176),(821,211),(511,211)]))
add(V,-.09,2.5,Polygon([(709,196),(715,176),(729,167),(729,196)]).buffer(1),Polygon([(740,196),(741,168),(752,159),(774,161),(806,191),(806,196)]).buffer(1)); add(V,-.06,2,trait(7,[(852,88),(852,207)]),trait(7,[(935,88),(935,212)])); vis(V,6,(880,121),(880,189),(967,118),(967,187))
add(V,.05,3.5,pave(316,243,789,294,4)); vis(V,9,(365,270),(762,270)); add(V,-.14,3,pave(28,136,180,158,9)); add(V,-.16,3.5,pave(42,316,183,462,3)); add(V,-.045,2,trait(6,[(60,219),(32,298),(12,301)]),trait(6,[(160,219),(190,298),(204,303)]))
add(V,-.07,1.5,*[box(66,a,128,b) for a,b in((12,20),(26,36),(41,47),(53,61))]); add(V,-.06,3,pave(486,357,598,410,3)); vis(V,5,(460,328),(608,327),(462,432),(608,432))
for a,b in((505,559),(805,860)): add(V,-.05,3,pave(430,a,1000,b,5)); add(V,.045,3,pave(430,a+8,567 if a<600 else 570,b-7,6))
vis(V,7,(469,534),(550,533),(962,534),(473,830),(553,830),(966,829)); add(V,-.05,2,*[box(448,y-3.5,1002,y+3.5) for y in(675,752)]); add(V,-.02,1.2,*[box(448,y-1.7,1002,y+1.7) for y in(618,694)])
add(V,-.06,3,*[box(-5,y-5,450,y+5) for y in(660,711,791)]); add(V,-.08,2.5,pave(471,963,685,976,5)); add(V,-.03,1.5,trait(5,[(726,988),(1005,988)]))
add(V,-.05,2,box(842,300,852,470)); add(V,-.10,3,*[pave(880+38*i,342,896+38*i,430,7) for i in range(3)]) # canon : gorge et évents
contours={}
for t in D:
    L=[]
    for q,h,b in D[t]:
        L.append(q.exterior); i=q.buffer(-b,join_style='mitre'); i=i if not i.is_empty else None
        for g in ([] if i is None else getattr(i,'geoms',[i])): L.append(g.exterior)
    contours[t]=(STRtree(L),L,STRtree([q for q,_,_ in D[t]]))
def hauteur(t,X):
    h=np.zeros(len(X)); pts=shapely.points(X)
    for k in np.unique(contours[t][2].query(box(*X.min(0),*X.max(0)))):
        q,d,b=D[t][k]; s=shapely.distance(pts,q.exterior)*shapely.contains(q,pts); h+=d*np.clip(s/b,0,1)
    return h
# ---- pièces d'origine
ecart=np.array([m['P'][np.unique(m['tri'][m['mat']==V])].min(0)[0]+5.11,0,0]) # l'armure lourde tient la même arme, décalée
P,F,UV,M=m['P']-ecart,m['tri'][:,::-1],m['uv'][:,::-1]*1024,m['mat']; k=np.isin(M,(B1,B2,V)); F,UV,M=F[k],UV[k],M[k]
_,w=np.unique(P.round(2),axis=0,return_inverse=True); w=w.ravel(); f=w[F]; n=w.max()+1; g=coo_matrix((np.ones(len(f)*2),(np.r_[f[:,0],f[:,1]],np.r_[f[:,1],f[:,2]])),shape=(n,n)); _,c=connected_components(g,False); c=c[f[:,0]]
sortie=[] # par triangle : points (3,3), peinture (3,2), normales de pose (3,3), matière, os
def arrondi(sel,larg):
    bm=bmesh.new(); u=bm.loops.layers.uv.new(); vs={}
    for j in sel:
        L=[]
        for a in range(3):
            i=w[F[j,a]]; L.append(vs.setdefault(i,None) or vs.__setitem__(i,bm.verts.new(P[F[j,a]])) or vs[i])
        if len(set(L))<3 or bm.faces.get(L): continue
        q=bm.faces.new(L); q.material_index=int(M[j])
        for a in range(3): q.loops[a][u].uv=UV[j,a]
    bmesh.ops.dissolve_limit(bm,angle_limit=.01,use_dissolve_boundaries=False,verts=bm.verts[:],edges=bm.edges[:],delimit={'UV','MATERIAL'})
    bm.normal_update(); E=[e for e in bm.edges if len(e.link_faces)==2 and .45<e.calc_face_angle(0)<2.9]
    if E: bmesh.ops.bevel(bm,geom=E,offset=larg,offset_type='OFFSET',segments=2,profile=.55,affect='EDGES',clamp_overlap=True,loop_slide=True,material=-1)
    bmesh.ops.triangulate(bm,faces=bm.faces[:],quad_method='BEAUTY',ngon_method='BEAUTY'); bm.normal_update(); bm.verts.index_update()
    FN=[np.array(q.normal) for q in bm.faces]; A=[q.calc_area() for q in bm.faces]; bm.faces.index_update()
    for q in bm.faces:
        if A[q.index]<1e-7: continue
        N=[]
        for l in q.loops: # direction de creusement : moyenne pondérée des faces voisines
            s=sum(FN[z.index]*A[z.index] for z in l.vert.link_faces if FN[z.index]@FN[q.index]>.3); N.append(s/max(np.linalg.norm(s),1e-9))
        yield np.array([l.vert.co for l in q.loops]),np.array([l[u].uv for l in q.loops]),np.array(N),q.material_index
    bm.free()
for q in np.unique(c):
    sel=np.where(c==q)[0]; X=P[F[sel]].reshape(-1,3); lo,hi=X.min(0),X.max(0)
    if lo[1]>-12.1 and hi[1]<-6 and lo[2]>-2.7: continue            # lunette : reconstruite
    if hi[1]<-22.4 and lo[1]<-24: continue                          # canon : reconstruit
    os_=np.bincount(m['os'][F[sel]].ravel()).argmax()
    for r in arrondi(sel,.07 if (hi-lo).min()>.5 else .035): sortie.append((*r,int(os_)))
print('pièces',len(sortie),'tris',round(time.time()-t0,1),'s')
# ---- pièces tournées : profil (position le long de l'axe, rayon, peinture)
def tour(prof,centre,uv,mat,os_,n=72,axe=1):
    a=np.linspace(0,2*np.pi,n+1); prof=np.array(prof,float); y,r=prof[:,0],prof[:,1]; d=np.diff(prof[:,:2],axis=0); nn=np.c_[-d[:,1],d[:,0]] # normale du segment : (axiale, radiale)
    nn=nn/np.maximum(np.linalg.norm(nn,axis=1),1e-9)[:,None]
    for i in range(len(prof)-1):
        for j in range(n):
            Q=[];U=[];N=[]
            for ii,jj in((i,j),(i+1,j),(i+1,j+1),(i,j+1)):
                e=np.array([np.cos(a[jj]),np.sin(a[jj])]); p=np.zeros(3); p[axe]=y[ii]; o=[k for k in range(3) if k!=axe]; p[o]=np.array(centre)+r[ii]*e; v=np.zeros(3); v[axe]=nn[i,0]; v[o]=nn[i,1]*e; Q.append(p);N.append(v);U.append(uv(ii,a[jj],y[ii],r[ii]))
            for t in((0,1,2),(0,2,3)):
                t=list(t); q=np.array([Q[k] for k in t]); nf=np.cross(q[1]-q[0],q[2]-q[0]); 
                if np.linalg.norm(nf)<1e-9: continue
                if nf@N[t[0]]+nf@N[t[1]]+nf@N[t[2]]<0: t=t[::-1]; q=q[::-1]
                sortie.append((q,np.array([U[k] for k in t]),np.array([N[k] for k in t]),mat,os_))
ya=[-11.97,-9.96,-9.84,-8.56,-8.48,-7.13,-7.01,-6.66,-6.28]; va=[1020,836,828,744,736,620,608,580,548]
def peau(i,a,y,r): # même enroulement que l'original ; u continu sur le tour
    d=(135-np.degrees(a))%360; d=d if not(d<1e-6 and a>3) else 360; return (d/360*472,np.interp(y,ya,va))
CL=(-4.53,-2.045); z=np.radians(135)
corps=[(-11.97,.40),(-11.95,.43),(-11.6,.43),(-11.57,.415),(-10.72,.415),(-10.69,.475),(-10.66,.49),(-10.12,.49),(-10.09,.475),(-10.06,.42),(-9.98,.42),(-9.86,.535),(-9.82,.555),(-8.6,.555),(-8.56,.535),(-8.48,.425),(-8.3,.425),(-8.27,.475),(-8.24,.49),(-7.4,.49),(-7.37,.475),(-7.34,.425),(-7.12,.43),(-6.98,.47),(-6.72,.555),(-6.68,.575),(-6.31,.575),(-6.28,.555)]
def tourne(*a,**k): # découpe le tour à l'origine de la peinture pour ne pas chevaucher la couture
    tour(*a,**k)
tourne(corps,CL,peau,B2,18)
metal=lambda i,a,y,r:(395+30*np.cos(a),930+40*np.sin(a)); noir=lambda i,a,y,r:(260+12*np.cos(a),900+12*np.sin(a)); verre=lambda i,a,y,r:(955+r/.47*66*np.cos(a),155-r/.47*66*np.sin(a))
tour([(-6.28,.555),(-6.275,.53),(-6.285,.50),(-6.31,.49)],CL,metal,B2,18); tour([(-6.31,.49),(-6.5,.475),(-6.5,.455),(-6.7,.445),(-6.7,.43),(-6.92,.42)],CL,noir,B2,18); tour([(-6.92,.42),(-6.87,.32),(-6.84,.18),(-6.83,.0)],CL,verre,B2,18,48)
tour([(-11.71,0),(-11.72,.2),(-11.76,.36)],CL,verre,B2,18,48); tour([(-11.76,.36),(-11.93,.375)],CL,noir,B2,18); tour([(-11.93,.375),(-11.97,.385),(-11.97,.40)],CL,metal,B2,18)
tour([(-1.5,.25),(-1.41,.25),(-1.40,.235),(-1.38,.235),(-1.37,.215),(-1.30,.215),(-1.285,.2),(-1.285,0)],(-4.53,-9.2),metal,B2,18,40,axe=2) # molette de réglage
# canon : tube, bouche creuse
CC=(-4.54,-4.8); alu=lambda i,a,y,r:(np.interp(y,[-24.39,-22.5],[1012,640]),312+148*abs(((np.degrees(a)+90)%360)-180)/180); trou=lambda i,a,y,r:(622+min(r/.40*42,48)*np.cos(a),969+min(r/.40*42,48)*np.sin(a))
tour([(-24.35,.40),(-24.32,.415),(-23.62,.415),(-23.60,.385),(-23.53,.385),(-23.5,.40),(-22.45,.40)],CC,alu,V,18); tour([(-24.0,0),(-24.0,.22),(-24.33,.24),(-24.39,.29),(-24.39,.37),(-24.35,.40)],CC,trou,B1,18)
print('avec les pièces rondes',len(sortie),round(time.time()-t0,1),'s')
# ---- découpe : chaque triangle est redécoupé le long des contours, puis chaque point est posé à sa hauteur
RP,RU,RM,RO=[],[],[],[]
for X,U,N,t,o in sortie:
    a=(U[1]-U[0])[0]*(U[2]-U[0])[1]-(U[1]-U[0])[1]*(U[2]-U[0])[0]; tri=[(0,1,2)]; Q=U
    if abs(a)>1e-3:
        T=Polygon(U); arb,L,_=contours[t]; seg=[]; T2=T.buffer(.4,join_style='mitre',mitre_limit=3) # déborde : la découpe coupe elle-même les bords
        for k in arb.query(T):
            r=L[k].intersection(T2)
            for g in getattr(r,'geoms',[r]):
                if g.geom_type=='LineString' and g.length>1e-3: y=np.array(g.coords); seg+=[(y[i],y[i+1]) for i in range(len(y)-1)]
        if seg:
            pts=[Vector(x) for x in U]; ed=[]
            for p,q in seg: ed.append((len(pts),len(pts)+1)); pts+= [Vector(p),Vector(q)]
            face=[0,1,2] if a>0 else [2,1,0]; vv,_,ff,*_=delaunay_2d_cdt(pts,ed,[face],1,1e-3); Q=np.array([(x.x,x.y) for x in vv]); tri=[tuple(x) if a>0 else tuple(x)[::-1] for x in ff]
    if abs(a)>1e-3:
        i=np.linalg.inv(np.array([[*U[0],1],[*U[1],1],[*U[2],1]])); b=np.c_[Q,np.ones(len(Q))]@i; h=hauteur(t,Q); n=b@N; n/=np.maximum(np.linalg.norm(n,axis=1),1e-9)[:,None]; Y=b@X+n*h[:,None]
    else: Y=X
    for f_ in tri: RP.append(Y[list(f_)]);RU.append(Q[list(f_)]);RM.append(t);RO.append(o)
RP,RU,RM,RO=map(np.array,(RP,RU,RM,RO)); nf=np.cross(RP[:,1]-RP[:,0],RP[:,2]-RP[:,0]); ok=np.linalg.norm(nf,axis=1)>1e-8; RP,RU,RM,RO,nf=RP[ok],RU[ok],RM[ok],RO[ok],nf[ok]
print('découpé',len(RP),'tris',round(time.time()-t0,1),'s')
# ---- normales : lisses sous 38 degrés, pondérées par la surface (les grandes faces restent planes)
A=np.linalg.norm(nf,axis=1); nu=nf/A[:,None]; _,iv=np.unique(np.c_[RP.reshape(-1,3).round(3),np.repeat(RO,3)],axis=0,return_inverse=True); iv=iv.ravel(); order=np.argsort(iv,kind='stable'); dep=np.searchsorted(iv[order],np.arange(iv.max()+2)); NC=np.empty((len(RP)*3,3))
for i in range(iv.max()+1):
    s=order[dep[i]:dep[i+1]]; q=s//3; c_=nu[q]@nu[q].T>.788; v=c_@(nu[q]*A[q,None]); NC[s]=v/np.maximum(np.linalg.norm(v,axis=1),1e-12)[:,None]
np.savez(sys.argv[2],P=RP.reshape(-1,3)+ecart,F=np.arange(len(RP)*3).reshape(-1,3),UV=RU/1024,N=NC.reshape(-1,3,3),M=np.array([m['pieces'].index(t) for t in RM]),O=np.repeat(RO[:,None],3,1)); print('fini',{int(t):int((RM==t).sum()) for t in np.unique(RM)},round(time.time()-t0,1),'s')
