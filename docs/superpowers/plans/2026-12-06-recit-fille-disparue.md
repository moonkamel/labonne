# Nouveau récit (la fille disparue) — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refaire l'intro et le bar autour de la disparition de Lina. Ajouter les flashbacks en cours de partie, l'aide graduée et l'affichage des zones cliquables.

**Architecture:** Toute la logique pure va dans `game/src/engine/` (testée par Vitest) ; le rendu va dans `game/src/scenes/` et `game/src/ui/`. Tout le texte et le contenu vivent dans `game/data/` (JSON). Le lecteur de cinématiques existant (`CutsceneScene`) sert aussi aux flashbacks, en mode « retour à la pièce ».

**Tech Stack:** Phaser 3.90, TypeScript, Vite, Vitest, Playwright, ffmpeg/PIL pour les médias, connecteur ElevenLabs (images `gpt-image-2.5-sunburst`, voix `eleven_v4`).

**Spec:** `docs/superpowers/specs/2026-12-06-recit-fille-disparue-design.md`

## Global Constraints

- Rien d'emprunté à une œuvre existante. On ne nomme aucune œuvre dans les prompts.
- Aucun texte du jeu dans `src/`. Tout le texte est dans `data/`, en français.
- Les personnages ne regardent jamais la caméra (le préciser dans les prompts).
- Jouable au doigt : aucune action réservée au survol ou au clic droit.
- Budget de génération : environ 4 500 crédits maximum. Une seule prise par génération.
- Plus aucune mention du pouvoir, de Madame Vey, de la dette ou de Kerran dans `data/`.
- Commits réguliers en français avec les lignes d'attribution de la session.

## Review Focus

1. **Flashback lancé pendant une marche ou une réplique.** La pièce doit se remettre en pause, puis reprendre au même endroit, sans clic perdu ni état « occupé » bloqué. Test e2e dans la Tâche 2.
2. **Nouvelle partie demandée pendant un flashback.** On ne doit jamais rester dans une scène en pause. Le menu n'est pas visible pendant le flashback ; on vérifie que `restartNewGame` arrête la cinématique en cours. Test e2e dans la Tâche 2.
3. **Appui long qui commence sur un hotspot.** Il ne doit pas aussi ouvrir le menu d'actions ni faire marcher Ilan. Test e2e dans la Tâche 3.
4. **Aide demandée quand tout est résolu.** Il faut une réplique neutre (texte `texts.noHint`), pas d'erreur. Test unitaire dans la Tâche 3.
5. **Sauvegarde d'une ancienne partie** contenant des flags supprimés (`dross_occupe`, `intro_vue`…). Le chargement ne doit pas planter et les flags inconnus sont ignorés. Test e2e : la sauvegarde existante « restores a saved game » reste verte avec ses flags d'origine, dans la Tâche 5.

---

### Task 1: Médias de l'intro et du bar (génération)

**Files:**
- Create:
  - `game/public/images/intro/etabli.jpg`
  - `game/public/images/intro/maelle.jpg`
  - `game/public/images/flash/atelier.jpg`
  - `game/public/images/flash/lina_oiseau.jpg`
  - `game/public/images/nessa_idle.png`
  - `game/public/images/items/*.png`
  - `game/public/audio/intro/{ilan1..4,nessa1..4}.mp3`
  - `game/public/audio/flash/{lina1,fredonne}.mp3`
- Remove (once unused):
  - `game/public/images/intro/hand.jpg`
  - `game/public/audio/intro/{vey*,ilan*}.mp3` (the old ones)

**Interfaces:**
- Produces: the file paths above, used by Tasks 4 and 5.
- `nessa_idle.png` is a sheet of 6 frames, 300 px tall, aligned on the seat line. Frame width is measured by `frames.py`.

