"""textes, étiquettes, logo et générique"""
import numpy as np, cv2, math, functools
from PIL import Image, ImageDraw, ImageFont
import montage_plan as MP
P = '/tmp/claude-0/s/890200121774/scratchpad/film2/'
def prepare(W_, H_, h_, Y_, LG_): global W, H, h, Y, LG, K; W, H, h, Y, LG = W_, H_, h_, Y_, LG_; K = W / 1920; police.cache_clear()
@functools.lru_cache(None)
def police(s): return ImageFont.truetype(P + 'polices/cardo/cardo-latin-400-normal.ttf', max(6, round(s * K)))
def ligne(txt, s, y, esp, a, c=(255, 246, 236), halo=.5, cx=.5, flou=0):
    """une ligne centrée ; renvoie (bande RGB prémultipliée, y0)"""
    f = police(s); e = esp * K; w = [f.getlength(ch) for ch in txt]; L = sum(w) + e * (len(txt) - 1); hb = int(s * K * 2.6); im = Image.new('L', (W, hb)); d = ImageDraw.Draw(im); x = W * cx - L / 2; b = hb * .62
    for ch, l in zip(txt, w): d.text((x, b), ch, font=f, fill=255, anchor='ls', stroke_width=round(s * K / 62) if s > 60 else 0); x += l + e
    g = np.asarray(im).astype(np.float32) / 255
    if flou > .2: g = cv2.GaussianBlur(g, (0, 0), flou * K * 6)
    t = g + (cv2.GaussianBlur(g, (0, 0), 14 * K) * halo if halo else 0)
    return np.clip(t, 0, 1.4)[..., None] * np.array(c, np.float32) * a, np.clip(cv2.GaussianBlur(g, (0, 0), 10 * K) * 1.2, 0, 1)[..., None] * a * .55, int(y * K - b)
def colle(T, B, ombre=True):
    b, o, y = B; y0, y1 = max(0, y), min(H, y + len(b)); s = T[y0:y1].astype(np.float32); k = slice(y0 - y, y1 - y)
    if ombre: s *= 1 - o[k]
    T[y0:y1] = np.clip(s + b[k], 0, 255).astype(np.uint8)
def fenetre(t, a, b, e=.5, s=.4): return min(1, max(0, (t - a) / e)) * min(1, max(0, (b - t) / s))
@functools.lru_cache(None)
def logo(nom, larg):
    im = Image.open(P + nom).convert('RGBA'); im = im.resize((round(larg * K), round(larg * K * im.height / im.width)), Image.LANCZOS); a = np.asarray(im).astype(np.float32); a = np.pad(a, ((60, 60), (90, 90), (0, 0))); return a[..., :3] * a[..., 3:] / 255, a[..., 3] / 255
def etiq(T, txt, droite, a, x):
    if a <= .01: return
    f = police(54); w = sum(f.getlength(c) for c in txt) + 9 * K * (len(txt) - 1); pad = 54 * K; X = W - pad - w if droite else pad
    im = Image.new('L', (W, int(100 * K))); d = ImageDraw.Draw(im); q = X
    for c in txt: d.text((q, 70 * K), c, font=f, fill=255, anchor='ls'); q += f.getlength(c) + 9 * K
    g = np.asarray(im).astype(np.float32) / 255
    if droite: g[:, :max(0, x)] = 0
    else: g[:, max(0, x):] = 0
    y = Y + h - int(124 * K); s = T[y:y + len(g)].astype(np.float32); o = cv2.GaussianBlur(g, (0, 0), 7 * K)[..., None] * a; s = s * (1 - np.clip(o * 1.1, 0, .75)); T[y:y + len(g)] = np.clip(s + g[..., None] * a * np.array((255, 236, 214) if droite else (222, 226, 232)), 0, 255).astype(np.uint8)
def pose(T, t, etat):
    p = etat.get('p')
    if p is not None and 'duo' in p.fx and p.a <= t < p.a + p.d:
        u = t - p.a; a = 1 if not p.fx.get('etiq_doux') else min(1, u / .4); x = etat.get('x', W); etiq(T, 'ORIGINAL', False, a, x); etiq(T, 'REMASTER', True, a, x)
    for a, b, fr, en, s, y, esp, o in MP.TEXTES:
        if a <= t < b:
            u = t - a; txt = fr if LG == 'fr' else en; e = o.get('e', .35); k = fenetre(t, a, b, e, o.get('s', .3)); choc = math.exp(-u / .09) if o.get('choc') else 0
            colle(T, ligne(txt, s * (1 + .12 * choc), y, esp * (1 + u * o.get('ouvre', .06)), min(1.6, k * (1 + choc)), o.get('c', (255, 246, 236)), o.get('halo', .5), flou=(1 - min(1, u / e)) if o.get('net', True) else 0))
    L = MP.LOGO
    if t >= L:
        u = t - L; c, al = logo('logo_nsr.png', 1420); z = 1.0 + .035 * (1 - math.exp(-u / 6)) * 1.6 + .55 * math.exp(-u / .075); hh, ww = al.shape; M = cv2.getRotationMatrix2D((ww / 2, hh / 2), 0, z); M[0, 2] += (W - ww) / 2; M[1, 2] += H * .44 - hh / 2
        C = cv2.warpAffine(c, M, (W, H), flags=cv2.INTER_LINEAR); A = cv2.warpAffine(al, M, (W, H))
        q = min(1, max(0, (u - .9) / 1.5))  # reflet qui passe
        if 0 < q < 1: xs = np.arange(W)[None, :] / W; ys = np.arange(H)[:, None] / H; r = np.exp(-((xs - (.05 + q * 1.0) + (ys - .44) * .35) / .035) ** 2); C = C * (1 + 1.3 * r[..., None])
        G = cv2.resize(cv2.GaussianBlur(cv2.resize(C, (W // 6, H // 6)), (0, 0), 16 * K), (W, H)); fo = 1 + 2.2 * math.exp(-u / .22); fin = min(1, max(0, (MP.DUREE - .25 - t) / 1.0)) if t > MP.DUREE - 2 else 1
        T = np.clip((T.astype(np.float32) * (1 - A[..., None]) + C * min(2.1, 1.22 * fo) + G * (.55 + .8 * math.exp(-u / .4))) * fin, 0, 255).astype(np.uint8)
        for a, fr, en, s, y, esp, c2 in MP.GENERIQUE:
            k = min(1, max(0, (u - a) / .7)) * fin
            if k > 0: colle(T, ligne(fr if LG == 'fr' else en, s, y, esp, k, c2, .25), False)
    return T
