# Bande-annonce, version 2 (98 s)

Combats mis en scène avec des robots, enregistrés en démos, puis rejoués image par image.

- `scenes*.py`, `regie.cpp`, `tourne.sh` : écriture et enregistrement des scènes (qui, où, quand).
- `montage_plan.py` : le montage (plans, caméras, effets, textes, musique, sons).
- `tourner_rush.py` : tourne les plans. `sauts.py` vérifie que les corps ne pivotent pas d'un coup.
- `bande_son.py`, `monte.py`, `textes.py`, `final.sh` : son, étalonnage, textes, assemblage FR et EN. `miniature.py` : miniature.
- `film.patch` : moteur de tournage seulement, hors kit. Remplace celui du dossier parent.

`FilmPivot` (dans `film.patch`) lisse la rotation des corps **pour le film seulement**. Ne pas le reporter dans le jeu : l'animation d'origine reste telle quelle, pour ne rien changer à la lecture des combats.

Aucun fichier du jeu ici ; les scripts attendent les dossiers de travail de la session.
