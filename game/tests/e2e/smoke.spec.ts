import { test, expect, type Page } from '@playwright/test';

declare global { interface Window { __game: any } }

const SAVE = 'lepuits-save-v1';

async function open(page: Page, errors: string[] = []) {
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('./');
  await page.waitForFunction(() => window.__game && window.__game.getState);
  const box = (await page.locator('canvas').boundingBox())!;
  const tap = (x: number, y: number) => page.touchscreen.tap(box.x + (x * box.width) / 640, box.y + (y * box.height) / 400);
  /** Waits for walking and scripts to end, skipping subtitles. */
  const settle = async () => {
    await page.waitForTimeout(100);
    await page.waitForFunction(() => {
      const g = window.__game;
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
  return { tap, settle, untilChoices, state };
}

const slot = (i: number): [number, number] => [34 + 58 * i, 369];

test('loads without errors and starts a new game', async ({ page }) => {
  const errors: string[] = [];
  const { state } = await open(page, errors);
  const s = await state();
  expect(s.scene).toBe('cantina');
  expect(s.inventory).toEqual([]);
  expect(errors).toEqual([]);
});

test('restores a saved game after reload', async ({ page }) => {
  await page.addInitScript(([key]) => {
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem(key, JSON.stringify({ version: 1, scene: 'cantina', pos: [400, 300], flags: { jeton_donne: true }, inventory: ['outil'] }));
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
  const { tap, settle, untilChoices, state } = await open(page, errors);

  // Parler à Gorrh puis lui dire au revoir.
  await tap(126, 120); await tap(154, 76);
  await untilChoices();
  await tap(320, 312); // dernier sujet : Au revoir
  await settle();

  await tap(120, 290); await tap(148, 246); // banquette → utiliser
  await settle();
  expect((await state()).inventory).toEqual(['jeton']);

  await tap(...slot(0)); await tap(126, 120); // jeton sur Gorrh
  await settle();
  expect((await state()).inventory).toEqual(['outil']);

  await tap(...slot(0)); await tap(495, 150); // outil sur juke-box
  await settle();
  expect((await state()).inventory).toEqual(['outil', 'cellule']);

  await tap(...slot(1)); await tap(...slot(0)); // cellule + outil
  await settle();
  expect((await state()).inventory).toEqual(['outil', 'cellule_recablee']);

  await tap(...slot(1)); await tap(540, 124); // cellule recâblée sur panneau
  await settle();
  expect((await state()).flags.panneau_repare).toBe(true);

  await tap(590, 150); await tap(612, 106); // porte de service → utiliser
  await settle();
  expect((await state()).scene).toBe('fin');
  expect(await page.evaluate(() => window.__game.captionText())).toBe('Fin de la démo');
  await page.screenshot({ path: 'test-results/fin.png' });
  expect(errors).toEqual([]);
});

test('debug : ajouter un sommet à la zone marchable puis exporter', async ({ page }) => {
  await page.goto('./?debug=1');
  await page.waitForFunction(() => window.__game && window.__game.getState);
  await page.selectOption('#dbg-layer', 'walk');
  await page.click('[data-mode="add"]');
  const box = (await page.locator('canvas').first().boundingBox())!;
  await page.touchscreen.tap(box.x + (320 * box.width) / 640, box.y + (334 * box.height) / 400);
  await page.click('#dbg-export');
  const json = JSON.parse(await page.locator('#dbg-output').inputValue());
  expect(json.id).toBe('cantina');
  expect(json.walk.polygon).toHaveLength(7);
  // The live scene uses the edited polygon.
  expect(await page.evaluate(() => window.__game.currentScene().walk.polygon.length)).toBe(7);
});

test('nouvelle partie pendant une réplique : le jeu reste jouable', async ({ page }) => {
  await page.addInitScript(([key]) => {
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem(key, JSON.stringify({ version: 1, scene: 'fin', pos: null, flags: { panneau_repare: true }, inventory: ['outil'] }));
    }
  }, [SAVE]);
  page.on('dialog', (d) => d.accept());
  const { tap, settle, state } = await open(page);
  await page.waitForFunction(() => window.__game.isBusy());
  await tap(616, 24); // ≡ → Nouvelle partie pendant la narration
  await page.waitForFunction(() => window.__game.getState().scene === 'cantina');
  await tap(120, 290); await tap(148, 246); // banquette → utiliser
  await settle();
  expect((await state()).inventory).toEqual(['jeton']);
});

test("regarder pendant la marche annule l'action en attente", async ({ page }) => {
  const { tap, settle, state } = await open(page);
  await tap(495, 150); await tap(523, 106); // juke-box → utiliser (le héros part)
  await page.waitForTimeout(250);
  await tap(390, 75); await tap(362, 64); // hublot → regarder
  await settle();
  expect((await state()).pos).not.toEqual([495, 214]);
});
