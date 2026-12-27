"""Rejoue les démos et filme les plans du montage. usage : tourner_rush.py <largeur> <hauteur> <échantillons> [parallèles]"""
import sys, subprocess, os, importlib
from concurrent.futures import ThreadPoolExecutor
from outils import *; MP = importlib.import_module(os.environ.get('PLAN', 'montage_plan'))
sys.path.insert(0, '.')
W, H = map(int, sys.argv[1:3]); E = float(sys.argv[3]); E = int(E) if E >= 1 else E; N = int(sys.argv[4]) if len(sys.argv) > 4 else 2; filtre = sys.argv[5:] 
os.makedirs('rush', exist_ok=True); os.makedirs('cam/j', exist_ok=True)
tous = MP.PLANS + [Plan(p.a, p.d, p.sc, p.t, p.v, p.cam, 'avant') for p in MP.PLANS if 'duo' in p.fx]
plans = [p for p in tous if not os.path.exists(f'rush/{p.cle(W, E)}.ok') and (not filtre or p.sc in filtre)]
# une seule prise pour des plans identiques
vus = {}; [vus.setdefault(p.cle(W, E), p) for p in plans]; plans = list(vus.values())
jobs = []; MAXI = 900
for p in sorted(plans, key=lambda p: p.t):
    for j in jobs:
        if sum(q.n for q in j) + p.n <= MAXI and all(p.t > q.fin() + 1.2 or p.fin() + 1.2 < q.t for q in j): j.append(p); break
    else: jobs.append([p])
jobs.sort(key=lambda j: -sum(p.n for p in j)); print(len(plans), 'plans,', len(jobs), 'prises', flush=True)
def cams(p, k):
    pass
    T = p.T0(); a, b = p.t - .05, p.fin() + .06
    if p.cam is None: return [f'{k} {T+a:.4f} 0 0 0 0 0 0', f'{k} {T+b:.4f} 0 0 0 0 0 0']
    return lignes_cam(p, k, a, b)
def fait(a):
    i, j = a; nom = f'j{W}_{os.getpid()}_{i}'; c, r = [], []
    for k, p in enumerate(sorted(j, key=lambda p: p.t), 1):
        T = p.T0(); c += cams(p, k); r += [(T + x - (.05 if n == 0 else 0), T + y + (.06 if n == len(q) - 1 else 0), z) for q in [p.rythme(E)] for n, (x, y, z) in enumerate(q)]
    open(f'cam/j/{nom}.txt', 'w').write('\n'.join(c) + '\n'); open(f'cam/j/{nom}-r.txt', 'w').write('\n'.join('%.4f %.4f %.1f' % x for x in r) + '\n')
    open(f'cam/j/{nom}-s.txt', 'w').write('\n'.join('%.3f %d' % (p.t - .75, int(p.sc[1:]) if p.cam is None else -1) for p in sorted(j, key=lambda p: p.t)) + '\n')
    for essai in range(2):
        subprocess.run(['xvfb-run', '-a', '-s', f'-screen 0 {W}x{H}x24', 'bash', f'{S}/demos/rejoue.sh', 'essai_ensl', j[0].mode, f'{S}/film3/cam/j/{nom}.txt', f'../film3/rush/{nom}', '60', str(W), str(H), '7000'], env=dict(os.environ, NSR_SUIVI=f'{S}/film3/cam/j/{nom}-s.txt', NSR_LISSE=f'{S}/demos/lisse.bin', NSR_PIVOT_BRUT='1', LPT='1', NSR_RYTME=f'{S}/film3/cam/j/{nom}-r.txt'), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try: vues = {l.split()[0] for l in open(f'rush/{nom}.txt')}
        except OSError: vues = set()
        if len(vues) == len(j): break
        print('à refaire', j[0].sc, len(vues), '/', len(j), flush=True)
    else: return
    for k, p in enumerate(sorted(j, key=lambda p: p.t), 1): open(f'rush/{p.cle(W, E)}.ok', 'w').write(f'{nom} {k}')
    print('ok', j[0].sc, len(j), flush=True)
with ThreadPoolExecutor(N) as ex: list(ex.map(fait, enumerate(jobs)))
