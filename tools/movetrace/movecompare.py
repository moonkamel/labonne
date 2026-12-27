#!/usr/bin/env python3
"""Compare deux relevés de mouvements. Code 0 : conformes, 1 : différents ou inutilisables."""
import csv, math, sys
MAX_POS, MAX_VEL = 0.1, 0.1   # unités, unités/s
def load(p):
    out = {}
    for r in csv.DictReader(open(p)): out.setdefault(r["scenario"], []).append([float(r[k]) for k in ("x", "y", "z", "vx", "vy", "vz")])
    return out
def main(a, b):
    a, b = load(a), load(b); ok = bool(a) and set(a) == set(b)
    if not ok: print("relevés vides ou scénarios différents :", sorted(a), sorted(b))
    for s in a:
        if s not in b: continue
        n = min(len(a[s]), len(b[s]))
        dp = [math.dist(p[:3], q[:3]) for p, q in zip(a[s], b[s])]; dv = [math.dist(p[3:], q[3:]) for p, q in zip(a[s], b[s])]
        way = sum(math.dist(p[:3], q[:3]) for p, q in zip(a[s], a[s][1:]))
        first = next((i for i in range(n) if dp[i] > MAX_POS or dv[i] > MAX_VEL), None)
        good = len(a[s]) == len(b[s]) and first is None and way > 1; ok &= good
        print(f"{'OK ' if good else 'NON'} {s:18} {len(a[s])}/{len(b[s])} pas, parcours {way:.0f}, écart max position {max(dp):.4f}, vitesse {max(dv):.4f}" + ("" if first is None else f", premier écart au pas {first}"))
    return 0 if ok else 1
if __name__ == "__main__": sys.exit(main(*sys.argv[1:3]))
