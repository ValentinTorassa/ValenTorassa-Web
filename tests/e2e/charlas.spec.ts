import { expect, test } from '@playwright/test';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

/**
 * /charlas lists every talk in src/events.ts on a 3D stage with a selector
 * below. The selected talk comes from the URL (/charlas/<id> in production,
 * #<id> or ?c=<id> anywhere) and, like /eventos, the deck and its preview only
 * open from their release day in Argentina (normally the talk day), so each test pins the date. Papers
 * (src/research.ts) open from the button too, and those without a talk get a card.
 */
const BEFORE_EKOPARTY = new Date('2026-09-25T15:00:00Z');
const BEFORE_FNGA_RELEASE = new Date('2026-09-26T15:00:00Z');
const FNGA_RELEASE_DAY = new Date('2026-09-27T15:00:00Z');
const OWASP_DAY = new Date('2026-10-07T15:00:00Z');
const SAN_PABLO_EVE = new Date('2026-11-03T15:00:00Z');
const SAN_PABLO_DAY = new Date('2026-11-04T15:00:00Z');

test.describe('/charlas', () => {
  test('FNGA deck opens one day before the talk', async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'viewport independent; run once');

    await page.clock.setFixedTime(BEFORE_FNGA_RELEASE);
    await page.goto('/charlas?lang=es#joven-argentina-fnga-2026');
    await expect(page.locator('a.hub-open')).toHaveCount(0);

    await page.clock.setFixedTime(FNGA_RELEASE_DAY);
    await page.reload();
    await expect(page.locator('a.hub-open')).toHaveAttribute('href', '/charlas/joven-argentina-fnga-2026/slides');
    await expect(page.locator('.hub-screen video')).toHaveAttribute('src', '/charlas/joven-argentina-fnga-2026/reel.mp4');
    await page.locator('a.hub-open').click();
    await expect(page).toHaveURL(/\/charlas\/joven-argentina-fnga-2026\/slides/);
    await expect(page.locator('section.slide').first()).toBeAttached();
  });

  test('Hacking Day deck opens from 28 September', async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'viewport independent; run once');

    await page.clock.setFixedTime(new Date('2026-09-27T15:00:00Z'));
    await page.goto('/charlas?lang=es#hacking-day-2026');
    await expect(page.locator('a.hub-open')).toHaveCount(0);

    await page.clock.setFixedTime(new Date('2026-09-28T15:00:00Z'));
    await page.reload();
    await expect(page.locator('a.hub-open')).toHaveAttribute('href', '/charlas/hacking-day-2026/slides');
    await expect(page.locator('.hub-screen video')).toHaveAttribute('src', '/charlas/hacking-day-2026/reel.mp4');
  });

  test('shows every talk and opens the one in the URL', async ({ page }) => {
    await page.clock.setFixedTime(BEFORE_EKOPARTY);
    await page.goto('/charlas?lang=es#hacking-day-2026');

    await expect(page.getByRole('heading', { level: 1, name: 'Charlas' })).toBeVisible();
    expect(await page.getByRole('option').count()).toBeGreaterThan(10);
    await expect(page.locator('#card-hacking-day-2026')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('.hub-name')).toHaveText('Firewall para agentes de IA: prompt injection en vivo');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  });

  test('opens the deck and its preview only from the talk\'s day on', async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'viewport independent; run once');

    await page.clock.setFixedTime(BEFORE_EKOPARTY);
    await page.goto('/charlas?lang=es#ekoparty-2026-owasp-village');
    await expect(page.locator('.hub-name')).toContainText('Dónde se rompe OAuth');
    await expect(page.locator('a.hub-open')).toHaveCount(0);
    await expect(page.locator('.hub-open.is-off')).toContainText('Slides el');
    await expect(page.locator('.hub-screen video')).toHaveCount(0);
    await expect(page.locator('.hub-link', { hasText: 'Código' })).toHaveCount(0);

    // UI release timing does not restrict direct access to a deck already in public/.
    const direct = await page.request.get('/charlas/ekoparty-2026-owasp-village/slides');
    expect(direct.status()).toBe(200);
    expect(await direct.text()).toContain('class="slide');

    await page.clock.setFixedTime(OWASP_DAY);
    await page.reload();
    await expect(page.locator('a.hub-open')).toHaveAttribute('href', '/charlas/ekoparty-2026-owasp-village/slides');
    await expect(page.locator('.hub-link', { hasText: 'PDF' })).toHaveAttribute('href', /drive\.google\.com/);
    await expect(page.locator('.hub-screen video')).toHaveAttribute('src', '/charlas/ekoparty-2026-owasp-village/reel.mp4');
    await expect(page.locator('.hub-link', { hasText: 'Código' })).toHaveAttribute('href', /VT-Agent-Firewall/);
  });

  test('offers the CyberFinance checklist only from the talk\'s day on', async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'viewport independent; run once');

    await page.clock.setFixedTime(BEFORE_EKOPARTY);
    await page.goto('/charlas?lang=es#ekoparty-2026-cyberfinance');
    await expect(page.locator('.hub-name')).toContainText('webhook');
    await expect(page.locator('.hub-link', { hasText: 'Checklist' })).toHaveCount(0);

    await page.clock.setFixedTime(new Date('2026-10-08T15:00:00Z'));
    await page.reload();
    await expect(page.locator('.hub-link', { hasText: 'Checklist' })).toHaveAttribute('href', /drive\.google\.com\/file\/d\/1bhxqc6VqCClaBxIeZ6TjghG2-m_rca4i/);
  });

  test('Enter opens the hosted deck, with its animations', async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'viewport independent; run once');

    await page.clock.setFixedTime(OWASP_DAY);
    await page.goto('/charlas?lang=es#ekoparty-2026-owasp-village');
    // The page is HTML before it is interactive: wait until it picked the talk from the hash.
    await expect(page.locator('#card-ekoparty-2026-owasp-village')).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/charlas\/ekoparty-2026-owasp-village\/slides/);
    await expect(page.locator('section.slide').first()).toBeAttached();
  });

  test('moves with the arrow keys and keeps the choice in the URL', async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'viewport independent; run once');

    await page.clock.setFixedTime(BEFORE_EKOPARTY);
    await page.goto('/charlas?lang=es#hacking-day-2026');
    await page.keyboard.press('ArrowRight');

    const selected = page.locator('.deck-card[aria-selected="true"]');
    await expect(selected).not.toHaveId('card-hacking-day-2026');
    const id = (await selected.getAttribute('id'))!.replace('card-', '');
    await expect(page).toHaveURL(new RegExp(`/charlas/${id}`));
  });

  test('arrow keys on the header keep their normal meaning', async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'viewport independent; run once');

    await page.clock.setFixedTime(BEFORE_EKOPARTY);
    await page.goto('/charlas?lang=es#hacking-day-2026');
    await page.locator('header a').first().focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('End');
    await expect(page.locator('.deck-card[aria-selected="true"]')).toHaveId('card-hacking-day-2026');
  });

  test('phone controls and horizontal swipe change one talk without blocking vertical movement', async ({ page }) => {
    test.skip(test.info().project.name !== 'mobile', 'touch layout only');

    await page.clock.setFixedTime(BEFORE_EKOPARTY);
    await page.goto('/charlas?lang=es#hacking-day-2026');
    const previous = page.getByRole('button', { name: 'Charla anterior' });
    const next = page.getByRole('button', { name: 'Charla siguiente' });
    await expect(previous).toBeVisible();
    await expect(next).toBeVisible();
    for (const button of [previous, next]) {
      const box = await button.boundingBox();
      expect(box?.width).toBeGreaterThanOrEqual(44);
      expect(box?.height).toBeGreaterThanOrEqual(44);
    }

    const selected = page.locator('.deck-card[aria-selected="true"]');
    const originalId = await selected.getAttribute('id');
    await next.click();
    await expect(selected).not.toHaveId(originalId!);
    await expect(page).toHaveURL(/\/charlas\/[a-z0-9-]+/);
    await previous.click();
    await expect(selected).toHaveId(originalId!);

    const stage = await page.locator('.hub-stage').boundingBox();
    expect(stage).not.toBeNull();
    const x = stage!.x + stage!.width * 0.75;
    const y = stage!.y + stage!.height * 0.5;
    const cdp = await page.context().newCDPSession(page);
    const touch = async (type: 'touchStart' | 'touchMove' | 'touchEnd', px: number, py: number) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x: px, y: py }],
      });
    await touch('touchStart', x, y);
    await touch('touchMove', x - 95, y + 3);
    await touch('touchEnd', x - 95, y + 3);
    await expect(selected).not.toHaveId(originalId!);
    const afterSwipeId = await selected.getAttribute('id');

    await touch('touchStart', x, y);
    await touch('touchMove', x - 8, y - 90);
    await touch('touchEnd', x - 8, y - 90);
    await expect(selected).toHaveId(afterSwipeId!);
  });

  test('the selector is cut by year: a click on a year or ↑ ↓ jump between years', async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'viewport independent; run once');

    await page.clock.setFixedTime(BEFORE_EKOPARTY);
    await page.goto('/charlas?lang=es#cacic-2024');
    const years = await page.locator('.deck-year').allInnerTexts();
    expect(years).toEqual([...years].sort());
    expect(years.length).toBeGreaterThanOrEqual(3);
    await expect(page.locator('.deck-year.is-current')).toHaveText('2024');

    await page.keyboard.press('ArrowDown');
    await expect(page.locator('.deck-year.is-current')).toHaveText('2025');
    await expect(page.locator('.deck-group[aria-label="2025"] .deck-card').first()).toHaveAttribute('aria-selected', 'true');

    await page.keyboard.press('ArrowUp');
    await expect(page.locator('.deck-group[aria-label="2024"] .deck-card').first()).toHaveAttribute('aria-selected', 'true');

    await page.locator('.deck-year', { hasText: '2026' }).click();
    await expect(page.locator('.deck-year.is-current')).toHaveText('2026');
    await expect(page.locator('.deck-group[aria-label="2026"] .deck-card').first()).toHaveAttribute('aria-selected', 'true');
  });

  test('clicking a talk selects it', async ({ page }) => {
    await page.clock.setFixedTime(BEFORE_EKOPARTY);
    await page.goto('/charlas?lang=es');
    await page.locator('#card-debconf26').click();
    await expect(page.locator('#card-debconf26')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('.hub-name')).toContainText('Abstraction Leaks');
  });

  test('a talk with no slides opens its paper', async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'viewport independent; run once');

    await page.clock.setFixedTime(BEFORE_EKOPARTY);
    await page.goto('/charlas?lang=es#sacs-jaiio-2024');
    await expect(page.locator('a.hub-open')).toHaveText(/Leer el paper/);
    await expect(page.locator('a.hub-open')).toHaveAttribute('href', 'https://revistas.unlp.edu.ar/JAIIO/article/view/17896');
    await expect(page.locator('.hub-screen img')).toHaveAttribute('src', '/charlas/sacs-jaiio-2024/paper.webp');
  });

  test('papers of their own have a card, with the paper as the picture', async ({ page }) => {
    await page.clock.setFixedTime(BEFORE_EKOPARTY);
    await page.goto('/charlas?lang=es');
    await page.locator('#card-wicc-2025-scada').click();
    await expect(page.locator('.hub-name')).toContainText('Dockerización de servidores SCADA');
    await expect(page.locator('.hub-soon.is-paper')).toHaveText('Póster');
    await expect(page.locator('.hub-meta')).toContainText('Con Santiago Roatta y María Eugenia Casco');
    await expect(page.locator('a.hub-open')).toHaveAttribute('href', 'https://sedici.unlp.edu.ar/handle/10915/183861');
    await expect(page.locator('.hub-screen img')).toHaveAttribute('src', '/charlas/wicc-2025-scada/still.webp');
  });

  test('an extended abstract has its own card with its deck, and the agenda leaves it out', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-27T15:00:00Z'));
    await page.goto('/charlas/convergente-2026');
    await expect(page.locator('.hub-name')).toContainText('La pregunta elige el modelo');
    await expect(page.locator('.hub-soon.is-paper')).toHaveText('Resumen extendido');
    await expect(page.locator('a.hub-open')).toHaveAttribute('href', '/charlas/convergente-2026/slides');
    await expect(page.locator('.hub-link', { hasText: 'Citas' })).toHaveCount(0);
    await page.goto('/eventos');
    await expect(page.locator('#convergente-2026')).toHaveCount(0);
  });

  test('Instituto San Pablo photos show from the talk day and open full size', async ({ page }) => {
    await page.clock.setFixedTime(SAN_PABLO_EVE);
    await page.goto('/charlas/instituto-san-pablo-2026');
    await expect(page.locator('#card-instituto-san-pablo-2026')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('.hub-photos')).toHaveCount(0);

    await page.clock.setFixedTime(SAN_PABLO_DAY);
    await page.reload();
    const strip = page.getByRole('list', { name: 'Fotos de la charla' });
    const thumbs = strip.getByRole('img');
    await expect(thumbs).toHaveCount(3);
    await expect(thumbs.first()).toHaveAttribute('alt', 'Valentín dando la charla frente a la slide de la clave en el código');
    await strip.scrollIntoViewIfNeeded();
    for (const thumb of await thumbs.all()) {
      await expect(thumb).toHaveAttribute('loading', 'lazy');
      await expect(thumb).toHaveAttribute('width', /^\d+$/);
      await expect(thumb).toHaveAttribute('height', /^\d+$/);
      await expect(thumb).not.toHaveAttribute('alt', '');
      await expect.poll(() => thumb.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth)).toBeGreaterThan(0);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);

    // A click opens the photo over the page, at the size its width and height say.
    const dialog = page.locator('dialog.hub-photo-dialog');
    const photo = dialog.locator('figure img');
    const loadedAtItsSize = () => photo.evaluate((image: HTMLImageElement) =>
      image.complete && `${image.naturalWidth}x${image.naturalHeight}` === `${image.getAttribute('width')}x${image.getAttribute('height')}`);
    await strip.getByRole('link').first().click();
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Cerrar foto' })).toBeFocused();
    await expect(photo).toHaveAttribute('src', '/charlas/instituto-san-pablo-2026/photo-charla.webp');
    await expect(dialog).toContainText('01 / 03');
    await expect.poll(loadedAtItsSize).toBe(true);

    // ← → move between the photos, not between the talks behind them.
    await page.keyboard.press('ArrowRight');
    await expect(photo).toHaveAttribute('src', '/charlas/instituto-san-pablo-2026/photo-mate-tux.webp');
    await expect(photo).toHaveAttribute('alt', 'Mate de madera con Tux grabado, regalo del instituto');
    await expect.poll(loadedAtItsSize).toBe(true);
    await dialog.getByRole('button', { name: 'Foto siguiente' }).click();
    await expect(photo).toHaveAttribute('src', '/charlas/instituto-san-pablo-2026/photo-mate-grabado.webp');
    await expect(dialog).toContainText('03 / 03');
    await expect.poll(loadedAtItsSize).toBe(true);
    await expect(page.locator('#card-instituto-san-pablo-2026')).toHaveAttribute('aria-selected', 'true');

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(strip.getByRole('link').first()).toBeFocused();

    await page.goto('/en/charlas/instituto-san-pablo-2026');
    await expect(page.getByRole('list', { name: 'Photos from the talk' }).getByRole('img').nth(1))
      .toHaveAttribute('alt', 'Wooden mate with Tux engraved on it, a gift from the institute');
    await page.goto('/charlas/uai-auditoria-controles-2026');
    await expect(page.locator('#card-uai-auditoria-controles-2026')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('.hub-photos')).toHaveCount(0);
  });

  test('the landing page and /eventos link here', async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'viewport independent; run once');

    await page.clock.setFixedTime(BEFORE_EKOPARTY);
    await page.goto('/?lang=es');
    await expect(page.locator('a.talks-page-link[href="/charlas"]')).toHaveCount(1);
    await page.goto('/eventos?lang=es');
    await page.getByRole('link', { name: 'Charlas', exact: true }).first().click();
    await expect(page).toHaveURL(/\/charlas/);
    await expect(page.getByRole('heading', { level: 1, name: 'Charlas' })).toBeVisible();
  });

  test('an invite-only talk is the next one here and on /eventos, and the home ticket keeps the next public talk', async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'viewport independent; run once');

    // 11 Dec 2026, noon in Argentina: the final project defense at UAI is on the 15th, by invitation,
    // and the book presentation at Tecnoteca on the 16th.
    await page.clock.setFixedTime(new Date('2026-12-11T15:00:00Z'));
    await page.goto('/charlas?lang=es');
    await expect(page.locator('#card-uai-defensa-trabajo-final-2026')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('.hub-name')).toHaveText('Defensa del Trabajo Final: blackice');
    await expect(page.locator('#card-uai-defensa-trabajo-final-2026 img')).toHaveAttribute('src', '/charlas/uai-defensa-trabajo-final-2026/thumb.webp');
    await expect(page.locator('a.hub-open')).toHaveCount(0);

    await page.goto('/eventos?lang=es');
    await expect(page.locator('#uai-defensa-trabajo-final-2026')).toContainText(/por invitación/i);

    await page.goto('/?lang=es');
    await expect(page.locator('#talks .talk-ticket h4 a')).toHaveAttribute('href', '/charlas/libro-tecnoteca-2026');
  });

  test('the final project defense deck opens from the day of the defense', async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'viewport independent; run once');

    await page.clock.setFixedTime(new Date('2026-12-14T15:00:00Z'));
    await page.goto('/charlas?lang=es#uai-defensa-trabajo-final-2026');
    await expect(page.locator('.hub-name')).toHaveText('Defensa del Trabajo Final: blackice');
    await expect(page.locator('a.hub-open')).toHaveCount(0);
    await expect(page.locator('.hub-open.is-off')).toContainText('Slides el');
    await expect(page.locator('.hub-screen video')).toHaveCount(0);

    await page.clock.setFixedTime(new Date('2026-12-15T15:00:00Z'));
    await page.reload();
    await expect(page.locator('a.hub-open')).toHaveAttribute('href', '/charlas/uai-defensa-trabajo-final-2026/slides');
    await expect(page.locator('.hub-screen video')).toHaveAttribute('src', '/charlas/uai-defensa-trabajo-final-2026/reel.mp4');
    await expect(page.locator('.hub-screen-count')).toHaveText('01 / 16');
    await page.locator('a.hub-open').click();
    await expect(page).toHaveURL(/\/charlas\/uai-defensa-trabajo-final-2026\/slides/);
    await expect(page.locator('#title')).toHaveText('blackice');
    // The copy has no notes, so it offers neither the notes button nor its line in the help.
    await expect(page.locator('#controls button')).toHaveCount(2);
    await page.keyboard.press('?');
    await expect(page.locator('#help')).toBeVisible();
    await expect(page.locator('#help')).not.toContainText(/notas/i);
  });

  test('the book presentation deck opens from 12 December, four days before the talk', async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'viewport independent; run once');

    await page.clock.setFixedTime(new Date('2026-12-11T15:00:00Z'));
    await page.goto('/charlas?lang=es#libro-tecnoteca-2026');
    await expect(page.locator('a.hub-open')).toHaveCount(0);
    await expect(page.locator('.hub-screen video')).toHaveCount(0);

    await page.clock.setFixedTime(new Date('2026-12-12T15:00:00Z'));
    await page.reload();
    await expect(page.locator('a.hub-open')).toHaveAttribute('href', '/charlas/libro-tecnoteca-2026/slides');
    await expect(page.locator('.hub-screen video')).toHaveAttribute('src', '/charlas/libro-tecnoteca-2026/reel.mp4');
  });

  test('the Seguridad Informática final talk is listed and its deck opens without the notes', async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'viewport independent; run once');

    await page.clock.setFixedTime(new Date('2026-12-19T15:00:00Z'));
    await page.goto('/charlas?lang=es#uai-seguridad-final-2026');
    await expect(page.locator('.hub-name')).toHaveText('Partida guardada');
    await expect(page.locator('a.hub-open')).toHaveAttribute('href', '/charlas/uai-seguridad-final-2026/slides');
    await expect(page.locator('.hub-screen video')).toHaveAttribute('src', '/charlas/uai-seguridad-final-2026/reel.mp4');
    await page.locator('a.hub-open').click();
    await expect(page).toHaveURL(/\/charlas\/uai-seguridad-final-2026\/slides/);
    await expect(page.locator('#stage')).toBeVisible();
    await expect(page.locator('a.vt-back-to-talk')).toHaveAttribute('href', '/charlas/uai-seguridad-final-2026');
    // The copy has no notes: there is no panel, and neither N nor ?notas brings one.
    await expect(page.locator('#panel')).toHaveCount(0);
    await page.keyboard.press('n');
    await expect(page.locator('#panel')).toHaveCount(0);
    await page.goto('/charlas/uai-seguridad-final-2026/slides?notas');
    await expect(page).not.toHaveURL(/notas/);
    await expect(page.locator('#panel')).toHaveCount(0);
  });
});

