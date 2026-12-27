from outils import Plan
DUREE = 98.0; LOGO = 90.16
PLANS = []
def P(a, b, sc, t, v=1, cam=None, **fx): PLANS.append(Plan(a, b - a, sc, t, v, cam, **fx))
def S(nom, *pts, **o): return ('suit', nom, list(pts), o)       # (u, angle, distance, hauteur, hauteur visée, champ)
CH = 1.6
# ---------------- A. ouverture
P(0, 6, 'g1', .4, .62, S('H', (0, 12, 250, -8, 10, 48), (6, -6, 190, -4, 16, 42)), fondu=3.5, expo=.5, son=.5)
P(6, 8, 'g6', 2.6, .8, S('e2', (0, -34, 108, 18, 20, 38), (2, -20, 98, 18, 20, 35)))
P(8, 10, 'g6', 2.0, .9, S('H', (0, 24, 122, 46, 51, 35), (2, 10, 108, 48, 53, 32)), expo=1.1)
P(10, 12, 'g7', 3.0, .8, S('a3', (0, -36, 100, 8, 4, 44), (2, -16, 90, 6, 4, 40)))
P(12, 13.5, 'b4', 1.2, .6, S('x6', (0, 180, 275, 56, 20, 72), (1.5, 170, 230, 50, 20, 68)), expo=.62, sortie=.1)
# ---------------- B. premier contact : longues prises, un joueur à la fois
def J(a, b, sc, t, v=1, **fx): fx.setdefault('hud', 1); P(a, b, sc, t, v, None, **fx)
J(14, 18.5, 'r04', .97, flash=[(0, .6)])
J(18.5, 22, 's02', 1.58, expo=.8)
J(22, 26, 'q01', 4.09)
J(26, 29.5, 's04', 1.30)
J(29.5, 34, 'r15', 4.76, expo=1.3)
J(34, 37.5, 'w01', 3.26, [(0, 1), (2.9, 1), (3.5, .5)], expo=.72)
# ---------------- C. avant / après, sur les mêmes combats
J(38.5, 42, 's07', 1.7, .7, hud=0, duo=(1.5, 2.5), son=.3)
J(42, 45, 's06', 6.75, .6, hud=0, duo=(1.0, 1.9), son=.4)
J(45, 48, 'r01', 1.5, .5, hud=0, duo=(1.0, 1.9), son=.3)
J(48, 51.5, 'r05', 4.2, .7, hud=0, duo=(1.1, 2.0), son=.3)
# ---------------- D. on s'équipe, on évolue
P(52, 53, 'g6', 3.2, 1, S('H', (0, 32, 100, 50, 54, 31), (1, 20, 90, 50, 55, 29)), flash=[(0, .7)], expo=1.1)
P(53, 54, 'g7', 2.3, 1, S('a1', (0, 28, 168, 34, 34, 42), (1, 16, 150, 32, 33, 38)), flash=[(0, .7)], expo=1.2)
P(54, 55, 'g6', 5.0, 1, S('e1', (0, -34, 104, 18, 21, 36), (1, -20, 96, 18, 21, 34)), flash=[(0, .7)])
P(55, 56, 'g7', 3.2, 1, S('a2', (0, 34, 88, 14, -4, 46), (1, 16, 78, 10, -4, 42)), flash=[(0, .7)])
P(56, 56.5, 'g6', 4.2, 1, S('e3', (0, 36, 108, 18, 22, 36), (.5, 28, 100, 18, 22, 34)), flash=[(0, .7)])
P(56.5, 57, 'g7', 4.0, 1, S('a3', (0, -30, 95, 6, 2, 42), (.5, -20, 88, 4, 2, 40)), flash=[(0, .7)])
P(57, 57.5, 'g6', 5.8, 1, S('e2', (0, 34, 100, 18, 21, 36), (.5, 26, 94, 18, 21, 34)), flash=[(0, .7)])
P(57.5, 58, 'g7', 5.0, 1, S('a2', (0, -36, 84, 14, -3, 40), (.5, -24, 70, 11, -3, 36)), flash=[(0, .7)])
P(58, 59.5, 'g7', 7.0, 1, S('H', (0, -188, 262, -6, 18, 46), (1.5, -170, 232, -14, 20, 44)), flash=[(0, .8)], sortie=.12, expo=1.2)
# ---------------- E. le combat
J(60, 63.5, 's04', 7.13, flash=[(0, .8)])
J(63.5, 66.5, 'q06', 2.80)
J(66.5, 69, 'r01', 5.93)
J(69, 72.5, 'w03', 5.05)
J(72.5, 75, 's06', 1.40)
J(75, 78, 'q02', 7.19)
J(78, 79.75, 's11', 7.28)
J(79.75, 81.75, 'r09', 8.18)
# ---------------- F. final
J(82, 86, 'q07', 5.36, flash=[(0, .6)])
J(86, 90.16, 'r14', 7.0, [(0, 1), (1.1, 1), (1.5, .2), (4.16, .13)], zoom=[(0, 1), (4.16, 1.08)])
PLANS.sort(key=lambda p: p.a)
# ---------------- textes : début, fin, français, anglais, corps, y, espacement, options
TEXTES = [
 (.9, 5.9, '« … nous voyons une forme de sélection', '“… we see a powerful and ever-acting', 56, 512, 2, dict(e=1.0, s=.5, ouvre=.01)),
 (.9, 5.9, 'puissante et toujours à l’œuvre. »', 'form of selection.”', 56, 588, 2, dict(e=1.0, s=.5, ouvre=.01)),
 (2.2, 5.9, 'CHARLES DARWIN', 'CHARLES DARWIN', 32, 684, 9, dict(e=.8, s=.5, ouvre=.01, c=(235, 160, 110))),
 (13.98, 15.4, 'DEUX ESPÈCES', 'TWO SPECIES', 150, 590, 34, dict(choc=1, halo=.8)),
 (37.52, 38.45, 'UNE SEULE SURVIVRA', 'ONLY ONE SURVIVES', 112, 588, 20, dict(choc=1, e=.06, halo=.8, net=False)),
 (38.9, 41.4, 'LE MÊME JEU', 'THE SAME GAME', 64, 246, 20, dict(e=.6)),
 (48.6, 51.2, 'ENTIÈREMENT REDESSINÉ', 'ENTIRELY REMADE', 64, 246, 20, dict(e=.6)),
]
GENERIQUE = [(1.6, 'EN COURS DE DÉVELOPPEMENT', 'IN DEVELOPMENT', 38, 772, 13, (238, 226, 212)),
 (2.6, 'Natural Selection © Unknown Worlds Entertainment   ·   Half-Life © Valve', 'Natural Selection © Unknown Worlds Entertainment   ·   Half-Life © Valve', 28, 950, 1, (170, 166, 162)),
 (2.6, 'Images et sons du jeu — combats mis en scène avec des robots', 'In-game footage and sound — battles staged with bots', 25, 996, 1, (140, 136, 132))]
