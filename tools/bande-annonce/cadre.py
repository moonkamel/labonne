"""cadre.py <enregistrement> <carte> <sortie> [n] : cherche les moments de combat et des places de caméra dégagées."""
import sys, struct, random, math
import numpy as np
r, carte, sortie = sys.argv[1:4]; N = int(sys.argv[4]) if len(sys.argv) > 4 else 8
S = '/tmp/claude-0/s/890200121774/scratchpad'
b = open(f'{S}/ns-remastered/work/ns/maps/{carte}.bsp', 'rb').read()
L = [struct.unpack_from('<ii', b, 4 + 8 * i) for i in range(15)]
planes = np.frombuffer(b, '<f4', L[1][1] // 4, L[1][0]).reshape(-1, 5)[:, :4].tolist()
nodes = [struct.unpack_from('<ihh', b, L[5][0] + 24 * i) for i in range(L[5][1] // 24)]
leafs = [struct.unpack_from('<i', b, L[10][0] + 28 * i)[0] for i in range(L[10][1] // 28)]
def vide(p):
    n = 0
    while n >= 0:
        pl, a, c = nodes[n]; q = planes[pl]
        n = a if p[0] * q[0] + p[1] * q[1] + p[2] * q[2] >= q[3] else c
    return leafs[-n - 1] == -1
def voit(a, c, pas=7):
    d = math.dist(a, c); k = max(1, int(d / pas))
    return all(vide([a[j] + (c[j] - a[j]) * i / k for j in range(3)]) for i in range(1, k))
def large(p, m=20): return all(vide([p[0] + x * m, p[1] + y * m, p[2] + z * m * .6]) for x in (-1, 0, 1) for y in (-1, 0, 1) for z in (-1, 0, 1))
F = {}
for l in open(f'{S}/film/mes/{r}-journal.txt'):
    w = l.split()
    if len(w) < 16 or w[4] == '0': continue
    F.setdefault(float(w[0]), {})[int(w[1])] = (int(w[2]), w[15].split('/')[-1][:-4], float(w[5]), tuple(map(float, w[6:9])), int(w[12]), float(w[11]), float(w[10]))
T = sorted(F)
def fin():  # temps de l'enregistrement, d'après la démo : du début à la fin du suivi
    import re
    return T[0], T[-1]
P = {'alien5': 3.2, 'alien4': 2.4, 'alien3': 2, 'alien2': 1.2, 'alien1': 1.1, 'soldier': 1, 'heavy': 1.6, 'jetpack': 1.5}
def vifs(t): return [v for v in F[t].values() if v[2] > 0 and v[0] and v[1] in P]
def t2(t, k=0): return min(T, key=lambda x: abs(x - t)) if k == 0 else 0
D = 3.6; cand = []; random.seed(5)
i0 = [i for i, t in enumerate(T) if t > float(sys.argv[5]) and t < float(sys.argv[6]) - D] if len(sys.argv) > 6 else range(len(T))
for i in list(i0)[::5]:
    t = T[i]; g = [T[j] for j in range(i, min(len(T), i + int(D * 10) + 1), 4)]
    if g[-1] - t < D - .7: continue
    for c in vifs(T[min(i + 18, len(T) - 1)]):
        if c[1] == 'soldier': continue
        s = 0
        for u in g:
            m = [v for v in vifs(u) if math.dist(v[3], c[3]) < 420]
            a = [v for v in m if v[0] == 2]; h = [v for v in m if v[0] == 1]
            if a and h: s += min(4, sum(P[v[1]] for v in a)) + min(3, len(h)) + 1.2 * sum(v[4] & 1 for v in m)
        cand.append((s, t, c[3], g))
cand.sort(key=lambda c: -c[0]); pris = []; out = open(sortie, 'w'); n = 0
for s, t, c, g in cand:
    if any(abs(t - q) < D + .3 for q, d in pris): continue
    best = None
    def cible(u):
        m = [(v, P[v[1]]) for v in vifs(u) if math.dist(v[3], c) < 480]
        if not m: return c
        w = sum(k for _, k in m); return tuple(sum(v[3][j] * k for v, k in m) / w for j in range(3))
    C = [cible(u) for u in g]
    for _ in range(420):
        a = random.uniform(0, 6.283); d = random.uniform(150, 460); q = (c[0] + d * math.cos(a), c[1] + d * math.sin(a), c[2] + random.uniform(-10, 110))
        if not vide(q) or not large(q): continue
        k = 0; m0 = 0
        for u, w in list(zip(g, C))[::2]:
            dx, dy, dz = (w[m] - q[m] for m in range(3)); h = math.hypot(dx, dy, dz) or 1; kt = 0; eq = set()
            for v in vifs(u):
                e = math.dist(v[3], q)
                if e < 105: kt -= 4 * P[v[1]]; continue          # trop près : bouche l'image
                if e > 640: continue
                co = sum((v[3][m] - q[m]) * x for m, x in enumerate((dx, dy, dz))) / e / h
                if co < .78 or not voit(q, v[3]): continue
                eq.add(v[0]); kt += P[v[1]] * (1.3 if v[0] == 2 else 1) * min(1.15, 260 / e) * (1 if co > .9 else .6) * (1.5 if v[4] & 1 else 1)
            if len(eq) == 2: kt *= 1.6
            if h < 120: kt *= .5
            k += min(kt, 16)
        if best is None or k > best[0]: best = (k, q)
    if not best or best[0] < 14: continue
    k, q = best; pris.append((t, c)); n += 1
    # léger travelling de côté si la place le permet
    dv = (C[0][1] - q[1], q[0] - C[0][0]); l = math.hypot(*dv) or 1; tr = 0
    for e in (55, 35, 18, -55, -35, -18):
        z = (q[0] + dv[0] / l * e, q[1] + dv[1] / l * e, q[2])
        if large(z, 14) and voit(q, z): tr = e; break
    lis = None
    for j, u in enumerate(g):
        f = j / (len(g) - 1); o = (q[0] + dv[0] / l * tr * f, q[1] + dv[1] / l * tr * f, q[2])
        A = C[max(0, j - 2):j + 3]; w = [sum(x[m] for x in A) / len(A) for m in range(3)]
        lis = w if lis is None else [lis[m] * .55 + w[m] * .45 for m in range(3)]
        x, y, z = (lis[m] - o[m] for m in range(3))
        out.write(f"{n} {u:.2f} {o[0]:.1f} {o[1]:.1f} {o[2]:.1f} {-math.degrees(math.atan2(z - 6, math.hypot(x, y))):.2f} {math.degrees(math.atan2(y, x)):.2f} {90 - 6 * f:.1f}\n")
    print(n, f"{t:.1f}", f"action {s:.0f} vue {k:.0f}", {v[1] for v in vifs(g[len(g) // 2]) if math.dist(v[3], c) < 480}, flush=True)
    if n >= N: break
