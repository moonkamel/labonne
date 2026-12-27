from outils import Plan
PLANS = []; TEXTES = []; C = [0.0]; REP = {}
def S(nom, *pts, **o): return ('suit', nom, list(pts), o)      # (u, angle, distance, hauteur, hauteur visée, champ)
def V(j, t, d, v=1, cam=None, **fx):
    """vue du joueur j (ou caméra libre) pendant d secondes de film, à partir de l'instant t de la partie"""
    fx.setdefault('hud', 1 if cam is None else 0); PLANS.append(Plan(C[0], d, f'm{j}', t, v, cam, **fx)); C[0] = round(C[0] + d, 3)
def R(k, t, *a): REP[k] = C[0]
def lent(d, a, b, v=.3): return [(0, 1), (max(.01, a - .25), 1), (a, v), (b, v), (min(d, b + .3), 1), (d, 1)]
# ---------------- ouverture : les deux camps se préparent
V(2, 148.3, 5, .6, S('H', (0, 168, 175, 44, 20, 66), (5, 196, 135, 36, 22, 62)), fondu=1.5, son=.6)
V(7, 150.3, 4.5, .6, S('H', (0, -30, 165, 26, 0, 52), (4.5, 22, 115, 8, 2, 44)), son=.6)
V(3, 153.4, 4.5, .7, S('H', (0, 160, 190, 46, 20, 66), (4.5, 200, 150, 40, 20, 62)), son=.7)
V(7, 153.1, 4, .9, son=.7, sortie=.12)
# ---------------- 1. premier contact
R('A', 0)
V(6, 158.4, 4.2, flash=[(0, .6)])
V(2, 159.6, 6.6)
V(7, 161.6, 3.2)
V(2, 173.6, 6.4)
V(2, 178.15, 3, [(0, .5), (.7, .3), (1.6, .3), (3, .7)], S('H', (0, 150, 118, 42, 10, 70), (3, 120, 105, 36, 8, 66)))
# ---------------- 2. la rampe
R('A2', 0)
V(4, 188.6, 5.6)
V(3, 191.4, 5.2)
V(2, 192.8, 5)
V(3, 198.2, 5.6)
V(7, 200.6, 4)
V(5, 201.6, 5)
V(7, 208.9, 2.4)
V(3, 209.6, 4.6)
V(8, 209.8, 4.8)
V(8, 212.6, 2.6, .4, S('H', (0, 42, 165, 44, 6, 66), (2.6, 18, 150, 34, 8, 60)))
# ---------------- 3. l'assaut
R('B', 0)
V(4, 214.6, 5.8, flash=[(0, .4)])
V(3, 219.6, 6.6)
V(2, 226.2, 5.8)
V(3, 228.0, 8)
V(4, 236.6, 5)
V(8, 237.6, 6.6)
V(5, 239.6, 3.4)
V(3, 246.0, 5.4)
V(5, 249.2, 4.2)
V(4, 249.6, 5)
V(4, 265.8, 5.8)
V(2, 267.2, 5.6)
V(2, 270.55, 3, [(0, .6), (.6, .3), (1.8, .3), (3, .8)], S('H', (0, 30, 130, 24, 26, 66), (3, -10, 115, 14, 28, 62)))
V(3, 271.6, 5.2)
# ---------------- 4. pas de repit
R('C', 0)
V(3, 280.8, 7.8, flash=[(0, .4)])
V(4, 281.4, 4.2)
V(4, 290.6, 5.4)
V(8, 292.0, 5.8)
V(2, 300.0, 5)
V(4, 301.2, 4.2)
V(8, 301.4, 5.4)
V(6, 311.0, 4)
V(5, 312.3, 6.6)
V(8, 311.4, 6.6)
V(4, 314.6, 3.6)
V(6, 320.95, 3.2)
# ---------------- 5. la revanche
R('D', 0)
V(3, 339.8, 6.2, flash=[(0, .4)])
V(5, 341.0, 4.6)
V(8, 341.4, 3.8)
V(4, 341.6, 4.6)
V(2, 350.6, 5)
V(3, 351.0, 4.8)
V(2, 365.8, 3)
V(2, 366.3, 3, [(0, .5), (.5, .3), (2, .3), (3, .6)], S('H', (0, 30, 130, 30, 14, 68), (3, -8, 112, 22, 14, 64)))
V(7, 370.45, 3)
V(4, 369.4, 3.2)
V(3, 370.4, 4.2)
V(3, 374.2, 5.4)
V(7, 379.55, 3.4)
V(6, 384.8, 5.4)
V(8, 385.4, 3.6)
# ---------------- 6. dernier assaut
R('E', 0)
V(4, 391.8, 5.4, flash=[(0, .4)])
V(3, 391.0, 3.6)
V(2, 390.4, 7.6, [(0, 1), (5.7, 1), (6.0, .3), (7, .3), (7.6, .3)])
LOGO = C[0] + .3; DUREE = round(LOGO + 9, 2)
A, A2, B, D_, E_ = (REP[k] for k in ('A', 'A2', 'B', 'D', 'E')); Cc = REP['C']
# ---------------- textes : début, fin, français, anglais, corps, y, espacement, options
TEXTES = [
 (1.0, 5.0, 'UN VRAI MATCH', 'A REAL MATCH', 92, 520, 26, dict(e=1.0, s=.5, ouvre=.01)),
 (1.8, 5.0, 'ENSL · 22 AVRIL 2012', 'ENSL GATHER  ·  22 APRIL 2012', 40, 620, 12, dict(e=1.0, s=.5, ouvre=.01, c=(235, 160, 110))),
 (5.6, 9.3, 'co_faceoff', 'co_faceoff', 76, 940, 8, dict(e=.7, s=.4, ouvre=.01)),
 (10.0, 13.8, 'DE VRAIS JOUEURS. CHAQUE TIR, CHAQUE MORSURE.', 'REAL PLAYERS.  EVERY SHOT.  EVERY BITE.', 50, 940, 8, dict(e=.7, s=.4, ouvre=.01)),
 (14.5, 17.7, 'ENTIÈREMENT REMASTERISÉ', 'FULLY REMASTERED', 64, 940, 20, dict(e=.6, s=.3, ouvre=.01)),
]
GENERIQUE = [(1.6, 'EN COURS DE DÉVELOPPEMENT', 'IN DEVELOPMENT', 38, 800, 13, (238, 226, 212)),
 (2.4, 'Merci aux joueurs', 'Thanks to the players:  BATMAN · Candies · SaperioN · SHoe · hex · lemon · ppez · KonaTa · and the ENSL', 28, 900, 1, (200, 196, 190)),
 (3.0, 'Natural Selection © Unknown Worlds Entertainment   ·   Half-Life © Valve', 'Natural Selection © Unknown Worlds Entertainment   ·   Half-Life © Valve', 26, 960, 1, (170, 166, 162)),
 (3.0, '', 'Replayed from an original ENSL recording, rendered in the remastered game', 24, 1005, 1, (140, 136, 132))]
