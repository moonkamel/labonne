# Point & click SF — Design (V1)

Date : 2026-12-06 · Statut : en attente de validation

## Intention

Un jeu d'aventure point & click jouable dans le navigateur, **surtout sur téléphone** (l'auteur travaille et teste uniquement depuis son mobile). Inspiration : l'esprit graphique et le gameplay des grands point & click européens des années 90 (décors peints, personnage qui marche vers le point cliqué, regarder/utiliser, inventaire, dialogues par sujets). **Rien n'est repris** d'un jeu existant : ni assets, ni personnages, ni noms, ni musiques, ni intrigue.

Univers : **space opera** (planètes exotiques, extraterrestres, contrebandiers, puissances anciennes en arrière-plan), sans aucun élément emprunté à une franchise existante (pas de « Jedi », de sabre laser, etc.). **Ton sombre et sérieux.**

Le but de la V1 est de valider **le moteur et le gameplay** sur une seule scène, avec des graphismes provisoires (formes colorées), déployée automatiquement pour être testée sur téléphone.

## Histoire (cadre)

> **Remplacé** par `2026-12-06-recit-fille-disparue-design.md` : plus de pouvoir, de Madame Vey ni de dette. Ilan est un inventeur de génie qui répare des moteurs pour payer le loyer ; sa fille Lina a disparu il y a sept ans. Le texte ci-dessous décrit la V1 d'origine.

- **Héros** (seul, pas de duo) : un mécanicien de vaisseaux criblé de dettes. Il porte sans le savoir un grand pouvoir, qu'il découvrira au fil du jeu, et en chemin il tombe sur une énigme puis sur un complot qui le dépasse.
- Le pouvoir n'est **pas jouable en V1** : un seul indice (la cellule d'énergie crépite à son contact). Idée pour plus tard, non engagée : une 3ᵉ action « Pouvoir » sur les hotspots, débloquée par l'histoire.

**Noms (proposition du concepteur, modifiables dans le JSON) :** héros *Ilan Sorr* ; barman *Gorrh* ; cantina *Le Puits* ; port spatial *Tessar Bas* ; le caïd créancier *Madame Vey*.

## Scène V1 : la cantina « Le Puits »

Ilan doit de l'argent à Madame Vey. Il se cache dans la cantina ; un homme de main de Vey surveille l'entrée principale. Seule issue : la **porte de service vers les docks**, bloquée par un **panneau électrique hors service**.

