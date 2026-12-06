# Nouveau récit : la fille disparue — intro et bar

Date : 2026-12-06 · Statut : en attente de validation

## Intention

Recentrer le jeu sur un drame intime au lieu d'un héros à pouvoirs. Ilan Sorr est un **inventeur de génie** réduit à faire de la mécanique pour payer le loyer. Sa fille **a disparu il y a des années** ; sa femme ne lui parle plus. Un soir, quelqu'un l'appelle : au Puits, quelqu'un veut lui parler de sa fille. L'ambiance est torturée, sombre et sérieuse. L'histoire s'écrira par étapes, notamment au moyen de **flashbacks**.

Le jeu devient une suite d'**énigmes à la manière d'un escape game**. Il doit être **accessible sans être trop facile**.

Ordre de travail voulu par l'auteur : finir l'intro et le bar, **puis** travailler l'histoire avant d'aller plus loin.

## Ce qui disparaît

- **Tout le pouvoir** :
  - la main qui crépite dans l'intro ;
  - la cellule « chaude, presque vivante » ;
  - le sujet « cellule » de Gorrh (les machines qui chantent) ;
  - l'implant de Dross qui grésille.
- **Madame Vey et la dette** :
  - l'appel de Vey dans l'intro ;
  - la narration « douze mille crédits » ;
  - « l'homme de Vey », les sujets « Vey » et « dette ».
- La mise à jour couvre aussi la spec V1 (`2026-12-06-point-and-click-sf-design.md`, section Histoire) et `game/CLAUDE.md` (section Univers).

## Principes de jeu (repris des meilleurs jeux d'aventure et d'escape game, principes seulement)

1. **Un but toujours clair** : Ilan dit ce qu'il veut. On bloque sur le *comment*, jamais sur le *quoi*.
2. **Ni mort ni impasse** : aucune action ne bloque la partie, aucun objet ne se perd définitivement.
3. **Deux ou trois pistes en parallèle** : quand on bloque sur l'une, on avance sur une autre.
4. **Une logique d'inventeur** : réparer, démonter, comprendre un mécanisme. Pas d'énigme absurde.
5. **Des indices d'escape game** : code réparti dans le décor, détail à remarquer, mécanisme à comprendre.
6. **Des objets qui portent l'émotion** : certains objets liés à Lina déclenchent un flashback.

## Personnages et noms

Les noms ci-dessous sont des propositions du concepteur, modifiables.

- **Ilan Sorr**, inventeur et mécanicien.
- **Lina**, sa fille, disparue il y a **sept ans**, à 9 ans.
- **Maëlle**, sa femme, murée dans le silence.
- **Nessa**, l'informatrice, qui a aussi passé l'appel.
  - Une femme des docks, épuisée et terrifiée, capuche baissée.
  - Elle se tient dans l'ombre, à la table du fond près du hublot.
  - Sa voix au téléphone est hésitante. Son nom n'apparaît pas tant qu'elle ne l'a pas donné.
- **Gorrh**, le barman. Il reste tel quel, mais ne connaît pas le guetteur : « Jamais vu avant ce soir. Il ne boit pas. Il attend. »
- **Le guetteur** (anciennement Dross, homme de Vey).
  - Un inconnu accoudé au bar, de trois quarts dos, qui observe tout dans le miroir.
  - Il a suivi Nessa depuis les docks. Quelqu'un d'autre s'intéresse donc à Lina.
  - Il reste anonyme : son nom n'est pas donné.
  - Mêmes images qu'aujourd'hui. L'identifiant `homme_vey` devient `guetteur`.

## Intro (cinématique, refaite)

On garde les plans existants : l'extérieur, le réveil, le gros plan en vidéo, le raccroché et la sortie. On change l'appel et deux plans fixes.

1. **Extérieur sous la pluie**, poussée vers la fenêtre. Sonnerie. *(inchangé)*
2. **Réveil** (vidéo). Il décroche. *(inchangé)*
3. **Gros plan** (vidéo) :
   - Ilan : « … Atelier Sorr. »
   - Voix : « Ilan Sorr ? »
   - Ilan : « Qui demande ? »
   - Voix : « Ça n'a pas d'importance. … C'est à propos de Lina. »
