"""petit langage de scène : positions données le long d'une ligne du repérage"""
import json, math, sys
from geo import Carte
S='/tmp/claude-0/s/890200121774/scratchpad/film2'
class Scene:
    def __init__(s, nom, carte, lieu=None, inverse=False, T0=42, A=None, B=None):
        s.nom=nom; s.c=Carte(carte); s.L=[f'T0 {T0}']; s.carte=carte
        if lieu is not None:
            P=json.load(open(f'{S}/mes/L{carte}.json'))['lieux'][lieu]['P']; A,B=P[0],P[-1]
        if inverse: A,B=B,A
        s.A=A; s.l=math.hypot(B[0]-A[0],B[1]-A[1]); s.u=((B[0]-A[0])/s.l,(B[1]-A[1])/s.l); s.yaw=math.degrees(math.atan2(s.u[1],s.u[0]))
        s.P=s.c.chemin(A,B,8) or [A,B]
    def p(s,d,cote=0):
        """d : distance depuis le début ; cote : écart à droite"""
        b=s.P[max(0,min(len(s.P)-1,round(d/s.l*(len(s.P)-1))))]
        for k in (1,.8,.6,.4,.2,0):
            q=(b[0]+s.u[1]*cote*k,b[1]-s.u[0]*cote*k,b[2]+10)
            r=s.c.sol(q,90)
            if r: return r
        return b
    def acteur(s,nom,eq,kit,d,cote=0,face=1,pv=100,role='combat',arme='-',agi=1):
        q=s.p(d,cote)
        if kit=='onos':  # il faut la place du gros gabarit
            for k in range(0,400,16):
                r=s.p(d-k*(1 if face<0 else -1),cote*max(0,1-k/120))
                if s.c.libre((r[0],r[1],r[2]+22),s.c.h2): q=(r[0],r[1],r[2]+18); break
            else: print(s.nom,nom,'pas de place')
        s.L.append(f'A {nom} {eq} {kit} {q[0]:.1f} {q[1]:.1f} {q[2]+4:.1f} {s.yaw+(0 if face>0 else 180):.1f} {pv} {role} {arme} {agi}'); return s
    def va(s,nom,t,d,cote=0,v=1): q=s.p(d,cote); s.L.append(f'W {nom} {t} {q[0]:.1f} {q[1]:.1f} {q[2]:.1f} {v}'); return s
    def tir(s,nom,t,portee=0): s.L.append(f'T {nom} {t} {portee}'); return s
    def vise(s,nom,c): s.L.append(f'C {nom} {c}'); return s
    def vue(s,t,nom): s.L.append(f'V {t} {nom}'); return s
    def ecrit(s): open(f'{S}/scenes/{s.nom}.carte','w').write(s.carte); open(f'{S}/scenes/{s.nom}.txt','w').write('\n'.join(s.L)+'\n'); return s
class Cam:
    """caméra : clés (t depuis T0, distance, écart, hauteur au-dessus du sol, point visé (distance, écart, hauteur), champ)"""
    def __init__(s,sc): s.s=sc; s.L=[]; s.T=float(sc.L[0].split()[1])
    def libre(s,d,c):
        b=s.s.P[max(0,min(len(s.s.P)-1,round(d/s.s.l*(len(s.s.P)-1))))]; return (s.s.A[0]+s.s.u[0]*d+s.s.u[1]*c, s.s.A[1]+s.s.u[1]*d-s.s.u[0]*c, b[2]-36)
    def plan(s,n,cles):
        """interpole en douceur (Catmull) toutes les 0,1 s"""
        K=[]
        for (t,d,c,h,vd,vc,vh,f) in cles:
            p=s.libre(d,c); q=s.libre(vd,vc); K.append((t,p[0],p[1],p[2]+h,q[0],q[1],q[2]+vh,f))
        def v(t,j):
            i=max(0,min(len(K)-2,next((i for i in range(len(K)-1) if t<=K[i+1][0]),len(K)-2)))
            a,b=K[i],K[i+1]; p=K[i-1] if i else a; q=K[i+2] if i+2<len(K) else b; h=b[0]-a[0]; u=(t-a[0])/h
            m0=(b[j]-p[j])/max(1e-6,b[0]-p[0])*h if i else (b[j]-a[j]); m1=(q[j]-a[j])/max(1e-6,q[0]-a[0])*h if i+2<len(K) else (b[j]-a[j])
            return (2*u**3-3*u*u+1)*a[j]+(u**3-2*u*u+u)*m0+(-2*u**3+3*u*u)*b[j]+(u**3-u*u)*m1
        t=K[0][0]
        while t<=K[-1][0]+1e-6:
            x,y,z,vx,vy,vz,f=[v(t,j) for j in range(1,8)]
            if not s.s.c.vide((x,y,z)): print(s.s.nom,n,f'caméra dans un mur à {t:.1f}')
            s.L.append(f'{n} {s.T+t:.3f} {x:.1f} {y:.1f} {z:.1f} {-math.degrees(math.atan2(vz-z,math.hypot(vx-x,vy-y))):.2f} {math.degrees(math.atan2(vy-y,vx-x)):.2f} {f:.1f}'); t+=.1
        return s
    def ecrit(s): open(f'{S}/cam/V{s.s.nom}.txt','w').write('\n'.join(s.L)+'\n'); return s
