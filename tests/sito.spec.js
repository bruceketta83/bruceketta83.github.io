// Pagina dei giochi e pulizia del vecchio service worker del gioco.
const { test, expect } = require('@playwright/test');

test('la pagina dei giochi mostra la scheda di Espo-Nentia senza errori', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  // Il repo delle lezioni non è servito in locale: risponde un elenco di prova.
  await page.route('**/animazioni/lezioni.json', r => r.fulfill({ json: { lezioni: [
    { materia: 'geografia' }, { materia: 'scienze' }, { materia: 'scienze' }] } }));
  await page.goto('./');
  const card = page.locator('a.card[href="espo-nentia/"]');
  await expect(card).toBeVisible();
  await expect(card).toContainText('Espo-Nentia');
  // Un riquadro per materia, con il numero di lezioni letto da lezioni.json.
  for (const m of ['geografia', 'aritmetica', 'geometria', 'scienze', 'spagnolo']) await expect(page.locator(`a.card[href="animazioni/#${m}"]`)).toBeVisible();
  await expect(page.locator('a[href="animazioni/#geografia"] .n')).toHaveText('1 lezione');
  await expect(page.locator('a[href="animazioni/#geometria"] .n')).toHaveText('0 lezioni');
  await expect(page.locator('a[href="animazioni/#aritmetica"] .n')).toHaveText('0 lezioni');
  await expect(page.locator('a[href="animazioni/#scienze"] .n')).toHaveText('2 lezioni');
  await expect(page.locator('a[href="animazioni/#spagnolo"] .n')).toHaveText('0 lezioni');
  await expect(page.locator('a[href="animazioni/"]')).toBeVisible();
  for (const img of await page.locator('a.card img').all()) {
    expect(await img.evaluate(i => i.complete && i.naturalWidth > 0)).toBe(true);
  }
  // Nessuno scorrimento orizzontale sul telefono.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

test('il service worker vecchio viene sostituito: cache vecchie cancellate, le altre restano', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(async () => {
    await (await caches.open('esponentia-v13')).put('/vecchio/', new Response('ok'));
    await (await caches.open('espo-nentia-v14')).put('/espo-nentia/', new Response('ok'));
    await navigator.serviceWorker.register('sw.js');
  });
  await page.waitForFunction(async () => !(await navigator.serviceWorker.getRegistration()), null, { timeout: 10000 });
  await page.waitForLoadState('load');
  const keys = await page.evaluate(() => caches.keys());
  expect(keys).not.toContain('esponentia-v13');
  expect(keys).toContain('espo-nentia-v14');
  await expect(page.locator('a.card[href="espo-nentia/"]')).toBeVisible();
});