4. **Nouveau plan fixe — l'établi.** La photo de Lina enfant, punaisée au-dessus de l'établi, à côté d'un **petit oiseau mécanique** qu'il lui avait fabriqué. La caméra glisse lentement de l'un à l'autre. Silence, pluie.
   - Voix : « Quelqu'un au Puits sait ce qui lui est arrivé. »
5. **Gros plan** (fixe, zoomé) :
   - Ilan : « Sept ans… Sept ans que personne ne sait rien. Pourquoi maintenant ? »
   - Voix : « Ce soir. Viens seul. Ne parle à personne. »
   - Déclic, tonalité.
6. **Il raccroche** (vidéo). *(inchangé)*
7. **Nouveau plan fixe — Maëlle.** Couloir sombre, porte de chambre entrouverte. Maëlle est assise au bord du lit, de dos.
   - Ilan, hors champ : « Maëlle… On m'a appelé. Pour Lina. »
   - Silence. Elle ne se retourne pas. La lumière de la chambre s'éteint.
8. **Sortie sous la pluie** (vidéo), fondu au noir. *(inchangé)*

Côté son :
- La musique et la pluie sont conservées.
- La voix de Nessa passe par le filtre téléphone. C'est une voix féminine hésitante, choisie dans la bibliothèque.

## Le bar (refait autour de la boîte)

**Arrivée** : courte narration (Tessar Bas, la pluie, sept ans), puis Ilan : « Le Puits. Quelqu'un ici sait pour Lina. » Nessa est visible au fond.

**Rencontre** : parler à Nessa.
- Elle lui glisse une **boîte en laiton** : « Ouvre-la. Pas ici… lui, au comptoir. Il me suit depuis les docks. »
- Ensuite, elle ne dit plus que quelques phrases, sur le fait qu'elle a peur et sur la boîte.

**But annoncé** : « Ouvrir cette boîte. Sans que l'homme du comptoir me voie. »

Trois pistes en parallèle, qui se rejoignent :

### A. Aveugler le guetteur

Le guetteur voit tout dans le miroir du bar. Il faut que Gorrh le distraie, et Gorrh ne fait rien gratuitement.

Cette piste reprend la chaîne actuelle avec un nouveau sens :
1. Le **jeton**, sous la banquette, sert à payer la **clé hydraulique** à Gorrh.
2. La clé ouvre le **juke-box** et libère la **cellule**.
3. Cellule + clé donnent la **cellule recâblée**, qui sert à réparer le **panneau** de la porte de service. Gorrh se plaint de cette porte depuis des semaines.
4. En retour, Gorrh **sert la bouteille du fond** au guetteur et se place devant le miroir (`guetteur_aveugle`).

### B. Le code des molettes

La boîte a **trois molettes à symboles**. Sur le couvercle est gravé : « Ce que tu lui chantais quand elle ne dormait pas. »

1. La **carte des titres du juke-box** est lisible à tout moment, même une fois la cellule retirée. Chaque titre a un code de sélection en trois symboles.
2. L'un des titres est la berceuse qu'Ilan chantait à Lina. C'est un titre inventé, par exemple « Petite étoile des docks ».
3. Regarder la carte déclenche le **flashback 1** : Lina, 6 ans, dans l'atelier, pendant qu'Ilan fredonne.
4. Ilan retient alors le code (`code_connu`).

Sans le flashback, le code reste introuvable. Le moment émotionnel est donc aussi la clé.

### C. La goupille manquante

En regardant la boîte, Ilan voit qu'il **manque le ressort de la serrure**. Il n'y a qu'un ressort assez fin dans tout le bar : celui de l'**oiseau mécanique de Lina**, qu'Ilan garde toujours sur lui. L'oiseau est dans l'inventaire dès le départ.

1. Clé + oiseau donnent un **ressort**. Ilan hésite : « Pardon, Lina. » L'oiseau devient l'objet « oiseau démonté ».
2. Ressort + boîte donnent la **boîte réparée**.
3. L'oiseau démonté reste dans l'inventaire. Il pourra être réparé plus tard dans l'histoire, ce qui fait une boucle émotionnelle.

### Dénouement

On utilise la boîte réparée sur Nessa ou sur sa table.

- **Si le guetteur voit encore**, une réplique bloque, sans pénalité : « Pas sous ses yeux. »
- **Si le code n'est pas connu** : « Trois molettes… il me manque le code. »
- **Si tout est prêt**, la boîte s'ouvre :
  - Dedans, une **photo récente de Lina**, à 16 ans, et un **ticket de quai** portant un numéro de dock.
  - Ilan : « Elle est vivante. »
  - Nessa a disparu. Sa table est vide, son verre encore tiède.
  - La porte de service (déjà réparée) mène à l'**écran de suite** : la scène des docks provisoire existante, rebaptisée « À suivre ».

