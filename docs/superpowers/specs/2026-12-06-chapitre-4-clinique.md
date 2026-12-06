# Chapitre 4 — La clinique de la Dre Ferrant

Suite directe de l'oiseau : Maëlle a écrit « Aube Ferrant. La clinique de la rue des Fondeurs. Elle a gardé tout ce que tu as oublié. » Ilan y va la nuit même. Durée visée 25 à 35 min. Le chapitre révèle le grand souvenir (les trois nuits du cœur) et ce qui presse : **le cœur de Lina s'use**.

## Lieux
- **`clinique`** (hall) : clinique de quartier abandonnée, carrelage mouillé. Le comptoir d'accueil et son registre, un fauteuil roulant qui a perdu une roue, les toilettes au miroir brisé, la double porte du bloc (croix rouge, hublots), la porte blindée des archives et son cadran, un groupe électrogène à la courroie cassée, un paravent, un soupirail.
- **`archives`** : étagères de cylindres de mémoire sous une lampe verte, le lecteur à cornet sur son bureau, le râtelier aux quatre berceaux (I à IV), le cahier de la Dre Ferrant sur un tabouret, une trappe à linge.
- **`ratelier`** : gros plan du râtelier (sans marche). Chaque berceau porte un cylindre ; toucher un berceau échange le cylindre (étiquettes dessinées en `props` : étoile filante, cœur à engrenages, cartable, parapluie ; flags numériques `cyl1`…`cyl4`). Le levier lance la lecture.

## La Dre Aube Ferrant
Chirurgienne radiée des docks, cheveux gris, blouse tachée, bottes de docker, lanterne. Sèche, drôle malgré elle, coupable. Elle n'a jamais jeté les cylindres d'Ilan. Elle se cache dans le bloc et ne sort que devant une preuve.

## Les pistes
1. **La porte du bloc.** Une voix : « N'approchez pas. » Tout le monde peut se dire Ilan Sorr ; « si vous êtes vraiment lui, vous portez ma signature. Et je ne signe pas à l'encre. » Dans le miroir des toilettes, Ilan regarde enfin sa cicatrice derrière l'oreille : des points en croix, du travail de chirurgien (`cicatrice_vue`). Il le dit à la porte : elle sort (`ferrant_sortie`). On peut lui parler (Ma cicatrice, Lina, Mes souvenirs, La porte blindée, Abel Vasko).
2. **Le courant.** La porte blindée est morte. Le groupe électrogène a perdu sa courroie. La roue tombée du fauteuil a un bandage de caoutchouc : on le découpe avec la clé de Gorrh (objet `bandage`) et on le monte sur le groupe (`courant`). Le cadran passe au vert.
3. **Convergence : la porte des archives.** Courant + Ferrant : elle tape le code (la date de naissance d'une fille dont personne ne savait rien).
4. **Le râtelier.** Le lecteur coud les souvenirs dans l'ordre où on les pose. Le cahier donne l'ordre d'enregistrement : « I. Le matin de la dictée. La cour de l'école. II. Elle tombe. Il dit toujours : comme une étoile. III. Trois nuits. Le tic-tac. IV. Le dernier soir. Il pleuvait sur le dock. » → cartable, étoile filante, cœur, parapluie.
   - Mauvais ordre : **fausse piste**, une histoire recousue de travers où Maëlle signe un papier et livre Lina à un homme en gris. « Non. Ça ne colle pas. Mauvais ordre, mauvaise histoire. »
   - Bon ordre : cinématique `flash_coeur`. L'atelier changé en bloc, la nuit ; Ferrant : « Ce que vous me demandez n'existe pas, Sorr. » Ilan : « Alors je vais l'inventer. » Puis l'aube : Lina endormie, Ilan l'oreille contre sa poitrine. Lina (voix « Léa ») : « Papa… ça fait tic-tac. Comme ton horloge. » Ilan chante la berceuse (« Laurent »), sur un tic-tac en boucle.
5. **Fin.** Ferrant : le ressort d'échappement était taillé pour huit ans ; « Il s'use. Elle a peut-être un an. Peut-être moins. » Des pas au-dessus : Abel. Ferrant reste pour lui « raconter une histoire » et envoie Ilan par la trappe à linge, jusqu'au collecteur du dock. Carte de fin « Fin du chapitre 4 » : il faut une pièce que seul le Consortium fabrique, dans la Couronne.

## Médias
- Trois décors (hall, archives, gros plan du râtelier), la Dre Ferrant détourée, quatre étiquettes dessinées, l'icône du bandage.
- Cinématique : deux images de souvenir (le bloc improvisé, l'aube), voix de Lina enfant, berceuse chantée, tic-tac synthétisé.

## Aide (trois niveaux par piste)
Hall : `porte`, `courant`, `archives`. Archives et râtelier : `ordre`, `fuite`.

## Notes d'implémentation
- Contenu écrit par un script générateur (hors dépôt) ; tests `tests/chapitre4.test.ts` (soluce, trappe, aide, étiquettes) et suite du parcours au doigt dans `tests/e2e/smoke.spec.ts`.
- La densité de pluie (`ambient` `rain`) est un **nombre de gouttes** : les chapitres 2 et 3 avaient des valeurs fractionnaires (une seule goutte), corrigées.
