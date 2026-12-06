# Le Puits — point & click SF (dossier `game/`)

Jeu d'aventure point & click jouable dans le navigateur, **d'abord sur téléphone** (l'auteur travaille et teste uniquement depuis son mobile, via le déploiement GitHub Pages).
Le reste du dépôt (`client/`, `server/`, `catalog/`) est une autre appli (Philadex) : **ne pas y toucher**.

Spec : `../docs/superpowers/specs/2026-12-06-point-and-click-sf-design.md`
Plan V1 : `../docs/superpowers/plans/2026-12-06-point-and-click-v1.md`

## Univers
- Space opera **sombre, torturé, intime**. Héros solitaire : Ilan Sorr, inventeur de génie qui fait de la mécanique pour payer le loyer. Sa fille **Lina** a disparu il y a sept ans (à 9 ans) ; sa femme **Maëlle** ne lui parle plus. **Pas de pouvoir**, pas de dette ni de Madame Vey (ancienne version abandonnée).
- Un appel anonyme (Nessa) l'attire au Puits : quelqu'un sait pour Lina. L'histoire s'affine au fil des **flashbacks** (effet `{ "cutscene": "flash_…" }`, plans `"tone": "memory"`).
- Gameplay d'**escape game** : énigmes en plusieurs pistes parallèles qui convergent ; accessible mais pas trop facile (aide graduée « ? » en trois niveaux par piste, `hints` dans la scène ; appui long sur le décor = zones visibles).
- Spec du récit : `../docs/superpowers/specs/2026-12-06-recit-fille-disparue-design.md` ; **bible de l'histoire** (six chapitres, fins, personnages) : `../docs/superpowers/specs/2026-12-06-bible-histoire.md`.
- Chapitre 1 : la cantina du Puits. Chapitre 2 (`../docs/superpowers/specs/2026-12-06-chapitre-2-docks.md`) : le **dock quatorze** (scènes `quai`, `consigne`, `cadenas`), Prosper le gardien de nuit, le cadenas à la berceuse, le cylindre de mémoire. Chapitre 3 (`../docs/superpowers/specs/2026-12-06-chapitre-3-appartement.md`) : l'**appartement** (scènes `salon`, `chambre`), Maëlle qui ne parle jamais (ses répliques sont écrites, entre « », testé), l'oiseau qui parle avec la voix d'Ilan (`flash_oiseau`), le signal au phare (gros plan `lampe_signal`). Chapitre 4 (`../docs/superpowers/specs/2026-12-06-chapitre-4-clinique.md`) : la **clinique** de la Dre Ferrant (scènes `clinique`, `archives`, gros plan `ratelier`), le cœur qui s'use (`flash_coeur`). La scène `fin` clôt le dernier chapitre écrit.
- Inspiration : l'esprit graphique et le gameplay des point & click européens des années 90.

## Règles absolues
- **Rien d'emprunté** à un jeu ou une franchise existants : ni assets, ni personnages, ni noms, ni musiques, ni intrigue, ni termes reconnaissables (pas de « Jedi », « sabre laser », « Force », etc.).
- **Tout le contenu en JSON dans `data/`** (scènes, hotspots, objets, combinaisons, dialogues, flags initiaux). Le moteur (`src/`) ne contient **aucun texte du jeu**.
- Textes du jeu en français.
- Jouable au doigt : cibles assez grandes, aucune action réservée au survol ou au clic droit.

## Stack
- Phaser 3 + TypeScript + Vite ; tests Vitest (logique pure) + Playwright (fumée).
- Résolution de base **640×400** (pièce 640×336 + barre d'inventaire 64 px), `Scale.FIT` centré, paysage (écran « tournez le téléphone » en portrait).
- `vite.config.ts` : `base: '/labonne/'`.

## Gameplay (rappel)
- Marche vers le point cliqué, pathfinding dans un polygone marchable (avec trous), échelle du sprite selon y.
- Hotspots : Regarder / Utiliser-Parler. PC : clic gauche / clic droit. Mobile : tap → menu à 2 icônes.
- Inventaire : ramasser, objet sur hotspot, objet sur objet (combiner). Appui long / clic droit sur un objet = le regarder.
- Dialogues par sujets avec sous-titres ; flags ; transitions en fondu ; sauvegarde auto `localStorage` ; mode debug `?debug=1` (édition des polygones + export JSON).

## Commandes (dans `game/`)
- `npm test` — tests unitaires · `npm run build` — build dans `dist/` · `npm run smoke` — test Playwright sur le build.

## Déploiement
`.github/workflows/deploy-game.yml` (racine du dépôt) : à chaque push touchant `game/**`, tests + build puis publication de `game/dist` sur la branche `gh-pages`. URL : https://moonkamel.github.io/labonne/

## Conventions
- Commits réguliers, messages clairs en français.
- Toute nouvelle mécanique : la logique pure dans `src/engine/` (testée), le rendu Phaser dans `src/scenes/` et `src/ui/`.

## Direction artistique
- Décors : images générées par IA (connecteur ElevenLabs, modèle `gpt-image-2.5-sunburst`, 16:9 puis recadrées en 1280×672 → affichées en 640×336), dans `game/public/images/`, référencées par `"image"` dans le JSON de scène.
- Style à décrire dans les prompts (sans jamais nommer d'œuvre existante ni lui fournir de captures d'un jeu existant) : « classic hand-drawn animated feature film background, bold dark ink outlines, flat cel-shaded colour areas with soft painted gradients, saturated palette, slightly elevated three-quarter view, foreground framing objects (art-nouveau teal metalwork, furniture cut by the frame), no photorealism ». Ambiance : nuit, sérieuse ; teal/bleu nuit, ambre, cuivre, cramoisi.
- Après intégration d'un décor : recaler zone marchable, hotspots et points d'approche (mode `?debug=1`), les tests e2e lisent les hotspots dans le JSON.
- Personnages : planches générées (fond gris uni) puis détourées (remplissage depuis les bords + composantes connexes) en PNG transparents de 300 px de haut. Cycles de marche de profil, de face et de dos : `images/ilan/walk_{side,front,back}.webp` (8 poses dessinées, alignées sur la ligne des pieds, puis interpolées ×4 = 32 images en grille de 8 colonnes ; foulée `cycle` 0,75 de profil, 0,45 de face/dos car la profondeur est écrasée à l’écran), déclaré dans `player.walk` de `game.json` ; l'image affichée dépend de la distance parcourue (`walkFrame`), pas du temps.
- Animations d'ambiance : tableau `ambient` de la scène (`rain` dans un polygone, `density` = nombre de gouttes, `glow` halo qui vacille, `smoke`, `blink` diode). Les personnages respirent légèrement.
- **Fluidité 60 i/s** : les planches dessinées sont complétées par des images intermédiaires calculées par flux optique (OpenCV DIS, script `tools/interp.py` : n poses → n×k images, grille ≤ 4096 px de côté, WebP qualité 88). Marche ×4, attentes ×6 (et `fps` ×6). Les planches d'origine (poses dessinées, PNG en une ligne) sont dans `art/poses/`, hors de `public/` ; exemple : `python3 tools/interp.py art/poses/walk_side.png public/images/ilan/walk_side.png 162 8 4 8` puis conversion en WebP.
- PNJ : boucle d'attente `idle` (planche d'images, figure de 300 px) jouée tant qu'on n'interagit pas avec eux ; pendant une interaction (hotspot du même id que l'acteur, dialogue, réplique) ils tiennent l'image `rest`, respirent et hochent la tête quand ils parlent. `alt` déplace un acteur selon des conditions ; les effets d'ambiance acceptent aussi `if`.
- La validation vérifie que chaque condition porte sur un flag déclaré ou un objet existant.
- Conditions numériques `flag==N` (flag absent ou `false` = 0), pour les mécanismes à positions (bagues de cadenas : `set` avec `value`). `props` d'une scène : images posées sur le décor (`image`, `x`, `y`, `w`, `h`, `depth`, `if`), pour un état qui change (casier ouvert, lampe éteinte, symbole d'une bague).
- Zones au toucher : la **dernière** zone de la liste qui contient le point l'emporte ; mettre les grandes zones (grue, navire) **avant** les petites posées dessus (test « chaque zone reste touchable »).
- Mise en scène : **les personnages ne regardent jamais la caméra** — le bar vit sans le joueur (trois quarts, profils, dos). Le demander explicitement dans les prompts (« never looks at the viewer »).
- Astuces de génération : le modèle ignore parfois le fond uni → détourer avec `birefnet-v2-bg-removal` (≈30 crédits). Pour une pose appuyée sur un élément du décor, faire dessiner un bloc magenta pur à la place de l'élément ; le découpage l'efface et l'élément réel du décor (via un occulteur) le remplace.
- Cinématiques : `data/cutscenes/*.json` (plans `shots` : image fixe animée par une caméra `camera` from/to, ou clip vidéo tenu sur sa dernière image ; effets `rain`, `flicker`, `shake`, `glows`, fondus ; repères `cues` en ms : répliques `say` avec voix et sous-titre, `sound`/`stop`). `game.intro` joue une cinématique au début d'une nouvelle partie (écran « toucher pour commencer » qui débloque le son sur mobile, bouton « Passer »). Fichiers dans `public/images/intro`, `public/video/intro` (H.264 960×540, sans son, `-movflags +faststart`), `public/audio/intro`. Options de plan : `tone: "memory"` (souvenir sépia + vignette), `fadeColor`, `dim` (la lumière s'éteint), `glows[].until`. En jeu, l'effet `{ "cutscene": id }` met la pièce en pause et la reprend au même endroit.
- Objets : `icon` (PNG 52×52 détouré, `public/images/items/`). Acteurs : `if` pour faire disparaître un personnage.
- Production de l'intro : images clés `gpt-image-2.5-sunburst` (référence d'Ilan), plans vidéo `kling-2.5-turbo` depuis ces images (≈2 100 crédits le plan de 5 s), voix `eleven_v4` (Ilan : « Laurent », Nessa : « Claire - French Female Voice Over », passée dans un filtre téléphone ffmpeg 350–3 200 Hz ; Lina enfant : « Léa », balises de jeu en tête de prise à couper), musique `eleven_music_v2_5`, bruitages `eleven_text_to_sound_v3`.