# ---------------- son : (instant, départ dans la musique, durée, volume, options)
g = lambda x: round(x * 2) / 2
MUSIQUE = [(0, 0, 18.05, 1.0, dict(s=.05)), (A, 14, 74, 1.0, dict(s=1.5)),
 (A + 73, 0, 52, .95, dict(f='ns_ambient3.mp3', e=1.5, s=2)), (A + 123, 2, 58, .95, dict(f='ns_ambient4.mp3', e=2, s=2)), (A + 179, 1, max(4, D_ - A - 179 + .5), .9, dict(f='ns_ambient5.mp3', e=2, s=.6)),
 (D_, 14, min(74, LOGO - D_ - 1), 1.05), (LOGO - 1.0, 88, 10.2, 1.2, dict(e=.4, s=2)), (0, 2, 18, .3, dict(f='ns_ambient2.mp3', e=3, s=.5))]
VOLUME = [(0, .35), (10, .5), (A, .62), (A2, .55), (B, .68), (B + 40, .6), (Cc, .6), (D_, .75), (E_, .95), (LOGO, 1.3), (DUREE, 1)]
def bat(a, b): return a, a + int((b - a) * 2) / 2
RYTHME = [(*bat(10, 17.5), dict(T='x...............'), .5),
 (*bat(A, A2), dict(T='x.......x.......', t='....+.......+...'), .45), (*bat(A2, B), dict(T='x.....x.x.......', t='..+...+...+...+.'), .5),
 (*bat(B, Cc), dict(T='x..x....x..x....', C='....o.......o...', t='+.+.+.+.+.+.+.+.'), .5), (*bat(Cc, D_), dict(T='x.....x.x.......', t='..+...+...+...+.'), .5),
 (*bat(D_, E_), dict(T='x..x..x.x..x..x.', C='....x.......x...', t='+.+.+.+.+.+.+.+.'), .6), (*bat(E_, LOGO - 1.6), dict(T='x..x..x.x.x...x.', C='....x.......x..+', t='+.++.+.++.++.+.+', G='......o.......o.'), .7)]
IMPACTS = [(1.0, .4), (A, .9), (A2, .4), (B, .7), (Cc, .7), (D_, .9), (E_, .9), (LOGO, 1.25)]
MONTEES = [(A, 2.5, .5), (B, 2, .35), (Cc, 2, .35), (D_, 2.5, .5), (E_, 2, .5), (LOGO, 3, .8)]
VX = lambda **o: dict(bus='V', salle=.10, **o)
SONS = [(.3, 'ambience/ominous.mp3', .2, dict(bus='A', d=9)), (5.2, 'hud/marine_gamestart1.wav', .5, VX()), (9.6, 'hud/alien_gamestart1.wav', .55, VX()), (17.0, 'weapons/primalscream.wav', .45, dict(salle=.5, h=.85))]
SILENCES = [(LOGO - .32, LOGO - .02)]
MIX = dict(mus=.85, per=.30, jeu=.60, voi=.7, imp=.5, amb=.7, sil=.08)
