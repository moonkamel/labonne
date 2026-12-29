"""monte4.py <L> <sortie> [a b] : montage avant/après. Même courbe de lumière des deux côtés, aucune autre retouche.
VOLET : pour chaque plan, part de l'image (depuis la gauche) laissée à l'ancien rendu, au fil du temps."""
import sys, os, subprocess, functools; sys.path.insert(0, '../film2/py')
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
import plans4 as P
IPS = 60; INTRO = 3.2; FIN = 4.0; S = '/tmp/claude-0/s/890200121774/scratchpad'; cv2.setNumThreads(1)
ORDRE = 'hera umbra veil ulysses daimos pulse eclipse faceoff r04 q01 c5_1 s02 r15 s04 c2_1 r01 q07'.split()
VOLET = dict(hera=[(1.6, 1), (3.3, .5), (4.2, .5), (5.2, 0)], umbra=[(0, .5), (2.2, .74), (5.4, .26), (8, .5)], veil=[(2, 1), (3.6, 0)], ulysses=[(0, .5), (3, .25), (6.5, .75), (8, .6)],
 daimos=[(1.4, 0), (3, 1), (4.4, 1), (6, 0)], pulse=[(1.2, 1), (6.8, 0)], eclipse=[(2.2, 1), (3.8, 0)], faceoff=[(0, .5)], r04=[(1.3, 1), (2.4, 0)], q01=[(.9, 1), (1.7, 0)], c5_1=[(0, .5)],
 s02=[(1.1, 1), (2, 0)], r15=[(0, .5), (2.4, .5), (3.4, 0)], s04=[(1.2, 1), (2.1, 0)], c2_1=[(0, .5)], r01=[(.8, 1), (1.5, 0)], q07=[(0, .5), (2, .5), (3, 0)])
NOMS = dict(q01='ns_veil', r04='ns_veil', r15='ns_veil', s02='ns_hera', s04='ns_origin', r01='ns_eclipse', q07='ns_shiva', c5_1='co_umbra', c2_1='co_ulysses')
TOUS = {p[0]: p for p in P.BAL + P.COM}; PLANS = []; _i = round(INTRO * IPS)
def filme(n):
    """durée réellement filmée : l'enregistrement d'une partie peut s'arrêter avant la fin du trajet"""
    return min(float(open(f'rush/{n}-{m}-1920.txt').readlines()[-1].split()[1]) for m in ('avant', 'apres')) - P.debut(TOUS[n])
for n in ORDRE: k = int(min(TOUS[n][3], filme(n)) * IPS); PLANS.append((n, _i, k)); _i += k
NB = _i + round(FIN * IPS); DUREE = NB / IPS
def volet(n, u):
    V = VOLET[n]
    for (a, x), (b, y) in zip(V, V[1:]):
        if a <= u < b: q = (u - a) / (b - a); return x + (y - x) * q * q * (3 - 2 * q)
    return V[0][1] if u < V[0][0] else V[-1][1]
class Rush:
    """images d'un plan, appelées par leur instant : les deux rendus restent calés l'un sur l'autre"""
    def __init__(s, n, m, W, H, depuis=0):
        r = f'rush/{n}-{m}-1920'; T = np.array([float(l.split()[1]) for l in open(r + '.txt')]); s.t = T - P.debut(TOUS[n]); s.n = W * H * 3; s.f = (H, W, 3); s.i = -1; s.im = None
        s.p = subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-threads', '1', '-i', r + '.mp4', '-vf', f'scale={W}:{H}:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE, bufsize=s.n)
    def a(s, u):
        k = int(np.argmin(np.abs(s.t - u)))
        while s.i < k:
            b = s.p.stdout.read(s.n)
            if len(b) < s.n: break
            s.im = b; s.i += 1
        return np.frombuffer(s.im, np.uint8).reshape(s.f)
    def fin(s): s.p.kill(); s.p.wait()
COURBE = np.clip((np.arange(256) / 255) ** .84 * 255, 0, 255).astype(np.uint8)
def police(s): return ImageFont.truetype(S + '/film2/polices/cardo/cardo-latin-400-normal.ttf', max(8, round(s)))
@functools.lru_cache(None)
def texte(t, s, esp, W):
    K = W / 1920; f = police(s * K); e = esp * K; w = [f.getlength(c) for c in t]; im = Image.new('L', (int(sum(w) + e * len(t) + 60 * K), int(s * K * 2.2))); d = ImageDraw.Draw(im); x = 30 * K
    for c, l in zip(t, w): d.text((x, s * K * 1.5), c, font=f, fill=255, anchor='ls'); x += l + e
    g = np.asarray(im).astype(np.float32) / 255; return g[..., None], np.clip(cv2.GaussianBlur(g, (0, 0), 7 * K) * 1.3, 0, .8)[..., None]
