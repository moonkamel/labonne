# Essai du nouveau rendu (étape 2)

Essai, pas une version finale. `ref_nsr.patch` s'applique au moteur Xash3D fixé dans `versions.env`
(`patch -p1`), puis `waf build --targets=ref_gl` produit le module, à renommer `ref_nsr`. Lancer avec `-ref nsr`.

- `r_nsr 0|1` : rendu d'origine ou remaster, en pleine partie.
- `r_nsr_lights`, `r_nsr_air`, `r_nsr_bloom`, `r_nsr_ao`, `r_nsr_relief` : force de chaque effet.
- `r_nsr_shadows` : force des ombres des personnages.
- `r_nsr_debug 1..8` : montre une seule couche ; `9` (Linux, avec `NSR_MESURE=<préfixe>`) écrit l'avant et l'après de la même image.

Ombres : une au sol et les trois lampes qui éclairent le plus les personnages. Un personnage caché derrière un mur,
transparent ou camouflé n'en projette pas, pour ne pas trahir sa position.

Mesuré sur ns_eclipse et ns_tanith (textures d'origine, 1280x720) : contraste médian personnage/décor de 1,07 à 1,55 fois
l'original ; il baisse de plus de 15 % chez 2 aliens sur 21 sur ns_eclipse, aucun sur 6 sur ns_tanith, et chez aucun marine.
La lumière ajoutée à un personnage est reprise sur sa couleur de base, pour garder sa luminosité moyenne.
Aucune carte de NS ne contient d'entité de brouillard.

`scripts/build-nsr.sh` compile `out/ref_nsr.dll` ; le kit l'inclut avec ce correctif, et F9 change de rendu en jeu.

Avec les nouvelles textures et les ombres adoucies : contraste médian des aliens 1,13 et 1,15 fois l'original dans deux salles de
ns_eclipse, 1,60 sur ns_tanith ; aucune des 33 mesures d'aliens ne baisse de plus de 15 %. Côté marines, une mesure sur 5
baisse de plus de 15 % sur ns_tanith (7 % des mesures sur ns_eclipse).

Aliens camouflés : leur volume est retiré de la profondeur après leur dessin (`GL_HoldDepth`) et ils ne touchent plus au relief
(`NSR_KeepRelief`). Sans cela, l'éclairage dessinait leur silhouette (jusqu'à 3,1 fois plus visibles). Mesuré après correction :
visibilité de 0,90 à 1,04 fois l'original (skulk, fade, onos ; opacités 30 et 90 ; ns_eclipse et ns_tanith). Outils : `camou.sh`, `vue.cpp`.
Les 29 cartes se chargent avec tout activé ; mémoire maximale 2,5 Go, d'où le Windows 64 bits.

Reste à faire : lancement et fluidité sous Windows.

## Modèles affinés (aliens, marines, armes, bâtiments des deux camps, vues à la première personne)

Les fichiers `.mdl` ne changent pas (le serveur contrôle qu'ils sont d'origine) : le maillage est arrondi et découpé à l'affichage
(triangles PN, moins de loin), puis déplacé par la hauteur de `<texture>_nsr.tga`. `tools/modeles/aliens.sh` fabrique les
27 textures et leurs reliefs avec `relief.py`. Squelette, animations et zones de tir sont donc ceux d'origine. `r_nsr_models 0` coupe l'effet.

- Taille : surface visible de 0,98 à 1,02 fois l'original (`silhouette.py`). Le retrait se calcule seul pour chaque modèle.
- Les bords ouverts et les raccords entre deux textures restent en place, sinon des fentes apparaissent.
- Fade : ses normales sont à l'envers dans le fichier d'origine ; le rendu le détecte et inverse le relief.
- Aliens camouflés : visibilité de 0,89 à 1,04 fois l'original (`camou.sh`, deux cartes).
- Contraste avec le décor (couleur, médiane) : 0,97 à 1,47 fois l'original selon la vue ; dans une vue de ns_eclipse, 2 mesures sur 8 baissent de 15 à 18 %.
- Marines, armes, bâtiments (`tools/modeles/marines.sh`, `metal.py`, 85 textures) : une arête à plus de 63° (100° pour le tissu) reste vive,
  les bords ronds (lunettes, canons, casques) sont arrondis, le métal n'est pas déplacé par son relief.
  Surface visible : 0,987 à 1,008 fois l'original. Contraste avec le décor : 0,96 à 1,50 fois (11 mesures, 3 lieux, `contraste_pose.py`).
- Coût mesuré pour un skulk très proche : 1 à 3 ms de processeur. Non mesuré sous Windows.

Skulk : remplacé par un modèle sculpté (`tools/sculpture`), `r_nsr_sculpt 0` pour comparer.

## Décors des cartes

