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

## Modèles affinés (pilote : skulk)

Les fichiers `.mdl` ne changent pas (le serveur contrôle qu'ils sont d'origine) : le maillage est arrondi et découpé à l'affichage
(triangles PN, 986 -> 24 650 triangles de près, moins de loin), puis déplacé par la hauteur de `<texture>_nsr.tga`, que fabrique
`tools/modeles/relief.py`. Squelette, animations et zones de tir sont donc ceux d'origine. `r_nsr_models 0` coupe l'effet.
Mesuré : surface visible 0,999 fois l'original (0,990 à 1,008, six poses, `silhouette.py`), pas de fente, 1 à 3 ms de calcul par
skulk très proche (processeur de la machine d'essai, occupé à dessiner sans carte graphique). Non mesuré sous Windows.
Le rendu gardait mal la couleur et le grain des peaux (bleu écrasé, lissage des bords appliqué partout) : corrigé pour tous les modèles.
