import { test, expect, type Page } from '@playwright/test';

declare global { interface Window { __game: any; __cutscene: any } }

const SAVE = 'lepuits-save-v1';

async function open(page: Page, errors: string[] = [], { skipIntro = true } = {}) {
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('./');
  await page.waitForFunction(() => (window.__cutscene && window.__cutscene.isActive()) || (window.__game && window.__game.getState));
  const box = (await page.locator('canvas').boundingBox())!;
  const tap = (x: number, y: number) => page.touchscreen.tap(box.x + (x * box.width) / 640, box.y + (y * box.height) / 400);
  /** Waits for walking and scripts to end, skipping subtitles. */
  const settle = async () => {
    await page.waitForTimeout(100);
    await page.waitForFunction(() => {
      // Nouvelle partie : la cinématique d'introduction passe d'abord, on la saute.
      const c = window.__cutscene;
      if (c && c.isActive()) { c.skip(); return false; }
      const g = window.__game;
      if (!g || !g.scene.isActive()) return false;
      if (g.isBusy() && g.subtitles.active) g.subtitles.skip();
      return !g.isBusy() && g.path.length === 0;
    }, null, { timeout: 30_000, polling: 50 });
  };
  /** Skips subtitles until the dialogue choices are on screen. */
  const untilChoices = () => page.waitForFunction(() => {
    const g = window.__game;
    if (g.subtitles.active) g.subtitles.skip();
    return g.dialogueBox.visible;
  }, null, { timeout: 30_000, polling: 50 });
  const state = () => page.evaluate(() => window.__game.getState());
  /** Centre of a hotspot of the current scene, read from the content. */
  const centre = async (id: string): Promise<[number, number]> => page.evaluate((hid) => {
    const poly: [number, number][] = window.__game.currentScene().hotspots.find((h: any) => h.id === hid).polygon;
    return [poly.reduce((a, p) => a + p[0], 0) / poly.length, poly.reduce((a, p) => a + p[1], 0) / poly.length];
  }, id);
  /** Taps a hotspot then the eye or hand icon of the touch menu (same placement rule as ActionMenu). */
  const verb = async (id: string, v: 'look' | 'use') => {
    const [x, y] = await centre(id);
    await tap(x, y);
    const mx = Math.min(Math.max(x, 56), 584);
    const my = Math.min(Math.max(y - 44, 64), 308);
    await tap(mx + (v === 'use' ? 28 : -28), my);
  };
  const tapHs = async (id: string) => { const [x, y] = await centre(id); await tap(x, y); };
  // La première entrée dans la cantina joue une introduction : on la fait défiler.
  if (skipIntro) await settle();
  else await page.waitForFunction(() => window.__game && window.__game.scene.isActive());
  return { tap, settle, untilChoices, state, verb, tapHs };
}

const slot = (i: number): [number, number] => [34 + 58 * i, 369];

test('loads without errors and starts a new game', async ({ page }) => {
  const errors: string[] = [];
  const { state } = await open(page, errors);
  const s = await state();
  expect(s.scene).toBe('cantina');
  expect(s.inventory).toEqual(['oiseau']); // l'oiseau de Lina, depuis l'arrivée
  expect(errors).toEqual([]);
});

test('restores a saved game after reload', async ({ page }) => {
  await page.addInitScript(([key]) => {
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem(key, JSON.stringify({ version: 1, scene: 'cantina', pos: [400, 300], flags: { jeton_donne: true, intro_vue: true }, inventory: ['outil'] }));
    }
  }, [SAVE]);
  const { state } = await open(page);
  await page.reload();
  await page.waitForFunction(() => window.__game);
  const s = await state();
  expect(s.inventory).toEqual(['outil']);
  expect(s.pos).toEqual([400, 300]);
});

test('a corrupted save still starts the game', async ({ page }) => {
  await page.addInitScript(([key]) => localStorage.setItem(key, '{oops'), [SAVE]);
  const errors: string[] = [];
  const { state } = await open(page, errors);
  expect((await state()).scene).toBe('cantina');
  expect(errors).toEqual([]);
});

