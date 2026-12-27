"""bande-son : musique du jeu (thème du menu) remontée sur la grille 120 BPM, percussions et montées fabriquées avec les sons du jeu, sons des démos, voix. usage : bande_son.py <largeur des rushes> <échantillons> <sortie.wav>"""
import sys, os, subprocess, math, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from outils import *; import montage_plan as MP
R = 48000; W, E = int(sys.argv[1]), float(sys.argv[2]); E = int(E) if E >= 1 else E; N = int((MP.DUREE + .5) * R); rng = np.random.default_rng(7); manque = set()
def filt(x, f, k='low', o=2): return sosfilt(butter(o, f, k, fs=R, output='sos'), x, axis=0)
def lire(p, c=1):
    q = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', p, '-f', 'f32le', '-ac', str(c), '-ar', str(R), '-'], capture_output=True).stdout; a = np.frombuffer(q, '<f4'); return a.reshape(-1, c) if c > 1 else a
cache = {}
def son(n, h=1.0):
    n = n.lstrip('*!#')
    if n not in cache:
        cache[n] = None
        for b in ('ns', 'valve'):
            p = f'{S}/jeu/{b}/sound/{n}'
            if os.path.exists(p): cache[n] = lire(p); break
        else: manque.add(n)
    x = cache[n]
    if x is None or not len(x): return None
    return x if abs(h - 1) < .01 else np.interp(np.arange(0, len(x) - 1, h), np.arange(len(x)), x)
def bus(): return np.zeros((N, 2), np.float32)
def met(B, x, t, g=1, p=0.0, d=None):
    if x is None: return
    i = int(t * R); x = np.asarray(x, np.float32)
    if d: x = x[:int(d * R)].copy(); z = min(len(x), int(.06 * R)); x[-z:] = (x[-z:].T * np.linspace(1, 0, z)).T
    if x.ndim == 1: x = np.stack([x * min(1, 1 - p), x * min(1, 1 + p)], 1)
    if i < 0: x = x[-i:]; i = 0
    n = min(len(x), N - i)
    if n > 0: B[i:i + n] += x[:n] * g
def norme(x): return x / max(1e-6, np.abs(x).max())
def salle(x, l=1.6, g=.3, coupe=(200, 5000)):
    n = int(l * R); r = filt(rng.normal(size=(n, 2)) * np.exp(-np.arange(n) / R * 4 / l)[:, None], coupe, 'band'); r /= np.sqrt((r ** 2).sum(0)); x = x if x.ndim == 2 else np.stack([x, x], 1); x = np.concatenate([x, np.zeros((n, 2))]); return x + g * np.stack([fftconvolve(x[:, c], r[:, c])[:len(x)] for c in (0, 1)], 1)
# instruments, tous tirés des sons du jeu
def coupe(n, d, h=1.0): x = son(n, h); return None if x is None else x[:int(d * R)] * np.exp(-np.arange(min(len(x), int(d * R))) / R * 3 / d)
def sub(d=1.6, f0=62, f1=30): t = np.arange(int(d * R)) / R; return np.sin(2 * np.pi * (f1 * t + (f0 - f1) / 9 * (1 - np.exp(-t * 9)))) * np.exp(-t * 3.2 / d)
@functools.lru_cache(None)
def tambour(h=1.0): return norme(filt(norme(coupe('weapons/stomp.wav', .55, .8 * h)), 900)) * .8 + np.pad(sub(.42, 95 * h, 44), (0, max(0, len(coupe('weapons/stomp.wav', .55, .8 * h)) - int(.42 * R))))[:len(coupe('weapons/stomp.wav', .55, .8 * h))] * .8
@functools.lru_cache(None)
def claque(): a = norme(filt(norme(coupe('weapons/sg-1.wav', .32, .9)), 300, 'high')); return a
@functools.lru_cache(None)
def tic(h=1.0): return norme(filt(norme(coupe('weapons/lmg_clipin.wav', .10, 1.6 * h)), 2500, 'high'))
@functools.lru_cache(None)
def impact(f=1.0):
    e = norme(coupe('weapons/explode3.wav', 2.6, .62)); s = np.zeros(int(3 * R)); s[:len(e)] += e * .8; b = sub(2.4, 70, 27); s[:len(b)] += b * 1.1; return salle(np.tanh(s * 1.4) * f, 2.4, .5)