L'installateur calcule pour chaque mur, sol et plafond un relief `<texture>_nsr.dds`, lu dans la peinture : ce qui est plus sombre que
son entourage est creux (`WallRelief` dans `kit/Textures.cs`). Les fichiers des cartes ne changent pas.
Le rendu s'en sert pour la profondeur des creux (`r_nsr_depth`, 0 à 2), la brillance, la réaction du relief aux lampes et à la lumière
d'origine, et ajoute un grain fin visible de près. `r_nsr_depth -1` : ancien relief déduit, pour comparer.
Pas de relief sur les textures découpées (`{`), l'eau (`!`) et les décalcomanies.
Pack `textures-cartes` : 197 textures rendues en pleine taille ; leur `.tga` de secours reste réduit de moitié.
Mesuré : clarté des salles 0,96 à 1,08 fois celle d'avant ; visibilité des personnages 0,95 à 1,78 fois l'original (8 mesures, 2 lieux) ;
29 cartes chargées, pic de 1,66 Go ; mémoire rendue au changement de carte. Coût sur une vraie carte graphique : non mesuré.
Outils : `tools/decors/decor.sh` (deux photos par endroit, à une seconde d'écart) et `ab.py` (planche et clarté).

## Mémoire

L'installateur (`kit/Textures.cs`) range à côté de chaque grande image un `.dds` déjà compressé (DXT1, DXT5 pour les reliefs) avec ses
réductions ; `r_nsr_compress 1` (par défaut) le charge tel quel. Sans `.dds`, le pilote compresse au chargement, bien plus lentement.
Chargement mesuré sur la machine d'essai (rendu logiciel) : ns_hera en 2 s environ. Pic mesuré sur les 29 cartes : 1,66 Go, pour un jeu
32 bits limité à 4 Go. L'ancien rendu et `r_nsr_compress 0` lisent les `.tga`.
Dans les reliefs, les pentes sont en alpha et en vert, les deux composantes les mieux gardées par la compression.

## Lumière recalculée, reflets, matières et animations

- `r_nsr_lightmap` : lumière haute définition calculée à l'avance par lancer de rayons (`tools/lumiere/cuire.cpp`), un fichier
  `materials/lumiere/<carte>.lux` par carte, installé par le pack `textures-lumiere`. C'est un rapport à la lumière d'origine : la clarté
  moyenne reste proche de celle de la carte (rapport moyen dans le fichier de chaque carte : 0,93 à 1,20) ; ombres, dégradés et direction de la lumière sont nouveaux.
  Une carte découpe ses murs en morceaux : leurs bords communs sont raccordés (murs plats ou pliés de moins de 50 degrés).
  Lumière, reflets et halos sont plafonnés, pour ne pas éblouir ni voiler les zones sombres.
- `r_nsr_reflect` : la salle se reflète dans les métaux et éclaire les personnages du bon côté (sondes rangées dans le même fichier).
- `r_nsr_mood` (0 par défaut, essai) : lumière plus contrastée, reflets plus forts, brume légère. Lit `materials/lumiere2/<carte>.lux`, produit par
  `cuire <carte.bsp> <sortie.lux> 48 1 -- <wads>` ; sans ce fichier, rien ne change. Les personnages gardent leur clarté : seul le décor prend le contraste.
- `r_nsr_anim` : quand une animation en remplace une autre, la pose rejoint la nouvelle en 0,18 s (0,07 s pour l'arme en main) au lieu de sauter.
  Durées des animations et zones de tir inchangées : le modèle affiché est donc en retard de quelques centièmes de seconde sur elles à ce moment.
- `r_nsr_sway` : l'arme en main suit le regard avec un léger retard ; le viseur ne bouge pas.
- Personnages vus de près (moins de 230 unités) : grain de peau ou d'armure. Les brillances plus fines qu'un pixel sont étalées, sinon elles scintillent.

## Cartes en volume

`gl_volume.c` (dans `ref_nsr.patch`) taille la géométrie visible au chargement de la carte, à partir de ses faces : aucune donnée à livrer, et
n'importe quelle carte en profite. Les arêtes vives sont arrondies (rayon de 3 unités, 7,5 cm) ; les faces qui se suivent à moins de 50 degrés
(tuyaux, colonnes, murs courbes) deviennent une vraie courbe. Les creux et les sols gardent leur forme : seul leur éclairage est adouci.
La taille se fait vers l'intérieur des murs, donc rien ne dépasse ; collisions et tirs, calculés par le serveur, ne changent pas.
`r_nsr_volume 0` pour comparer. Au-delà de 1400 unités, la face d'origine est dessinée.

Mesuré sur les 29 cartes : rien ne dépasse des murs ; une arête recule d'environ 1 unité (3 cm), 2,8 au plus ; 205 raccords sur 4,2 millions ont un
écart, de 0,2 unité au plus ; 0,3 à 1,8 million de triangles, 61 Mo et 2,7 s de calcul au plus par carte. Non mesuré : le coût sur une vraie carte graphique.

`volume.c` contrôle le résultat hors du jeu : `gcc -O2 -I<ref/gl> -o essai volume.c <ref/gl>/gl_volume.c -lm && ./essai <carte.bsp…>`.

## Règle : rien ne change ce qu'un joueur peut voir

Sang, particules et spores gardent la surface et l'opacité de l'original ; seules leurs couleurs changent. Les spores sont à 75 % de leur
luminosité pour que leur halo ne cache pas plus que dans l'original. L'éclair d'un tir éclaire le tireur autant qu'avant : il trahit sa position.
Mesuré le 27/12/2026 avec les nouvelles textures : aliens camouflés, visibilité de 0,89 à 1,00 fois l'original (ns_eclipse, ns_tanith) ;
contraste personnage/décor médian 1,14 (24 mesures d'aliens) et 1,13 (19 de marines).
Mesuré le 28/12/2026 avec la lumière recalculée, contre l'ancien rendu avec les mêmes textures, à l'échelle de la silhouette :
- 7 personnages opaques (5 aliens, 2 marines) dans 3 salles (ns_eclipse, co_faceoff) : écart avec le décor de 1,00 à 1,58 fois l'ancien. Les deux
  salles les plus claires ont été mesurées avec des noirs un peu plus profonds que le réglage final.
- Skulk camouflé (opacités 30 et 90, une salle de chaque carte, même réserve) : 0,86 à 0,99 fois.
- Une salle sombre de co_faceoff est plus sombre qu'à l'origine (0,86 fois) ; les personnages y restent aussi visibles.
Les 27 autres cartes : chargées et regardées au point de départ des marines, visibilité non mesurée.