def colle(T, B, x, y, a, bornes=None, c=(255, 244, 232)):
    if a <= .01: return
    g, o = B; h, w = g.shape[:2]; x, y = int(x), int(y); m = np.ones((1, w, 1), np.float32)
    if bornes: X = np.arange(x, x + w); m[0, (X < bornes[0]) | (X >= bornes[1])] = 0
    z = T[y:y + h, x:x + w].astype(np.float32); z = z * (1 - o * a * m) ; T[y:y + h, x:x + w] = np.clip(z * (1 - g * a * m) + g * a * m * np.array(c, np.float32), 0, 255)
def carton(W, H, u, d, bas):
    K = W / 1920; a = min(1, u / .7) * min(1, max(0, (d - u) / .6)); im = Image.open(S + '/film2/logo_nsr.png').convert('RGBA'); l = round(W * .56 * (1 + .012 * u)); im = im.resize((l, round(l * im.height / im.width)), Image.LANCZOS); F = Image.new('RGBA', (W, H), (4, 4, 6, 255)); F.alpha_composite(im, ((W - l) // 2, round(H * .43 - im.height / 2))); T = np.asarray(F.convert('RGB')).copy()
    for t, s, y, e in bas: B = texte(t, s, e, W); colle(T, B, (W - B[0].shape[1]) / 2, y * K, 1)
    return (T * a).astype(np.uint8)
def rendu(W, sortie, a, b):
    H = W * 9 // 16; K = W / 1920; q = ['-preset', 'veryfast', '-crf', '24'] if W < 1000 else ['-preset', 'medium', '-crf', '17', '-maxrate', '32M', '-bufsize', '40M']
    e = subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(IPS), '-i', '-', '-vf', 'scale=out_color_matrix=bt709', '-c:v', 'libx264', *q, '-pix_fmt', 'yuv420p', '-threads', '1', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', sortie], stdin=subprocess.PIPE); cour = None; R = []
    for i in range(a, b):
        if i < PLANS[0][1]: T = carton(W, H, i / IPS, INTRO, [('BEFORE  /  AFTER', 40, 760, 14)])
        elif i >= NB - round(FIN * IPS): T = carton(W, H, (i - NB) / IPS + FIN, FIN, [('Natural Selection © Unknown Worlds Entertainment   ·   Half-Life © Valve', 27, 860, 1), ('In-game footage of both versions, played by bots', 25, 910, 1)])
        else:
            n, d, k = next(p for p in PLANS if p[1] <= i < p[1] + p[2]); u = (i - d) / IPS; D = k / IPS
            if n != cour:
                for r in R: r.fin()
                R = [Rush(n, 'avant', W, H), Rush(n, 'apres', W, H)]; cour = n
            x = round(volet(n, u) * W); T = R[1].a(u).copy(); T[:, :x] = R[0].a(u)[:, :x]; T = COURBE[T]
            if 0 < x < W: L = np.clip(1 - np.abs(np.arange(W) - x) / (1.6 * K + .6), 0, 1)[None, :, None]; T = np.clip(T * (1 - L) + 245 * L, 0, 255).astype(np.uint8)
            o, r = texte('ORIGINAL', 40, 7, W), texte('REMASTERED', 40, 7, W); y = H - 118 * K; colle(T, o, 40 * K, y, 1, (0, x)); colle(T, r, W - 40 * K - r[0].shape[1], y, 1, (x, W))
            m = min(1, u / .4) * min(1, max(0, (3 - u) / .5)); m and colle(T, texte(NOMS.get(n, TOUS[n][4][0] if TOUS[n][4] else n), 30, 3, W), 40 * K, 36 * K, m * .9)
            f = 1 if i > PLANS[0][1] + 20 else (i - PLANS[0][1]) / 20; f = min(f, max(0, (NB - round(FIN * IPS) - i) / 30))
            if f < 1: T = (T * f).astype(np.uint8)
        e.stdin.write(T.tobytes())
    e.stdin.close(); e.wait()
if __name__ == '__main__':
    A = list(map(int, sys.argv[3:5])) or [0, NB]; rendu(int(sys.argv[1]), sys.argv[2], *A); print('fini', *A)
