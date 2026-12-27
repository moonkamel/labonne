# Film d'un vrai match rejoué en version remasterisée

1. `convertir.py entree.dem sortie.dem` : démo Half-Life d'époque → démo lisible par le moteur (Xash3D).
2. `moteur.patch` : s'ajoute à `../v3/film.patch` (yeux d'un joueur au choix, regard lissé, journal des morts et des positions).
3. `lisser.py` : lisse la trajectoire du regard (l'enregistrement d'origine n'a que ~32 positions par seconde).
4. `montage_plan.py` : le montage (joueur, instant, durée, ralentis, textes, musique).
5. `tourner_rush.py 1920 1080 1 4` : filme chaque plan ; reprend là où il s'est arrêté. `controle.py` vérifie les images.
6. `final.sh` : étalonnage, noms et morts à l'écran, bande-son, assemblage.

Les chemins sont ceux de la machine de travail. Ni démo, ni fichier du jeu ici.