## Accessibilité : aide graduée et zones visibles

- **Bouton d'aide** (point d'interrogation, dans le menu ou la barre).
  - Il donne l'indice de la **première piste non résolue**, en trois niveaux : un coup de pouce, puis une piste claire, puis presque la solution.
  - Les indices sont **en JSON** dans la scène (`hints` : but, condition « résolu », trois textes). Le moteur choisit celui à afficher.
  - Logique pure testée.
- **Appui long sur le décor** (ou un bouton) : les zones cliquables s'allument pendant deux secondes.
- *Choix du concepteur, hors périmètre* : pas de carnet d'indices pour l'instant. Il viendra avec l'histoire.

## Flashbacks : mécanique moteur

- Un nouvel effet de script, `{ "cutscene": "flash_lina_1" }`, joue une cinématique pendant la partie, puis rend la main au même endroit. Le lecteur existant sert, en mode « retour au bar ».
- Le style visuel des flashbacks est propre à eux :
  - un filtre chaud et désaturé, avec du grain ;
  - un fondu au blanc ;
  - c'est une option de plan dans le JSON, par exemple `"tone": "memory"`.
- **Flashback 1** (environ 15 s) :
  - 2 images fixes générées : l'atelier, lumière chaude et dorée, Lina qui danse, Ilan à l'établi de dos ; puis gros plan sur Lina qui tient l'oiseau mécanique. Personne ne regarde la caméra.
  - 1 voix d'enfant et Ilan qui fredonne (voix générée).
  - En sous-titres : la réplique d'enfant et un vers de la berceuse.

## Production et budget (crédits ElevenLabs, environ 16 000 disponibles)

Total estimé : **environ 3 500 à 4 500 crédits**.

| Poste | Crédits estimés |
|---|---|
| Voix de l'intro (Ilan ×4, Nessa ×4, avec filtre) | ≈ 700 |
| Image : l'établi, photo et oiseau | ≈ 430 |
| Image : Maëlle de dos | ≈ 200 |
| Nessa au bar : planche assise, de trois quarts dos, capuche, avec boucle d'attente | ≈ 900 |
| Flashback : 2 images | ≈ 870 |
| Flashback : voix enfant et fredonnement | ≈ 150 |
| Icônes d'objets (boîte, oiseau, ressort, photo) | dessinées à la main dans le style existant, sans génération ; ou ≈ 200 si on les génère |

Aucun nouveau plan vidéo n'est prévu. Les vidéos existantes suffisent.

## Approches envisagées

1. **La boîte seule** : le contact ne vient pas et a laissé une boîte. C'est du pur escape game, mais il n'y a pas de visage derrière la révélation.
2. **Le témoin méfiant** : le contact est là mais ne parle pas tant qu'on l'observe. La scène est forte, mais il y a peu d'énigmes de mécanisme.
3. **Les deux (retenue par l'auteur)** : le contact est présent, glisse la boîte et disparaît. Le guetteur maintient la pression. Cette approche réutilise la chaîne existante et apporte l'émotion, les énigmes et un retournement.

## Ce qui est laissé au constructeur

- La disposition exacte de Nessa et de sa table dans le décor : la table près du hublot. Hotspots et points d'approche recalés au mode debug.
- *Choix du concepteur* : pas d'interface de saisie du code pour cette étape. Une fois `code_connu` posé, Ilan tourne les molettes de lui-même (« Lune. Étoile. Rouage. »). Une vraie roue à symboles pourra venir plus tard, en composant réutilisable pour d'autres cadenas.
- La formulation fine des répliques, dans le ton sombre et sobre.
- Les tests :
  - logique pure : aide graduée, effet `cutscene` ;
  - contenu : la soluce complète passe, les impasses sont impossibles, les conditions sont valides ;
  - e2e : la soluce au doigt, mise à jour.

## Non-objectifs (pour cette étape)

- Pas de scène suivante réelle (docks). Pas d'écriture de l'histoire au-delà du hook « elle est vivante ».
- Pas de carnet d'indices. Pas de nouveaux plans vidéo.
