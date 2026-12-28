import { createServer } from 'node:http';
import { test, expect } from '@playwright/test';
import { LEXICON } from '../grammar.mjs';

const key = (page, name) => page.getByRole('button', { name, exact: true });
const pressed = (page) => page.locator('.keys button[aria-pressed=true]').evaluateAll((all) => all.map((b) => b.title));
// What is painted, not just what the attributes say.
const highlighted = (page) => page.locator('.keys button').evaluateAll((all) =>
  all.filter((b) => getComputedStyle(b).backgroundColor !== 'rgba(0, 0, 0, 0)').map((b) => b.title));
const path = (page) => new URL(page.url()).pathname;

for (const colorScheme of ['light', 'dark']) test(`only the current choices are highlighted (${colorScheme})`, async ({ page }) => {
  await page.emulateMedia({ colorScheme });
  await page.goto('/');
  for (const name of ['deer', 'sheep', 'fox', 'desert', 'autumn', 'night', 'campfire', 'sun']) await key(page, name).click();
  await expect.poll(() => pressed(page)).toEqual(['fox', 'autumn', 'sun']);
  await expect.poll(() => highlighted(page)).toEqual(['fox', 'autumn', 'sun']);
  await key(page, 'sun').click();
  await expect.poll(() => highlighted(page)).toEqual(['fox', 'autumn']);
});

test('the address bar never holds invisible characters', async ({ page }) => {
  await page.goto('/');
  for (const { name, role } of LEXICON.filter((x) => x.emoji.includes('\uFE0F'))) {
    await key(page, name).click();
    expect(path(page), name).not.toContain('%EF%B8%8F');
    if (role !== 'subject') await key(page, name).click();
  }
  // Links shared before this was fixed still work, and tidy themselves up.
  await page.goto('/' + encodeURIComponent('🦊🍂☀️'));
  expect(decodeURIComponent(path(page))).toBe('/🦊🍂☀');
  await expect(page.locator('h1')).toHaveText('a fox among autumn leaves in the sunshine');
});

test('the opening scene has a tidy address', async ({ page }) => {
  await page.goto('/');
  const link = await page.locator('#link').getAttribute('href');
  expect(decodeURI(new URL(link).pathname)).toBe('/🦊🌧🏮/💬Ship it on Friday'); // decodeURI leaves %3F and the like visible
});

test('the tab title follows the scene', async ({ page }) => {
  await page.goto('/' + encodeURIComponent('🦜🔥'));
  await expect(page).toHaveTitle('A parrot by the campfire');
  await key(page, 'fox').click();
  await expect(page).toHaveTitle('A fox by the campfire');
});

test('speech reaches the picture and survives a reload', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Speech bubble').fill('Ready? 50% & #1 / 🎉');
  await expect(page.locator('h1')).toContainText('saying “Ready? 50% & #1 / 🎉”');
  await expect.poll(() => decodeURIComponent(path(page))).toBe('/🦊🌧🏮/💬Ready? 50% & #1 / 🎉');
  await page.reload();
  await expect(page.getByLabel('Speech bubble')).toHaveValue('Ready? 50% & #1 / 🎉');
  await expect(page.locator('#picture svg').first()).toBeVisible();
});

test('a typed sentence selects its keys, and mistakes are explained', async ({ page }) => {
  await page.goto('/');
  const typed = page.getByLabel('Or type the whole sentence');
  await typed.fill('🌙👻');
  await expect.poll(() => highlighted(page)).toEqual(['ghost', 'night']);
  await expect(key(page, 'ghost')).toBeInViewport();
  await typed.fill('🍕');
  await expect(page.locator('h1')).toContainText('“🍕” is not in the vocabulary');
});

test('nothing spills off the side of the screen', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Speech bubble').fill('x'.repeat(140));
  await expect(page.locator('h1')).toContainText('xxx');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('a second character can be added, answer back, and leave', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByLabel('Reply')).toBeHidden();
  await page.getByRole('button', { name: '+ Add a second' }).click();
  await key(page, 'dog').click();
  await page.getByLabel('Reply').fill('Absolutely not');
  await expect(page.locator('h1')).toHaveText('a fox and a dog in the rain by lantern light, the fox saying “Ship it on Friday” and the dog saying “Absolutely not”');
  expect(decodeURIComponent(path(page))).toBe('/🦊🐕🌧🏮/💬Ship it on Friday/💬Absolutely not');
  expect(await highlighted(page)).toEqual(['dog', 'rain', 'lantern']);
  await page.getByRole('button', { name: '🦊 Left' }).click();
  expect(await highlighted(page)).toEqual(['fox', 'rain', 'lantern']);
  await page.reload();
  await expect(page.getByLabel('Reply')).toHaveValue('Absolutely not');
  await page.getByRole('button', { name: '🐕 Right' }).click();
  await key(page, 'dog').click();
  await expect(page.getByLabel('Reply')).toBeHidden();
  expect(decodeURIComponent(path(page))).toBe('/🦊🌧🏮/💬Ship it on Friday');
});

test('refused words are not repeated on the page', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Speech bubble').fill('r3tard');
  await expect(page.locator('h1')).toHaveText('Sorry, we can’t draw that one.');
  await page.getByLabel('Speech bubble').fill('oh shit');
  await expect(page.locator('h1')).toContainText('saying “oh shit”');
  await expect(page.locator('#link')).toContainText('oh shit');
});

for (const strict of [false, true]) test(`other ${strict ? 'strictly isolated ' : ''}sites can embed and read the pictures`, async ({ page, baseURL }) => {
  // A real server, because Chromium will not let a faked page reach this machine.
  const other = createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'text/html', ...(strict && { 'cross-origin-embedder-policy': 'require-corp' }) });
    res.end('<h1>Another site</h1>');
  }).listen(0, '127.0.0.1');
  await new Promise((ok) => other.once('listening', ok));
  await page.goto(`http://localhost:${other.address().port}/`);
  const results = await page.evaluate(async (base) => {
    const image = (src, crossOrigin) => new Promise((done) => {
      const i = new Image();
      if (crossOrigin) i.crossOrigin = crossOrigin;
      i.onload = () => done(true);
      i.onerror = () => done(false);
      i.src = src;
    });
    const fox = encodeURIComponent('🦊');
    return Promise.all([
      image(`${base}/${fox}`), image(`${base}/svg/${fox}`), image(`${base}/png/${fox}`), image(`${base}/png/${fox}?read`, 'anonymous'),
      image(`${base}/svg/${encodeURIComponent('🏮🦊')}?redirected`, 'anonymous'), fetch(`${base}/svg/${fox}?fetched`).then((r) => r.ok, () => false),
    ]);
  }, baseURL);
  other.closeAllConnections();
  other.close();
  expect(results).toEqual([true, true, true, true, true, true]);
});

test('the picture moves, still moves after a change, and respects reduced motion', async ({ page }) => {
  const running = () => page.locator('#picture').evaluate((p) => p.shadowRoot.getAnimations().filter((a) => a.playState === 'running').length);
  await page.goto('/' + encodeURIComponent('🦊🌧'));
  await expect.poll(running).toBeGreaterThan(0);
  await key(page, 'snow').click();
  await expect(page.locator('#picture .snow').first()).toBeAttached();
  await expect.poll(running).toBeGreaterThan(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(running).toBe(0);
});