test('walkthrough complet au doigt', async ({ page }) => {
  const errors: string[] = [];
  const { tap, settle, untilChoices, state, verb, tapHs } = await open(page, errors);
  const inv = async () => (await state()).inventory;
  /** Row i of a list of n dialogue topics (same layout as DialogueBox). */
  const choice = (i: number, n: number) => tap(320, 336 - (n * 40 + 8) + 4 + i * 40 + 20);

  // Parler à Gorrh puis lui dire au revoir.
  await verb('gorrh', 'use');
  await untilChoices();
  await tap(320, 312); // dernier sujet : Au revoir
  await settle();

  // Nessa confie la boîte.
  await verb('nessa', 'use');
  await untilChoices();
  await choice(0, 3); // « Lina »
  await untilChoices();
  await tap(320, 312); // À tout à l'heure
  await settle();
  expect(await inv()).toEqual(['oiseau', 'boite']);

  await verb('banquette', 'use');
  await settle();
  await tap(...slot(2)); await tapHs('gorrh'); // jeton sur Gorrh
  await settle();
  expect(await inv()).toEqual(['oiseau', 'boite', 'outil']);

  await tap(...slot(2)); await tapHs('jukebox'); // clé sur le juke-box
  await settle();
  expect(await inv()).toEqual(['oiseau', 'boite', 'outil', 'cellule']);

  await verb('jukebox', 'look'); // la carte des titres : le souvenir (sauté) et le code
  await settle();
  expect((await state()).flags.code_connu).toBe(true);

  await tap(...slot(3)); await tap(...slot(2)); // cellule + clé
  await settle();
  await tap(...slot(3)); await tapHs('panneau'); // cellule recâblée sur le panneau
  await settle();
  expect((await state()).flags.panneau_repare).toBe(true);

  await verb('porte_service', 'use'); // pas avant la boîte
  await settle();
  expect((await state()).scene).toBe('cantina');

  await tap(...slot(2)); await tapHs('gorrh'); // Gorrh cache le miroir
  await settle();
  expect((await state()).flags.guetteur_aveugle).toBe(true);

  await tap(...slot(0)); await tap(...slot(2)); // oiseau + clé : le ressort
  await settle();
  expect(await inv()).toEqual(['boite', 'outil', 'oiseau_demonte', 'ressort']);
  await tap(...slot(3)); await tap(...slot(0)); // ressort + boîte
  await settle();
  expect(await inv()).toEqual(['outil', 'oiseau_demonte', 'boite_reparee']);

  await tap(...slot(2)); await tapHs('nessa'); // la boîte s'ouvre
  await settle();
  expect((await state()).flags.boite_ouverte).toBe(true);
  expect(await inv()).toEqual(['outil', 'oiseau_demonte', 'photo_lina', 'ticket']);
  expect(await page.evaluate(() => window.__game.actorViews.has('nessa'))).toBe(false);
  await page.screenshot({ path: 'test-results/boite.png' });

  await verb('porte_service', 'use');
  await settle();
  expect((await state()).scene).toBe('quai');

  // Chapitre 2 : le dock quatorze.
  const item = async (id: string) => slot((await inv()).indexOf(id));
  const flag = async (f: string) => (await state()).flags[f];
  await tap(...await item('outil')); await tapHs('echelle'); // le portillon grippé
  await settle();
  await verb('echelle', 'use'); // la lampe-radio sur le toit de la guérite
  await settle();
  expect(await inv()).toContain('lampe_radio');
  await tap(...await item('lampe_radio')); await tapHs('prosper'); // Prosper rallume sa radio
  await settle();
  expect(await flag('radio_reparee')).toBe(true);

  await verb('porte9', 'use');
  await settle();
  expect((await state()).scene).toBe('consigne');
  await verb('casier107', 'use');
  await settle();
  expect((await state()).scene).toBe('cadenas');
  // La berceuse : étoile, ancre, lune.
  for (const [ring, value] of [[1, 0], [2, 1], [3, 3]] as const) {
    for (let i = 0; i < 6 && (await flag(`bague${ring}`)) !== value; i++) { await verb(`bague${ring}`, 'use'); await settle(); }
    expect(await flag(`bague${ring}`)).toBe(value);
  }
  await verb('anse', 'use'); // le guetteur voit sous le lampadaire
  await settle();
  expect(await flag('casier_ouvert')).toBe(false);
  await verb('reculer', 'use'); await settle();
  await verb('sortie', 'use'); await settle();
  expect((await state()).scene).toBe('quai');
  await tap(...await item('outil')); await tapHs('boite'); // on coupe le lampadaire
  await settle();
  expect(await flag('lampadaire_coupe')).toBe(true);
  await verb('porte9', 'use'); await settle();
  await verb('casier107', 'use'); await settle();
  await verb('anse', 'use'); await settle();
  expect(await flag('casier_ouvert')).toBe(true);
  expect(await inv()).toEqual(expect.arrayContaining(['billet_passage', 'cylindre']));

  await verb('sortie', 'use'); await settle();
  await tap(...await item('cylindre')); await tapHs('guerite'); // le souvenir, puis le guetteur
  await settle();
  expect((await state()).scene).toBe('salon');

  // Chapitre 3 : l'appartement. Maëlle ne parle pas ; elle écrit.
  /** Appui long sur un objet de l'inventaire : le regarder. */
  const lookItem = async (id: string) => {
    const [x, y] = await item(id);
    await page.mouse.move(box.x + (x * box.width) / 640, box.y + (y * box.height) / 400);
    await page.mouse.down(); await page.waitForTimeout(700); await page.mouse.up();
    await settle();
  };
  const box = (await page.locator('canvas').boundingBox())!;
  await verb('cafetiere', 'use'); await settle();
  await tap(...await item('tasse')); await tapHs('maelle'); await settle();
  expect(await flag('carnet')).toBe(true);
  await tap(...await item('outil')); await tapHs('lampe'); await settle();
  expect(await flag('signal')).toBe(true);
  await verb('chaise', 'use'); await settle();
  expect(await inv()).toContain('chaise');
  await verb('porte_chambre', 'use'); await settle();
  expect((await state()).scene).toBe('chambre');
  await tap(...await item('chaise')); await tapHs('mobile'); await settle();
  await verb('mobile', 'use'); await settle();
  await tap(...await item('outil')); await tapHs('mobile'); await settle();
  await tap(...await item('etoile_cle')); await tapHs('tiroir'); await settle();
  expect(await inv()).toEqual(expect.arrayContaining(['lettres', 'ressort_mobile']));
  await tap(...await item('oiseau_demonte')); await tap(...await item('ressort_mobile')); await settle();
  expect(await inv()).toContain('oiseau_repare');
  await lookItem('lettres');
  expect(await flag('lettres_lues')).toBe(true);
  await verb('sortie', 'use'); await settle();
  // Le signal au phare : long, court, court, long, court.
  await verb('lampe', 'use'); await settle();
  expect((await state()).scene).toBe('lampe_signal');
  for (const k of ['levier', 'volet', 'volet', 'levier', 'volet']) { await verb(k, 'use'); await settle(); }
  expect(await flag('signal_lina')).toBe(true);
  expect((await state()).scene).toBe('salon');
  await tap(...await item('oiseau_repare')); await tapHs('maelle'); // l'oiseau parle avec la voix d'Ilan
  await settle();
  expect(await flag('oiseau_entendu')).toBe(true);
  expect((await state()).scene).toBe('clinique');

  // Chapitre 4 : la clinique de la Dre Ferrant.
  await tap(...await item('outil')); await tapHs('roue'); await settle();
  await tap(...await item('bandage')); await tapHs('generateur'); await settle();
  expect(await flag('courant')).toBe(true);
  await verb('miroir', 'look'); await settle();
  await verb('porte_bloc', 'use'); await settle();
  expect(await flag('ferrant_sortie')).toBe(true);
  await verb('porte_archives', 'use'); await settle();
  expect((await state()).scene).toBe('archives');
  await verb('ratelier', 'use'); await settle();
  expect((await state()).scene).toBe('ratelier');
  for (const [n, taps] of [[1, 2], [2, 3], [3, 3], [4, 0]] as const) {
    for (let i = 0; i < taps; i++) { await verb(`berceau${n}`, 'use'); await settle(); }
  }
  await verb('levier', 'use'); await settle(); // les trois nuits du cœur
  expect(await flag('coeur_vu')).toBe(true);
  expect(await flag('abel_arrive')).toBe(true);
  await verb('trappe', 'use'); await settle();
  expect((await state()).scene).toBe('fin');
  expect(await page.evaluate(() => window.__game.captionText())).toBe('À suivre');
  expect(errors).toEqual([]);
});