- [ ] **Step 1: Images, all in a single run.**
  - `etabli` (edit with Ilan's reference): an old photo of a 9-year-old girl pinned above the workbench, next to a small brass mechanical bird. No one in the frame. Tight framing.
  - `maelle` (text to image): a woman sitting on the edge of a bed, her back to us, seen through a half-open bedroom door from a dark corridor, warm bedside lamp.
  - `atelier` (edit with Ilan's reference): golden memory light, a 6-year-old girl dancing in the workshop, Ilan at the workbench seen from behind.
  - `lina_oiseau`: close-up of the girl's hands holding the mechanical bird, her face in profile.
  - `nessa`: a sheet of 6 idle frames. A thin woman in a worn hooded coat, sitting at a small round table, seen in three-quarter back view, hands wrapped around a glass, nervous slight movements. Flat grey background.
  - Item icons: one sheet with brass box, mechanical bird, bird taken apart, small spring, old photo, dock ticket, credit token, hydraulic wrench, power cell. Flat grey background.
- [ ] **Step 2: Voices** (`eleven_v4`, one take each). Ilan: Laurent (`KXnGOglEAYzwsTkeUWe6`). Nessa: a hesitant female French voice chosen with `creative_list_voices`. Lines exactly as in the spec, plus « Pardon, Lina » for later if needed. Child voice for `lina1` (« Encore, papa ! Chante-la encore ! ») and Ilan humming for `fredonne`.
- [ ] **Step 3: Processing.**
  - Cut out with `frames.py`; birefnet only if the background isn't uniform.
  - Item icons at 52×52.
  - Phone filter on Nessa (same ffmpeg chain as Vey).
  - JPG q84 for stills.
- [ ] **Step 4: Visual check** by viewing a contact sheet. Regenerate a single image only if it's unusable (the subject is looking at the camera, or the scene is wrong).
- [ ] **Step 5: Commit** « Médias : nouveau récit (intro, Nessa, flashback, icônes) ».

### Task 2: Effet `cutscene` (flashback en cours de partie)

**Files:**
- Modify:
  - `game/src/engine/types.ts`: Effect union `| { cutscene: string }`; `CutShot.tone?: 'memory'`; `CutShot.fadeColor?: string`.
  - `game/src/scenes/ScriptRunner.ts`: `ScriptHost.playCutscene(id: string): Promise<void>`; `runScript` awaits it for `{ cutscene }`.
  - `game/src/scenes/RoomScene.ts`: implement `playCutscene`. It launches `'cutscene'` with `{ id, resume: 'room' }`, pauses itself, and resolves on its own `'resume'` event. `restartNewGame` stops `'cutscene'` if it's running.
  - `game/src/scenes/CutsceneScene.ts`: `init` accepts `resume?: string`. In resume mode there is no tap-to-start (it starts immediately). `finish` calls `scene.stop()` and `scene.resume(resume)`. `tone: 'memory'` applies a warm desaturated postFX `colorMatrix` (sepia) and a vignette to the picture. Fades use `fadeColor` (default black).
  - `game/src/engine/validate.ts`: `{ cutscene }` effects must name an existing cutscene.
- Test: `game/tests/state.test.ts` or `game/tests/cutscene.test.ts`, plus `game/tests/e2e/smoke.spec.ts`.

**Interfaces:**
- Produces: the Effect `{ "cutscene": "<id>" }`, usable in any reaction or dialogue. Shot fields `tone`, `fadeColor`.

- [ ] **Step 1: Failing test** `validation détecte une cinématique inconnue dans un effet`: push `{ cutscene: 'inconnue' }` into a reaction of the content, and expect `validateContent` to contain an error mentioning `inconnue`.
- [ ] **Step 2: Failing test** `runScript attend la cinématique avant la suite`: a fake host records calls; effects `[{cutscene:'a'},{say:'x'}]`; expect order `['cutscene:a','say:x']`, with `say` called only after the `playCutscene` promise resolves.
- [ ] **Step 3: Implement** the type, runner and validation; the tests pass.
- [ ] **Step 4: Implement** the RoomScene and CutsceneScene changes above. `npm run build` passes.
- [ ] **Step 5: e2e test** « un flashback met la pièce en pause puis la rend ». Call `window.__game.run([{cutscene:'flash_lina_1'}])` (public method `run`). Wait for `__cutscene.isActive()`, check that the room is paused (`!__game.scene.isActive()`), call `__cutscene.skip()`, then wait for `__game.scene.isActive()` and `!__game.isBusy()`.
- [ ] **Step 6: e2e test** « nouvelle partie pendant un flashback ». During the flashback, call `__game.restartNewGame()` (exposed for tests). Then expect the intro cutscene to be active, `skip()` to lead to the active room, and no errors.
- [ ] **Step 7: Commit** « Moteur : flashbacks en cours de partie ».

### Task 3: Aide graduée et zones visibles

**Files:**
- Create:
  - `game/src/engine/hints.ts`
  - `game/src/ui/HintButton.ts`
  - `game/tests/hints.test.ts`
- Modify:
  - `game/src/engine/types.ts`: `SceneDef.hints?: HintDef[]`; `HintDef { id: string; solved: Cond[]; texts: [string, string, string]; if?: Cond[] }`; `GameTexts.noHint?: string`.
  - `game/src/scenes/RoomScene.ts`: the « ? » button sits left of the menu at `(W - 72, 24)`. It shows the hint as a player line. A long press of 500 ms on the room, without moving more than 10 px, draws the outlines of the visible hotspots for 2 s and cancels the tap.
  - `game/src/engine/validate.ts`: checks hint conditions with `checkConds`.

**Interfaces:**
- Produces: `nextHint(hints: HintDef[], state: GameState, shown: Record<string, number>): { id: string; text: string } | null`. It returns the next text of the first hint that is applicable (`if`) and not solved (`solved` all true). `shown[id]` is the number of texts already given, capped at 3 (the last text repeats). The function doesn't mutate anything. The caller increments `shown`.

- [ ] **Step 1: Failing tests.**
  - `donne le premier niveau de la première piste non résolue`
  - `passe au niveau suivant puis répète le dernier` (shown 0→text[0], 1→text[1], 2→text[2], 5→text[2])
  - `ignore une piste résolue` (solved `['code_connu']` with flag true → skip)
  - `ignore une piste dont la condition if est fausse`
  - `renvoie null quand tout est résolu`
- [ ] **Step 2: Implement** `nextHint`; the tests pass.
- [ ] **Step 3: Implement** HintButton and the long press in RoomScene. When `nextHint` returns null, say `texts.noHint`.
- [ ] **Step 4: e2e test** « l'aide donne trois niveaux puis répète ». Tap « ? » three times and read the line each time (subtitles visible). The three texts must be those of the first piste in `cantina.json`, in order.
- [ ] **Step 5: e2e test** « appui long : contours sans action ». Long press 700 ms on a hotspot (`page.touchscreen` via `dispatchEvent` touchstart/touchend, or `mouse.down`, wait, `mouse.up`). Expect that the outlines are visible (`__game.revealActive() === true`), that the action menu is not open, and that the position has not changed.
- [ ] **Step 6: Commit** « Aide graduée et appui long pour voir les zones ».

### Task 4: Nouvelle intro

**Files:**
- Modify:
  - `game/data/cutscenes/intro.json`: shot and line sequence from the spec. The `hand` shot is replaced by `etabli` (camera sliding from the photo to the bird). Add the `maelle` shot before `exit`, with the bedroom light as a `glow` that goes out. A new `glows[].until?: number` (ms local to the shot) cuts the halo off.
  - `game/src/engine/types.ts` and `game/src/scenes/CutsceneScene.ts`: support for `until`.
  - `game/data/game.json`: nothing to change apart from the texts.
- Test: `game/tests/cutscene.test.ts`.

**Interfaces:**
- Consumes: Task 1's media.
- Produces: `glowAlive(glow, local): boolean` in `engine/cutscene.ts`.

- [ ] **Step 1: Failing test** `un halo s'éteint à until`: `glowAlive({...,until:2000}, 1999) === true`, `glowAlive(..., 2000) === false`, and with no `until` it's always true.
- [ ] **Step 2: Implement** it; the tests pass.
- [ ] **Step 3: Rewrite** `intro.json`. Cue timings come from the measured lengths of the new voices (ffprobe), with a 0.4 s gap between lines. The `speakers` are `ilan` and `nessa` (Nessa's colour is `#a9c4c9`). The first line contains « Atelier Sorr », as the existing e2e test expects.
- [ ] **Step 4: Visual check.** Use the screenshot script from the scratchpad (`cut.cjs`) with times adapted to the new shots, and look at the contact sheet.
- [ ] **Step 5: Commit** « Intro : l'appel au sujet de Lina, Maëlle ».

### Task 5: Le bar refait (contenu, Nessa, flashback 1)

**Files:**
- Modify:
  - `game/data/scenes/cantina.json`
  - `game/data/items.json`
  - `game/data/game.json` (initialFlags, player starting inventory if the engine has one; otherwise an `onEnter` that gives `oiseau`)
  - `game/data/dialogues/gorrh.json`
- Rename: `game/data/dialogues/dross.json` → `guetteur.json`.
- Create:
  - `game/data/dialogues/nessa.json`
  - `game/data/cutscenes/flash_lina_1.json`
- Modify: `game/src/engine/types.ts` + `game/src/ui/Inventory.ts`: `ItemDef.icon?: string`, drawn instead of the square when present (loaded as `item:${id}` in `RoomScene.preload`).
- Modify:
  - `game/tests/content.test.ts`: new walkthrough.
  - `game/tests/e2e/smoke.spec.ts`: walkthrough with the finger.
  - `game/CLAUDE.md`: Univers section.
  - `docs/superpowers/specs/2026-12-06-point-and-click-sf-design.md`: Histoire section, pointing to the new spec.

**Interfaces:**
- Consumes: the `{cutscene}` effect (Task 2), hints (Task 3), media (Task 1).
- Flags (initialFlags, all `false`):
  - `intro_vue`
  - `nessa_parle`
  - `jeton_pris`, `jeton_donne`
  - `jukebox_ouvert`
  - `panneau_repare`
  - `guetteur_aveugle`
  - `code_connu`
  - `boite_ouverte`
- Items:
  - `oiseau`, `oiseau_demonte`, `ressort`
  - `boite`, `boite_reparee`
  - `photo_lina`, `ticket`
  - `jeton`, `outil`, `cellule`, `cellule_recablee`
- Combos:
  - `oiseau`+`outil` → `ressort` + `oiseau_demonte`, keeping `outil`; Ilan says « Pardon, Lina. »
  - `ressort`+`boite` → `boite_reparee`
  - `cellule`+`outil` → `cellule_recablee` (existing combo, new text without the power)
- Actors:
  - `guetteur` (old `homme_vey`, same images, name « L'homme au comptoir »)
  - `nessa` (table near the porthole, about x 410 y 165, recalibrated with `?debug=1`; disappears with `alt`/a condition once `boite_ouverte` is set; the engine has no hiding? If not, add `ActorDef.if?: Cond[]`, filtered in `buildRoom`, with a test in `actors.test.ts`)

- [ ] **Step 1: Failing content test** `soluce complète : de l'arrivée à la boîte ouverte`. Apply, in order, the reactions of:
  1. Nessa: talk (dialogue topic `boite`) → `has:boite`, `nessa_parle`;
  2. banquette (jeton);
  3. jeton on Gorrh (outil);
  4. outil on jukebox (cellule);
  5. look at jukebox's song list → `code_connu`, and the reaction contains `{cutscene:'flash_lina_1'}`;
  6. cellule+outil;
  7. cellule_recablee on the panel;
  8. outil on Gorrh → `guetteur_aveugle`;
  9. oiseau+outil;
  10. ressort+boite;
  11. boite_reparee on Nessa.

  At the end: `boite_ouverte`, `has:photo_lina`, `has:ticket`, and `porte_service` leads to `fin`.
- [ ] **Step 2: Failing content tests.**
  - `boîte réparée sous les yeux du guetteur : refus sans perte` (the item stays, the flag isn't set).
  - `boîte sans le code : refus sans perte`.
  - `aucun texte ne parle de pouvoir, de Vey ou de dette`: scan all of `data/` for `/Vey|dette|pouvoir|Kerran|crépite/i`, except proper nouns validated beforehand.
  - `chaque piste d'aide finit par être résolue par la soluce`.
- [ ] **Step 3: Write** the JSON (scene, items, dialogues, flashback, hints with three texts for each piste: A guetteur, B code, C ressort). Use the text from the spec where it gives one; otherwise write sober lines in the same tone. The tests pass.
- [ ] **Step 4: Implement** `ItemDef.icon` (and `ActorDef.if` if needed), with tests. The build passes.
- [ ] **Step 5: Place Nessa** in the scene (screenshot at 2×, adjust x/y/h and the occluder if the table hides her). Recalibrate the `nessa` hotspot and the approach point.
- [ ] **Step 6: Rewrite the e2e walkthrough with the finger** and adapt the existing tests to the new ids (`guetteur`, `nessa`). The full `npm run smoke` passes.
- [ ] **Step 7: Update** `CLAUDE.md` (Univers: inventor, Lina, Maëlle, no power; tone) and the V1 spec.
- [ ] **Step 8: Commit** « Le bar : la boîte de Nessa, trois pistes et le premier flashback » and push.