def montee(l, grave=False):
    """explosion et cri joués à l'envers"""
    a = norme(son('weapons/explode4.wav', .5))[::-1]; b = norme(son('weapons/primalscream.wav', .7))[::-1]; n = int(l * R); o = np.zeros(n)
    for x, g in ((a, .9), (b, .0 if grave else .45)): x = x[-n:]; o[-len(x):] += x * g
    t = np.linspace(0, 1, n); return salle(o * t ** 2.2 + filt(rng.normal(size=n), 4000) * .12 * t ** 3, 1.0, .3)[:n + int(.02 * R)]
@functools.lru_cache(None)
def _CL(): return salle(claque(), .7, .35)
@functools.lru_cache(None)
def _GR(): return salle(norme(coupe('weapons/clawskill.wav', .4, .7)), .8, .3)
MUS, PER, JEU, VOI, IMP, AMB = (bus() for _ in range(6))
theme = {}
def musique(f):
    if f not in theme: theme[f] = lire(f'{S}/jeu/ns/music/{f}', 2)
    return theme[f]
for t, src, l, g, *o in MP.MUSIQUE:
    o = o[0] if o else {}; x = musique(o.get('f', 'ns_titlescreen.mp3')); dc = .14 if o.get('f') is None else 0
    a = int((src + dc - .02) * R); y = x[max(0, a):a + int((l + .02) * R)].copy(); y = np.pad(y, ((max(0, -a), 0), (0, 0))); n = len(y); e1, e2 = int(o.get('e', .02) * R), int(o.get('s', .05) * R); y[:e1] *= np.linspace(0, 1, e1)[:, None]; y[-e2:] *= np.linspace(1, 0, e2)[:, None]
    if 'bas' in o: y = filt(y, o['bas'])
    met(MUS, y, t - .02, g)
# rythme de percussions
for a, b, motif, g in MP.RYTHME:
    n16 = round((b - a) * 8)
    for k in range(n16):
        t = a + k / 8
        for nom, m in motif.items():
            c = m[k % len(m)]
            if c in '.- ': continue
            v = g * {'x': 1, 'o': .6, '+': .35}.get(c, 1)
            if nom == 'T': met(PER, tambour(), t, .95 * v)
            if nom == 'G': met(PER, tambour(.72), t, .9 * v, .2 if k % 2 else -.2)
            if nom == 'C': met(PER, _CL(), t, .42 * v)
            if nom == 't': met(PER, tic(1 + .15 * (k % 3)), t, .30 * v, .5 if k % 2 else -.5)
            if nom == 'M': met(PER, _GR(), t, .3 * v)
for t, g in MP.IMPACTS: met(IMP, impact(), t, g)
for t, l, g, *o in MP.MONTEES: met(IMP, montee(l, bool(o)), t - l, g)
for t, n, g, *o in MP.SONS:
    o = o[0] if o else {}; x = son(n, o.get('h', 1))
    if x is None: continue
    x = x * o.get('k', 1.0)
    if o.get('salle'): x = salle(norme(x), 1.8, o['salle'])
    met({'V': VOI, 'A': AMB}.get(o.get('bus'), IMP), x / max(1e-6, np.abs(x).max()), t, g, o.get('p', 0), o.get('d'))
# sons des scènes
nb = 0
for p in MP.PLANS:
    gp = p.fx.get('son', 1)
    if not gp: continue
    q = Plan(p.a, p.d, p.sc, p.t, p.v, p.cam, 'apres'); f = f'rush/{q.cle(W, E)}.ok'
    if not os.path.exists(f): continue
    nom, k = open(f).read().split(); T = p.T0(); L = [w for w in (l.strip().split('|') for l in open(f'rush/{nom}-sons.txt')) if len(w) == 8 and 'media/' not in w[1]]
    J = journal(p.sc); vu = {}
    suite = {}
    for w in reversed(L): c = (w[2], w[3]); w.append(suite.get(c, 1e9) if w[3] != '0' else 1e9); suite[c] = float(w[0])
    for w in L:
        ts = float(w[0]) - T
        if not p.t - .15 <= ts < p.fin(): continue
        cle = ('pas' if 'pl_step' in w[1] else w[1], w[2])  # un pas à la fois par joueur : l'enregistrement en répète
        if float(w[4]) < .03 or ts - vu.get(cle, -9) < (.27 if cle[0] == 'pas' else .03): continue
        vu[cle] = ts; u = float(np.interp(ts, p.src, p.f)) if ts >= p.t else (ts - p.t) / max(.1, p.v[0][1]); vit = float(np.interp(max(0, u), p.f, p.vit)); h = int(w[6]) / 100 * (max(.42, vit) if vit < .8 else 1); x = son(w[1], h)
        if x is None: continue
        g = float(w[4]); pan = 0; pos = np.array(list(map(float, w[7].split())))
        if p.cam is None and p.sc and False: pass
        try: moi = ou(p.sc, 'H', T + ts, .1); ang = math.radians(cap(p.sc, 'H', T + ts))
        except KeyError: moi = pos; ang = 0
        d = pos - moi; dist = np.linalg.norm(d)
        if dist > 50: g *= max(.12, 1 - dist * float(w[5]) / 1100); pan = .55 * (d[0] * math.sin(ang) - d[1] * math.cos(ang)) / max(dist, 60)
        if any(z in w[1] for z in ('hmg', 'mg-', 'sg-')): g *= .8
        dmax = min(2.6, (w[8] - float(w[0])) / max(.2, vit) + .05, p.d - u + p.fx.get('traine', .12))
        if dmax < .03 or g < .03: continue
        met(JEU, x, p.a + u, g * gp, pan, dmax); nb += 1
