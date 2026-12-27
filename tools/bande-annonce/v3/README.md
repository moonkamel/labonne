# Bande-annonce v3 : combats en vue joueur

Suite de `v2/` : les scènes de combat sont refaites en longues prises à la première
personne (marine, skulk, fade), jouées par des robots dirigés par `regie.cpp`.

- `scenes5.py` : les nouvelles scènes ; `lot.sh` les enregistre, `juge.py` mesure la visée et les morts.
- `essai5.py`, `vois.sh` : planches rapides pour choisir les prises.
- `feed.py`, `icones.py` : noms (inventés) et annonces des morts, avec les icônes d'origine extraites du jeu.
- `montage_plan.py` : le montage ; `tourner_rush.py` puis `final.sh en` produisent le film.

Aucun fichier du jeu n'est fourni ici : il faut une installation de Natural Selection 3.3 beta 9.
