# aliens.py : relief des peintures du gorge, du lerk, du fade et de l'onos (repère : peinture ramenée à 1100 points de côté)
import os; import numpy as np; from scipy.ndimage import binary_closing,binary_erosion,binary_fill_holes; from outils import Trait,pas
class Bete:
    """outils communs, posés sur une Peau de 2048 points"""
    def __init__(s,P,f,ech): s.P=P(f,1100,2048); s.e=ech; A=s.P.A; mx=A.max(2); s.sat=(mx-A.min(2))/np.maximum(mx,.05); s.L=s.P.L; g=s.P.flou; s.mousse=pas(g(np.float32((A[...,1]>A[...,0]*.93)&(A[...,1]>A[...,2]*1.45)&(s.sat>.35)),5),.30,.65); s.det=g(s.L,1.1)-g(s.L,3.6)
    def peau(s,bandes,m=.45,ou=1): s.P.peint([(r,h*s.e) for r,h in bandes],ou*(1-s.mousse*m)); s.P.peint(((9,.10*s.e),(4,.09*s.e)),s.mousse*ou); s.P.H+=.10*s.e*s.mousse*ou
    def tuyau(s,pts,h,creux=.3,anneaux=.22):
        """tuyau annelé posé sur la peau : section ronde, sillon de chaque côté, anneaux lus dans la peinture"""
        k=s.P.k; t=Trait([(x*k,y*k,r*k) for x,y,r in pts]); q=t.d/t.r; H=s.P.H[t.sl]; c=np.sqrt(np.clip(1-np.minimum(q,1)**2,0,1)); m=pas(-q,-1.1,-.9); a=np.tanh(s.det[t.sl]/.03)*anneaux*np.sqrt(c); v=h*s.e*(t.r/t.r.max()); s.P.H[t.sl]=H*(1-.85*m)-np.exp(-((q-1.2)/.24)**2)*creux*s.e+m*(c*v+a*s.e)
    def arete(s,pts,h,plein=1.6): # bourrelet : os, arcade, pli
        k=s.P.k; t=Trait([(x*k,y*k,r*k) for x,y,r in pts]); s.P.H[t.sl]+=h*s.e*np.exp(-(t.d/t.r)**2*plein)*pas(t.f,0,.10)*pas(-t.f,-1,-.90)
    def oeil(s,x,y,rx,ry,a): s.P.dome(-.22*s.e,x,y,rx*1.35,ry*1.6,a,.8,.8); s.P.dome(.42*s.e,x,y,rx,ry,a,.0,.5); u=np.array([np.cos(a),np.sin(a)]); n=np.array([u[1],-u[0]]); [s.arete([(*(np.array([x,y])-u*rx*1.5+n*z*ry*.4),4),(*(np.array([x,y])+n*z*ry*2.0),6),(*(np.array([x,y])+u*rx*1.5+n*z*ry*.4),4)],.30) for z in(1,-1)]
    def dents(s,x0,y0,x1,y1,h=.3): # dents peintes : claires et peu colorées, dans un cadre
        c_=s.P.poly([(x0,y0),(x1,y0),(x1,y1),(x0,y1)],5); m=s.P.flou(pas(s.P.flou(np.float32((s.L>.42)&(s.sat<.62)),1.8),.35,.7),1.4)*c_; s.P.H+=h*s.e*m
def gorge(P,f):
    b=Bete(P,f,1.); A=b.P.A; ventre=b.P.poly([(400,500),(620,480),(800,470),(900,370),(1050,300),(1085,440),(1000,560),(860,625),(420,650)],25); b.peau(((40,.34),(20,.27),(9,.17),(4.2,.09),(2,.045)),.45,1-.75*ventre)
    veine=pas(b.P.flou(b.L,1.6)-b.P.flou(b.L,9),.015,.07)*ventre; b.P.H+=.13*b.P.flou(veine,1.2) # veines du ventre en saillie
    b.tuyau([(170,288,6),(225,266,12),(300,240,15),(380,214,16),(450,186,16),(510,155,16),(545,140,16),(620,124,17),(700,101,18),(800,79,20),(900,65,21),(970,62,20),(1005,64,12)],.75)
    b.tuyau([(925,815,8),(935,870,14),(960,930,14),(985,990,13),(1000,1050,8)],.55); b.tuyau([(1035,800,8),(1065,860,13),(1083,930,13),(1068,1000,13),(1035,1070,9)],.55); b.tuyau([(965,725,7),(985,780,14),(1003,850,13),(1010,900,8)],.5); b.tuyau([(1010,745,7),(1030,800,12),(1050,880,12),(1035,960,11),(1015,1040,8)],.5)
    b.oeil(221,317,24,10,-.12); b.P.dome(-.35,64,318,13,11,.3,.6); b.P.anneau(.18,64,318,19,5); b.P.dome(.35,357,507,17,24,0,.3); b.P.anneau(-.12,357,507,28,5)
    b.arete([(165,300,8),(215,292,12),(275,300,9),(320,290,6)],.35); b.arete([(20,385,7),(90,395,10),(165,425,9)],.22)
    b.dents(215,725,400,860); b.dents(560,860,670,930); b.dents(5,1020,210,1095,.35)
    for y in(745,780,815): b.arete([(245,y,5),(300,y+6,8),(360,y,5)],.10)
    return b.P
