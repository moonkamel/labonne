from scene import *; from scenes2 import vagues,cibles,HM,SG,LM,GL,P
def troupe(s,L,t0,av,v,eq=1,role='guet'):
    for i,(k,d,c,w) in enumerate(L):
        n='H' if i==0 else f'e{i}'; s.acteur(n,eq,k,d,c,arme=w,role=role); s.va(n,t0,d+av,c,v)
    return s
# g1 : l'escouade avance dans le tunnel blanc, la caméra recule devant elle
s=Scene('g1','co_xshiva',11); troupe(s,(('hmg',330,0,HM),('lmg',270,-62,LM),('shotgun',255,60,SG),('heavy',170,-20,HM),('lmg',150,55,LM)),.2,560,.42).vue(0,'H').ecrit()
Cam(s).plan(1,((.6,470,-28,22,330,0,50,62),(3,640,10,30,480,0,48,58),(6,860,30,40,690,0,46,54))).plan(2,((6.2,560,-70,60,760,0,40,70),(9.5,640,-60,64,940,0,40,66))).ecrit()
# g2 : la meute fonce dans le couloir rouge
s=Scene('g2','co_xcaged',3); troupe(s,(('onos',330,0,'-'),('skulk',470,-50,'-'),('skulk',520,40,'-'),('fade',400,-60,'-'),('fade',390,62,'-'),('skulk',560,-10,'-')),.4,560,.8,2,'marche').vue(0,'H').ecrit()
Cam(s).plan(1,((.3,900,10,14,500,0,40,64),(2.4,960,0,16,700,0,40,60),(4,1010,-10,18,800,0,40,58))).ecrit()
# g3 : l'Onos sort de l'ombre et marche sur la caméra
s=Scene('g3','co_xshiva',2,True); s.acteur('H',2,'onos',360,0,role='marche').va('H',.8,900,0,.38).vue(0,'H').ecrit()
Cam(s).plan(1,((.5,640,-26,16,380,0,60,50),(4,800,-10,18,560,0,58,46),(6.5,900,8,20,690,0,56,44))).ecrit()
# g4 : grande bataille
s=Scene('g4','co_xtanith',1)
for i,(d,c,k,w,pv) in enumerate(((200,0,'hmg',HM,P),(230,-110,'heavy',HM,400),(240,110,'shotgun',SG,150),(150,-60,'jet',HM,200),(150,70,'jet',HM,200))): s.acteur('H' if i==0 else f'm{i}',1,k,d,c,arme=w,pv=pv).tir('H' if i==0 else f'm{i}',.2,560)
vagues(s,[('skulk',640,-90,60,.2),('skulk',660,60,60,.4),('skulk',720,0,60,1),('fade',760,-60,200,1.2),('fade',800,80,200,1.8),('onos',860,0,700,2.2),('skulk',760,100,60,2.8),('lerk',760,-20,90,1.0)]).vue(0,'H').ecrit()
Cam(s).plan(1,((.3,60,-40,86,500,0,40,82),(3,140,60,80,560,0,40,78),(7,260,120,96,560,0,40,74))).plan(2,((7.1,520,-150,30,380,0,50,70),(9.5,420,-160,40,360,0,50,64))).ecrit()
# g5 : bataille en tunnel, côté aliens
s=Scene('g5','co_umbra',2,True)
for i,(d,c,k,w,pv) in enumerate(((190,0,'hmg',HM,P),(230,-80,'lmg',LM,120),(240,80,'shotgun',SG,120),(140,-50,'heavy',HM,400))): s.acteur('H' if i==0 else f'm{i}',1,k,d,c,arme=w,pv=pv).tir('H' if i==0 else f'm{i}',.2,520)
vagues(s,[('skulk',600,-60,60,.2),('skulk',640,50,60,.5),('fade',700,0,220,1),('skulk',720,-40,60,1.6),('onos',840,0,900,1.6),('skulk',740,60,60,2.6)]).vue(0,'H').ecrit()
Cam(s).plan(1,((.3,840,-70,30,400,0,46,60),(3,640,-80,34,300,0,46,64),(6,480,-90,44,250,0,46,70))).plan(2,((6.1,330,110,26,200,0,56,60),(9,300,90,24,190,0,56,52))).ecrit()
# g6 : ravitaillement, l'escouade s'équipe (portraits)
s=Scene('g6','co_xshiva',3,True); troupe(s,(('heavy',300,0,HM),('hmg',290,-75,HM),('shotgun',290,75,SG),('jet',220,-38,HM),('lmg',220,40,LM)),.2,10,.2).vue(0,'H').ecrit()
Cam(s).plan(1,((.4,420,-90,34,295,-60,58,48),(2.6,420,-20,40,295,-20,58,46),(5,420,80,48,295,60,56,46))).plan(2,((5.1,360,-20,64,300,0,64,40),(8,352,14,62,300,0,64,34))).ecrit()
# g7 : la meute au repos, portraits
s=Scene('g7','co_xmetal',3); 
for i,(k,d,c) in enumerate((('onos',300,0),('fade',330,-85),('skulk',380,60),('lerk',300,95),('gorge',390,-40))): s.acteur('H' if i==0 else f'a{i}',2,k,d,c,role='pose')
s.vue(0,'H').ecrit()
Cam(s).plan(1,((.4,470,-120,26,330,-60,44,52),(3,480,0,24,310,0,50,50),(5.6,470,110,34,310,40,40,50))).plan(2,((5.7,430,-30,16,300,0,62,44),(8.5,410,10,14,300,0,64,36))).ecrit()
# g8 : skulk qui saute sur la caméra (chute finale)
s=Scene('g8','co_xshiva',11); s.acteur('H',2,'skulk',700,0,-1,pv=P).acteur('m',1,'lmg',150,0,arme=LM,pv=P,role='pose').tir('H',.8).vue(0,'H').ecrit()
Cam(s).plan(1,((.3,230,0,40,700,0,24,70),(4,232,0,40,700,0,24,70))).ecrit()
