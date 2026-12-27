# Fabrication des textures

Prototype : les chemins en tête des scripts sont ceux de la machine de travail.

1. `textures/extract.py` : sort chaque texture unique des modèles et des cartes.
2. `textures/upall.py` : agrandit par 4 (Real-ESRGAN x4plus, sur processeur).
3. `textures/finish.py` : corrige les teintes, ajoute le détail et calcule les cartes de relief et de matière.
4. `textures/budget.py` : choisit la taille de chaque image pour tenir dans la mémoire du jeu.
5. `textures/effets.py` : effets, impacts, interface et menus (modèle rapide), sans changer la mise en page.
6. `textures/package.py` : prépare le pack livré avec le kit.

`marine/` contient le traitement particulier du marine et les rendus Blender.
Aucune image du jeu n'est enregistrée dans ce dépôt.
