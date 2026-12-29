"""Plans du film avant/après. (nom, démo, début dans la démo, durée, trajet) ; trajet = (carte, numéro) ou None = yeux du joueur"""
import json, math, functools, numpy as np
from parcours import caps
BAL = [('hera', 'n2', None, 7.4, ('ns_hera', 0)), ('umbra', 'c5', None, 8, ('co_umbra', 1)), ('ulysses', 'c2', None, 8, ('co_ulysses', 1)), ('veil', 'n3', None, 7.4, ('ns_veil', 1)),
 ('daimos', 'c6', None, 8, ('co_daimos', 0)), ('pulse', 'c4', None, 8, ('co_pulse', 2)), ('eclipse', 'n1', None, 7.4, ('ns_eclipse', 0)), ('faceoff', 'r9', None, 8, ('co_faceoff', 3))]
COM = [(n, n, 42 + t, d, None) for n, t, d in (('r04', .97, 4.5), ('q01', 4.09, 3), ('s02', 1.58, 3.5), ('r15', 4.76, 4.5), ('s04', 7.13, 3.5), ('r01', 5.93, 2.5), ('q07', 5.36, 4))]
def brut(d, k): return np.array([[float(x) for x in l.split()[1:]] for l in open(f'../film/cam/F{d}.txt') if l.split()[0] == str(k)])
for d, k in (('c5', 1), ('c2', 1)): b = brut(d, k); COM.append((f'{d}_{k}', d, float(b[0, 0]) + .05, min(3.5, float(b[-1, 0] - b[0, 0]) - .15), (None, k)))
def trajet(p):
    T = np.array(json.load(open(f'cam/P{p[4][0]}.json'))[p[4][1]]['T']); return T, *caps(T)
def avance(d, u):
    """départ et arrivée en douceur ; renvoie la part du trajet parcourue"""
    r = .7; v = 1 / (d - r); return np.where(u < r, v * u * u / 2 / r, np.where(u > d - r, 1 - v * (d - u) ** 2 / 2 / r, v * (u - r / 2)))
def pose(p, u):
    T, y, q = trajet(p); x = avance(p[3], np.asarray(u, float)) * (len(T) - 1); i = np.arange(len(T)); return np.stack([np.interp(x, i, a) for a in (*T.T, np.degrees(q), np.degrees(y))], -1)
@functools.lru_cache(None)
def gens(demo):
    F = {}
    for l in open(f'../film/mes/{demo}-journal.txt'):
        w = l.split()
        if len(w) >= 16 and w[4] != '0' and float(w[5]) > 0 and w[15] != 'models/player.mdl': F.setdefault(round(float(w[0]), 1), []).append(tuple(map(float, w[6:9])))
    return F
def debut(p):
    """instant où l'on croise du monde sans que personne ne touche la caméra"""
    if p[2] is not None: return p[2]
    a, b = {'c': (46, 77), 'n': (23.35, 31.0), 'r': (37, 68.5)}[p[1][0]]; F = gens(p[1]); U = np.arange(0, p[3], .2); C = pose(p, U); M = (-1e9, a)
    for t in np.arange(a, max(a + .01, b - p[3]), .4):
        s = 0
        for u, c in zip(U, C):
            for g in F.get(round(t + u, 1), ()):
                d = np.array(g) - c[:3]; r = np.linalg.norm(d); f = math.cos(math.atan2(d[1], d[0]) - math.radians(c[4]))
                if r < 130: s -= 6 * (1 - r / 260)
                elif r < 650 and f > .7: s += .25
        if s > M[0]: M = (s, t)
    return float(M[1])
def lignes(p, k, t0):
    if p[4] is None: return [f'{k} {t0-.02:.4f} 0 0 0 0 0 0', f'{k} {t0+p[3]+.05:.4f} 0 0 0 0 0 0']
    if p[4][0] is None: return [f'{k} ' + ' '.join('%.4f' % x for x in l) for l in brut(p[1], p[4][1])]
    U = np.arange(-.05, p[3] + .11, .05); return [f'{k} {t0+u:.4f} ' + '%.2f %.2f %.2f %.3f %.3f 95' % tuple(c) for u, c in zip(U, pose(p, np.clip(U, 0, p[3])))]
if __name__ == '__main__':
    for p in BAL: print(p[0], debut(p))
