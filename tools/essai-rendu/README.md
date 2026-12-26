# Essai du nouveau rendu (étape 2)

Essai, pas une version finale. `ref_nsr.patch` s'applique au moteur Xash3D fixé dans `versions.env`
(`patch -p1`), puis `waf build --targets=ref_gl` produit le module, à renommer `ref_nsr`. Lancer avec `-ref nsr`.

- `r_nsr 0|1` : rendu d'origine ou remaster, en pleine partie.
- `r_nsr_lights`, `r_nsr_air`, `r_nsr_bloom`, `r_nsr_ao`, `r_nsr_relief` : force de chaque effet.
- `r_nsr_shadows` : force des ombres des personnages.
- `r_nsr_debug 1..8` : montre une seule couche ; `9` (Linux, avec `NSR_MESURE=<préfixe>`) écrit l'avant et l'après de la même image.

Ombres : une au sol et les trois lampes qui éclairent le plus les personnages. Un personnage caché derrière un mur,
transparent ou camouflé n'en projette pas, pour ne pas trahir sa position.

Mesuré sur ns_eclipse et ns_tanith (textures d'origine, 1280x720) : contraste médian personnage/décor entre 0,99 et 1,11 fois
l'original ; il baisse de plus de 15 % dans 0 à 25 % des cas selon la vue, surtout pour les aliens.
Aucune carte de NS ne contient d'entité de brouillard.

Reste à faire : mesure de fluidité et lancement sous Windows, essai avec les nouvelles textures, réglage des aliens qui perdent en contraste.