# mixage
from scipy.ndimage import maximum_filter1d, uniform_filter1d
def niveau(x, w=.05): return np.sqrt(np.maximum(0, uniform_filter1d((x ** 2).mean(1).astype(np.float64), int(w * R))))
def comprime(x, seuil, ratio, w=.12): l = niveau(x, w); g = np.where(l > seuil, (np.maximum(l, 1e-6) / seuil) ** (1 / ratio - 1), 1); return x * g[:, None]
def monte_niveau(x, cible, maxi):  # remonte les passages faibles
    l = np.maximum(niveau(x, 1.5), 1e-4); g = np.clip(cible / l, .6, maxi); g = uniform_filter1d(g, int(.8 * R), mode='nearest'); return x * g[:, None]
MUS = monte_niveau(MUS, .16, 4.5); g = np.ones(N); T = np.arange(N) / R
x, y = zip(*MP.VOLUME); MUS *= np.interp(T, x, y)[:, None]
JEU = np.tanh(comprime(filt(JEU, 55, 'high'), .11, 3.2) * 1.5); PER = np.tanh(PER * 1.1); IMP = np.tanh(IMP); VOI = comprime(filt(VOI, 140, 'high'), .12, 3)
sc = np.clip(niveau(IMP, .08) * 2.2 + niveau(PER, .04) * .9, 0, .6); vx = np.clip(niveau(VOI, .15) * 4, 0, .5); MUS *= (1 - sc * .7)[:, None] * (1 - vx * .7)[:, None]; JEU *= (1 - vx * .7)[:, None] * (1 - sc * .3)[:, None]
G = MP.MIX; M = MUS * G['mus'] + PER * G['per'] + JEU * G['jeu'] + VOI * G['voi'] + IMP * G['imp'] + AMB * G['amb']
for a, b in MP.SILENCES: M *= np.interp(T, [a - .012, a, b, b + .004], [1, G.get('sil', .0), G.get('sil', .0), 1])[:, None]
M = filt(M, 28, 'high'); M = comprime(M, .22, 2.2, .2); M *= 1.08
cr = np.abs(M).max(1); n = int(.004 * R); from scipy.ndimage import maximum_filter1d, uniform_filter1d; en = maximum_filter1d(cr, 2 * n); gl = np.minimum(1, .89 / np.maximum(en, 1e-6)); gl = uniform_filter1d(gl, 2 * n); M *= gl[:, None]; M = np.clip(M, -.93, .93)
z = int(.9 * R); e = int(MP.DUREE * R); M = M[:e]; M[-z:] *= np.linspace(1, 0, z)[:, None] ** 1.5
import wave; w = wave.open(sys.argv[3], 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(R); w.writeframes((M * 32767).astype('<i2').tobytes()); w.close()
for n_, b in (('mus', MUS), ('per', PER), ('jeu', JEU), ('voi', VOI), ('imp', IMP)): print(n_, ' '.join('%4.0f' % (20 * np.log10(max(1e-5, np.sqrt((b[int(t * R):int((t + 4) * R)] ** 2).mean()) * G[n_]))) for t in range(0, int(MP.DUREE), 12)))
np.save('son/pistes.npy', np.zeros(1)); print(nb, 'sons de jeu ; introuvables :', manque)
