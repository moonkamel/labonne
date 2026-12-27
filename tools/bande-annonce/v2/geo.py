"""geo.py <carte> [n] : repérage. Sol praticable depuis les points de départ, puis les plus belles lignes droites dégagées."""
import sys, struct, math, random, json, re
from functools import lru_cache
S='/tmp/claude-0/s/890200121774/scratchpad'
class Carte:
    def __init__(s, carte):
        b=open(f'{S}/ns-remastered/work/ns/maps/{carte.replace('co_x','ns_')}.bsp','rb').read()
        L=[struct.unpack_from('<ii',b,4+8*i) for i in range(15)]
        s.pl=[struct.unpack_from('<4f',b,L[1][0]+20*i) for i in range(L[1][1]//20)]
        s.no=[struct.unpack_from('<ihh',b,L[5][0]+24*i) for i in range(L[5][1]//24)]
        s.cl=[struct.unpack_from('<ihh',b,L[9][0]+8*i) for i in range(L[9][1]//8)]
        s.le=[struct.unpack_from('<i',b,L[10][0]+28*i)[0] for i in range(L[10][1]//28)]
        q=struct.unpack_from('<4i',b,L[14][0]+36); s.h1=q[1]; s.h2=q[2]
        s.mod=[struct.unpack_from('<9f4i',b,L[14][0]+64*i) for i in range(L[14][1]//64)]
        t=b[L[0][0]:L[0][0]+L[0][1]].decode('latin1')
        s.ent=[dict(re.findall(r'"([^"]*)"\s+"([^"]*)"',e)) for e in re.findall(r'\{([^}]*)\}',t)]
    def vide(s,p):
        n=0
        while n>=0:
            i,a,c=s.no[n]; q=s.pl[i]; n=a if p[0]*q[0]+p[1]*q[1]+p[2]*q[2]>=q[3] else c
        return s.le[-n-1]==-1
    def libre(s,p,n=None):  # un marine debout tient-il ici ?
        n=s.h1 if n is None else n
        while n>=0:
            i,a,c=s.cl[n]; q=s.pl[i]; n=a if p[0]*q[0]+p[1]*q[1]+p[2]*q[2]>=q[3] else c
        return n==-1
    def sol(s,p,bas=70):
        """descend jusqu'au sol ; None si vide trop profond"""
        x,y,z=p
        if not s.libre(p):
            for d in (6,12,18):
                if s.libre((x,y,z+d)): z+=d; break
            else: return None
        d=0
        while d<bas and s.libre((x,y,z-d-6)): d+=6
        if d>=bas: return None
        z-=d
        while s.libre((x,y,z-1)): z-=1
        return (x,y,round(z,1))
    def voit(s,a,c,pas=8):
        k=max(1,int(math.dist(a,c)/pas)); return all(s.vide([a[j]+(c[j]-a[j])*i/k for j in range(3)]) for i in range(1,k))
    def chemin(s,a,c,pas=16):
        """marche en ligne droite de a vers c ; renvoie la liste des positions, ou None"""
        k=max(1,int(math.hypot(c[0]-a[0],c[1]-a[1])/pas)); P=[a]
        for i in range(1,k+1):
            q=s.sol((a[0]+(c[0]-a[0])*i/k,a[1]+(c[1]-a[1])*i/k,P[-1][2]+2))
            if q is None: return None
            P.append(q)
        return P
    def grille(s,pas=48,maxi=6000):
        dep=[]
        for e in s.ent:
            if e.get('classname','') in ('info_team_start','info_player_deathmatch','func_resource','team_hive','team_command','info_location') and 'origin' in e:
                o=tuple(map(float,e['origin'].split())); q=s.sol((o[0],o[1],o[2]+40),500)
                if q: dep.append(q)
        G={}; pile=dep[:]
        while pile and len(G)<maxi:
            p=pile.pop(0); c=(round(p[0]/pas),round(p[1]/pas),round(p[2]/40))
            if c in G: continue
            G[c]=p
            for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
                q=s.sol(((c[0]+dx)*pas,(c[1]+dy)*pas,p[2]+2))
                if q and abs(q[2]-p[2])<60: pile.append(q)
        return G
def lieux(nom,n=10,graine=3):
    c=Carte(nom); G=list(c.grille().values()); random.seed(graine); random.shuffle(G); R=[]
    for p in G[:700]:
        for k in range(12):
            a=k*math.pi/6; ux,uy=math.cos(a),math.sin(a); P=[p]
            while len(P)<56:
                q=c.sol((P[-1][0]+ux*24,P[-1][1]+uy*24,P[-1][2]+2))
                if q is None: break
                P.append(q)
            l=len(P)*24
            if l<430: continue
            la=0
            for f in (.15,.35,.55,.75,.95):
                m=P[int(f*(len(P)-1))]
                for sg in (1,-1):
                    for d in (32,64,96,128,160):
                        if not c.libre((m[0]-uy*sg*d,m[1]+ux*sg*d,m[2]+8)): break
                        la+=1
            dz=abs(P[-1][2]-P[0][2]); R.append((min(l,1100)/100+min(la,40)*.35+(1.5 if 20<dz<200 else 0),l,la,a,P))
    R.sort(key=lambda r:-r[0]); S_=[]
    for r in R:
        m=r[4][len(r[4])//2]
        if all(math.dist(m,q[4][len(q[4])//2])>420 for q in S_): S_.append(r)
        if len(S_)>=n: break
    return c,S_
if __name__=='__main__':
    nom=sys.argv[1]; c,R=lieux(nom,int(sys.argv[2]) if len(sys.argv)>2 else 10); J=[]
    with open(f'{S}/film2/cam/L{nom}.txt','w') as f:
        for i,(sc,l,la,a,P) in enumerate(R):
            for j,(o,y) in enumerate(((P[1],a),(P[-2],a+math.pi))):
                t=24.3+(i*2+j)*.1
                for d in (0,.05): f.write(f"{i*2+j+1} {t+d:.3f} {o[0]:.1f} {o[1]:.1f} {o[2]+34:.1f} 4 {math.degrees(y)%360:.1f} 95\n")
            J.append(dict(l=l,la=la,yaw=math.degrees(a),P=P[::4]+[P[-1]])); print(i,f'{sc:.1f} long {l} large {la} z {P[0][2]:.0f}->{P[-1][2]:.0f}')
    H=[(e['classname'],e.get('origin')) for e in c.ent if e.get('classname') in ('team_hive','team_command')]; print(H)
    json.dump(dict(lieux=J,ent=H),open(f'{S}/film2/mes/L{nom}.json','w'))
