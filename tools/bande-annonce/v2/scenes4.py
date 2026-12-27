from scene import *; from scenes2 import vagues,cibles,heros,alien,HM,SG,LM,GL,P
from scenes3 import troupe
W=dict(hmg=HM,heavy=HM,shotgun=SG,lmg=LM,jet=HM,heavysg=SG,gl=GL)
def ligne(n,m,l,inv,M,A,portee=520):
    """bataille rangée : marines (kit, distance, côté, vie), aliens (kit, distance, côté, vie, départ)"""
    s=Scene(n,m,l,inv)
    for i,(k,d,c,pv) in enumerate(M): a='H' if i==0 else f'm{i}'; s.acteur(a,1,k,d,c,arme=W[k],pv=pv).tir(a,.1,portee)
    return vagues(s,A).vue(0,'H').ecrit()
M=[('hmg',210,0,P),('heavy',235,-85,500),('shotgun',250,85,300),('lmg',170,-55,300),('lmg',175,60,300),('jet',150,10,300)]
A=[('skulk',640,-90,60,.1),('skulk',650,90,60,.1),('skulk',660,-30,60,.2),('skulk',680,40,60,.3),('fade',760,-70,260,.2),('fade',770,70,260,.4),('onos',860,0,1400,.1),('skulk',800,-100,60,1.6),('skulk',800,100,60,1.9),('lerk',740,0,120,.6),('fade',840,-40,260,2.6)]
ligne('b1','co_xhera',1,0,M,A); ligne('b2','co_daimos',1,0,M,A); ligne('b3','co_xshiva',11,0,M,A); ligne('b4','co_xhera',0,0,M,A)
# la charge finale
def charge(n,m,l,inv):
    s=Scene(n,m,l,inv).acteur('H',2,'onos',160,0,pv=P,role='charge').tir('H',.1)
    for i,(d,c,k) in enumerate(((430,-50,'lmg'),(470,50,'lmg'),(620,-60,'shotgun'),(640,55,'lmg'),(820,-40,'hmg'),(840,45,'heavy'),(1000,0,'hmg'))): s.acteur(f'm{i}',1,k,d,c,-1,45,arme=W[k]).tir(f'm{i}',.1,900)
    for i,(d,c,k) in enumerate(((110,-70,'skulk'),(110,70,'skulk'),(60,-50,'fade'),(60,55,'fade'))): s.acteur(f'x{i}',2,k,d,c,pv=400).tir(f'x{i}',.5)
    s.vue(0,'H').ecrit()
charge('f1','co_xcaged',0,0); charge('f2','co_xshiva',11,0); charge('f3','co_xhera',1,0)
# contacts rapprochés, première personne
V=[('skulk',560,-40,50,.1),('skulk',600,40,50,.5),('fade',660,0,170,1.0),('skulk',640,-50,50,1.8),('skulk',640,50,50,2.2),('fade',760,20,170,2.8),('onos',860,0,420,3.8)]
vagues(heros('k1','co_xhera',1,1,'hmg',HM,300),V).vue(0,'H').ecrit(); vagues(heros('k2','co_daimos',2,0,'shotgun',SG,200),V).vue(0,'H').ecrit(); vagues(heros('k3','co_xhera',10,0,'heavy',HM,300),V).vue(0,'H').ecrit()
C=[(470,-40,30,'lmg',1,500),(600,45,30,'lmg',1,400),(740,-10,30,'shotgun',0,300),(860,40,30,'hmg',1,420),(980,-40,30,'lmg',1,420)]
cibles(alien('k4','co_xhera',0,0,'fade'),C).vue(0,'H').ecrit(); cibles(alien('k5','co_xhera',6,0,'skulk'),C).vue(0,'H').ecrit(); cibles(alien('k6','co_xhera',8,1,'lerk'),C).vue(0,'H').ecrit(); cibles(alien('k7','co_daimos',10,0,'fade'),C).vue(0,'H').ecrit()
