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

Avec les nouvelles textures (ns_eclipse, 16 mesures d'aliens) : contraste médian 1,10 fois l'original, 3 mesures sur 16 en baisse
de plus de 15 %, comme avec les textures d'origine aux mêmes endroits ; les trois viennent de la même salle. À reprendre.
Les 29 cartes se chargent avec tout activé ; mémoire maximale 2,5 Go, d'où le Windows 64 bits.

Reste à faire : lancement et fluidité sous Windows.
