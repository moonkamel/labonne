"""son4.py <sortie.wav> : sons du jeu relevés pendant le tournage, placés selon la caméra, et musique du jeu"""
import sys, os, subprocess, math, wave, numpy as np
import monte4 as M, plans4 as P
R = 48000; S = M.S; N = int(M.DUREE * R)
def lire(p, c=1): return np.frombuffer(subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', p, '-f', 'f32le', '-ac', str(c), '-ar', str(R), '-'], capture_output=True).stdout, '<f4').reshape(-1, c)
cache = {}; manque = set()
def son(n, h):
    n = n.lstrip('*!#')
    if n not in cache:
        p = next((p for p in (f'{S}/jeu/{b}/sound/{n}' for b in ('ns', 'valve')) if os.path.exists(p)), None); cache[n] = lire(p)[:, 0] if p else None
        if not p: manque.add(n)
    x = cache[n]
    return x if x is None or abs(h - 1) < .01 else np.interp(np.arange(0, len(x) - 1, h), np.arange(len(x)), x)
def ecoute(p, u):
    """position et cap de celui qui écoute"""
    if p[4] is None:
        J = joueur(p[1]); t = P.debut(p) + u; q = [np.interp(t, J[:, 0], J[:, k]) for k in (1, 2, 3)]; return np.array(q), math.radians(float(J[np.argmin(np.abs(J[:, 0] - t)), 5]))
    if p[4][0] is None: B = P.brut(p[1], p[4][1]); t = P.debut(p) + u; c = [np.interp(t, B[:, 0], B[:, k]) for k in range(1, 6)]
    else: c = P.pose(p, u)
    return np.array(c[:3]), math.radians(c[4])
def joueur(sc):
    L = []
    for l in open(f'{S}/film2/mes/{sc}-journal.txt'):
        w = l.split()
        if len(w) > 8 and w[1] == 'H': L.append([float(x) for x in (w[0], w[4], w[5], w[6], w[7], w[8])])
    return np.array(L)
JEU = np.zeros((N, 2)); MUS = np.zeros((N, 2)); nb = 0
for n, d, k in M.PLANS:
    p = M.TOUS[n]; t0 = P.debut(p); D = k / M.IPS; m = 'apres' if os.path.exists(f'rush/{n}-apres-1920-sons.txt') else 'avant'
    L = [w for w in (l.strip().split('|') for l in open(f'rush/{n}-{m}-1920-sons.txt')) if len(w) == 8 and 'media/' not in w[1]]; vu = {}; suite = {}
    for w in reversed(L): c = (w[2], w[3]); w.append(suite.get(c, 1e9) if w[3] != '0' else 1e9); suite[c] = float(w[0])
    for w in L:
        u = float(w[0]) - t0
        if not -.1 <= u < D or u - vu.get((w[1], w[2]), -9) < .03: continue
        vu[(w[1], w[2])] = u; x = son(w[1], int(w[6]) / 100)
        if x is None: continue
        q, a = ecoute(p, max(0, u)); v = np.array(list(map(float, w[7].split()))) - q; r = np.linalg.norm(v); g = float(w[4]); pan = 0
        if r > 50: g *= max(.06 if p[4] is None else 0, 1 - r * float(w[5]) / 1100); pan = .55 * (v[0] * math.sin(a) - v[1] * math.cos(a)) / max(r, 60)
        if g < .03: continue
        x = x[:int(max(.03, min(3, w[8] - float(w[0]) + .03, D - u + .25)) * R)] * g; z = min(len(x), int(.12 * R)); x = x.copy(); x[-z:] *= np.linspace(1, 0, z); i = max(0, int((d / M.IPS + u) * R)); x = x[:N - i]; JEU[i:i + len(x)] += np.stack([x * min(1, 1 - pan), x * min(1, 1 + pan)], 1); nb += 1
def musique(f, src, t, l, g, e, s):
    x = lire(f'{S}/jeu/ns/music/{f}', 2)[int(src * R):int((src + l) * R)] * g; i = int(t * R); x = x[:N - i].copy(); a, b = int(e * R), int(s * R); x[:a] *= np.linspace(0, 1, a)[:, None]; x[-b:] *= np.linspace(1, 0, b)[:, None]; MUS[i:i + len(x)] += x
C = next(d for n, d, k in M.PLANS if n == 'r04') / M.IPS  # début des combats
musique('ns_ambient2.mp3', 0, 0, 40, 1, 1.5, 4); musique('ns_ambient5.mp3', 0, 35, C - 35 + 1, 1, 4, 1.5); musique('ns_titlescreen.mp3', 14, C - .05, M.DUREE - C + .05, 1, .05, 3)
def force(x): from scipy.ndimage import uniform_filter1d as f; return np.sqrt(np.maximum(1e-9, f((x ** 2).mean(1), int(.3 * R))))
for a, b, c in ((0, C, .07), (C, M.DUREE, .12)): i, j = int(a * R), int(b * R); MUS[i:j] *= c / max(1e-3, np.sqrt((MUS[i:j] ** 2).mean()))
JEU = np.tanh(JEU * 1.1); JEU *= np.minimum(1, (.16 / force(JEU)) ** .6)[:, None]; MUS *= (1 - .45 * np.clip(force(JEU) * 5, 0, 1))[:, None]
Z = JEU * .95 + MUS; Z *= .89 / max(.89, np.abs(Z).max()); Z[-R:] *= np.linspace(1, 0, R)[:, None]
w = wave.open(sys.argv[1], 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(R); w.writeframes((Z * 32767).astype('<i2').tobytes()); w.close(); print(nb, 'sons ; introuvables', manque, 'max', np.abs(Z).max(), 'combats à', C)
