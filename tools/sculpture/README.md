# Modèles sculptés

`skulk.py` part du modèle d'origine (986 triangles), le lisse, sculpte un million de triangles en suivant sa peinture (tuyaux, arcades, œil,
muscles, griffes), ajoute dents et feuilles de mousse. `leger.py` en tire trois niveaux (82 000, 32 000 et 5 000 triangles) dans `alien1.nsm`,
avec les mêmes os que le modèle d'origine. `ref_nsr` le dessine à la place ; `r_nsr_sculpt 0` revient au modèle affiné.

Le `.mdl` ne change pas : animations, durées, zones de tir et contrôle des fichiers par le serveur restent d'origine.
Un personnage camouflé est toujours dessiné avec le modèle d'origine.

    export NSR_JEU=<dossier ns installé, textures refaites comprises>
    python3 skulk.py 5 && python3 leger.py && python3 taille.py    # numpy, scipy, Pillow, bpy

Le fichier se range dans `ns/materials/models/player/alien1/alien1.nsm` (pack `textures-sculptures`). Il dérive du modèle de Natural
Selection : il n'est pas dans ce dépôt.

Mesuré : surface visible de 0,99 à 1,02 fois l'original (`taille.py`, 12 directions, pose de repos, niveaux moyen et lointain) ;
1,6 ms de processeur par skulk à moins de 170 unités, 0,65 ms jusqu'à 420, sur la machine d'essai. Non mesuré sous Windows.

## Mitrailleuse du marine (vue première personne)

`lmg.py` part de l'arme d'origine (751 triangles) : arêtes arrondies, vis, rainures et logements découpés en creux d'après la peinture, lunette
et canon refaits en pièces rondes et creuses (52 500 triangles). `ecrire.py` range chaque pièce dans `<modèle>.<n>.nsm`, n étant son rang dans le
modèle ; une pièce sans fichier (les mains) reste dessinée par le modèle affiné. `v_mg_hv` (armure lourde) porte la même arme, décalée.

    ./armes.sh <dossier>    # les neuf armes, numpy, scipy, bpy, shapely, Pillow
    ARME=v_mg python3 voir.py apercu.png 'zfps;34' 900 <dossier>/mg.npz tex

Mesuré : l'arme cache 0,03 à 0,04 % d'écran en plus par endroits et 0,06 à 0,12 % en moins ailleurs (pose de repos, 5 positions d'œil) ;
1,3 ms de processeur par image sur la machine d'essai. Non mesuré sous Windows. Pas refaites : arme au sol et arme vue sur les autres joueurs.

## Les huit autres armes du marine

Couteau, pistolet, fusil à pompe, mitrailleuse lourde, lance-grenades, grenade, mine, soudeur, et leur version armure lourde. `arme.py`
réunit les outils ; chaque arme (`kn.py`, `hg.py`, `sg.py`, `hmg.py`, `gg.py`, `gr.py`, `mine.py`, `welder.py`) ne décrit que ses détails :
rainures, vis et logements, en coordonnées de sa peinture, et la liste de ses pièces rondes. De 6 000 à 59 000 triangles.

La silhouette reste celle d'origine : de 0 à 0,10 % d'écran caché en plus par endroits, de 0 à 0,16 % en moins ailleurs (pose de repos, 5 positions d'œil).
Le numéro n de `<modèle>.<n>.nsm` compte les pièces de tout le modèle, tous groupes confondus.

## Les mains, le marine et l'armure lourde

`corps.py` travaille les volumes souples : triangles courbes qui passent par les points d'origine, puis relief lu dans la peinture par
`peaux.py` (ongles, coutures, plis, plaques). `mains.py` sculpte les mains une seule fois, doigts ouverts, et les pose sur le squelette de chaque
arme. `ecrire_souple.py` écrit les `.nsm` à quatre os par point, avec trois niveaux de détail pour les personnages (45 000, 14 000 et 5 000 triangles).

    export NSR_JEU=<dossier ns installé>
    ./corps.sh <dossier>
    python3 fond.py mains.jpg mains.png                                    # peinture prolongée sur le fond noir
    python3 peau_lisse.py mains.jpg mains_nsr.png sortie_nsr.png sortie.jpg  # peau humaine sans grain d'écailles

Mesuré (`silhouette.py`, surface visible, 12 directions, pose de repos, moyenne) : mains de -0,3 à +1,3 % ; marine -0,8 % ; armure lourde -0,1 %.
Le niveau lointain du marine descend à -1,5 %. Coût en images par seconde non mesuré sur une vraie carte graphique, rien d'essayé sous Windows.

## Le gorge, le lerk, le fade, l'onos et les vues à la première personne

`aliens.py` pose sur chaque peinture les tuyaux annelés, les os, les veines, les yeux, les dents et la mousse ; `corps.py` fait le reste. `MINCE` donne une
épaisseur minimale aux membranes : sans elle, les deux faces de l'aile du lerk se croisent et l'aile paraît trouée. `TAILLE` ramène un modèle à une taille
connue (les vues à la première personne sont dessinées à toutes les échelles).

    NSR_JEU=<dossier ns installé> ./aliens.sh <dossier>

Mesuré (surface visible, 12 directions, pose de repos, moyenne) : gorge -0,2 %, lerk -0,9 %, fade -1,0 %, onos -0,5 % ; vues à la première personne de -1,7 à +0,5 % ;
projectiles de -2,3 à -1,1 %.

`pointes.py` reprend les 12 dents et 4 griffes du skulk, les 6 dents et 2 épines du lerk, les 4 griffes du fade, les 6 griffes et cornes de l'onos, l'épine et le parasite. Il Une dent mince ou ouverte derrière garde sa forme : l'arrondi est limité au quart de sa largeur et se réduit tant qu'un côté traverse l'autre.

`ecrire_souple.py` vérifie que la somme des poids fait 255 : un modèle à un seul os (projectiles) sortait quatre fois trop grand, donc invisible en jeu, sans que Blender le montre. La coque transparente de la bile garde ses pans d'origine : le moteur dessine les surfaces additives sans sculpture.
trouve chaque pointe sur l'ivoire, suit son axe courbe et remplace la pyramide à trois, quatre ou cinq pans par une section ovale. Vers le bout, relief, retrait et retour de bord
s'éteignent : sans cela, la surface se retournait là où l'épaisseur s'annule. Une facette que l'original peint en sombre le reste.
Écart le plus fort dans une direction : -3,8 % (fade). Au niveau le plus lointain, le lerk descend à -2,8 %.
