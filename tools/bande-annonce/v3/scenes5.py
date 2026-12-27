"""scènes « comme dans une fragmovie » : un joueur, un vrai trajet, des adversaires qui arrivent un par un"""
import json,math,random,sys
from geo import Carte,S
HM='weapon_heavymachinegun'; SG='weapon_shotgun'; LM='weapon_machinegun'
F=f'{S}/film2'; C={}
def carte(m):
    if m not in C: C[m]=Carte(m)
    return C[m]
def cap(P,i,k=2): j=min(i+k,len(P)-1); return math.degrees(math.atan2(P[j][1]-P[i][1],P[j][0]-P[i][0])) if j>i else cap(P,i-1,k)
def ligne_a(n,eq,kit,q,yaw,pv,role,arme,agi=1): return f'A {n} {eq} {kit} {q[0]:.1f} {q[1]:.1f} {q[2]+4:.1f} {yaw:.1f} {pv} {role} {arme} {agi}'
def cache(c,P,k,mini=9,maxi=22):
    """premier point du trajet, devant k, qu'on ne voit pas encore depuis k"""
    a=P[min(k,len(P)-1)]
    for j in range(k+mini,min(k+maxi,len(P))):
        if not c.voit((a[0],a[1],a[2]+28),(P[j][0],P[j][1],P[j][2]),10): return min(j+2,len(P)-1)
    return min(k+maxi,len(P)-1)
def ecrit(nom,m,L): open(f'{F}/scenes/{nom}.txt','w').write('\n'.join(L)+'\n'); open(f'{F}/scenes/{nom}.carte','w').write(m)
def marine(nom,m,i,vagues,arme=LM,kit='lmg',inv=False,amis=(),graine=1,pv=9999,t0=42,portee=0,dur=70,mini=9):
    """vagues : [(indice du trajet qui la déclenche, [genres])]"""
    c=carte(m); P=json.load(open(f'{F}/mes/P{m}.json'))[i]; P=P[::-1] if inv else P; r=random.Random(graine); L=[f'T0 {t0}',ligne_a('H',1,kit,P[0],cap(P,0),pv,'J',arme)]
    for p in P[1:]: L.append(f'W H 0 {p[0]:.1f} {p[1]:.1f} {p[2]:.1f} 1')
    for z,(d,v,ar,k) in enumerate(amis):   # coéquipiers : d points devant (ou derrière)
        q=P[max(0,d)]; L.append(ligne_a(f'm{z}',1,k,q,cap(P,max(0,d)),v,'Jp',ar)); L+= [f'W m{z} 0 {p[0]:.1f} {p[1]:.1f} {p[2]:.1f} 1' for p in P[max(0,d)+1:]]
    if portee: L.append(f'T H 0 {portee}')
    n=0
    for k,genres in vagues:
        j=cache(c,P,k,mini)
        for g in genres:
            q=P[min(j+n%2*2,len(P)-1)]; pvs=dict(skulk=dur,fade=230,lerk=120,onos=900)[g]
            L.append(ligne_a(f'x{n}',2,g,q,cap(P,min(j,len(P)-1))+180,pvs,'Jk','-'))
            L+=[f'W x{n} 0 {p[0]:.1f} {p[1]:.1f} {p[2]:.1f} 1' for p in P[:min(j+n%2*2,len(P)-1)][::-1]]
            L.append(f'D x{n} {k} {n%2*.35:.2f}')
            if g=='skulk' and r.random()<.75: L.append(f'M x{n} {r.choice((-1,1))*.75} {r.choice((50,80,110))}')
            n+=1
    L.append('V 0 H'); ecrit(nom,m,L); return P
def alien(nom,m,i,proies,kit='skulk',inv=False,graine=1):
    """proies : [(indice, arme, face)] ; face -1 = il tourne le dos et avance"""
    P=json.load(open(f'{F}/mes/P{m}.json'))[i]; P=P[::-1] if inv else P; L=['T0 42',ligne_a('H',2,kit,P[0],cap(P,0),9999,'Js' if kit=='skulk' else 'Jf','-')]
    L+=[f'W H 0 {p[0]:.1f} {p[1]:.1f} {p[2]:.1f} 1' for p in P[1:]]
    for z,(k,ar,face) in enumerate(proies):
        k=min(k,len(P)-2); q=P[k]; L.append(ligne_a(f'm{z}',1,{LM:'lmg',SG:'shotgun',HM:'hmg'}[ar],q,cap(P,k)+(0 if face<0 else 180),95 if kit!='fade' else 100,'Jp',ar))
        L+=[f'W m{z} 0 {p[0]:.1f} {p[1]:.1f} {p[2]:.1f} 1' for p in (P[k+1:k+9] if face<0 else P[max(0,k-3):k][::-1])]
    L.append('V 0 H'); ecrit(nom,m,L)