test('debug : ajouter un sommet à la zone marchable puis exporter', async ({ page }) => {
  await page.goto('./?debug=1');
  await page.waitForFunction(() => window.__game && window.__game.getState);
  const before: number = await page.evaluate(() => window.__game.currentScene().walk.polygon.length);
  await page.selectOption('#dbg-layer', 'walk');
  await page.click('[data-mode="add"]');
  const box = (await page.locator('canvas').first().boundingBox())!;
  await page.touchscreen.tap(box.x + (320 * box.width) / 640, box.y + (334 * box.height) / 400);
  await page.click('#dbg-export');
  const json = JSON.parse(await page.locator('#dbg-output').inputValue());
  expect(json.id).toBe('cantina');
  expect(json.walk.polygon).toHaveLength(before + 1);
  // The live scene uses the edited polygon.
  expect(await page.evaluate(() => window.__game.currentScene().walk.polygon.length)).toBe(before + 1);
});

test('nouvelle partie pendant une réplique : le jeu reste jouable', async ({ page }) => {
  await page.addInitScript(([key]) => {
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem(key, JSON.stringify({ version: 1, scene: 'fin', pos: null, flags: { panneau_repare: true }, inventory: ['outil'] }));
    }
  }, [SAVE]);
  page.on('dialog', (d) => d.accept());
  const { tap, settle, state, verb } = await open(page, [], { skipIntro: false });
  await page.waitForFunction(() => window.__game.isBusy());
  await tap(616, 24); // ≡ → Nouvelle partie pendant la narration
  await page.waitForFunction(() => window.__game.getState().scene === 'cantina');
  await settle(); // introduction
  await verb('banquette', 'use');
  await settle();
  expect((await state()).inventory).toEqual(['oiseau', 'jeton']);
});