def lerk(P,f):
    b=Bete(P,f,.72); aile=b.P.poly([(42,625),(330,625),(480,590),(588,622),(588,955),(440,1000),(130,1085),(105,1060),(35,800)],7); b.peau(((36,.36),(18,.30),(8,.19),(4,.10),(2,.05)),.45,1-aile)
    b.P.peint(((26,.13),(12,.08)),aile); veine=pas(b.P.flou(b.L,6)-b.P.flou(b.L,1.4),.012,.06)*aile; b.P.H+=.15*b.P.flou(veine,1.3) # nervures sombres de la membrane en saillie
    b.tuyau([(190,196,7),(230,184,12),(290,170,12),(360,157,12),(430,146,12),(475,140,8)],.6); b.tuyau([(292,330,24),(330,300,33),(390,264,32),(450,248,30),(530,238,27),(620,235,22),(700,238,17),(757,240,8)],1.05)
    b.tuyau([(925,190,14),(955,190,23),(990,180,23),(1022,168,15)],.8); b.tuyau([(1045,190,20),(1072,225,24),(1097,275,24)],.8); b.tuyau([(770,822,6),(800,845,12),(822,885,13),(830,945,9)],.55)
    b.oeil(190,235,25,9,-.10); b.P.dome(-.3,48,245,14,12,.4,.6); b.P.anneau(.16,48,245,18,5); b.arete([(110,225,7),(165,216,12),(230,215,11),(280,205,7)],.45); b.arete([(255,210,10),(268,270,16),(262,335,10)],.35); b.arete([(20,275,6),(80,262,9),(140,275,8),(180,300,6)],.3)
    b.dents(20,268,160,312,.28); b.dents(105,0,440,110,.25); b.P.dome(.4,868,870,20,20,0,.4); b.P.dome(.35,878,133,14,18,0,.3)
    for x0,y0,x1,y1 in((590,300,560,390),(630,300,610,385),(700,300,690,380),(520,310,505,380)): b.arete([(x0,y0,6),((x0+x1)/2+4,(y0+y1)/2,10),(x1,y1,6)],.22) # côtes
    b.P.H+=.10*b.e*(1-aile); return b.P
def fade(P,f):
    b=Bete(P,f,1.); b.peau(((34,.36),(17,.30),(8,.20),(4,.13),(2,.06)))
    b.tuyau([(115,176,5),(150,163,8),(200,130,11),(250,102,12),(295,82,12),(332,64,7)],.55); b.tuyau([(332,165,20),(375,143,27),(440,117,28),(520,92,27),(600,72,23),(640,60,14)],.95)
    b.tuyau([(735,48,14),(770,32,18),(805,15,15)],.6); b.tuyau([(950,95,11),(985,115,17),(1030,140,18),(1085,165,18)],.65); b.tuyau([(1015,78,9),(1055,80,14),(1097,95,14)],.5); b.tuyau([(993,785,7),(1005,825,12),(1022,865,13),(1055,903,11)],.55)
    b.oeil(137,147,26,9,-.55); b.arete([(80,170,6),(120,125,10),(170,108,11),(215,95,7)],.4); b.arete([(60,215,8),(130,228,13),(200,205,13),(262,140,9)],.35)
    b.arete([(805,265,10),(795,380,17),(808,490,17),(840,595,10)],.6); b.arete([(1012,300,9),(1003,420,15),(985,570,11)],.55); b.arete([(690,800,10),(660,840,8)],.1); b.arete([(605,800,9),(680,880,16),(770,965,11)],.45); b.arete([(750,740,9),(800,830,17),(850,930,11)],.45); b.arete([(1015,640,8),(960,740,14),(905,850,9)],.45)
    for x,y,rx,ry in((655,732,44,48),(460,717,38,44),(120,775,50,30),(140,850,48,26)): b.P.dome(.35,x,y,rx,ry,0,.2)
    for x,y in((740,565),(322,797)): b.P.dome(.28,x,y,13,13,0,.3)
    for y in(425,450,475,500): b.P.dome(.22,908,y,20,11,0,.2) # vertèbres
    b.P.dome(-.2,735,448,30,16,.2,.5); b.P.dome(-.2,918,552,30,15,-.4,.5)
    for y,x0,x1 in((465,300,410),(500,300,400),(535,320,410),(470,560,700),(500,560,710),(530,560,700)): b.arete([(x0,y,6),((x0+x1)/2,y+7,10),(x1,y+4,6)],.20)
    b.dents(35,235,170,335,.32); b.dents(855,1000,985,1100,.28); return b.P
