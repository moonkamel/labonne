"""assemble le film. usage : monte.py <L image> <H image> <échantillons> <langue> <sortie> [t0 t1]"""
import sys, subprocess, os, math
sys.path.insert(0, 'py'); import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
from outils import *; import montage_plan as MP
W, h = map(int, sys.argv[1:3]); E = float(sys.argv[3]); E = int(E) if E >= 1 else E; LG, SORTIE = sys.argv[4:6]; T0 = float(sys.argv[6]) if len(sys.argv) > 6 else 0; T1 = float(sys.argv[7]) if len(sys.argv) > 7 else MP.DUREE
H = round(W * 9 / 16 / 2) * 2; Y = (H - h) // 2; K = W / 1920; F = IPS; cv2.setNumThreads(1)
x = np.arange(256) / 255.0
def lut(gain):
    y = np.clip(x * gain, 0, 4); y = np.where(y > .8, .8 + .2 * np.tanh((y - .8) / .2), y); y = y ** .88; s = y * y * (3 - 2 * y); y = y * .62 + s * .38
    r = y + .020 * (y - .45) + .012 * np.sin(np.pi * y); g = y; b = y - .012 * (y - .4) * 1.5 + .016 * (1 - y) ** 2 * np.minimum(1, y * 8)
    return np.clip(np.stack([r, g, b], 1) * 255, 0, 255).astype(np.uint8).reshape(256, 1, 3)
# étalonnage des combats : contraste plus franc, tons chauds
_c = x * x * (3 - 2 * x); _c = x * .80 + _c * .20
CHAUD = np.clip(np.stack([_c * 1.02 + .006, _c, _c * .955], 1) * 255, 0, 255).astype(np.uint8).reshape(256, 1, 3)
yy, xx = np.mgrid[0:h, 0:W].astype(np.float32); rr = ((xx / W - .5) * 1.0) ** 2 + ((yy / h - .5) * .55) ** 2; VIG = np.clip(1.03 - .85 * rr, 0, 1)[..., None].astype(np.float32)
class Rush:
    def __init__(s, p, mode=None):
        q = p; s.p = None; s.der = np.zeros((h, W, 3), np.uint8)
        if mode: q = Plan(p.a, p.d, p.sc, p.t, p.v, p.cam, mode)
        if not os.path.exists(f'rush/{q.cle(W, E)}.ok'): print('manque', p.sc, p.a); return
        nom, k = open(f'rush/{q.cle(W, E)}.ok').read().split(); L = [l.split() for l in open(f'rush/{nom}.txt')]; I = [i for i, l in enumerate(L) if l[0] == k]; T = p.T0(); s.t = np.array([float(L[i][1]) for i in I]) - T; s.i = 0; s.der = None
        s.p = subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-ss', f'{max(0, (I[0] - .5) / 60):.5f}', '-i', f'rush/{nom}.mp4', '-frames:v', str(len(I)), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE, bufsize=W * h * 3)
    def lis(s):
        b = s.p.stdout.read(W * h * 3)
        if len(b) == W * h * 3: s.der = np.frombuffer(b, np.uint8).reshape(h, W, 3)
        s.i += 1; return s.der
    def image(s, a, b):
        """moyenne des images filmées entre a et b (flou de mouvement)"""
        if s.p is None: return s.der
        while s.i < len(s.t) - 1 and s.t[s.i] < a - 1e-4 and s.t[min(len(s.t) - 1, s.i + 1)] <= a + 1e-4: s.lis()
        m = None; n = 0
        while s.i < len(s.t) and (s.t[s.i] < b - 1e-4 or s.der is None):
            im = s.lis().astype(np.float32); m = im * im if m is None else m + im * im; n += 1
        if n == 0: return s.der
        return np.sqrt(m / n).astype(np.uint8) if n > 1 else s.der
    def fin(s):
        if s.p: s.p.kill(); s.p.wait()
def imp(L, u, tau):
    """somme d'impulsions qui retombent"""
    return sum(f * math.exp(-(u - t) / tau) for t, f in L if u >= t) if L else 0
rng = np.random.default_rng(5); bruit = rng.normal(size=(4000, 3))
def lisse(u, i): a = u * 26; k = int(a); f = a - k; f = f * f * (3 - 2 * f); return bruit[k % 4000][i] * (1 - f) + bruit[(k + 1) % 4000][i] * f
expo = {}
def regle(p, im):
    """exposition automatique qui suit doucement la lumière (0,8 s), sans pomper sur les tirs"""
    q = id(p); m = cv2.cvtColor(im[::8, ::8], cv2.COLOR_RGB2GRAY); a = np.percentile(m, 60) / 255; hi = np.percentile(m, 95) / 255
    g = min(2.6, max(1.0, (.34 / max(a, .02)) ** .64)); g = math.log(min(g, max(1.05, 1.3 / max(hi, .2))) * p.fx.get('expo', 1))
    expo[q] = g if q not in expo else expo[q] + (g - expo[q]) * (1 / 60 / .8)
    return lut(math.exp(expo[q]))
