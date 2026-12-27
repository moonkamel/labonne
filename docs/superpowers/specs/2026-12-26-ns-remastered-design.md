# NS Remastered : cadrage

26 décembre 2026. Statut : **validé le 26 décembre 2026**, référence NS 3.3 beta 9.

## 1. Intention

Reprendre Natural Selection exactement comme il est et refaire son visuel, à la manière de Diablo II: Resurrected : l'ancien jeu tourne dessous, une nouvelle image s'affiche dessus.

**Le projet est réussi si** un ancien joueur retrouve ses réflexes tout de suite, et si un nouveau joueur ne devine pas que le jeu a plus de vingt ans.

### Objectifs
- Règles, vitesses, dégâts, collisions et sons identiques à NS 3.3 beta 9.
- Éclairage, matériaux, modèles, effets et interface modernisés.
- Une touche pour basculer en jeu entre l'ancien et le nouveau visuel.
- Un jeu gratuit, sur Windows et Linux.

### Hors périmètre
- Nouvelles armes, classes ou cartes, et rééquilibrage.
- Consoles et mobile.
- Toute forme de vente.

### Ce qui serait un échec, même si tout fonctionne
- Un jeu plus beau où le bunny-hop ou le skulk « ne répondent plus pareil ».
- Un éclairage si sombre ou si chargé qu'on distingue moins bien un alien qu'avant.
- Un style incohérent, fait de visuels disparates.

## 2. Ce que l'on sait

Constaté dans les dépôts le 26 décembre 2026. Rien n'a encore été compilé ni lancé.

