from outils import *; import sys
for n in sys.argv[1:]:
    T=float(open(f'scenes/{n}.txt').readline().split()[1]); K={l.split()[1]:l.split()[3] for l in open(f'scenes/{n}.txt') if l[0]=='A'}; M={}
    for l in open(f'mes/{n}-journal.txt'):
        w=l.split()
        if len(w)<12 or w[1]=='SPEC': continue
        t=float(w[0])-T
        if t>0 and w[-1]!='0' and w[1] not in M: M[w[1]]=round(t,2)
    print(n,open(f'scenes/{n}.carte').read().strip(),K['H'],' '.join(f'{k}:{K.get(k)}@{t}' for k,t in M.items()))