test('talk photos carry no EXIF or XMP data', () => {
  test.skip(test.info().project.name !== 'desktop', 'file check; run once');

  const root = path.join(process.cwd(), 'public/charlas');
  const photos = readdirSync(root).flatMap((id) =>
    readdirSync(path.join(root, id)).filter((file) => /^photo-.*\.webp$/.test(file)).map((file) => path.join(root, id, file)));
  expect(photos.length).toBeGreaterThanOrEqual(3);
  for (const file of photos) {
    const image = readFileSync(file);
    expect(image.toString('latin1', 0, 4) + image.toString('latin1', 8, 12), file).toBe('RIFFWEBP');
    const chunks: string[] = [];
    for (let offset = 12; offset + 8 <= image.length; offset += 8 + image.readUInt32LE(offset + 4) + (image.readUInt32LE(offset + 4) % 2)) {
      chunks.push(image.toString('latin1', offset, offset + 4));
    }
    expect(chunks, file).not.toContain('EXIF');
    expect(chunks, file).not.toContain('XMP ');
  }
});

test('the public decks carry no speaker notes', () => {
  test.skip(test.info().project.name !== 'desktop', 'file check; run once');

  const root = path.join(process.cwd(), 'public/charlas');
  const decks = readdirSync(root).filter((id) => {
    try {
      readFileSync(path.join(root, id, 'slides.html'));
      return true;
    } catch {
      return false;
    }
  });
  expect(decks.length).toBeGreaterThan(5);
  for (const id of decks) {
    const html = readFileSync(path.join(root, id, 'slides.html'), 'utf8');
    expect(html, `${id}: notes in the scene data`).not.toMatch(/notes\s*:\s*'[^']/);
    expect(html, `${id}: notes in the scene JSON`).not.toMatch(/"notes"\s*:\s*"[^"]/);
    expect(html, `${id}: notes in data-notes`).not.toMatch(/data-notes="[^"]/);
  }
});

// The decks are built outside this repo. A build tool's own page tag (the description it keeps
// for its search) reached a public copy once, so a copy may only name the tags listed here.
test('the public decks carry only the page tags the site knows', () => {
  test.skip(test.info().project.name !== 'desktop', 'file check; run once');

  const known = ['viewport', 'description', 'color-scheme', 'theme-color', 'vt-deck-meta', 'vt-deck-source'];
  const root = path.join(process.cwd(), 'public/charlas');
  const decks = readdirSync(root).filter((id) => existsSync(path.join(root, id, 'slides.html')));
  expect(decks.length).toBeGreaterThan(5);
  for (const id of decks) {
    const html = readFileSync(path.join(root, id, 'slides.html'), 'utf8');
    const head = html.slice(0, html.search(/<\/head>/i));
    const names = [...head.matchAll(/<meta\s[^>]*?\bname\s*=\s*["']?([^"'\s>]+)/gi)].map((match) => match[1].toLowerCase());
    expect(names.length, `${id}: page tags found`).toBeGreaterThan(0);
    for (const name of names) expect(known, `${id}: <meta name="${name}">`).toContain(name);
  }
});