K=['skulk']; KK=['skulk','skulk']
def tout():
    marine('r03','co_xtanith',0,[(1,K),(7,KK),(16,KK)],graine=3)
    marine('r04','co_xveil',1,[(2,KK),(11,K),(18,KK),(28,K)],graine=4)
    marine('r05','co_xcaged',0,[(1,K),(6,KK),(14,K),(22,KK)],SG,'shotgun',graine=5)
    marine('r06','co_xshiva',0,[(1,KK),(9,KK),(17,K)],HM,'hmg',graine=6)
    marine('r07','co_xlost',0,[(2,K),(9,KK),(18,KK),(27,K)],graine=7,amis=((3,60,LM,0),))
    marine('r08','co_xmetal',0,[(2,KK),(10,K),(18,KK)],graine=8)
    marine('r09','co_xorigin',0,[(1,K),(8,KK),(17,KK)],SG,'shotgun',graine=9)
    marine('r10','co_xlucid',0,[(2,K),(9,KK),(18,KK),(27,K)],graine=10,amis=((4,50,LM,0),(2,60,LM,0)))
    marine('r11','co_xbast',0,[(1,KK),(9,K),(17,KK)],HM,'hmg',graine=11)
    marine('r12','co_xnancy',0,[(2,K),(9,KK),(18,K)],graine=12)
    marine('r13','co_xeclipse',1,[(1,K),(7,KK),(15,K)],SG,'shotgun',graine=13)
    marine('r14','co_xhera',2,[(2,KK),(12,['fade']),(26,KK)],HM,'hmg',graine=14,amis=((3,70,LM,0),))
    marine('r15','co_xveil',2,[(1,K),(8,['skulk','fade']),(18,K)],SG,'shotgun',graine=15)
    alien('q02','co_xeclipse',2,[(12,LM,-1),(20,LM,-1),(29,LM,1)])
    alien('q03','co_xhera',1,[(10,LM,-1),(14,SG,-1),(23,LM,1)])
    alien('q04','co_xtanith',1,[(11,LM,-1),(19,LM,1),(26,LM,-1)])
    alien('q05','co_xlost',2,[(10,LM,1),(13,LM,-1),(24,LM,-1)])
    alien('q06','co_xcaged',1,[(10,LM,-1),(18,SG,1),(25,LM,-1)])
    alien('q07','co_xshiva',3,[(11,LM,-1),(15,LM,-1),(25,LM,1)])
    alien('q08','co_xlucid',1,[(11,LM,1),(20,LM,-1),(25,LM,-1)])
    alien('w01','co_xhera',3,[(8,LM,-1),(13,HM,1),(20,LM,1)],'fade')
    alien('w02','co_xveil',3,[(11,LM,1),(18,SG,1),(28,HM,-1),(33,LM,1)],'fade')
    alien('w03','co_xlost',1,[(10,LM,1),(17,LM,-1),(27,HM,1)],'fade')
    alien('w04','co_xtanith',3,[(9,LM,1),(16,HM,1),(23,LM,-1)],'fade')
def tout2():
    marine('r12','co_xnancy',1,[(2,K),(9,KK),(18,K)],graine=22)
    marine('r06','co_xshiva',1,[(1,KK),(9,KK),(17,K)],HM,'hmg',graine=26)
    marine('r16','co_xtanith',2,[(2,K),(8,KK),(17,KK)],HM,'hmg',graine=16)
    marine('r17','co_xveil',3,[(2,KK),(10,KK),(19,K)],graine=17)
    alien('q03','co_xhera',4,[(10,LM,-1),(17,LM,-1),(24,LM,1)])
V1=[(0,KK),(4,K),(8,KK),(13,KK),(18,K)]; V2=[(1,K),(4,KK),(9,K),(12,KK),(17,KK)]; V3=[(0,K),(3,K),(6,KK),(10,KK),(15,KK)]
def tout3():
    q=dict(portee=520,dur=115,mini=7); h=dict(portee=560,dur=170,mini=7); g=dict(portee=300,dur=95,mini=7)
    marine('s01','co_xeclipse',2,V1,graine=31,**q)
    marine('s02','co_xhera',1,V2,graine=32,**q)
    marine('s03','co_xveil',0,V3,HM,'hmg',graine=33,**h)
    marine('s04','co_xorigin',1,V1,SG,'shotgun',graine=34,**g)
    marine('s05','co_xeclipse',3,V2,HM,'hmg',graine=35,**h)
    marine('s06','co_xlost',1,V3,graine=36,amis=((3,80,LM,0),),**q)
    marine('s07','co_xhera',3,V1,SG,'shotgun',graine=37,**g)
    marine('s08','co_xtanith',1,V2,graine=38,**q)
    marine('s09','co_xveil',4,V1,graine=39,**q)
    marine('s10','co_xorigin',2,V3,HM,'hmg',graine=40,amis=((3,80,LM,0),),**h)
    marine('s11','co_xeclipse',4,V3,SG,'shotgun',graine=41,**g)
    marine('s12','co_xcaged',1,V2,graine=42,**q)
if __name__=='__main__': tout(); tout2(); tout3()
