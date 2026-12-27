"""Table de montage : chaque plan = morceau d'une scène, avec vitesse variable, caméra et effets.
plan(debut, duree, scene, t, v=1, cam=None, mode='apres', **fx)
  t   : instant dans la scène (secondes après le début de l'action) au début du plan
  v   : vitesse, nombre ou liste [(u, vitesse), ...] (paliers doux entre les points)
  cam : None = vue du joueur ; ou liste de points (u, distance, côté, haut, vise d, vise c, vise h, champ)
"""
import numpy as np, os
S = '/tmp/claude-0/s/890200121774/scratchpad'; IPS = 60
class Plan:
    def __init__(s, a, d, sc, t, v=1, cam=None, mode='apres', **fx):
        s.a, s.d, s.sc, s.t, s.cam, s.mode, s.fx = a, d, sc, t, cam, mode, fx
        s.v = v if isinstance(v, list) else [(0, v)]; s.n = round((a + d) * IPS) - round(a * IPS); s.i0 = round(a * IPS)
        x, y = zip(*s.v); f = np.linspace(0, s.n / IPS, s.n * 8 + 1); vit = np.interp(f, x, y); s.vit = vit
        s.src = t + np.concatenate([[0], np.cumsum((vit[1:] + vit[:-1]) / 2 * np.diff(f))]); s.f = f
    def T0(s): return 0.0
    def src_a(s, u): return float(np.interp(u, s.f, s.src))
    def fin(s): return float(s.src[-1])
    def cle(s, W): return f"{s.sc}_{s.mode}_{s.t:.3f}_{abs(hash((tuple(s.v), s.d, str(s.cam)))) % 10**8}_{W}"
    def rythme(s, ech):
        """plages (debut, fin, images/s) en temps de scène"""
        if ech < 1: return [(s.t, s.fin(), IPS * ech)]
        r = []; k = max(1, int(s.n / 6)); b = np.linspace(0, s.n / IPS, k + 1)
        for u, w in zip(b[:-1], b[1:]):
            v = max(.05, (s.src_a(w) - s.src_a(u)) / (w - u)); e = ech if v > .75 else max(1, ech - 1) if v > .45 else max(1, min(2, ech - 1)); r.append((s.src_a(u), s.src_a(w), min(960, IPS * e / v)))
        return r
def _h(x): import zlib; return zlib.crc32(repr(x).encode())
Plan.cle = lambda s, W, ech=1: f"{s.sc}_{s.mode}_{_h((s.t, tuple(s.v), s.d, str(s.cam), ech))}_{W}"
import math, functools
@functools.lru_cache(None)
def journal(sc):
    """positions de tous les joueurs de la partie ; H = celui de la scène (mN)"""
    J = {}
    for l in open(f'{S}/demos/etat.txt'):
        w = l.split()
        if len(w) < 13: continue
        try: J.setdefault('p' + w[2], []).append([float(w[1]), float(w[5]), float(w[6]), float(w[7]), -3 * float(w[8]), float(w[9]), 1.0 if w[4] == '3' else 0.0])
        except ValueError: pass
    J = {k: np.array(v) for k, v in J.items()}; J['H'] = J['p' + sc[1:]]; return J
@functools.lru_cache(None)
def carte(sc): from geo import Carte; return Carte('co_faceoff')
@functools.lru_cache(None)
def scene_axe(sc):
    """reconstruit l'axe de la scène depuis le fichier de scène"""
    import scenes_axes; return scenes_axes.AXES[sc]
def ou(sc, nom, t, lisse=.25):
    """position lissée d'un acteur"""
    a = journal(sc)[nom]; T = np.linspace(t - lisse, t + lisse, 9); return np.array([np.interp(T, a[:, 0], a[:, k]).mean() for k in (1, 2, 3)])
def cap(sc, nom, t):
    a = journal(sc)[nom]; T = np.linspace(t - .4, t + .4, 9); y = np.radians(a[:, 5]); return math.degrees(math.atan2(np.interp(T, a[:, 0], np.sin(y)).mean(), np.interp(T, a[:, 0], np.cos(y)).mean()))
def doux(P, u, j):
    """interpolation douce des points (u, ...)"""
    x = [p[0] for p in P]; y = [p[j] for p in P]
    if len(x) == 1: return y[0]
    from scipy.interpolate import PchipInterpolator; return float(PchipInterpolator(x, y)(min(max(u, x[0]), x[-1])))
def recule(c, a, b, marge=10):
    """rapproche la caméra b de la cible a s'il y a un mur entre les deux"""
    a, b = np.array(a, float), np.array(b, float); d = np.linalg.norm(b - a); n = max(1, int(d / 4)); ok = 0
    for i in range(1, n + 1):
        if not c.vide(a + (b - a) * i / n): break
        ok = i
    return b if ok == n else a + (b - a) * max(0, ok * d / n - marge) / d
def lignes_cam(p, k, a, b):
    """caméra libre :
       ('rail', [(u, d, cote, haut, vd, vc, vh, champ)])        points le long de la scène
       ('suit', nom, [(u, angle, dist, haut, vise_haut, champ)], options)  autour d'un acteur ; angle 0 = devant lui"""
    T = p.T0(); R = []; c = carte(p.sc); g = p.cam; sortie = np.linspace(-.05, p.n / IPS + .1, max(8, int(p.n / 2)))
    fixe = None
    for u in sortie:
        t = T + (p.src_a(u) if 0 <= u <= p.n / IPS else p.t + u * p.v[0][1] if u < 0 else p.fin() + (u - p.n / IPS) * p.v[-1][1] + .02)
        if g[0] == 'rail':
            ax = scene_axe(p.sc); v = [doux(g[1], u, j) for j in range(1, 8)]; P = ax.libre(v[0], v[1]); Q = ax.libre(v[3], v[4]); pos = np.array([P[0], P[1], P[2] + v[2]]); vis = np.array([Q[0], Q[1], Q[2] + v[5]]); f = v[6]
        else:
            nom, pts = g[1], g[2]; o = g[3] if len(g) > 3 else {}; v = [doux(pts, u, j) for j in range(1, 6)]; q = ou(p.sc, nom, t, o.get('lisse', .25))
            if fixe is None or not o.get('cap_fixe', True): fixe = cap(p.sc, nom, t)
            an = math.radians(fixe + v[0]); vis = q + [0, 0, v[3]]; pos = q + [math.cos(an) * v[1], math.sin(an) * v[1], v[2]]; pos = recule(c, vis, pos); f = v[4]
            if 'cible' in o: w = o.get('part', .5); vis = vis * (1 - w) + (ou(p.sc, o['cible'], t, .4) + [0, 0, 10]) * w
        d = vis - pos; R.append((t, *pos, -math.degrees(math.atan2(d[2], math.hypot(d[0], d[1]))), math.degrees(math.atan2(d[1], d[0])), f))
        if not c.vide(pos): p.mur = True
    if getattr(p, 'mur', False): print('caméra dans un mur :', p.sc, p.t)
    return ['%d %.4f %.2f %.2f %.2f %.3f %.3f %.2f' % ((k,) + r) for r in R]
