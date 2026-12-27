import numpy as np, os, sys, wave, subprocess, math
from scipy.signal import butter, sosfilt, resample_poly, fftconvolve
from plans import *
R = 48000; N = DUREE * R; rng = np.random.default_rng(3); S = '/tmp/claude-0/s/890200121774/scratchpad'
def env(n, a, d): t = np.arange(n) / R; return np.minimum(1, t / a) * np.exp(-t / d)
def filt(x, f, k='low', o=4): return sosfilt(butter(o, f, k, fs=R, output='sos'), x, axis=0)
M = np.zeros((N, 2))
def met(x, t, g=1, p=0):
    i = int(t * R); x = x if x.ndim == 2 else np.stack([x * (1 - max(0, p)), x * (1 + min(0, p))], 1); n = min(len(x), N - i)
    if n > 0: M[i:i + n] += x[:n] * g
def scie(f, n, dt=(0, .006, -.007)):
    t = np.arange(n) / R; return sum(((t * f * (1 + d) + rng.random()) % 1) * 2 - 1 for d in dt) / len(dt)
def grosse():
    n = int(.45 * R); t = np.arange(n) / R; return np.tanh(2.2 * np.sin(2 * np.pi * (46 * t + 9 * (1 - np.exp(-t * 32)))) * np.exp(-t * 7)) + .3 * env(n, .001, .004) * rng.normal(size=n)
def caisse():
    n = int(.5 * R); return filt(rng.normal(size=n), [900, 7000], 'band', 2) * env(n, .001, .09) + .7 * np.sin(2 * np.pi * 185 * np.arange(n) / R) * env(n, .001, .06)
def char(): n = int(.06 * R); return filt(rng.normal(size=n), 7500, 'high') * env(n, .001, .015)
def metal():
    n = int(.9 * R); t = np.arange(n) / R; return sum(np.sin(2 * np.pi * f * t + i) * np.exp(-t * (4 + i)) for i, f in enumerate((311, 523, 812, 1247, 1931))) / 5
def boum(l=3.5):
    n = int(l * R); t = np.arange(n) / R; b = np.sin(2 * np.pi * (31 * t + 14 * (1 - np.exp(-t * 6)))) * np.exp(-t * 1.3)
    c = filt(scie(36.7, n) + scie(55, n) + .7 * scie(73.4, n), 620) * np.exp(-t * 1.1); return np.tanh(1.5 * (b + .8 * c + .25 * filt(rng.normal(size=n), 900) * np.exp(-t * 5)))
def montee(l):
    n = int(l * R); t = np.linspace(0, 1, n); x = rng.normal(size=n); o = np.zeros(n)
    for a, f in ((0, 500), (.33, 1500), (.66, 4500)): o += filt(x, [f * .5, f * 1.6], 'band', 2) * np.exp(-((t - a - .25) / .28) ** 2)
    return (o + .25 * scie(73.4, n) * t) * t ** 2
def nappe(ac, l, coupe):
    n = int(l * R); t = np.arange(n) / R; e = np.minimum(1, t / .6) * np.minimum(1, (l - t) / .5)
    return np.stack([filt(sum(scie(f, n) for f in ac), coupe) * e for _ in (0, 1)], 1) / len(ac)