| Constat | Conséquence |
|---|---|
| Xash3D classe Natural Selection parmi les mods compatibles (Linux x86) et possède un réglage prévu pour son chat (`-bugcomp always_textinput`) | Le démarrage sur ce moteur est probable. Il reste à vérifier avec la version 3.3b9 |
| Xash3D charge des textures de remplacement depuis un dossier `materials` | Les textures peuvent être améliorées sans modifier les cartes |
| Xash3D charge son moteur de rendu comme un module séparé | Le nouveau rendu peut être développé sans toucher au code du jeu |
| NS 3.3 contient son propre effet d'image (`cl_dll/shader.cpp`), qui dessine directement en OpenGL | Conflit possible avec le nouveau rendu. Il se désactive par une option |
| Contenu du dépôt en 3.3b9 : 33 cartes (29 dans l'archive officielle), 184 modèles, 432 sprites environ | Le volume est trop grand pour tout refaire d'un coup |
| Aucun fichier source de carte trouvé, ni chez ENSL ni chez Unknown Worlds | À demander à Unknown Worlds. Sinon, travail à partir des cartes compilées |
| ENSL fournit un dossier HD de 105 modèles, avec 779 fichiers sources de géométrie et d'animation | Bon point de départ pour les modèles |

## 3. Approches

### Le moteur

| Approche | Pour | Contre |
|---|---|---|
| Rester sur Half-Life de Steam | Rapide, compatible avec les serveurs actuels | Rendu fermé : l'éclairage ne peut presque pas changer |
| **Xash3D (retenue)** | Garde le code du jeu, rendu modifiable | Intégration à faire, compatibilité à prouver |
| Réécriture sous Unreal ou Godot | Potentiel visuel maximal | Mouvements et réseau à recréer : contredit « exactement comme il est » |

Xash3D a été recommandé dans la conversation, puis confirmé comme choix de travail. La validation de ce document l'entérine.

### La place du nouveau rendu

| Approche | Pour | Contre |
|---|---|---|
| Intégrer le rendu de PrimeXT dans le code client de NS | Ombres, matériaux réalistes et HDR déjà écrits | Mélange du code GPL v3 avec les bibliothèques fermées de NS (FMOD, VGUI, SDK de Valve) |
| **Un module de rendu séparé, dérivé de celui de Xash3D (proposé)** | Le code du jeu reste intact, les licences sont mieux séparées | Les techniques de PrimeXT doivent être adaptées, donc plus de travail au départ |

C'est une proposition de ma part. L'étape 2 la confirme ou l'infirme par un essai.

## 4. Fonctionnement

- **Jeu :** NS 3.3b9 (commit `4736cdc`). Toute modification du code doit être justifiée par la compatibilité et consignée.
- **Moteur :** Xash3D FWGS, à une version fixée.
- **Rendu :** un module `ref_nsr`, avec un mode classique et un mode remaster.
- **Visuels :** un paquet séparé. Un élément pas encore refait s'affiche dans sa version d'origine, donc le jeu reste jouable à tout moment.
- **Collisions :** toujours celles d'origine. Un nouveau modèle garde la silhouette, les animations et leur durée.

## 5. Étapes

Chaque étape se termine par une décision : continuer, corriger ou arrêter.

### Étape 1 : NS démarre sur Xash3D
Sans aucun changement visuel.

**Réussie si**, sur ton PC :
- le menu, les équipes, le chat et la vue commandant fonctionnent ;
- une partie complète contre des bots se termine sans plantage sur `ns_eclipse` ;
- un second joueur peut rejoindre la partie ;
- les mouvements te paraissent identiques à ceux de la version Steam.

En parallèle, un test automatique compare les mouvements des deux versions du code (vitesse, saut, bunny-hop, skulk au mur).

**Si c'est un échec :** on identifie la cause et on revoit le choix du moteur avant toute dépense.

### Étape 2 : le nouveau rendu
Ombres dynamiques, matériaux et HDR dans une salle de `ns_eclipse`, avec la touche de bascule.

**Réussie si** la bascule est instantanée et le jeu tient 120 images par seconde en 1080p sur ton PC. Ce seuil est à ajuster selon ta machine.

### Étape 3 : la tranche de démonstration
Une salle, un marine, un skulk et une arme, au niveau de qualité final visé.

**Réussie si** tu valides le style. On en tire une vidéo avant/après pour recruter des artistes.

### Étape 4 : production
Une carte `ns_` complète, puis tous les personnages, armes et bâtiments, puis les autres cartes selon leur popularité. Cette étape sera recadrée après la 3, avec un volume et un coût mesurés.

## 6. Qui fait quoi

| Claude | Toi | À recruter |
|---|---|---|
| Code, compilation, tests automatiques, outils | Tester sur PC avec Half-Life | Artiste 3D (personnages, armes, animations), à partir de l'étape 3 |
| Textures et matériaux assistés par IA | Trancher sur le style | Quelques anciens joueurs pour les sensations de jeu |
| Installateur, serveur, documentation | Valider toute dépense | |

## 7. Risques

| Risque | Réponse |
|---|---|
| Sensations de jeu altérées | Comparaison automatique et test par d'anciens joueurs |
| Rendu incompatible avec l'interface ou les effets de NS | Essai dès l'étape 2, sur une seule salle |
| Pas d'artiste | S'en tenir à l'éclairage, aux matériaux et aux textures, déjà un gain visible |
| Serveurs actuels refusant Xash3D | Serveurs dédiés au projet. Le multijoueur avec la version Steam n'est pas promis |
| Lisibilité réduite | Comparer les contrastes à l'ancien visuel, à chaque scène |

## 8. Droits

- **Unknown Worlds :** accord annoncé par le porteur du projet, non consulté ici. À conserver par écrit. Il doit couvrir le nom, les visuels et sons dérivés, et la diffusion publique.
- **SDK Half-Life (Valve) :** diffusion gratuite uniquement.
- **Xash3D et PrimeXT :** les fichiers consultés sont sous GPL v3. Leur diffusion avec du code issu du SDK de Valve doit être vérifiée par une personne compétente **avant toute version publique**. Les essais privés peuvent avancer.
- **FMOD 3.75 et VGUI :** bibliothèques fermées, à vérifier au même moment.
- **Visuels produits par IA :** à signaler comme tels à Unknown Worlds et aux artistes recrutés.
- **Fichiers de Half-Life :** jamais inclus. Chaque joueur utilise son propre exemplaire.

## 9. À demander à Unknown Worlds

1. Les fichiers sources des cartes (`.rmf` ou `.map`).
2. Les sources des modèles, textures et illustrations.
3. Une confirmation écrite du périmètre décrit au point 8.

## 10. Laissé au plan de réalisation

Organisation du dépôt, méthode de compilation Windows et Linux, forme du test de mouvement, techniques d'ombre, format des matériaux.
