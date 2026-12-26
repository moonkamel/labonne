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

## Modèles affinés (aliens, œuf, ruche, structures aliens, vues à la première personne)

Les fichiers `.mdl` ne changent pas (le serveur contrôle qu'ils sont d'origine) : le maillage est arrondi et découpé à l'affichage
(triangles PN, moins de loin), puis déplacé par la hauteur de `<texture>_nsr.tga`. `tools/modeles/aliens.sh` fabrique les
27 textures et leurs reliefs avec `relief.py`. Squelette, animations et zones de tir sont donc ceux d'origine. `r_nsr_models 0` coupe l'effet.

- Taille : surface visible de 0,98 à 1,02 fois l'original (`silhouette.py`). Le retrait se calcule seul pour chaque modèle.
- Les bords ouverts et les raccords entre deux textures restent en place, sinon des fentes apparaissent.
- Fade : ses normales sont à l'envers dans le fichier d'origine ; le rendu le détecte et inverse le relief.
- Aliens camouflés : visibilité de 0,89 à 1,04 fois l'original (`camou.sh`, deux cartes).
- Contraste avec le décor (couleur, médiane) : 0,97 à 1,47 fois l'original selon la vue ; dans une vue de ns_eclipse, 2 mesures sur 8 baissent de 15 à 18 %.
- Coût mesuré pour un skulk très proche : 1 à 3 ms de processeur. Non mesuré sous Windows.

## Mémoire

`r_nsr_compress 1` (par défaut) fait compresser les textures refaites par le pilote. Pic mesuré sur les 29 cartes : 1,26 Go au lieu de
3,1 Go, pour un jeu 32 bits limité à 4 Go. Écart d'image moyen : 1,2 sur 255. Prix : environ 7 s de plus au premier chargement de
ns_hera sur la machine d'essai (`duree.sh`). `r_nsr_compress 0` puis redémarrage pour comparer.
Dans les reliefs, les pentes sont en alpha et en vert, les deux composantes les mieux gardées par la compression.