# ---------------- son
MUSIQUE = [(0, 0, 14, 1.0), (14, 14, 23.6, 1.0, dict(s=.03)), (38.5, 44.5, 13.5, 1.0, dict(e=.6, s=.3)), (52, 57, 7.6, 1.0, dict(e=.15)), (60, 14, 21.75, 1.15), (82, 88, 12.2, 1.2, dict(e=.05, s=2)), (0, 2, 14, .30, dict(f='ns_ambient2.mp3', e=3, s=.5)), (82, 20, 16, .34, dict(f='ns_ambient2.mp3', e=.2, s=3.5))]
VOLUME = [(0, .28), (6, .42), (13, .5), (14, .72), (26, .85), (37, 1.15), (38.5, .8), (51, .9), (59, 1.2), (60, 1.1), (90, 1.35), (98, 1)]
RYTHME = [(6, 13.5, dict(T='x...............'), .5), (14, 22, dict(T='x.......x.......', t='....+.......+...'), .6), (22, 30, dict(T='x.....x.x.......', C='....o.......o...', t='..+...+...+...+.'), .7), (30, 37.5, dict(T='x..x..x.x..x..x.', C='....x.......x...', t='+.+.+.+.+.+.+.+.'), .85),
 (52, 56, dict(T='x.......x.......', t='....+.......+...'), .7), (56, 58, dict(T='x...x...x...x...', t='+.+.+.+.+.+.+.+.'), .8), (58, 59, dict(T='x.x.x.x.', G='.x.x.x.x'), .8), (59, 59.5, dict(G='xxxx', T='xxxx'), .8),
 (60, 80, dict(T='x..x..x.x.x...x.', C='....x.......x..+', t='+.++.+.++.++.+.+', G='......o.......o.'), 1), (80, 81.75, dict(T='x.x.x.x.x.x.x.x.', C='....x...x.x.xxxx', G='.x.x.x.x.x.x.x.x'), 1),
 (82, 90, dict(T='x.......x.......', G='............o.o.'), .8)]
IMPACTS = [(6, .4), (14, .9), (18, .4), (26, .5), (34, .6), (37.5, 1.0), (52, .7), (60, 1.0), (67, .4), (74, .5), (82, 1.0), (86, .7), (90.16, 1.25)]
MONTEES = [(14, 2.0, .5), (26, 1.5, .3), (37.5, 3.0, .55), (52, 1.5, .4), (60, 2.5, .8), (82, 2.0, .6), (90.16, 4.0, .9)]
V = lambda g, **o: dict(bus='V', salle=.12, **o)
VX = lambda **o: dict(bus='V', salle=.10, **o)
SONS = [(.2, 'ambience/ominous.mp3', .2, dict(bus='A', d=9)), (12.05, 'weapons/primalscream.wav', .55, dict(salle=.5, h=.85)), (13.5, 'ambience/thunder_clap.wav', .5, dict(salle=.4)),
 (6.15, 'hud/marine_gamestart1.wav', .55, VX()), (8.3, 'weapons/hmg_slide.wav', .5), (8.8, 'weapons/hmg_clipin.wav', .45), (10.1, 'hud/alien_gamestart1.wav', .6, VX()),
 (16.1, 'hud/marine_gotoalert.wav', .6, VX()), (26.1, 'hud/marine_soldierunderattack.wav', .6, VX()), (33.0, 'hud/marine_soldierlost1.wav', .6, VX()),
 (52.05, 'weapons/hmg_slide.wav', .5), (52.5, 'hud/marine_order_attack.wav', .7, VX()), (53.05, 'misc/gestate.wav', .35, dict(d=2)), (55.05, 'hud/alien_newtrait1.wav', .7, VX()), (57.95, 'hud/alien_now.wav', .7, VX()),
 (70.0, 'hud/alien_enemyapproaches1.wav', .5, VX()), (78.5, 'misc/distressbeacon.wav', .4, dict(salle=.2)), (82.05, 'weapons/primalscream.wav', .7, dict(salle=.45, h=.8)), (88.0, 'weapons/primalscream.wav', .8, dict(salle=.5, h=.72))]
SILENCES = [(37.62, 37.9), (59.55, 59.95)]
MIX = dict(mus=1.0, per=.50, jeu=.52, voi=.8, imp=.62, amb=.8, sil=.05)
