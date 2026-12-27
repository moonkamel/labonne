import numpy as np, subprocess, sys
from PIL import Image, ImageDraw, ImageFont
from plans import *
W, H = 1920, 1080; test = len(sys.argv) > 1
def police(s, st='Bold'): 
    p = subprocess.run(['fc-match', '-f', '%{file}|%{index}', f'Inter Display:style={st}'], capture_output=True, text=True).stdout.split('|'); return ImageFont.truetype(p[0], s, index=int(p[1]) & 0xffff)
def lignes(d, y, txt, f, c, esp=0):
    l = sum(d.textlength(x, f) + esp for x in txt) - esp if esp else d.textlength(txt, f); x = (W - l) / 2
    if not esp: d.text((x, y), txt, font=f, fill=c); return
    for ch in txt: d.text((x, y), ch, font=f, fill=c); x += d.textlength(ch, f) + esp
def etiquette(txt, c, droite):
    f = police(34); im = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(im); l = d.textlength(txt, f) + 3 * len(txt); x = W - 60 - l - 48 if droite else 60; y = H - 60 - 62
    d.rectangle((x, y, x + l + 48, y + 62), fill=(8, 10, 12, 190)); d.rectangle((x, y, x + 7, y + 62), fill=c + (255,)); u = x + 27
    for ch in txt: d.text((u, y + 10), ch, font=f, fill=(255, 255, 255, 255)); u += d.textlength(ch, f) + 3
    a = np.asarray(im).astype(np.float32); return a[..., :3], a[..., 3:] / 255
EO, ER = etiquette('ORIGINAL', (150, 155, 160), False), etiquette('REMASTER', (255, 140, 40), True)
def pose(im, e, k=1.0):
    y = slice(H - 130, H - 50); a = e[1][y] * k; im[y] = (im[y] * (1 - a) + e[0][y] * a).astype(np.uint8); return im
class Clip:
    def __init__(s, src, pl, dec, n):
        s.p = {}
        for m, c in (('O', 'avant'), ('R', 'apres')):
            T = [l.split() for l in open(f'out/{src}-{c}.txt')]; i0 = next(i for i, l in enumerate(T) if int(l[0]) == pl); i1 = i0
            while i1 < len(T) and int(T[i1][0]) == pl: i1 += 1
            t0 = float(T[i0][1]); a = min(range(i0, i1), key=lambda i: abs(float(T[i][1]) - t0 - dec)); s.t = [float(x[1]) for x in T[a:i1]]
            if i1 - a < n: print('plan court', src, pl, i1 - a, n)
            s.p[m] = (subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-ss', f'{(a + .5) / F - 1 / F if a else 0:.4f}', '-i', f'out/{src}-{c}.mp4', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE, bufsize=10 ** 8), [None])
            s.p[m][1].append(float(T[a][1]))
        assert abs(s.p['O'][1][1] - s.p['R'][1][1]) < .02, (src, pl, 'décalé')
    def suiv(s):
        r = {}
        for m, (p, d) in s.p.items():
            b = p.stdout.read(W * H * 3)
            if len(b) == W * H * 3: d[0] = np.frombuffer(b, np.uint8).reshape(H, W, 3)
            r[m] = d[0]
        return r
    def fin(s):
        for p, _ in s.p.values(): p.kill(); p.wait()
def carton(a, b, u, d):
    im = Image.new('RGB', (W, H), (4, 5, 7)); g = ImageDraw.Draw(im); k = min(1, u / .35, max(0, (d - u) / .25)); c = lambda r: tuple(int(4 + (x - 4) * k) for x in r)
    lignes(g, 420, a, police(118, 'ExtraBold'), c((245, 246, 248))); lignes(g, 585, b, police(50, 'Medium'), c((255, 150, 60))); return np.array(im)
def titre(u, fond):
    k = min(1, u / .5); im = Image.fromarray((fond * (.22 * max(.0, 1 - u / 9))).astype(np.uint8)); g = ImageDraw.Draw(im); c = lambda r, q=k: tuple(int(x * q) for x in r)
    lignes(g, 350, 'NATURAL SELECTION', police(136, 'ExtraBold'), c((248, 248, 250)), 6); lignes(g, 520, 'REMASTERED', police(78, 'SemiBold'), c((255, 140, 40)), 34)
    q = min(1, max(0, (u - 1.2) / .6)); 
    if q: lignes(g, 700, 'En cours de développement', police(44, 'Medium'), c((225, 228, 232), q))
    q = min(1, max(0, (u - 2) / .6))
    if q: lignes(g, 940, 'Natural Selection © Unknown Worlds Entertainment   ·   Half-Life © Valve', police(27, 'Medium'), c((165, 170, 176), q)); lignes(g, 982, 'Images tirées du jeu : batailles entre robots, rejouées à l’identique dans les deux versions.', police(27, 'Medium'), c((165, 170, 176), q))
    return np.array(im)
enc = subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(F), '-i', '-', '-i', 'out/son.wav', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-vf', 'scale=out_color_matrix=bt709', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-shortest', 'out/bande-annonce.mp4'], stdin=subprocess.PIPE)
cur = None; clip = None; der = np.zeros((H, W, 3), np.uint8)
for i in range(DUREE * F):
    t = i / F + 1e-6; im = None
    for a, d, x, y in CARTONS:
        if a <= t < a + d: im = carton(x, y, t - a, d)
    for P in PLANS:
        if P[0] <= t < P[0] + P[1]:
            if cur is not P:
                if clip: clip.fin()
                clip = Clip(P[2], P[3], P[4], round(P[1] * F)); cur = P
            r = clip.suiv(); u = t - P[0]; m = P[5]
            if m[0] == 'volet':
                k = min(1, max(0, (u - m[1]) / (m[2] - m[1]))); k = k * k * (3 - 2 * k); x = int(W * (1 - k)); im = r['O'].copy(); im[:, x:] = r['R'][:, x:]
                if 0 < x < W: im[:, max(0, x - 2):x + 3] = 255
                if x > 420: im = pose(im, EO)
                if x < W - 420: im = pose(im, ER)
            else:
                c, tc = [(z[1], z[0]) for z in m if z[0] <= u + 1e-6][-1]; im = pose(r[c].copy(), EO if c == 'O' else ER)
                if tc > 0 and u - tc < .16: k = .55 * (1 - (u - tc) / .16); im = (im * (1 - k) + 255 * k).astype(np.uint8)
            der = r['R']
    if t >= FIN: im = titre(t - FIN, der)
    if im is None: im = np.zeros((H, W, 3), np.uint8)
    enc.stdin.write(im.tobytes())
enc.stdin.close(); enc.wait(); print('fini')
