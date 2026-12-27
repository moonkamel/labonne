# Bande-annonce

Partie de robots enregistrée une fois (`tourne.sh`), puis rejouée à l'identique dans les deux versions (`rejoue.sh`, `rendu.sh`), montée par `son.py` et `montage.py` selon `plans.py`.

- `film.patch` : moteur de tournage seulement (pas de temps fixe, caméras libres, capture). Ne va pas dans le kit.
- `film.cpp` : enveloppe serveur ; journal des positions, évolutions des robots par les vrais ordres du jeu.
- `cadre.py` : cherche les moments de combat et des places de caméra dégagées.
- `marge.c` : contourne un bug d'origine de NS. `AvHHud::InitializeDemoRecording` oublie `theResearchInfoSize` dans la taille réservée : enregistrer une démo corrompt la mémoire. À corriger dans le client du remaster.

Aucun fichier du jeu ici ; les scripts attendent les dossiers de travail de la session.