re, sib, sol, la = [73.42, 110, 146.83, 174.61], [58.27, 116.54, 146.83, 174.61], [49, 98, 146.83, 233.08], [55, 110, 138.59, 164.81]
SUITE = [re, sib, sol, la]
# intro
met(nappe([36.7, 73.4, 110], 8, 260), 0, .55)
for t in (0, 1.5, 3, 4, 5, 6, 6.5, 7, 7.25, 7.5, 7.75): met(grosse(), t, .5 if t < 6 else .6)
met(montee(3), 5, .5); met(boum(), 8, 1.0); met(boum(2.5), 0, .45)
met(nappe(re, 4, 420), 8, .4); met(montee(1.6), 10.4, .5)
def rythme(a, b, fort):
    t = a; k = 0
    while t < b - .01:
        ac = SUITE[int((t - a) // 2) % 4]
        if k % 4 == 0: met(grosse(), t, .85)
        if fort and k % 16 in (7, 14): met(grosse(), t, .6)
        if k % 8 == 4: met(caisse(), t, .55)
        met(char(), t, .22 if k % 2 else .1, .3 if k % 4 == 1 else -.3)
        if k % 16 in (3, 11): met(metal(), t, .12, .5 if k % 16 == 3 else -.5)
        n = int(.13 * R); met(filt(scie(ac[0] * (2 if k % 8 in (3, 6) else 1), n), 700 + 500 * math.sin(k / 9) + (500 if fort else 0)) * env(n, .003, .07), t, .75)
        if fort: n = int(.12 * R); met(scie(ac[1 + k % 3] * 2, n) * env(n, .002, .04), t, .13, .6 * math.sin(k))
        t += .125; k += 1
    t = a
    while t < b - .01: met(nappe(SUITE[int((t - a) // 2) % 4], 2.2, 900 if fort else 600), t, .3); t += 2
rythme(12, 32, False); rythme(48, 58, True)
met(boum(), 12, .8); met(boum(), 48, 1); met(montee(2), 30, .35); met(boum(3), 32, .7)
for i in range(7): met(nappe(SUITE[i % 4], 2.3, 1100), 32 + 2 * i, 1.15)
for i in range(56):  # arpège clair
    n = int(.6 * R); t = np.arange(n) / R; f = SUITE[(i // 8) % 4][(0, 1, 2, 3, 2, 1, 3, 2)[i % 8]] * 4
    met((np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * env(n, .004, .16), 32 + i * .25, .24, .6 * math.sin(i * 1.7))
for t in (34, 37, 40, 43): met(grosse(), t, .55)
met(montee(2.4), 45.6, .75)
for t in (46, 46.5, 47, 47.25, 47.5, 47.625, 47.75, 47.875): met(grosse(), t, .6)
met(boum(6), 58, 1.1); met(nappe(re, 6, 500), 58, .45)
ri = rng.normal(size=(int(1.8 * R), 2)) * np.exp(-np.arange(int(1.8 * R)) / R * 3)[:, None]; ri = filt(ri, [250, 5000], 'band', 2); ri /= np.sqrt((ri ** 2).sum(0))
M = M + .22 * np.stack([fftconvolve(M[:, c], ri[:, c])[:N] for c in (0, 1)], 1)
# sons du jeu
J = np.zeros((N, 2)); cache = {}; manque = set()
def lit(n):
    if n not in cache:
        for b in ('ns', 'valve'):
            p = f'{S}/jeu/{b}/sound/{n}'
            if os.path.exists(p):
                q = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', p, '-f', 'f32le', '-ac', '1', '-ar', str(R), '-'], capture_output=True).stdout; cache[n] = np.frombuffer(q, '<f4'); break
        else: cache[n] = None; manque.add(n)
    return cache[n]
nb = 0
for deb, dur, src, pl, dec, mode in PLANS:
    cam = [list(map(float, l.split())) for l in open(f'cam/F{src}.txt') if int(l.split()[0]) == pl]; t0 = cam[0][1] + dec; libre = cam[0][7] > 0
    LG = [w for w in (l.strip().split('|') for l in open(f'out/{src}-avant-sons.txt')) if len(w) == 8 and 'media/' not in w[1] and t0 - .3 < float(w[0]) < t0 + dur + 1]
    vu = {}; suite = {}
    for k in range(len(LG) - 1, -1, -1):  # un son en remplace un autre sur la même voie du même joueur
        c = (LG[k][2], LG[k][3]); LG[k].append(suite.get(c, 1e9) if LG[k][3] not in '0' else 1e9); suite[c] = float(LG[k][0])
    for w in LG:
        c = (w[1], w[2]); pt = vu.get(c, -9)
        if float(w[0]) - pt < .05: continue
        vu[c] = float(w[0])
        t = float(w[0]) - t0
        if not -.25 <= t < dur - .03: continue
        x = lit(w[1].lstrip('*!'))
        if x is None: continue
        vol, att, h = float(w[4]), float(w[5]), int(w[6]); p = list(map(float, w[7].split())); g, pan = vol, 0
        if libre:
            q = min(cam, key=lambda c: abs(c[1] - t0 - t)); d = [p[i] - q[2 + i] for i in range(3)]; di = math.hypot(*d); g *= max(0, 1 - di * att / 1000)
            a = math.radians(q[6]); pan = .6 * (d[0] * math.sin(a) - d[1] * math.cos(a)) / max(di, 40)
        if g <= .02: continue
        if h != 100: x = np.interp(np.arange(0, len(x), h / 100), np.arange(len(x)), x)
        i = int((deb + t) * R); n = min(len(x), int((dur - t + .25) * R), int(2.5 * R), int((max(0, w[8] - float(w[0])) + .05) * R) if w[8] < 1e8 else 10 ** 9)
        if n < 200: continue
        n = n
        y = x[:n].copy()
        if i < 0: continue
        z = min(n // 2, int(.08 * R)); y[n - z:] *= np.linspace(1, 0, z)
        J[i:i + n, 0] += (y * g * min(1, 1 - pan))[:max(0, N - i)]; J[i:i + n, 1] += (y * g * min(1, 1 + pan))[:max(0, N - i)]; nb += 1
# bascules : petit souffle
BAS = np.zeros((N, 2)); sv = M; M = BAS
for deb, dur, src, pl, dec, mode in PLANS:
    if mode[0] == 'volet':
        n = int((mode[2] - mode[1]) * R); u = np.linspace(0, 1, n); met(filt(rng.normal(size=n), [500, 2600], 'band', 2) * np.sin(np.pi * u) ** 2, deb + mode[1], .1)
    else:
        for t, m in mode[1:]: n = int(.35 * R); met(filt(rng.normal(size=n), [1200, 9000], 'band', 2) * env(n, .002, .06), deb + t, .4)
M = sv
J = J - filt(J, 90); pk = np.sqrt(np.convolve((J ** 2).mean(1), np.ones(9600) / 9600, 'same')); J = J / np.maximum(1, pk / .16)[:, None]; J = np.tanh(J * 1.3)
e = np.convolve(np.abs(J).max(1)[::480], np.ones(12) / 12, 'same'); duc = 1 - .3 * np.clip(np.repeat(e, 480)[:N] * 3, 0, 1)
M /= np.abs(M).max(); T = np.tanh(1.7 * (M * .95 * duc[:, None] + J * .5 + BAS * .5)); fo = np.ones(N); fo[-int(1.8 * R):] = np.linspace(1, 0, int(1.8 * R)); T *= fo[:, None]; T *= .84 / np.abs(T).max()
w = wave.open('out/son.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(R); w.writeframes((T * 32767).astype('<i2').tobytes()); w.close(); print(nb, 'sons placés ; introuvables :', manque)
