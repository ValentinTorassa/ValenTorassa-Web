import { expect, test } from '@playwright/test';
import { talks } from '../../src/events';
import { linksAnalyticsUrl } from '../../src/linksAnalytics';

/** Noon in Argentina on the day after the last talk in src/events.ts, when none is coming. */
function afterTheLastTalk() {
  const last = talks.map((talk) => talk.endDate ?? talk.date).sort().at(-1)!;
  const day = new Date(`${last}T15:00:00Z`);
  day.setUTCDate(day.getUTCDate() + 1);
  return day;
}

/**
 * The links page is where the social bios point. A bio adds its tag (?ref=ig)
 * and the page carries it on to the destinations that count visits by ref.
 * Production serves it at https://links.vtsecurity.com.ar/ (docs/links-domain.md),
 * so links into the site are absolute; the preview serves it at /links.
 */
test.describe('links page', () => {
  test('opens on the links: every link window is in the first screen', async ({ page }) => {
    await page.goto('/links');
    const screen = page.viewportSize()!.height;
    const windows = page.locator('.desk-grid > .win-link');
    await expect(windows).toHaveCount(10);
    for (const box of await windows.evaluateAll((all) => all.map((el) => el.getBoundingClientRect().bottom))) {
      expect(box).toBeLessThanOrEqual(screen);
    }
  });

  test('uses the width of a full-HD monitor and fits all ten links above the fold', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'Desktop monitor sizes');
    await page.setViewportSize({ width: 1366, height: 648 });
    await page.goto('/links');
    const board = page.locator('.desk');
    await expect(board).toHaveCSS('width', '1200px');

    await page.setViewportSize({ width: 1920, height: 955 });
    const bounds = await board.boundingBox();
    expect(bounds!.width).toBeGreaterThan(1920 * 0.85);
    const windows = board.locator('.win-link');
    await expect(windows).toHaveCount(10);
    for (const bottom of await windows.evaluateAll((cards) => cards.map((card) => card.getBoundingClientRect().bottom))) {
      expect(bottom).toBeLessThanOrEqual(955);
    }
    await expect(board.locator('.w-labs .t-long.win-text')).toBeVisible();
  });

  test('shows the whole yellow board in the first screen of a laptop', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'Computer screen sizes');
    // Chrome's window on a 13" MacBook Air is 1470x762; the board shrinks only as much as that needs.
    for (const [width, height] of [[1470, 762], [1440, 900]]) {
      await page.setViewportSize({ width, height });
      await page.goto('/links');
      // Until the web fonts arrive the fallback text wraps more and the board is taller.
      const bottom = () => page.locator('.desk').evaluate((board) => board.getBoundingClientRect().bottom);
      await expect.poll(bottom, { message: `${width}x${height}`, timeout: 10_000 }).toBeLessThanOrEqual(height);
    }
  });

  test('carries the bio tag to comandle and the book', async ({ page }) => {
    await page.goto('/links?ref=ig');
    await expect(page.locator('h1')).toHaveText('Links de Valentín Torassa');
    await expect(page.locator('.w-comandle')).toHaveAttribute('href', 'https://comandle.valentorassa.com/?ref=links-ig');
    await expect(page.locator('.w-book')).toHaveAttribute('href', 'https://valentorassa.com/libro?ref=links-ig');
  });

  test('links the podcast to its show on Spotify', async ({ page }) => {
    await page.goto('/links');
    await expect(page.locator('.w-podcast')).toHaveAttribute('href', 'https://open.spotify.com/show/5DNWy8GNFjWiw9amRJMwrl');
    await expect(page.locator('.w-podcast')).toContainText('whoami');
  });

  test('carries the bio tag to Apuntes, whose sign-ups keep any ref', async ({ page }) => {
    await page.goto('/links?ref=ig');
    await expect(page.locator('.w-apuntes')).toHaveAttribute('href', 'https://vtsecurity.com.ar/apuntes?ref=links-ig');
    await expect(page.locator('.w-apuntes')).toContainText('Un mail cada dos semanas');
    await page.goto('/links');
    await expect(page.locator('.w-apuntes')).toHaveAttribute('href', 'https://vtsecurity.com.ar/apuntes?ref=links');
  });

  test('shows the next talk while one is coming', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-02T15:00:00Z'));
    await page.goto('/links');
    await expect(page.locator('.w-talk')).toHaveAttribute('href', 'https://valentorassa.com/charlas/rossec-2026');
    await expect(page.locator('.w-talk')).toContainText('ROS:SEC 2026');
    await expect(page.locator('.w-invite')).toHaveCount(0);
  });

  test('sends a talk that takes registrations straight to its sign-up page, on a phone too', async ({ page }) => {
    const open = talks.find((talk) => talk.registrationUrl);
    test.skip(!open, 'No talk takes registrations in src/events.ts');
    const dayBefore = new Date(`${open!.date}T15:00:00Z`);
    dayBefore.setUTCDate(dayBefore.getUTCDate() - 1);
    await page.clock.setFixedTime(dayBefore);
    await page.goto('/links');
    const talk = page.locator('.w-talk');
    await expect(talk).toHaveAttribute('href', open!.registrationUrl!);
    await expect(talk).toHaveAttribute('target', '_blank');
    await expect(talk.locator('.win-cta')).toBeVisible();
    await expect(talk.locator('.win-cta')).toHaveText('Pedí tu lugar →');
    await page.goto('/en/links');
    await expect(page.locator('.w-talk .win-cta')).toHaveText('Save your spot →');
  });

  test('shows sky past the top edge and ink past the footer when the page is pulled', async ({ page }) => {
    await page.goto('/links');
    // A browser paints the root's background color past the page's edges (rubber-band scrolling).
    const canvas = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
    expect(await canvas()).toBe('rgb(80, 120, 255)');
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect.poll(canvas).toBe('rgb(30, 30, 30)');
  });

  test('invites organizers to the speaker kit once no talk is coming', async ({ page }) => {
    await page.clock.setFixedTime(afterTheLastTalk());
    await page.goto('/links');
    await expect(page.locator('.w-talk')).toHaveAttribute('href', 'https://valentorassa.com/speaker-kit');
    await expect(page.locator('.w-talk')).toContainText('Invitame a tu evento');
    await page.goto('/en/links');
    await expect(page.locator('.w-talk')).toHaveAttribute('href', 'https://valentorassa.com/en/speaker-kit');
    await expect(page.locator('.w-talk')).toContainText('Invite me to your event');
  });

  test('lists Facebook and Mastodon with the other profiles', async ({ page }) => {
    await page.goto('/links');
    const list = page.locator('.profile-list');
    await expect(list.locator('a[href="https://www.facebook.com/vtsecurity"]')).toContainText('Facebook');
    await expect(list.locator('a[href="https://infosec.exchange/@vtsecurity"]')).toContainText('@vtsecurity@infosec.exchange');
  });

  test('keeps the network refs that AutoMediaPoster adds to its posts', async ({ page }) => {
    await page.goto('/links?ref=threads');
    await expect(page.locator('.w-comandle')).toHaveAttribute('href', 'https://comandle.valentorassa.com/?ref=links-threads');
  });

  test('an unknown tag falls back to plain "links"', async ({ page }) => {
    await page.goto('/links?ref=<script>');
    await expect(page.locator('.w-comandle')).toHaveAttribute('href', 'https://comandle.valentorassa.com/?ref=links');
  });

  test('shows "did not load" instead of zero games when the counter fails', async ({ page }) => {
    await page.route('https://vtsecurity.com.ar/api/comandle', (route) => route.fulfill({ status: 503, body: '' }));
    await page.goto('/links');
    // The notice shows where the full window fits; a phone shows the invitation to play in place of the count.
    await expect(page.locator('.counts-off')).toHaveCount(1);
    await expect(page.locator('.w-comandle')).toContainText('Jugar el de hoy');
    await expect(page.locator('.w-comandle')).not.toContainText('0 partidas');
  });

  test('closes with the numbers, after the profiles', async ({ page }) => {
    await page.goto('/links');
    await expect(page.locator('main > section').last()).toHaveClass('numbers');
    await expect(page.locator('.numbers')).toContainText('44 mil suscriptores.');
    await expect(page.locator('.numbers')).toContainText('651 videos.');
    await expect(page.locator('.numbers')).toContainText('Seguidores en X.');
    const stats = page.locator('.numbers li');
    await expect(stats.filter({ hasText: 'Seguidores en TikTok.' }).locator('.stat-value')).toHaveText('12.538');
    await expect(stats.filter({ hasText: 'Seguidores en Facebook.' }).locator('.stat-value')).toHaveText('11.285');
    await expect(stats.filter({ hasText: 'Seguidores en Instagram.' }).locator('.stat-value')).toHaveText('17 mil');
    await expect(stats.filter({ hasText: 'Seguidores en X.' }).locator('.stat-value')).toHaveText('7,2 mil');
    await page.goto('/en/links');
    await expect(stats.filter({ hasText: 'Followers on TikTok.' }).locator('.stat-value')).toHaveText('12,538');
    await expect(stats.filter({ hasText: 'Followers on Facebook.' }).locator('.stat-value')).toHaveText('11,285');
    await expect(stats.filter({ hasText: 'Followers on X.' }).locator('.stat-value')).toHaveText('7.2K');
  });

  test('points search engines at its own host', async ({ page }) => {
    await page.goto('/en/links');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://links.vtsecurity.com.ar/en');
    await expect(page.locator('link[rel="alternate"][hreflang="es"]')).toHaveAttribute('href', 'https://links.vtsecurity.com.ar/');
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', 'https://valentorassa.com/og-links-2026-11.jpg');
    const card = await page.request.get('/og-links-2026-11.jpg');
    expect(card.ok()).toBe(true);
  });

  test('the English page links back to Spanish', async ({ page }) => {
    await page.goto('/en/links');
    await expect(page.locator('h1')).toHaveText("Valentín Torassa's links");
    await expect(page.locator('a[hreflang="es"]')).toHaveAttribute('href', 'https://links.vtsecurity.com.ar/');
  });

  test('reports its visits to analytics as /links, with the bio tag as the source', () => {
    const host = 'https://links.vtsecurity.com.ar';
    expect(linksAnalyticsUrl(`${host}/?ref=IG`)).toBe(`${host}/links?utm_source=ig`);
    expect(linksAnalyticsUrl(`${host}/en?ref=yt-short`)).toBe(`${host}/en/links?utm_source=yt-short`);
    expect(linksAnalyticsUrl(`${host}/en/`)).toBe(`${host}/en/links`);
    expect(linksAnalyticsUrl(`${host}/?ref=<script>&email=a@b.c`)).toBe(`${host}/links`);
    expect(linksAnalyticsUrl(`${host}/?utm_source=newsletter&ref=ig`)).toBe(`${host}/links?utm_source=newsletter`);
  });
});
