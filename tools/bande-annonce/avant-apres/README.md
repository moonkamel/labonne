# Film avant / après (Full HD, 60 images/s)

Chaque plan est filmé deux fois à partir du même enregistrement de partie, au même
endroit et au même instant : rendu d'origine, puis rendu remasterisé. Un volet passe de l'un à l'autre.

1. `parcours.py <carte> <longueur> <n>` : cherche des trajets de caméra dans la carte.
2. `apercu.py <démo> <carte> [avant|apres]` : planche de contrôle d'un trajet.
3. `plans4.py` : liste des plans (balades et combats).
4. `tourne4.py 1920 1080 60 2 apres`, puis `tourne4.py 1920 1080 60 3 avant` : tournage.
5. `final4.sh` : montage, son et assemblage.

- La même courbe de lumière est appliquée des deux côtés, sans autre retouche.
- Un plan s'arrête à la dernière image filmée si la partie enregistrée est plus courte que le trajet.
- Il faut le moteur compilé avec les fonctions de tournage (`NSR_CAMERA`, `NSR_RYTME`, `NSR_FILM_SORTIE`).
- Les chemins des scripts sont ceux du dossier de travail ; ni démo, ni fichier du jeu dans ce dépôt.
