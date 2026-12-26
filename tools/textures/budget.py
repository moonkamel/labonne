"""Taille finale de chaque texture. Le jeu est un programme 32 bits qui garde tout en mémoire, sans compression."""
import collections,functools
MO=4*1.334/1e6; CARTE_MAX=260   # Mo de textures par carte
def base(v,use):
    """Facteur d'agrandissement (4, 2 ou 1) d'une image pour un emplacement, hors allègement des grosses cartes."""
    w,h=v['w'],v['h']; m=max(w,h); u=use.lower(); n=u.split('/')
    if v['kind']=='sky': return 4 if m<=256 else 2
    if v['kind']=='map': return 4 if w*h<=256*256 else 2
    if n[1].startswith('v_'):                                   # première personne : chaque arme recharge ses mains et sa version lourde
        if n[-1].startswith('hands') or m>256: return 2
        return 2 if n[1].endswith('_hv') and w*h>=256*128 else 4
    if n[1]=='player': return 4 if len(n)>3 and m<=512 and 'gestat' not in u else 2   # models/player.mdl : modèle de secours
    return 4 if m<=128 else 2 if m<=512 else 1                  # objets, bâtiments, armes portées, débris
def plan(I):
    """(image, emplacement) -> facteur. Sur une carte trop lourde, les plus grandes images passent à x2 jusqu'à tenir."""
    F={(k,u):base(v,u) for k,v in I.items() for u in v['uses']}; maps=collections.defaultdict(list)
    for k,u in F:
        if u.startswith('maps/'): maps[u.split('/')[1]].append((k,u))
    for l in maps.values():
        size=lambda x: I[x[0]]['w']*I[x[0]]['h']*F[x]**2*MO
        t=sum(map(size,l))
        for x in sorted(l,key=lambda x:(-I[x[0]]['w']*I[x[0]]['h'],x)):
            if t<=CARTE_MAX: break
            a=size(x); F[x]=max(1,F[x]//2); t-=a-size(x)
    return F
