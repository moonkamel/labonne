# Point & click SF — V1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Une scène jouable (cantina « Le Puits ») d'un point & click SF, pilotée par JSON, déployée automatiquement sur GitHub Pages et jouable au doigt.

**Architecture:** Logique pure et testée dans `game/src/engine/` (géométrie, pathfinding, état/flags, conditions/effets, résolution d'interactions, dialogues, sauvegarde). Rendu et entrées Phaser dans `game/src/scenes/` et `game/src/ui/`. Contenu entièrement dans `game/data/*.json`, importé par Vite. Un éditeur debug (overlay DOM) modifie la scène en direct et exporte le JSON.

**Tech Stack:** Phaser 3.90, TypeScript 5, Vite 6, Vitest, Playwright (navigateur préinstallé), GitHub Actions + peaceiris/actions-gh-pages@v4.

**Spec:** `docs/superpowers/specs/2026-12-06-point-and-click-sf-design.md`

## Global Constraints

- Tout dans `game/` (+ le workflow à la racine `.github/workflows/`). Ne pas toucher `client/`, `server/`, `catalog/`, ni le `package.json` racine.
- Résolution 640×400 : pièce y∈[0,336), barre d'inventaire y∈[336,400). `Phaser.Scale.FIT` + `CENTER_BOTH`, fond noir.
- `vite.config.ts` : `base: '/labonne/'`.
- Aucun texte de jeu dans `src/` (sauf libellés techniques du mode debug et l'écran « Tournez votre téléphone »). Textes en français.
- Rien d'emprunté à une œuvre existante (noms, termes, intrigue).
- Ton sombre et sérieux ; palette sombre (bleus nuit, rouilles, ambre).
- Cibles tactiles ≥ 40 px (en unités de jeu) pour les icônes du menu et les cases d'inventaire.
- Clé localStorage : `lepuits-save-v1`.
- Debug activé par `?debug=1`.

## Review Focus

1. **Tap hors de la zone marchable** → le héros va au point marchable le plus proche, jamais bloqué ni téléporté. (Test : Task 2 `findPath` avec cible hors polygone et dans un trou.)
2. **Sauvegarde corrompue ou d'une ancienne version** dans localStorage → le jeu démarre en nouvelle partie, sans écran noir. (Test : Task 3 `loadGame` avec JSON invalide / version différente.)
3. **Utiliser un objet sur un hotspot ou objet sans réaction prévue** → réplique générique, l'objet reste dans l'inventaire. (Test : Task 4.)
4. **Rejouer une étape déjà faite** (redonner le jeton, re-démonter le juke-box, reprendre le jeton) → impossible ou réplique adaptée, jamais d'objet dupliqué. (Test : Task 4 walkthrough.)
5. **Rechargement de la page au milieu de l'énigme** → reprise avec même inventaire/flags/position. (Test : Task 3 round-trip + Task 7 smoke.)

---

## File Structure

```
.github/workflows/deploy-game.yml   build+test+publish gh-pages
game/
  package.json  tsconfig.json  vite.config.ts  index.html  playwright.config.ts
  CLAUDE.md
  data/
    game.json                 { startScene, initialFlags, player, texts }
    items.json                { items: ItemDef[], combos: ComboDef[] }
    scenes/cantina.json       SceneDef
    scenes/fin.json           SceneDef (écran de fin, sans marche)
    dialogues/gorrh.json      DialogueDef
  src/
    main.ts                   config Phaser, garde paysage
    content.ts                importe les JSON → GameContent
    engine/types.ts           tous les types de données
    engine/geometry.ts        point/polygone
    engine/pathfinding.ts     findPath
    engine/state.ts           GameState, flags, inventaire
    engine/conditions.ts      evalConds, pickReaction
    engine/interactions.ts    resolve* → Effect[]
    engine/dialogue.ts        visibleTopics, chooseTopic
    engine/save.ts            saveGame / loadGame
    engine/validate.ts        validateContent (références croisées)
    scenes/RoomScene.ts       rendu pièce, héros, entrées, exécution des scripts
    scenes/ScriptRunner.ts    exécution séquentielle d'Effect[] (async)
    ui/Inventory.ts  ui/ActionMenu.ts  ui/Subtitles.ts  ui/DialogueBox.ts  ui/GameMenu.ts
    debug/DebugEditor.ts      overlay DOM d'édition + export
  tests/  *.test.ts (vitest)   e2e/smoke.spec.ts (playwright)
```

## Data format (référence pour toutes les tâches)

```ts
type Pt = [number, number];
type Cond = string;            // "flag" | "!flag" | "has:item" | "!has:item"
type Effect =
  | { say: string; by?: string }          // by: "player" (défaut) | id d'acteur
  | { set: string; value?: boolean | number }   // value défaut true
  | { give: string } | { take: string }
  | { dialogue: string }
  | { goto: string }                       // id de scène, transition fondu
  | { walk: Pt };
interface Reaction { if?: Cond[]; do: Effect[] }
interface HotspotDef {
  id: string; name: string; polygon: Pt[]; approach?: Pt; if?: Cond[];
  draw?: string;                 // couleur hex : dessine le polygone (placeholder)
  look: Reaction[]; use: Reaction[]; useItem?: Record<string, Reaction[]>;
}
interface ActorDef { id: string; name: string; color: string; x: number; y: number; w: number; h: number; textColor: string }
interface SceneDef {
  id: string; name: string; background: string; image?: string;
  shapes: { color: string; points: Pt[] }[];    // décor placeholder
  walk: { polygon: Pt[]; holes: Pt[][] } | null; // null = pas de héros (écran de fin)
  scale: { yFar: number; sFar: number; yNear: number; sNear: number };
  spawn: Pt; actors: ActorDef[]; hotspots: HotspotDef[]; onEnter?: Reaction[];
}
interface ItemDef { id: string; name: string; color: string; look: Reaction[] }
interface ComboDef { a: string; b: string; do: Effect[] }        // ordre a/b indifférent
interface DialogueTopic { id: string; label: string; if?: Cond[]; do: Effect[]; end?: boolean }
interface DialogueDef { id: string; actor: string; greeting: Effect[]; topics: DialogueTopic[] }
interface GameDef {
  startScene: string; initialFlags: Record<string, boolean | number>;
  player: { name: string; color: string; textColor: string; width: number; height: number; speed: number };
  texts: { cantDo: string; cantCombine: string; cantReach: string; rotate: string; newGame: string; menu: string; confirmNew: string };
}
interface GameContent { game: GameDef; items: ItemDef[]; combos: ComboDef[]; scenes: Record<string, SceneDef>; dialogues: Record<string, DialogueDef> }
```

Règle de résolution : dans un `Reaction[]`, la **première** réaction dont toutes les conditions sont vraies est jouée ; aucune → réplique générique (`texts.cantDo`).

---

### Task 1: Squelette, CLAUDE.md, déploiement GitHub Pages

**Files:**
- Create: `game/package.json`, `game/tsconfig.json`, `game/vite.config.ts`, `game/index.html`, `game/src/main.ts`, `game/tests/sanity.test.ts`, `.github/workflows/deploy-game.yml`
- Already created: `game/CLAUDE.md`

**Interfaces:**
- Produces: scripts npm `dev`, `build` (`tsc --noEmit && vite build`), `test` (`vitest run`), `smoke` (`playwright test`).

- [ ] **Step 1:** `package.json` (dépendances : `phaser@^3.90`; dev : `typescript`, `vite`, `vitest`, `@playwright/test` — version alignée sur le `playwright` préinstallé). `npm install`.
- [ ] **Step 2:** `index.html` (viewport `width=device-width, initial-scale=1, user-scalable=no`, `touch-action:none`, fond noir, plein écran sans marge, `<div id="game">`) ; `main.ts` crée un `Phaser.Game` 640×400, FIT, CENTER_BOTH, `input.mouse.preventDefaultWheel`, et une scène temporaire affichant un rectangle et le texte « OK ».
- [ ] **Step 3:** Test `sanity.test.ts` : `expect(1+1).toBe(2)`. Run `npm test` → PASS ; `npm run build` → `dist/index.html` existe et référence `/labonne/assets/`.
- [ ] **Step 4:** Workflow : `on: push` (toutes branches, `paths: ['game/**', '.github/workflows/deploy-game.yml']`) + `workflow_dispatch` ; `permissions: contents: write` ; `concurrency: pages` ; étapes : checkout, setup-node 20 avec cache `game/package-lock.json`, `npm ci`, `npm test`, `npm run build` (working-directory `game`), `peaceiris/actions-gh-pages@v4` avec `publish_dir: game/dist`, `force_orphan: true`.
- [ ] **Step 5:** Commit « Jeu : squelette Phaser/Vite + déploiement GitHub Pages » et push. Vérifier via `gh api repos/moonkamel/labonne/actions/runs?branch=<branche>` que le run passe (si l'API est refusée, le signaler et continuer).

### Task 2: Géométrie et pathfinding

**Files:** Create `game/src/engine/types.ts` (types ci-dessus), `game/src/engine/geometry.ts`, `game/src/engine/pathfinding.ts`; Test `game/tests/pathfinding.test.ts`

**Interfaces — Produces:**
- `pointInPolygon(p: Pt, poly: Pt[]): boolean`
- `isWalkable(p: Pt, walk: WalkArea): boolean` (dans `polygon`, hors de tous les `holes`) — `type WalkArea = { polygon: Pt[]; holes: Pt[][] }`
- `closestWalkablePoint(p: Pt, walk: WalkArea): Pt` (p si marchable, sinon projection sur l'arête la plus proche, légèrement poussée vers l'intérieur pour rester marchable)
- `findPath(from: Pt, to: Pt, walk: WalkArea): Pt[]` — liste de points **sans** `from`, se terminant par la cible (éventuellement ramenée par `closestWalkablePoint`). Algorithme : graphe de visibilité (from, to, sommets concaves du polygone et sommets convexes des trous) ; segment valide si aucune intersection propre avec une arête et son milieu est marchable ; A* euclidien.
- `scaleAt(y: number, s: SceneDef['scale']): number` — interpolation linéaire bornée.

- [ ] **Step 1: Tests** (`L` = polygone en L `[[0,0],[200,0],[200,100],[100,100],[100,200],[0,200]]`, carré `[[0,0],[300,0],[300,300],[0,300]]` avec trou `[[100,100],[200,100],[200,200],[100,200]]`) :
  - `pointInPolygon([50,50], L)` true, `([150,150], L)` false.
  - ligne droite : `findPath([10,10],[190,50],{polygon:L,holes:[]})` → `[[190,50]]`.
  - coin : `findPath([190,50],[50,190], L)` a 2 points, le premier ≈ `[100,100]` (à 1 px près), le dernier `[50,190]`.
  - trou : chemin de `[50,150]` à `[250,150]` dans le carré troué : longueur > 200, aucun segment ne traverse le trou (vérifier milieux non dans le trou).
  - cible hors zone : `findPath([10,10],[500,50], L)` finit sur un point avec `isWalkable` true et x ≤ 200.
  - cible dans le trou : finit sur un point marchable.
  - `scaleAt(100,{yFar:100,sFar:0.5,yNear:300,sNear:1})` = 0.5 ; y=200 → 0.75 ; y=400 → 1.
- [ ] **Step 2:** `npx vitest run tests/pathfinding.test.ts` → FAIL.
- [ ] **Step 3:** Implémenter.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** Commit « Moteur : géométrie et pathfinding ».

### Task 3: État, conditions, effets, sauvegarde

**Files:** Create `game/src/engine/state.ts`, `conditions.ts`, `save.ts`; Test `game/tests/state.test.ts`

**Interfaces — Produces:**
- `interface GameState { version: 1; scene: string; pos: Pt | null; flags: Record<string, boolean|number>; inventory: string[] }`
- `newGame(game: GameDef, scenes: Record<string, SceneDef>): GameState` (pos = spawn de la scène de départ)
- `evalCond(c: Cond, s: GameState): boolean`, `evalConds(cs: Cond[]|undefined, s): boolean` (undefined/[] → true ; flag absent → false ; nombre ≠ 0 → true)
- `pickReaction(rs: Reaction[]|undefined, s): Reaction | null`
- `applyStateEffect(e: Effect, s: GameState): GameState` — immuable ; gère `set`, `give` (n'ajoute pas un doublon), `take` (no-op si absent) ; renvoie `s` inchangé pour les autres effets.
- `saveGame(s: GameState, storage: Storage = localStorage): void`, `loadGame(storage = localStorage): GameState | null`, `clearSave(storage)` — clé `lepuits-save-v1`.

- [ ] **Step 1: Tests :** `evalCond("!porte", {flags:{}})` true ; `"has:jeton"` selon inventaire ; `pickReaction` renvoie la 1ʳᵉ réaction valide et `null` si aucune ; `give` deux fois → un seul exemplaire ; `take` absent → inventaire inchangé ; `set` sans value → true ; round-trip save/load (fake Storage en mémoire) égal ; `loadGame` → `null` pour `"{oops"`, pour `{version:0,...}` et pour un objet sans `inventory`.
- [ ] **Step 2:** FAIL. **Step 3:** Implémenter. **Step 4:** PASS.
- [ ] **Step 5:** Commit « Moteur : état, conditions, effets, sauvegarde ».

### Task 4: Contenu JSON, résolution des interactions, validation

**Files:** Create `game/data/game.json`, `items.json`, `scenes/cantina.json`, `scenes/fin.json`, `dialogues/gorrh.json`, `game/src/content.ts`, `game/src/engine/interactions.ts`, `game/src/engine/validate.ts`, `game/src/engine/dialogue.ts`; Test `game/tests/content.test.ts`, `game/tests/dialogue.test.ts`

**Interfaces — Produces:**
- `content: GameContent` (export de `content.ts`, JSON importés statiquement).
- `resolveHotspot(verb: 'look'|'use', h: HotspotDef, s, c: GameContent): Effect[]`
- `resolveItemOnHotspot(item: string, h: HotspotDef, s, c): Effect[]`
- `resolveItemOnItem(a: string, b: string, s, c): Effect[]` (combo dans un sens ou l'autre ; sinon `[{say: texts.cantCombine}]`)
- `resolveLookItem(item: string, s, c): Effect[]`
- `visibleHotspots(scene: SceneDef, s): HotspotDef[]`
- `visibleTopics(d: DialogueDef, s): DialogueTopic[]`
- `validateContent(c: GameContent): string[]` — erreurs : item/scène/dialogue/acteur référencé inexistant, combo vers item inconnu, polygone < 3 points, hotspot `approach` non marchable, `spawn` non marchable.

**Contenu (tous textes en français, ton sombre et sobre, écrits par l'implémenteur) :**
- Flags initiaux : `jeton_pris:false, jeton_donne:false, jukebox_ouvert:false, panneau_repare:false`.
- Items : `jeton` (jeton de crédit), `outil` (clé hydraulique), `cellule` (cellule d'énergie — la description évoque le crépitement au contact de la main), `cellule_recablee`. Combo `cellule`+`outil` → `take cellule`, `give cellule_recablee`, `say` (l'outil est conservé).
- Hotspots cantina : `banquette` (use : si `!jeton_pris` → give jeton, set `jeton_pris` ; sinon réplique), `gorrh` (acteur ; use → dialogue gorrh ; useItem `jeton` → take jeton, give outil, set jeton_donne, répliques), `jukebox` (useItem `outil` si `!jukebox_ouvert` → give cellule, set jukebox_ouvert ; look change selon flag), `panneau` (useItem `cellule` → réplique « il faut la recâbler » ; useItem `cellule_recablee` → take, set panneau_repare), `porte_service` (use : si `panneau_repare` → goto `fin` ; sinon réplique), `entree` (look : l'homme de main de Vey ; use : refus), 1–2 décors « regarder ».
- Dialogue gorrh : greeting ; sujets `vey`, `porte`, `jukebox`, `outil` (visible si `!jeton_donne` : Gorrh prêterait un outil contre paiement), `au_revoir` (end). Au moins un sujet conditionné par un flag.
- Scène `fin` : `walk:null`, texte « Fin de la démo » via `onEnter` (say) ; on recommence via le bouton Nouvelle partie du menu.

- [ ] **Step 1: Tests :**
  - `validateContent(content)` → `[]`.
  - validate détecte une erreur sur une copie modifiée (combo vers `"inconnu"`).
  - **Walkthrough** (exécute `applyStateEffect` sur chaque effet renvoyé) : depuis `newGame` : use porte_service → pas de `goto` ; use banquette → inventaire contient `jeton` ; use banquette à nouveau → toujours un seul jeton ; jeton sur gorrh → inventaire `outil`, pas `jeton` ; outil sur jukebox → `cellule` ; outil sur jukebox à nouveau → pas de 2ᵉ cellule ; cellule sur panneau → `panneau_repare` toujours false ; combo outil+cellule (ordre inversé) → `cellule_recablee` et `outil` ; cellule_recablee sur panneau → `panneau_repare` true ; use porte_service → contient `{goto:'fin'}`.
  - `resolveItemOnHotspot('jeton', entree…)` → `[{say: texts.cantDo}]` et l'état appliqué garde le jeton.
  - `dialogue.test.ts` : `visibleTopics` masque un sujet dont la condition est fausse et l'affiche quand le flag change.
- [ ] **Step 2:** FAIL. **Step 3:** Écrire JSON + code. **Step 4:** PASS (`npm test`).
- [ ] **Step 5:** Commit « Contenu : cantina, objets, dialogue de Gorrh + résolution des interactions ».

### Task 5: RoomScene — rendu, marche, entrées, scripts, sous-titres

**Files:** Create `game/src/scenes/RoomScene.ts`, `game/src/scenes/ScriptRunner.ts`, `game/src/ui/ActionMenu.ts`, `game/src/ui/Subtitles.ts`; Modify `game/src/main.ts`

**Interfaces:**
- Consumes: Tasks 2–4.
- Produces: `RoomScene` (clé `'room'`, `init({state})`) expose `runEffects(effects: Effect[]): Promise<void>`, `walkTo(p: Pt): Promise<boolean>`, `getState(): GameState`, `setState(s)`, `currentScene(): SceneDef`, `redrawScene()` (utilisé par le debug). `ScriptRunner` exécute séquentiellement : `say` (sous-titre au-dessus du locuteur, durée `max(1500, 60ms × caractères)`, tap pour passer), `set/give/take` (via `applyStateEffect` puis `saveGame`), `walk`, `goto` (fondu 300 ms, change de scène, pos = spawn), `dialogue` (Task 6 ; ici stub). Pendant un script, les entrées de jeu sont bloquées (sauf tap pour avancer).
- Rendu placeholder : fond, `shapes`, hotspots avec `draw`, acteurs (rect couleur + nom), héros = rectangle (couleur `player.color`) ancré en bas, hauteur `player.height × scaleAt(y)`, profondeur = y.
- Entrées : `pointer.rightButtonDown()` sur hotspot → use ; clic gauche souris sur hotspot → look ; **touch** (`pointer.wasTouch`) sur hotspot → `ActionMenu` (2 icônes 44×44 : œil / main, placées près du doigt et gardées dans l'écran) ; tap/clic sur vide → ferme le menu ou marche. Use : marcher jusqu'à `approach` (ou point marchable le plus proche du centre du hotspot) puis résoudre. Look : sans marcher. Nom du hotspot affiché brièvement au survol (souris) ou à l'ouverture du menu.
- Garde portrait : si `innerHeight > innerWidth`, overlay DOM avec `texts.rotate`.

- [ ] **Step 1:** Implémenter ; `npm run build` passe.
- [ ] **Step 2:** Vérification Playwright ad hoc (script dans le scratchpad, `vite preview`) : viewport 844×390 tactile, capture d'écran ; tap sur la banquette → menu visible ; tap main → le héros se déplace (position du héros exposée en `window.__game` en dev/debug pour le test) ; vérifier visuellement la capture.
- [ ] **Step 3:** Commit « Moteur : scène, marche avec échelle, menu d'actions, sous-titres ».

### Task 6: Inventaire, combinaison, dialogues, menu, sauvegarde, fin

**Files:** Create `game/src/ui/Inventory.ts`, `game/src/ui/DialogueBox.ts`, `game/src/ui/GameMenu.ts`, `game/playwright.config.ts`, `game/tests/e2e/smoke.spec.ts`; Modify `RoomScene.ts`, `ScriptRunner.ts`

**Interfaces:** 
- Inventaire : barre y 336–400, cases 52×52, objets = carré couleur + nom abrégé. Tap objet → sélectionné (surbrillance, curseur « objet » ; le nom s'affiche) ; tap sur objet sélectionné → désélection ; objet sélectionné + tap hotspot → marcher puis `resolveItemOnHotspot` ; objet sélectionné + tap autre objet → `resolveItemOnItem` ; appui long 450 ms ou clic droit sur objet → `resolveLookItem`. Après usage, désélection.
- Dialogue : `{dialogue:id}` → joue `greeting`, puis liste des `visibleTopics` (boîte en bas de la pièce, lignes ≥ 40 px de haut, défilement si > 4) ; choisir joue `do` ; revient à la liste sauf si `end`.
- Menu (bouton ≡ en haut à droite, 40×40) : « Nouvelle partie » (confirmation `texts.confirmNew`) → `clearSave` + `newGame` + restart.
- Démarrage : `loadGame() ?? newGame()`. Scène `fin` : pas de héros, joue `onEnter`.
- Smoke `smoke.spec.ts` (contre `vite preview`, base `/labonne/`) : la page charge sans erreur console ; `window.__game` existe ; après `localStorage` contenant un état avec `inventory:['outil']`, reload → la case inventaire 1 contient l'outil (via `__game.getState()`) ; `localStorage` corrompu → démarre quand même.

- [ ] **Step 1:** Écrire `smoke.spec.ts`. **Step 2:** `npm run build && npm run smoke` → FAIL.
- [ ] **Step 3:** Implémenter. **Step 4:** PASS. 
- [ ] **Step 5:** Playwright ad hoc : jouer toute l'énigme en mobile 844×390 (taps sur coordonnées des hotspots), capture finale sur l'écran « Fin de la démo ». Ajouter ce parcours comme second test dans `smoke.spec.ts` (`walkthrough complet`).
- [ ] **Step 6:** Commit « Gameplay : inventaire, combinaisons, dialogues, sauvegarde, fin de démo » + push.

### Task 7: Mode debug (édition + export JSON)

**Files:** Create `game/src/debug/DebugEditor.ts`; Modify `main.ts` / `RoomScene.ts` (activation `?debug=1`)

**Interfaces:** Consumes `RoomScene.currentScene()`, `redrawScene()`.
- Overlay : contours de la zone marchable (vert), trous (rouge), hotspots (jaune) + sommets (cercles 8 px, zone de prise 20 px).
- Barre d'outils DOM (boutons ≥ 40 px, en haut) : sélecteur de calque (`Marche`, `Trou n`, `+ Trou`, chaque hotspot, `+ Hotspot` (demande id), `Approche` du hotspot sélectionné, `Spawn`), modes `Ajouter` (tap = nouveau sommet inséré sur l'arête la plus proche), `Déplacer` (glisser un sommet), `Supprimer` (tap sommet), `Tester` (désactive l'éditeur, jeu normal), `Exporter`.
- Les modifications s'appliquent en direct à la `SceneDef` en mémoire (le pathfinding les utilise immédiatement).
- `Exporter` : `JSON.stringify(scene, null, 2)` → `navigator.clipboard.writeText` (si dispo) + téléchargement `<id>.json` + affichage dans un `<textarea>` sélectionnable (repli mobile).

- [ ] **Step 1:** Implémenter ; `npm run build` passe.
- [ ] **Step 2:** Playwright ad hoc avec `?debug=1` : ajouter un sommet en mode Ajouter, vérifier qu'il apparaît dans le JSON exporté (lu dans le textarea).
- [ ] **Step 3:** Commit « Debug : éditeur de zones et hotspots, export JSON » + push.

### Task 8: Vérification finale et livraison

- [ ] **Step 1:** `npm test && npm run build && npm run smoke` → tout PASS.
- [ ] **Step 2:** Captures mobiles (deviceScaleFactor 2) de la cantina, du menu, du dialogue, de l'écran de fin ; les envoyer à l'utilisateur.
- [ ] **Step 3:** Push ; vérifier le run du workflow et la branche `gh-pages`.
- [ ] **Step 4:** Donner le lien et l'étape unique Settings → Pages → Branch `gh-pages` / root.