- **PNJ** : Gorrh, barman extraterrestre à quatre bras, bougon, qui ne parle pas gratuitement. Dialogue à sujets (ex. : « Vey », « la porte de service », « le juke-box », « au revoir »). Les sujets apparaissent/disparaissent selon les flags.
- **Hotspots** : comptoir/barman, banquette, juke-box, panneau électrique, porte de service (sortie), entrée principale (homme de main : regarder seulement, refus d'y aller), une ou deux décorations purement « Regarder ».
- **Objets (3)** :
  1. **Jeton de crédit** — ramassé sous la banquette.
  2. **Outil** (clé hydraulique) — obtenu en **donnant** le jeton à Gorrh (utiliser jeton sur Gorrh).
  3. **Cellule d'énergie** — obtenue en utilisant l'outil sur le juke-box. Description : elle crépite au contact de la main d'Ilan (indice du pouvoir).
- **Énigme** : combiner *cellule* + *outil* → *cellule recâblée* (l'outil est conservé) ; utiliser *cellule recâblée* sur le panneau → flag `panneau_repare` → la porte de service devient une sortie. Sortir = écran « Fin de la démo » (pas d'autre scène en V1).
- Toute action non prévue donne une réplique générique sobre (« Ça ne mènera à rien. »), surchargeable par hotspot/objet.

## Gameplay (exigences)

- Le héros **marche vers le point** cliqué/tapé, avec **pathfinding** dans un polygone marchable (avec trous possibles), et **taille du sprite selon la profondeur** (échelle interpolée selon y, bornes définies par scène).
- **Hotspots** à deux actions : **Regarder** / **Utiliser-Parler**.
  - PC : clic gauche = Regarder (pas de marche nécessaire), clic droit = Utiliser/Parler (marche jusqu'au point d'approche du hotspot, puis action). Clic gauche sur zone vide = marcher.
  - Mobile : un tap sur un hotspot ouvre un petit menu à deux icônes (œil / main) près du doigt ; tap ailleurs = marcher / fermer le menu.
- **Inventaire** en bas d'écran (barre) : ramasser ; sélectionner un objet puis taper un hotspot = utiliser l'objet dessus ; sélectionner un objet puis taper un autre objet = combiner. Taper un objet sélectionné = le désélectionner ; appui/clic droit sur un objet = le regarder.
- **Dialogues à arbre** avec choix par sujets, **sous-titres** (texte au-dessus du locuteur, avancement au tap ou après un délai proportionnel à la longueur).
- **Flags** (booléens et petits entiers) pour conditionner hotspots, sujets de dialogue, descriptions, sorties.
- **Transitions entre scènes** (fondu) — le mécanisme existe même si la V1 n'a qu'une scène + l'écran de fin.
- **Sauvegarde** dans `localStorage` : automatique à chaque changement d'état (scène, position, inventaire, flags) ; reprise au chargement ; bouton « Nouvelle partie » dans un petit menu.
- **Mode debug** (activé par `?debug=1`) : afficher polygones et hotspots ; dessiner/éditer au doigt ou à la souris le polygone marchable, les trous et les hotspots (ajouter/déplacer/supprimer des sommets) ; **exporter le JSON** de la scène (copie presse-papier + téléchargement) pour le coller dans `/data`.

## Contraintes techniques

- **Phaser 3 + TypeScript + Vite.**
- **Tout le contenu en JSON dans `data/`** (scènes, hotspots, objets, dialogues, énigmes/recettes de combinaison, flags initiaux), séparé du moteur. Le moteur ne contient aucun texte du jeu.
- **Résolution de base 640×400**, mise à l'échelle pour remplir l'écran en gardant le ratio (bandes noires si nécessaire), **paysage** : en portrait, un écran invite à tourner le téléphone.
- Graphismes V1 : formes colorées et palette sombre ; le moteur doit accepter plus tard une image de fond et des sprites à la place des formes, sans changer le format des données (champ optionnel `background`).
- Textes du jeu en **français**.

## Emplacement et déploiement

- Le dépôt `labonne` contient déjà une autre application (Philadex). Le jeu vit dans **`game/`** (son propre `package.json`, `data/`, `src/`, `CLAUDE.md`), sans toucher à Philadex.
- **GitHub Pages** : un workflow GitHub Actions (`.github/workflows/deploy-game.yml`) compile `game/` à chaque push (sur **n'importe quelle branche**, dès que `game/**` ou le workflow change — *choix du concepteur* : l'auteur travaille via des branches de session aux noms automatiques ; le dernier push gagne, ce qui correspond à « tester la dernière étape ») et publie `game/dist` sur la branche `gh-pages`. Une étape manuelle unique côté utilisateur : Settings → Pages → source = branche `gh-pages`. URL attendue : `https://moonkamel.github.io/labonne/` (Vite `base: '/labonne/'`).
- Le jeu occupe la racine du site Pages du dépôt (*choix du concepteur* : Philadex n'est pas hébergé sur Pages).
- Secours si Pages bloque : publier le build comme page privée sur claude.ai.
- Commits réguliers et explicites.

## Approches considérées

- **Déploiement** : A) GitHub Pages via Actions → branche `gh-pages` (**choisi** : gratuit, sans compte supplémentaire, une seule manip) ; B) Vercel (aperçus par branche, mais compte et liaison à configurer).
- **Thème** : l'idée initiale (Templiers, Paris, duo de héros) a été abandonnée au profit d'un space opera sombre avec un héros solitaire.

## Non-objectifs (V1)

Graphismes définitifs, animations de marche, son/musique, plusieurs scènes jouables, le pouvoir comme mécanique, localisation, menus élaborés.

## Anti-objectifs

- Tout emprunt reconnaissable à un jeu ou une franchise existante.
- Un jeu injouable au doigt sur téléphone (cibles trop petites, actions dépendantes du survol ou du clic droit seulement).
- Du contenu codé en dur dans le moteur.

## Laissé au développeur

Format exact des JSON (en restant simple et lisible), algorithme de pathfinding (graphe de visibilité + A* recommandé), structure du code, stratégie de tests (logique pure testée en unitaire : pathfinding, conditions/effets, inventaire, dialogues), choix des couleurs placeholder.