test("regarder pendant la marche annule l'action en attente", async ({ page }) => {
  const { settle, state, verb } = await open(page);
  await verb('jukebox', 'use'); // le héros part vers le juke-box
  await page.waitForTimeout(250);
  await verb('hublot', 'look');
  await settle();
  const approach = await page.evaluate(() => window.__game.currentScene().hotspots.find((h: any) => h.id === 'jukebox').approach);
  expect((await state()).pos).not.toEqual(approach);
});

test("les personnages bouclent leur animation jusqu'à ce qu'on leur parle", async ({ page }) => {
  const { tap, settle, untilChoices, verb } = await open(page);
  const frame = () => page.evaluate(() => String(window.__game.actorViews.get('guetteur').img.frame.name));
  const seen = new Set<string>();
  for (let i = 0; i < 12; i++) { seen.add(await frame()); await page.waitForTimeout(150); }
  expect(seen.size).toBeGreaterThan(1); // la boucle tourne

  await verb('guetteur', 'use');
  await untilChoices();
  const during = new Set<string>();
  for (let i = 0; i < 6; i++) { during.add(await frame()); await page.waitForTimeout(150); }
  expect([...during]).toEqual(['0']); // pose de repos pendant le dialogue

  await tap(320, 312); // Au revoir
  await settle();
  const after = new Set<string>();
  for (let i = 0; i < 12; i++) { after.add(await frame()); await page.waitForTimeout(150); }
  expect(after.size).toBeGreaterThan(1); // la boucle reprend
});

