"""parcours.py <carte> <longueur> <n> : cherche des balades de caméra. Chemin marchable, loin des murs et des portes, lissé.
Écrit cam/P<carte>.json : liste de trajets (positions tous les 8 unités, longueur, note)."""
import sys, math, random, json, heapq
sys.path.insert(0, '../film2'); import numpy as np
from geo import Carte
LIBRES = ('trigger', 'func_illusionary', 'func_ladder', 'func_buyzone', 'func_water', 'func_pointfile', 'env_', 'func_nobuild', 'func_seethrough_none')
class Lieu(Carte):
    def __init__(s, nom):
        super().__init__(nom); s.boites = []
        for e in s.ent:
            m = e.get('model', '')
            if m.startswith('*') and not e.get('classname', '').startswith(LIBRES):
                q = s.mod[int(m[1:])]; o = list(map(float, e.get('origin', '0 0 0').split())); s.boites.append([q[i] + o[i] - 14 for i in range(3)] + [q[i + 3] + o[i] + 14 for i in range(3)])
        s.B = np.array(s.boites or [[9e9] * 6])
    def ok(s, p): return s.vide(p) and not np.any(np.all((s.B[:, :3] < p) & (s.B[:, 3:] > p), 1))
    def rayon(s, p, a, maxi=800, pas=16):
        d = 0; u = (math.cos(a) * pas, math.sin(a) * pas)
        while d < maxi:
            d += pas; p = (p[0] + u[0], p[1] + u[1], p[2])
            if not s.ok(p): break
        return d
H = 34  # œil au-dessus du centre du joueur (70 au-dessus du sol)
def cherche(nom, L, n, graine=1):
    c = Lieu(nom); G = c.grille(48, 9000); G = {k: p for k, p in G.items() if c.ok((p[0], p[1], p[2] + H)) and c.ok(p)}
    J = {}
    for k, p in G.items(): J[k] = min(c.rayon((p[0], p[1], p[2] + H), i * math.pi / 4, 160) for i in range(8))
    V = {}
    for k in G:
        V[k] = [m for dx in (-1, 0, 1) for dy in (-1, 0, 1) if dx or dy for dz in (-1, 0, 1) for m in [(k[0] + dx, k[1] + dy, k[2] + dz)] if m in G and abs(G[m][2] - G[k][2]) < 40 and c.voit((*G[k][:2], G[k][2] + H), (*G[m][:2], G[m][2] + H), 12)]
    random.seed(graine); K = [k for k in G if J[k] >= 64]; R = []
    if not K: return []
    for _ in range(14):
        a = random.choice(K); D = {a: 0}; P = {}; Lg = {a: 0}; q = [(0, a)]
        while q:
            d, k = heapq.heappop(q)
            if d > D[k]: continue
            for m in V[k]:
                l = math.dist(G[k], G[m]); e = d + l * (1 + (70 / max(16, J[m])) ** 2)
                if e < D.get(m, 1e18): D[m] = e; P[m] = k; Lg[m] = Lg[k] + l; heapq.heappush(q, (e, m))
        F = [k for k in D if L * 1.02 < Lg[k] < L * 1.25]; random.shuffle(F)
        for f in F[:14]:
            ch = [f]
            while ch[-1] != a: ch.append(P[ch[-1]])
            T = lisse(c, [G[k] for k in ch], L)
            if T is None: continue
            for U in (T, T[::-1]): R.append((note(c, U), U))
    R.sort(key=lambda r: -r[0]); S = []
    for s, T in R:
        if all(np.linalg.norm(T[len(T) // 2] - U[len(U) // 2]) > 350 and np.linalg.norm(T[0] - U[0]) > 200 for _, U in S): S.append((s, T))
        if len(S) >= n: break
    return S
def lisse(c, P, L):
    P = np.array([(p[0], p[1], p[2] + H) for p in P], float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; x = np.arange(0, d[-1], 8); Q = np.stack([np.interp(x, d, P[:, k]) for k in range(3)], 1)
    for l in (22, 16, 11, 7):  # le plus lisse possible sans toucher un mur
        g = np.exp(-.5 * (np.arange(-3 * l, 3 * l + 1) / l) ** 2); g /= g.sum(); T = np.stack([np.convolve(np.pad(Q[:, k], 3 * l, mode='reflect', reflect_type='odd'), g, 'valid') for k in range(3)], 1)
        if all(c.ok(p) and all(c.ok((p[0] + x_, p[1] + y_, p[2] + z_)) for x_, y_, z_ in ((26, 0, 0), (-26, 0, 0), (0, 26, 0), (0, -26, 0), (0, 0, 14), (0, 0, -20))) for p in T[::3]): break
    else: return None
    e = np.r_[0, np.cumsum(np.linalg.norm(np.diff(T, axis=0), axis=1))]
    if e[-1] < L: return None
    x = np.arange(0, L, 8); return np.stack([np.interp(x, e, T[:, k]) for k in range(3)], 1)
def caps(T, av=32):
    """direction du regard : vers un point situé plus loin sur le trajet, lissée"""
    n = len(T); F = np.r_[T, T[-1] + (T[-1] - T[-6]) / 5 * np.arange(1, av + 1)[:, None]]; V = F[av:av + n] - T; y = np.unwrap(np.arctan2(V[:, 1], V[:, 0])); p = -np.arctan2(V[:, 2], np.hypot(V[:, 0], V[:, 1])) * .8
    g = np.exp(-.5 * (np.arange(-60, 61) / 20) ** 2); g /= g.sum(); return [np.convolve(np.pad(a, 60, mode='edge'), g, 'valid') for a in (y, p)]
def note(c, T):
    y, p = caps(T); s = 0; w = np.abs(np.diff(y)).max() * 180 / math.pi  # degrés par pas de 8 unités
    for i in range(0, len(T), 12):
        q = tuple(T[i]); f = c.rayon(q, y[i], 1200, 24); l = c.rayon(q, y[i] + .6, 500, 24) + c.rayon(q, y[i] - .6, 500, 24); s += min(f, 900) / 900 * 2 + l / 1000 * 1.5 - (2.5 if f < 160 else 0)
    s /= len(range(0, len(T), 12)); return s - max(0, w - 1.6) * 1.2 + .25 * min(2, np.ptp(T[:, 2]) / 100) + .3 * min(2, np.ptp(y))
if __name__ == '__main__':
    S = cherche(sys.argv[1], float(sys.argv[2]), int(sys.argv[3])); json.dump([dict(note=float(s), T=T.round(1).tolist()) for s, T in S], open(f'cam/P{sys.argv[1]}.json', 'w')); print(sys.argv[1], ['%.2f' % s for s, _ in S])
