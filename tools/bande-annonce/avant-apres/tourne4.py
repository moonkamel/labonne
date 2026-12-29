"""tourne4.py <L> <H> <images/s> <parallèles> <modes> [plans…] : filme les plans, dans l'ancien et le nouveau rendu"""
import sys, os, subprocess, time
from concurrent.futures import ThreadPoolExecutor
import plans4 as P
W, H, I, N = map(int, sys.argv[1:5]); M = sys.argv[5].split(','); F = sys.argv[6:]
def fait(a):
    p, m = a; n = f'{p[0]}-{m}-{W}'; t0 = P.debut(p); d = time.time()
    if os.path.exists(f'rush/{n}.ok'): return
    open(f'cam/{n}.txt', 'w').write('\n'.join(P.lignes(p, 1, t0)) + '\n')
    for _ in range(2):
        subprocess.run(['xvfb-run', '-a', '-s', f'-screen 0 {W}x{H}x24', 'bash', 'rejoue.sh', p[1], m, os.path.abspath(f'cam/{n}.txt'), f'rush/{n}', str(I), str(W), str(H), '5000'], env=dict(os.environ, NSR_RYTME=os.path.abspath(f'cam/{n}-r.txt'), LPT=os.environ.get('LPT', '2')), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        k = len(open(f'rush/{n}.txt').readlines()) if os.path.exists(f'rush/{n}.txt') else 0
        if k >= p[3] * I * .98: open(f'rush/{n}.ok', 'w').write(f'{t0}'); break
    print(n, k, 'images', round(time.time() - d), 's', flush=True)
L = [(p, m) for p in P.BAL + P.COM if not F or p[0] in F for m in M]
for p, m in L: t = P.debut(p); open(f'cam/{p[0]}-{m}-{W}-r.txt', 'w').write(f'{t-.05:.4f} {t+p[3]+.1:.4f} {I}\n')
with ThreadPoolExecutor(N) as ex: list(ex.map(fait, L))
