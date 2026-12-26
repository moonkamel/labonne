# Essai du nouveau rendu (étape 2)

Essai, pas une version finale. `ref_nsr.patch` s'applique au moteur Xash3D fixé dans `versions.env`
(`patch -p1`), puis `waf build --targets=ref_gl` produit le module, à renommer `ref_nsr`. Lancer avec `-ref nsr`.

- `r_nsr 0|1` : rendu d'origine ou remaster, en pleine partie.
- `r_nsr_lights`, `r_nsr_air`, `r_nsr_bloom`, `r_nsr_ao`, `r_nsr_relief` : force de chaque effet.
- `r_nsr_debug 1..5` : montre une seule couche.

Reste à faire : ombres portées des personnages, matières des modèles, cartes avec brouillard, mesure de fluidité, visibilité des aliens.