def onos(P,f):
    b=Bete(P,f,1.9); A=b.P.A; os_=pas(b.P.flou(np.float32((b.sat<.38)&(b.L>.36)),4),.35,.7); b.peau(((38,.34),(19,.27),(8,.17),(4,.10),(2,.05)),.45,1-.55*os_)
    b.P.peint(((3.2,.16),(1.6,.05)),b.P.poly([(0,0),(72,0),(72,388),(0,388)],2)) # anneaux des tentacules : la forme ronde est déjà dans le modèle
    b.tuyau([(195,325,9),(230,303,14),(280,275,16),(335,245,14),(385,212,8)],.5); b.tuyau([(625,245,9),(645,275,15),(656,325,16),(645,390,16),(625,455,14),(615,520,7)],.5); b.tuyau([(810,286,7),(870,268,13),(940,262,15),(1012,270,11)],.45); b.tuyau([(1035,730,9),(985,775,13),(935,815,14),(888,858,9)],.45)
    for p in([(225,75,8),(218,165,11),(200,290,11),(152,410,7)],[(152,115,7),(150,260,10),(146,350,7)],[(503,0,8),(497,130,12),(380,190,12),(215,280,8)],[(660,75,9),(648,180,14),(565,265,15),(470,210,13),(385,208,8)],[(805,262,8),(745,350,13),(690,418,9)],[(355,235,7),(368,330,12),(388,465,7)],[(330,640,8),(345,820,13),(385,930,12),(400,1060,8)],[(605,650,8),(595,800,13),(550,930,12),(545,1060,8)]): b.arete(p,.42)
    b.P.anneau(-.30,470,737,62,7); b.P.dome(.55,470,737,50,54,0,.4); b.P.peint(((5,.25),(2.4,.12)),b.P.poly([(355,630),(590,630),(585,720),(535,800),(410,800),(360,720)],8)) # écusson frontal et plaques
    b.oeil(163,463,17,11,1.2); b.arete([(150,425,7),(185,440,10),(195,480,8),(185,520,6)],.3)
    b.dents(205,585,300,670,.22); b.dents(235,950,380,1050,.25); b.dents(765,860,1025,925,.25); b.dents(0,1010,190,1090,.25)
    for x in(560,575,590): b.arete([(x-15,310,5),(x,400,8),(x+18,490,5)],.16)
    return b.P

def vue(P,f):
    """gueule, griffes et cornes vues à la première personne : relief lu dans la peinture ; l'émail est lisse et strié en long, la gencive fait un bourrelet autour"""
    b=Bete(P,f,.8); P=b.P; A=P.A; bleu=(A[...,2]>A[...,0]*1.03)&(b.L>.12) if 'level50' in f else np.zeros(b.L.shape,bool); g=P.flou; plein=np.float32(b.L>.07)
    ivoire=pas(g(np.float32(((b.L>.40)&(b.sat<.42))|bleu)*plein,5)/np.maximum(g(plein,5),.08),.35,.7)*(1-b.mousse); large=pas(g(ivoire,9),.25,.6); b.peau(((44,.42),(22,.36),(10,.24),(4.5,.13),(2.2,.06)),.4,1-.85*ivoire)
    bord=np.clip(4*ivoire*(1-ivoire),0,1); levre=g(pas(g(ivoire,14),.06,.35)*(1-ivoire)*(1-b.mousse),4); P.H+=b.e*(.16*ivoire+.30*levre-.22*g(bord,2)); P.ivoire=np.float32(large); e=binary_closing(np.pad(((b.L>.44)&(b.sat<.46)&(b.mousse<.5))|bleu,24),iterations=14)[24:-24,24:-24]; P.email=np.float32(binary_erosion(binary_fill_holes(e),iterations=4,border_value=1)); return P
def projectile(P,f):
    """épine, parasite : une seule pointe d'ivoire ; bombe de bile, acide : boules de chair"""
    epine=os.path.basename(f).lower().startswith('spike'); b=Bete(P,f,.8); P=b.P; b.peau(((44,.40),(22,.34),(10,.22),(4.5,.10)),.3,.35 if epine else 1)
    if epine: P.ivoire=np.ones_like(P.H); P.email=np.ones_like(P.H)
    return P
PROJECTILES=('spike','fx_acidrocket','bile1','bile2')
VUES=('view_lev1bite1','view_leap2','view_lev1bite2','v_lev2spit','view_lev3_01','view_lev3_02','view_lev4cannon','view_l4claws','view_level502','view_level501')
