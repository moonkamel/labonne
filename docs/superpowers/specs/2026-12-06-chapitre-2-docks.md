# Chapitre 2 — Le dock quatorze

Suite directe du Puits : Ilan sort par la porte de service avec la photo de Lina et le ticket (au dos : « Consigne 9. Casier 107. »). Durée visée : 30 à 45 min pour un premier joueur.

## Ce que le chapitre doit faire ressentir
L'espoir (elle est vivante), puis le soupçon (Maëlle était là, cette nuit-là). Le chapitre se termine sur une menace : quelqu'un attendait Ilan depuis sept ans.

## Lieux
- **`quai`** : le dock quatorze de nuit, sous la pluie du cycle. La coque d'un cargo, une grue morte avec sa cabine en hauteur et son échelle relevée, un lampadaire qui éclaire la porte de la consigne, la guérite vitrée de Prosper, une boîte de dérivation au pied de la grue.
- **`consigne`** : le hall des casiers. Des rangées de casiers rouillés, le casier 107 avec un cadenas à trois bagues, une verrière où coule la pluie, une fenêtre sur le quai.

## Personnages
- **Prosper**, vieux gardien de nuit de la consigne. Il écoute dans sa guérite une radio qui ne crache plus que de la friture. Il est bougon et tendre, il connaît tout le quai. Il était là il y a sept ans.
- **Le guetteur** (Abel, sans nom pour l'instant). Il a suivi Ilan depuis le Puits ; on le voit sous le lampadaire, à travers la fenêtre de la consigne.

## Énigmes : trois pistes qui convergent
1. **Entrer dans la consigne.** Prosper refuse d'ouvrir après l'heure (« Le règlement »). Sa radio est muette : une lampe est grillée.
   - Ilan desserre le boulon de l'échelle de la grue avec la clé (objet `outil`), monte dans la cabine et récupère une lampe de radio sur la console.
   - Une fois la radio réparée, Prosper ouvre la consigne. En confidence, il glisse : « Une nuit comme ça, il y a sept ans… une femme et une gamine, sous un seul parapluie. »
2. **Échapper au guetteur.** Depuis la consigne, Ilan voit l'homme sous le lampadaire, qui regarde la fenêtre du hall. Tant qu'il voit le casier, Ilan ne l'ouvre pas.
   - Dans la boîte de dérivation au pied de la grue, avec la clé, Ilan coupe le lampadaire. Le guetteur ne voit plus rien.
3. **Le cadenas du casier 107.** Trois bagues : étoile, ancre, lune, oiseau, œil, clé.
   - La combinaison est la berceuse : « Petite **étoile** des **docks**… dors, la **lune** veille ». Elle est déjà connue grâce au souvenir du chapitre 1.
   - Chaque bague tourne d'un cran à chaque toucher, et son dessin change à l'écran.

Le casier ne s'ouvre qu'une fois les trois pistes résolues.

## Ce qu'il y a dans le casier
- **Le billet de passage** : « Enfant. Aller simple. Lina Sorr, 9 ans. » Il est daté de la nuit de la disparition et rempli de **l'écriture de Maëlle**. C'est la fausse piste : le joueur soupçonne sa femme.
- **Un cylindre de souvenir**, gravé d'une étoile. La machine à cylindres de Prosper, qui sert aux messages des marins, le lit.
  - Ilan : « Ce n'est pas un message. C'est… un souvenir. »
  - **Souvenir 2**, en sépia : le dock quatorze sous la pluie, il y a sept ans. Deux silhouettes sous un seul parapluie, une femme et une petite fille qui serre un oiseau mécanique, s'éloignent vers un cargo. La caméra regarde depuis derrière des caisses.
  - On ne sait pas qui regarde. Au chapitre 3, on comprendra que c'était Ilan.
  - Seule réplique, Lina enfant : « Il viendra nous chercher, papa ? » La femme ne répond pas : Maëlle ne parle jamais.

## Fin du chapitre
Au retour sur le quai, le guetteur est là, sous le lampadaire éteint. « Je vous attendais depuis sept ans, monsieur Sorr. » Écran « À suivre ».

## Aide graduée (« ? »)
Une piste d'aide par énigme : entrer, lampe, guetteur, cadenas, cylindre. Trois niveaux pour chacune.

## Moteur : ajouts nécessaires
- **Conditions numériques.** `bague1==2`, avec l'effet `set` + `value` déjà existant, pour faire tourner les bagues.
- **`props` de scène.** Des images posées sur le décor sous condition : dessin de chaque bague, casier ouvert, lampadaire éteint, échelle descendue.

## Retouches au chapitre 1 (indices de la bible)
À faire plus tard, groupées avec l'atelier du chapitre 3 : la silhouette encapuchonnée, la photo avec la cicatrice.

## Notes d'implémentation
- Noms définitifs : le **dock quatorze**, la **consigne 9**, le **casier 107** (les décors portent ces numéros).
- Les bagues du cadenas sont des flags numériques `bague1..3` (départ 4, 5, 2 : œil, clé, oiseau) ; la bonne combinaison est `bague1==0`, `bague2==1`, `bague3==3` (étoile, ancre, lune). Les symboles sont des `props` affichés selon ces conditions.
- Soluce testée par `game/tests/chapitre2.test.ts` (logique) et par le parcours e2e `walkthrough complet au doigt` (au doigt, de la cantina à la fin du chapitre 2).
