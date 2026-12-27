from scene import *
HM='weapon_heavymachinegun'; SG='weapon_shotgun'; LM='weapon_machinegun'; GL='weapon_grenadegun'
P=9999
def vagues(s,L):
    """(kit, distance, côté, vie, départ)"""
    for i,(k,d,c,pv,t) in enumerate(L):
        s.acteur(f'x{i}',2,k,d,c,-1,pv,role='charge' if k=='onos' else 'combat').tir(f'x{i}',t)
    return s
def cibles(s,L):
    """marines face à l'alien : (distance, côté, vie, arme, de face ?, portée de tir)"""
    for i,(d,c,pv,k,f,p) in enumerate(L): s.acteur(f'm{i}',1,k,d,c,-1 if f else 1,pv,arme=dict(lmg=LM,hmg=HM,shotgun=SG,heavy=HM,jet=HM)[k],role='combat').tir(f'm{i}',.3,p)
    return s
def heros(n,m,l,inv,kit,arme,portee,d=140): return Scene(n,m,l,inv).acteur('H',1,kit,d,0,pv=P,arme=arme).tir('H',0,portee)
# marine, première personne
vagues(heros('h1','co_xshiva',11,0,'hmg',HM,430),[('skulk',640,-30,50,.2),('skulk',700,30,50,.7),('skulk',760,-10,50,1.4),('skulk',760,40,50,1.9),('fade',860,0,170,2.6),('skulk',800,-40,50,3.6),('skulk',800,30,50,4.0),('fade',900,10,170,4.8)]).vue(0,'H').ecrit()
vagues(heros('h2','co_umbra',2,1,'shotgun',SG,230),[('skulk',560,-40,60,.2),('skulk',600,40,60,1.1),('skulk',640,0,60,2.0),('skulk',640,50,60,2.8),('fade',720,0,160,3.6),('skulk',640,-50,60,5.0)]).vue(0,'H').ecrit()
vagues(heros('h3','co_daimos',6,0,'heavy',HM,420),[('fade',640,-30,190,.2),('skulk',640,30,50,1.2),('skulk',680,-20,50,1.6),('fade',760,20,190,2.4),('onos',860,0,420,3.6)]).vue(0,'H').ecrit()
s=vagues(heros('h4','co_core',1,0,'lmg',LM,420,160),[('skulk',600,-60,50,.2),('skulk',640,50,50,.8),('skulk',700,0,50,1.6),('skulk',740,-60,50,2.3),('skulk',760,60,50,2.9),('fade',860,0,140,3.6)])
s.acteur('m1',1,'lmg',330,-120,arme=LM).acteur('m2',1,'hmg',330,120,arme=HM).tir('m1',0,380).tir('m2',0,380).vue(0,'H').ecrit()
vagues(heros('h5','co_sava',3,0,'gl',GL,520,120),[('skulk',560,-60,80,.2),('skulk',560,0,80,.2),('skulk',580,60,80,.3),('skulk',700,-30,80,1.4),('skulk',700,30,80,1.5),('onos',860,0,300,2.6)]).vue(0,'H').ecrit()
s=heros('h6','co_xcaged',3,0,'hmg',HM,600,120); s.acteur('m1',1,'lmg',300,70,arme=LM,pv=70).acteur('m2',1,'shotgun',360,-70,arme=SG,pv=70); vagues(s,[('onos',960,0,1500,.3)]).vue(0,'H').ecrit()
vagues(heros('h7','co_xmetal',0,0,'heavysg',SG,230),[('fade',620,-20,150,.2),('skulk',640,40,50,1.4),('skulk',640,-40,50,1.9),('fade',760,10,150,2.8),('lerk',700,0,60,4.2)]).vue(0,'H').ecrit()
vagues(heros('h8','co_ulysses',9,1,'hmg',HM,420),[('lerk',560,20,60,.2),('skulk',600,-30,50,.8),('fade',640,10,150,1.6),('skulk',640,30,50,2.8),('skulk',640,-20,50,3.2)]).vue(0,'H').ecrit()
vagues(heros('h9','co_xbast',5,0,'jet',HM,480),[('skulk',620,-60,50,.2),('skulk',640,60,50,.6),('fade',700,0,170,1.4),('onos',860,0,380,2.6)]).vue(0,'H').ecrit()
# alien, première personne
def alien(n,m,l,inv,kit,d=130,**k): return Scene(n,m,l,inv).acteur('H',2,kit,d,0,pv=P,**k).tir('H',.1)
cibles(alien('a1','co_xhera',1,0,'skulk'),[(560,-30,30,'lmg',1,500),(800,50,30,'lmg',1,420),(980,-30,30,'shotgun',0,300)]).vue(0,'H').ecrit()
cibles(alien('a2','co_xnancy',3,0,'skulk'),[(480,0,30,'lmg',0,200),(700,-40,30,'lmg',1,400),(920,30,30,'hmg',1,400)]).vue(0,'H').ecrit()
cibles(alien('a3','co_xshiva',1,1,'fade'),[(520,-50,70,'lmg',1,500),(640,40,70,'shotgun',1,300),(820,0,70,'lmg',1,420),(960,-30,70,'hmg',1,420)]).vue(0,'H').ecrit()
cibles(alien('a4','co_kestrel',0,0,'onos',140,role='charge'),[(560,-60,60,'lmg',1,600),(600,50,60,'lmg',1,600),(760,0,60,'shotgun',1,300),(900,-50,60,'lmg',1,500),(940,50,60,'hmg',1,500)]).vue(0,'H').ecrit()
cibles(alien('a5','co_xbast',7,0,'lerk'),[(520,-40,40,'lmg',1,500),(720,40,40,'lmg',1,420),(900,0,40,'hmg',1,420)]).vue(0,'H').ecrit()
cibles(alien('a6','co_xtanith',1,0,'fade'),[(520,60,70,'jet',1,500),(660,-60,70,'jet',1,420),(840,30,70,'lmg',1,420)]).vue(0,'H').ecrit()
cibles(alien('a7','co_xcaged',0,0,'onos',140,role='charge'),[(520,-40,60,'lmg',1,600),(620,40,60,'shotgun',1,300),(760,0,60,'hmg',1,500),(860,-30,60,'lmg',1,500)]).vue(0,'H').ecrit()
cibles(alien('a8','co_daimos',1,0,'skulk'),[(480,40,30,'lmg',0,200),(680,-40,30,'lmg',1,400),(860,20,30,'shotgun',1,300)]).vue(0,'H').ecrit()