test("une nouvelle partie commence par la cinématique d'introduction", async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('./');
  await page.waitForFunction(() => window.__cutscene && window.__cutscene.isActive(), null, { timeout: 30_000 });
  const box = (await page.locator('canvas').boundingBox())!;
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); // « Toucher l'écran pour commencer »
  // Les sous-titres défilent : la première réplique d'Ilan arrive après le réveil.
  await page.waitForFunction(() => (window.__cutscene as any).subtitle.text.includes('Atelier Sorr'), null, { timeout: 30_000 });
  // « Passer » mène au bar, et la cinématique ne revient pas au rechargement.
  await page.touchscreen.tap(box.x + box.width * 0.95, box.y + box.height * 0.05);
  await page.waitForFunction(() => window.__game && window.__game.scene.isActive() && window.__game.getState().scene === 'cantina');
  await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.scene.isActive());
  expect(await page.evaluate(() => !!(window.__cutscene && window.__cutscene.isActive()))).toBe(false);
  expect(errors).toEqual([]);
});

test('un flashback met la pièce en pause puis la rend', async ({ page }) => {
  const errors: string[] = [];
  await open(page, errors);
  await page.evaluate(() => { void window.__game.run([{ cutscene: 'flash_lina_1' }]); });
  await page.waitForFunction(() => window.__cutscene && window.__cutscene.isActive(), null, { timeout: 30_000 });
  expect(await page.evaluate(() => window.__game.scene.isActive())).toBe(false);
  await page.evaluate(() => window.__cutscene.skip());
  await page.waitForFunction(() => window.__game.scene.isActive() && !window.__game.isBusy(), null, { timeout: 30_000 });
  expect(await page.evaluate(() => window.__game.getState().scene)).toBe('cantina');
  expect(errors).toEqual([]);
});

test('nouvelle partie pendant un flashback', async ({ page }) => {
  const errors: string[] = [];
  await open(page, errors);
  await page.evaluate(() => { void window.__game.run([{ cutscene: 'flash_lina_1' }]); });
  await page.waitForFunction(() => window.__cutscene && window.__cutscene.isActive(), null, { timeout: 30_000 });
  await page.evaluate(() => window.__game.restartNewGame());
  // La nouvelle partie rejoue l'introduction, puis le bar est jouable.
  await page.waitForFunction(() => window.__cutscene && window.__cutscene.isActive() && window.__cutscene.def.id === 'intro', null, { timeout: 30_000 });
  await page.evaluate(() => window.__cutscene.skip());
  await page.waitForFunction(() => window.__game.scene.isActive() && !window.__game.isBusy(), null, { timeout: 30_000 });
  expect(errors).toEqual([]);
});

test("l'aide donne trois niveaux puis répète", async ({ page }) => {
  const errors: string[] = [];
  const { tap, settle } = await open(page, errors);
  const texts: string[] = await page.evaluate(() => window.__game.currentScene().hints[0].texts);
  const said: string[] = [];
  for (let i = 0; i < 4; i++) {
    await tap(640 - 72, 24);
    await page.waitForFunction(() => window.__game.subtitles.active, null, { timeout: 10_000 });
    said.push(await page.evaluate(() => window.__game.subtitles.text.text));
    await settle();
  }
  expect(said).toEqual([texts[0], texts[1], texts[2], texts[2]]);
  expect(errors).toEqual([]);
});

test('appui long : contours sans action', async ({ page }) => {
  const errors: string[] = [];
  await open(page, errors);
  const before = await page.evaluate(() => window.__game.getState().pos);
  const [x, y] = await page.evaluate(() => {
    const poly: [number, number][] = window.__game.currentScene().hotspots.find((h: any) => h.id === 'jukebox').polygon;
    return [poly.reduce((a, p) => a + p[0], 0) / poly.length, poly.reduce((a, p) => a + p[1], 0) / poly.length];
  });
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.move(box.x + (x * box.width) / 640, box.y + (y * box.height) / 400);
  await page.mouse.down();
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => window.__game.revealActive())).toBe(true);
  await page.mouse.up();
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__game.menu.root.visible)).toBe(false);
  expect(await page.evaluate(() => window.__game.getState().pos)).toEqual(before);
  expect(await page.evaluate(() => window.__game.path.length)).toBe(0);
  expect(errors).toEqual([]);
});