def traite(p, im, u, brut=False):
    fx = p.fx
    if not brut:
        im = cv2.LUT(im, regle(p, im)).astype(np.float32); m = im @ np.array([.3, .59, .11], np.float32); im = np.clip(m[..., None] + (im - m[..., None]) * (1.0 if fx.get('hud') else 1.12), 0, 255).astype(np.uint8)
    if fx.get('hud') and not brut and 'duo' not in fx: im = cv2.LUT(im, CHAUD)
    s = imp(fx.get('secousse'), u, .16); z = 1 + imp(fx.get('punch'), u, .14)
    if 'zoom' in fx: z *= doux(fx['zoom'], u, 1)
    if fx.get('secousse'): z *= 1.025
    a = 0
    if s > .02: a = lisse(u, 2) * s * .35
    if z != 1 or s > .02:
        M = cv2.getRotationMatrix2D((W / 2, h / 2), a, z); M[0, 2] += lisse(u, 0) * s * 9 * K; M[1, 2] += lisse(u, 1) * s * 9 * K; im = cv2.warpAffine(im, M, (W, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    r = imp(fx.get('radial'), u, .13)
    if r > .02:  # flou en étoile
        f = im.astype(np.float32); 
        for k in range(1, 6): f += cv2.warpAffine(im, cv2.getRotationMatrix2D((W / 2, h / 2), 0, 1 + r * .02 * k), (W, h), borderMode=cv2.BORDER_REFLECT)
        im = (f / 6).astype(np.uint8)
    c = imp(fx.get('punch'), u, .10) * 40 + imp(fx.get('chroma'), u, .12)
    if c > .3:
        k = max(1, int(c * 2 * K)); im = im.copy(); o = im.copy(); im[:, k:, 0] = o[:, :-k, 0]; im[:, :-k, 2] = o[:, k:, 2]
    if fx.get('mono'): g = cv2.cvtColor(im, cv2.COLOR_RGB2GRAY).astype(np.float32)[..., None]; m = fx['mono']; im = (im * (1 - m) + g * m).astype(np.uint8)
    for t, d in fx.get('inverse', ()):
        if t <= u < t + d: g = 255 - cv2.cvtColor(im, cv2.COLOR_RGB2GRAY); im = np.stack([g, g, g], 2)
    b = cv2.GaussianBlur(cv2.resize(np.maximum(im, 175) - 175, (W // 8, h // 8), interpolation=cv2.INTER_AREA), (0, 0), 9 * K + .5)
    f = (im.astype(np.float32) + cv2.resize(b, (W, h)).astype(np.float32) * .85) * VIG
    l = imp(fx.get('flash'), u, .085)
    if l > .01: k = min(1, l); f = f * (1 + 2.2 * k) + np.array([255, 246, 232], np.float32) * k * k * .8  # surexposition plutôt qu'un voile gris
    l = imp(fx.get('rouge'), u, .3)
    if l > .01: b_ = min(1, l) * np.clip(rr * 3.2 + .12, 0, .85)[..., None]; f = f * (1 - b_) + np.array([150, 6, 0], np.float32) * b_
    n = 1.0
    if 'fondu' in fx: n = min(1, max(0, u / fx['fondu']))
    if 'sortie' in fx: n *= min(1, max(0, (p.d - u) / fx['sortie']))
    if n < 1: f *= n * n
    return np.clip(f, 0, 255).astype(np.uint8)
import textes, feed
textes.prepare(W, H, h, Y, LG)
def compose(i, etat):
    t = i / F; im = None
    for p in MP.PLANS:
        if p.i0 <= i < p.i0 + p.n:
            u = (i - p.i0) / F; duo = 'duo' in p.fx
            if etat.get('p') is not p:
                for r in etat.get('r', ()): r.fin()
                etat['p'] = p; etat['r'] = [Rush(p, 'avant'), Rush(p, 'apres')] if duo else [Rush(p)]
                if i > p.i0: 
                    for r in etat['r']: r.image(p.src_a(0), p.src_a(u))
            I = [r.image(p.src_a(u), p.src_a(u + 1 / F)) for r in etat['r']]
            if duo:
                v = p.fx['duo']; x = int(W * min(1, max(0, 1 - (lambda q: q * q * (3 - 2 * q))(min(1, max(0, (u - v[0]) / (v[1] - v[0]))))))); im = traite(p, I[1], u); o = traite(p, cv2.convertScaleAbs(I[0], alpha=p.fx.get('go', 1.0)), u, True); im = im.copy(); im[:, :x] = o[:, :x]
                if 0 < x < W: L = np.clip(1 - np.abs(np.arange(W) - x) / (46 * K), 0, 1) ** 3; L[max(0, x - 1):x + 2] = 1; im = np.clip(im + (L[None, :, None] * np.array([255, 200, 140])), 0, 255).astype(np.uint8)
                etat['x'] = x
            else: im = traite(p, I[0], u)
            break
    T = np.zeros((H, W, 3), np.uint8)
    if im is not None: T[Y:Y + h] = im
    p = etat.get('p')
    if im is not None and p is not None and p.fx.get('hud') and p.a <= t < p.a + p.d: T = feed.pose(T, p, t - p.a, K, W, Y, h)
    return textes.pose(T, t, etat)
if __name__ == '__main__':
    n0, n1 = round(T0 * F), round(T1 * F); q = ['-preset', 'veryfast', '-crf', '24'] if W < 1000 else ['-preset', 'medium', '-crf', '14']; etat = {}; e = subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(F), '-i', '-', '-c:v', 'libx264', *q, '-pix_fmt', 'yuv420p', '-threads', '1', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-vf', 'scale=out_color_matrix=bt709', SORTIE], stdin=subprocess.PIPE)
    for i in range(n0, n1): e.stdin.write(compose(i, etat).tobytes())
    e.stdin.close(); e.wait(); print('fini', T0, T1)
