import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

/**
 * /libro is the page for the book (src/LibroPage.tsx). Its purchase section
 * links to vtsecurity.com.ar/libro#comprar, where the payment links live (in
 * Pluma's Vercel env, never in this repo); nothing here takes a payment.
 * It comes in one version per market (docs/book-by-country.md): a request with
 * no country gets the one for outside Argentina, which sells the e-book and
 * links to the paperback on Amazon.com; one
 * from Argentina (CF-IPCountry: AR) gets the Rosario print and the waitlist for
 * the e-book. The print is a pre-order until midnight between 15 and 16
 * December 2026 in Argentina, a sale at the cover price after it and, from 19
 * December, a notice that the first run is sold out, so the tests from
 * Argentina pin the clock.
 */
const PURCHASE = 'https://vtsecurity.com.ar/libro?ref=web-libro#comprar';
const purchaseFor = (ref: string) => `https://vtsecurity.com.ar/libro?ref=${ref}#comprar`;
const presaleFor = (ref = 'web-libro') => `https://vtsecurity.com.ar/libro?ref=${ref}#preventa`;
const printFor = (ref = 'web-libro') => `https://vtsecurity.com.ar/libro?ref=${ref}#impreso`;
const MERCADO_LIBRE = 'https://articulo.mercadolibre.com.ar/MLA-2391886029-no-podes-defender-lo-que-no-entendes-linux-ciberseguridad-_JM';
// printAmazonUrl in src/libroContent.ts: the paperback, for everyone outside Argentina.
const AMAZON = 'https://www.amazon.com/dp/6310192884';
// presaleEndsOn in src/libroContent.ts. Argentina is UTC-3.
const PRESALE_ENDS_ON = '2026-12-15';
const BEFORE_THE_CLOSE = new Date('2026-12-14T15:00:00Z'); // 14 Dec, 12:00 in Argentina
const AFTER_THE_CLOSE = new Date('2026-12-16T15:00:00Z'); // 16 Dec, 12:00 in Argentina
// firstRunSoldOutOn in src/libroContent.ts.
const FIRST_RUN_SOLD_OUT_ON = '2026-12-19';
const SOLD_OUT = new Date('2026-12-19T23:00:00Z'); // 19 Dec, 20:00 in Argentina
const WAITLIST = 'https://vtsecurity.com.ar/libro?ref=web-libro#book-wait-h';
const waitlistFor = (ref: string) => `https://vtsecurity.com.ar/libro?ref=${ref}#book-wait-h`;
// The second print run's waitlist, in Pluma's sold-out notice: its own list, apart from the e-book's.
const secondRunFor = (ref = 'web-libro') => `https://vtsecurity.com.ar/libro?ref=${ref}#segunda-tirada`;
const FROM_ARGENTINA = { 'cf-ipcountry': 'AR' };
const builtPages = ['dist/geo/intl/libro.html', 'dist/geo/intl/en/libro.html', 'dist/geo/ar/libro.html', 'dist/geo/ar/en/libro.html'];
const desktopOnly = () => test.skip(test.info().project.name !== 'desktop', 'viewport independent; run once');
// On a phone a card's button fills the card, so the print's is as wide as the waitlist's under it.
const onAPhone = () => test.info().project.name === 'mobile';
const widthOf = (page: Page, selector: string) => page.locator(selector).evaluate((element) => element.getBoundingClientRect().width);

test.describe('/libro', () => {
  test('shows the book, its contents and the purchase, and fits the viewport', async ({ page }) => {
    await page.goto('/libro?lang=es');

    await expect(page.getByRole('heading', { level: 1, name: 'No podés defender lo que no entendés' })).toBeVisible();
    await expect(page.locator('.book-subtitle')).toHaveText('Linux, las abstracciones que fallan y el camino a la ciberseguridad');
    await expect(page.locator('.book-hero .eyebrow')).toHaveText('Libro · ya salió');
    const cover = page.locator('.book-cover img');
    await expect(cover).toHaveAttribute('alt', 'Tapa de No podés defender lo que no entendés: un iceberg con capas, cada una con un objeto');
    await expect.poll(() => cover.evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);

    await expect(page.locator('#contenido .book-features li')).toHaveCount(4);
    await expect(page.locator('#indice .book-badge')).toHaveText('Índice provisorio');
    await expect(page.locator('#indice .book-toc-part li')).toHaveCount(12);
    await expect(page.locator('#indice .book-toc-part h3')).toHaveText(['Parte I. El mapa', 'Parte II. Las fugas', 'Parte III. La evidencia']);
    await expect(page.locator('#ficha dt')).toHaveText(['ISBN', 'Páginas', 'Formato', 'Edición', 'Idioma']);
    await expect(page.locator('#ficha')).toContainText('978-631-01-9288-8');
    await expect(page.locator('#ficha')).toContainText('224');
    await expect(page.locator('#autor a[href="/charlas/debconf26"]')).toBeVisible();
    await expect(page.locator('#autor a[href="https://www.youtube.com/@vtcibersecurity"]')).toBeVisible();

    // Buying comes first; reading the sample needs no signup or purchase.
    // Outside Argentina: one way to pay, PayPal in dollars; no waitlist.
    await expect(page.locator('html')).toHaveAttribute('data-market', 'intl');
    await expect(page.locator('.book-hero-actions a[href="#comprar"]')).toContainText('Comprar el e-book');
    await expect(page.locator('.book-hero-actions a[href="#comprar"]')).toContainText('USD 5,61');
    await expect(page.locator('.book-hero-actions a[href="/libro/muestra-capitulo-1.pdf"]')).toHaveText('Leer el capítulo gratis');
    await expect(page.locator('#comprar .book-buy-price')).toHaveText(['USD 5,61']);
    await expect(page.locator('#comprar .book-buy-provider')).toHaveText(['PayPal']);
    await expect(page.locator('#lista')).toHaveCount(0);
    await expect(page.locator('#preventa')).toHaveCount(0);
    await expect(page.locator('#librerias')).toHaveCount(0);
    await expect(page.locator('#muestra')).toContainText('PDF · 15 páginas · sin registro');
    await expect(page.locator('#muestra')).toContainText('no hace falta registrarte ni comprar nada.');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  });

  test('preserves a campaign ref through the language switch and the purchase links', async ({ page }) => {
    desktopOnly();
    await page.goto('/libro?ref=muestra-linkedin');
    await expect(page.locator('#comprar a.btn')).toHaveAttribute('href', purchaseFor('muestra-linkedin'));
    await page.locator('.language-toggle').click();
    await expect(page).toHaveURL(/\/en\/libro\?ref=muestra-linkedin$/);
    await expect(page.locator('#comprar a.btn')).toHaveAttribute('href', purchaseFor('muestra-linkedin'));

    await page.goto('/libro?ref=reader%40example.com');
    await expect(page.locator('#comprar a.btn')).toHaveAttribute('href', PURCHASE);
  });

  test('serves the actual sample and records attributed clicks without submitting a form', async ({ page, request }) => {
    desktopOnly();
    const pdf = await request.get('/libro/muestra-capitulo-1.pdf');
    expect(pdf.ok()).toBeTruthy();
    expect(pdf.headers()['content-type']).toMatch(/application\/pdf/);
    expect((await pdf.body()).subarray(0, 5).toString()).toBe('%PDF-');

    await page.goto('/libro?ref=muestra-instagram-stories');
    await expect(page.locator('#comprar a.btn')).toHaveAttribute('href', purchaseFor('muestra-instagram-stories'));
    const preview = page.locator('.book-sample-preview img');
    await expect.poll(() => preview.evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBe(1440);
    const events: unknown[] = [];
    await page.route('https://vtsecurity.com.ar/api/book-click', async (route) => {
      events.push(route.request().postDataJSON());
      expect(route.request().headers()['content-type']).toBe('text/plain;charset=UTF-8');
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"counted":true}' });
    });
    await page.evaluate(() => {
      for (const selector of ['.book-hero-actions a[href$=".pdf"]', '#muestra a.btn']) {
        const link = document.querySelector<HTMLAnchorElement>(selector)!;
        link.addEventListener('click', (event) => event.preventDefault());
        link.click();
      }
    });
    await expect.poll(() => events.length).toBe(2);
    expect(events).toEqual([
      { event: 'pdf', ref: 'muestra-instagram-stories' },
      { event: 'pdf', ref: 'muestra-instagram-stories' },
    ]);
    await expect(page.locator('form')).toHaveCount(0);
  });

  test('a click that came from the links page keeps its links-* ref', async ({ page }) => {
    desktopOnly();
    await page.goto('/libro?ref=links-ig');
    const events: unknown[] = [];
    await page.route('https://vtsecurity.com.ar/api/book-click', async (route) => {
      events.push(route.request().postDataJSON());
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"counted":true}' });
    });
    await expect(page.locator('#comprar a.btn')).toHaveAttribute('href', purchaseFor('links-ig'));
    await page.evaluate(() => {
      const link = document.querySelector<HTMLAnchorElement>('.book-hero-actions a[href$=".pdf"]')!;
      link.addEventListener('click', (event) => event.preventDefault());
      link.click();
    });
    await expect.poll(() => events.length).toBe(1);
    expect(events).toEqual([{ event: 'pdf', ref: 'links-ig' }]);
  });

  test('comandle and press refs are counted under their own name; an unlisted one as otro', async ({ page }) => {
    desktopOnly();
    const events: unknown[] = [];
    await page.route('https://vtsecurity.com.ar/api/book-click', async (route) => {
      events.push(route.request().postDataJSON());
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"counted":true}' });
    });
    const refs = ['comandle', 'prensa-lacapital-pardo', 'prensa-not-in-the-list'];
    for (const [i, ref] of refs.entries()) {
      await page.goto(`/libro?ref=${ref}`);
      // The purchase link gets the ref either way; only the click counter uses the fixed list.
      await expect(page.locator('#comprar a.btn')).toHaveAttribute('href', purchaseFor(ref));
      await page.evaluate(() => {
        const link = document.querySelector<HTMLAnchorElement>('.book-hero-actions a[href$=".pdf"]')!;
        link.addEventListener('click', (event) => event.preventDefault());
        link.click();
      });
      await expect.poll(() => events.length).toBe(i + 1);
    }
    expect(events).toEqual([
      { event: 'pdf', ref: 'comandle' },
      { event: 'pdf', ref: 'prensa-lacapital-pardo' },
      { event: 'pdf', ref: 'otro' },
    ]);
  });

  test('the purchase links to vtsecurity.com.ar, and no payment link is in this site', async ({ page }) => {
    desktopOnly();
    await page.goto('/libro?lang=es');

    const cta = page.locator('#comprar').getByRole('link', { name: 'Comprar en VT Security' });
    await expect(cta).toHaveAttribute('href', PURCHASE);
    await expect(cta).toHaveAttribute('target', '_blank');
    await expect(cta).toHaveAttribute('rel', /noopener/);
    for (const option of await page.locator('#comprar .book-buy-option').all()) await expect(option).toHaveAttribute('href', PURCHASE);

    // The payment links live in Pluma's Vercel env; the mailing list is never posted to from here.
    await expect(page.locator('form')).toHaveCount(0);
    for (const file of [...builtPages, 'dist/index.html']) {
      const html = readFileSync(path.join(process.cwd(), file), 'utf8');
      expect(html, file).not.toMatch(/news\.valentorassa\.com|subscription\/form/);
      expect(html, file).not.toMatch(/mpago\.l[ai]|mercadopago\.com|paypal\.(me|com)/);
      expect(html, file).not.toMatch(/\$\s?8\.500|ARS\s?8,500/);
      if (file.startsWith('dist/geo/ar/')) {
        // The build renders the print offer for its own date; once live, the page goes by the visitor's.
        const builtOn = html.match(/data-rendered-on="([0-9-]+)"/)?.[1] ?? '';
        // After the pre-order, Mercado Libre only: the Rosario sale closed when the run sold out.
        // Then nothing to buy: the notice that the first run is sold out, with the second run's waitlist.
        if (builtOn < PRESALE_ENDS_ON) expect(html, file).toContain(`href="${presaleFor()}"`);
        else if (builtOn < FIRST_RUN_SOLD_OUT_ON) expect(html, file).toContain(`href="${MERCADO_LIBRE}"`);
        else {
          expect(html, file).toContain('id="impreso-title"');
          expect(html, file).toContain(`href="${secondRunFor()}"`);
          expect(html, file).not.toContain(MERCADO_LIBRE);
        }
        expect(html, file).not.toContain(printFor());
        expect(html, file).not.toContain('amazon.');
      } else {
        expect(html, file).not.toContain(presaleFor());
        expect(html, file).not.toContain(printFor());
        // Outside Argentina the print is on Amazon.com, straight from here; the home page sells nothing.
        if (file.startsWith('dist/geo/intl/')) expect(html, file).toContain(`href="${AMAZON}"`);
        else expect(html, file).not.toContain('amazon.');
      }
    }
  });

  test('a strip above the header on every page but /libro leads to it, with no price', async ({ page }) => {
    desktopOnly();
    // Those pages are the same in every country, so the strip asks for no purchase.
    for (const [url, href, cta] of [
      ['/', '/libro', 'Leé el capítulo 1 gratis'],
      ['/eventos', '/libro', 'Leé el capítulo 1 gratis'],
      ['/en/', '/en/libro', 'Read chapter 1 for free'],
    ]) {
      await page.goto(url);
      const bar = page.locator('.book-bar a');
      await expect(bar, url).toHaveAttribute('href', href);
      await expect(bar.locator('.book-bar-cta'), url).toHaveText(cta);
      await expect(bar, url).not.toContainText(/\$|USD|compr|buy|get the/i);
    }
    await page.goto('/libro');
    await expect(page.locator('.book-bar')).toHaveCount(0);
  });

  test('has no horizontal overflow at 375 px', async ({ page }) => {
    desktopOnly();
    await page.setViewportSize({ width: 375, height: 812 });
    for (const lang of ['es', 'en']) {
      await page.goto(lang === 'es' ? '/libro' : '/en/libro');
      await page.evaluate(async () => {
        for (let y = 0; y < document.documentElement.scrollHeight; y += 400) {
          window.scrollTo(0, y);
          await new Promise((resolve) => setTimeout(resolve, 30));
        }
      });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), lang).toBeLessThanOrEqual(1);
    }
  });

  test('keeps the public copy rules and says in English that the book is in Spanish', async ({ page }) => {
    desktopOnly();
    for (const lang of ['es', 'en']) {
      await page.goto(lang === 'es' ? '/libro' : '/en/libro');
      const text = await page.locator('main').innerText();
      expect(text, `${lang}: em or en dashes`).not.toMatch(/[—–]/);
      expect(text, `${lang}: exclamation marks`).not.toMatch(/[!¡]/);
      expect(text, `${lang}: AI as a method`).not.toMatch(/\b(IA|AI)\b|inteligencia artificial|artificial intelligence/i);
      // ISBN, page count, format and edition are public since 2026-11-01, the e-book prices since 2026-11-30.
      expect(text, `${lang}: commercial details`).not.toMatch(/editorial|imprenta|publisher|preventa|presale/i);
    }

    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('.book-language-note')).toContainText('The book is in Spanish.');
    await expect(page.locator('h1')).toHaveAttribute('lang', 'es');
    await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', 'en_US');
    await expect(page.locator('#comprar').getByRole('link', { name: 'Buy on VT Security' })).toHaveAttribute('href', PURCHASE);
    await expect(page.locator('#comprar .book-buy-price')).toHaveText(['USD 5.61']);

    await page.locator('.language-toggle').click();
    await expect(page).toHaveURL(/\/libro$/);
    await expect(page.locator('.book-language-note')).toHaveCount(0);
    await expect(page.locator('#comprar h2')).toHaveText('Comprá el e-book');
  });

  test('describes itself as a Book in JSON-LD', async ({ page }) => {
    desktopOnly();
    await page.goto('/libro');
    const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(blocks).toHaveLength(1);
    const data = JSON.parse(blocks[0]);
    expect(data).toMatchObject({
      '@context': 'https://schema.org',
      '@type': 'Book',
      name: 'No podés defender lo que no entendés',
      alternativeHeadline: 'Linux, las abstracciones que fallan y el camino a la ciberseguridad',
      inLanguage: 'es',
      isbn: '9786310192888',
      numberOfPages: 224,
      bookFormat: 'https://schema.org/Paperback',
      author: { '@type': 'Person', '@id': 'https://valentorassa.com/#person', name: 'Valentín Torassa Colombero' },
      image: 'https://valentorassa.com/og-libro.png',
      url: 'https://valentorassa.com/libro',
      isPartOf: { '@id': 'https://valentorassa.com/#website' },
    });
    for (const key of ['datePublished', 'offers', 'price', 'publisher']) expect(data, key).not.toHaveProperty(key);
  });

  test('has its own crawlable metadata, social image and sitemap entry', () => {
    desktopOnly();
    const root = process.cwd();
    // Vercel serves a file before any rewrite: a dist/libro.html would be /libro for every country.
    expect(existsSync(path.join(root, 'dist/libro.html'))).toBe(false);
    expect(existsSync(path.join(root, 'dist/en/libro.html'))).toBe(false);
    const url = 'https://valentorassa.com/libro';
    for (const file of ['dist/geo/intl/libro.html', 'dist/geo/ar/libro.html']) {
      const html = readFileSync(path.join(root, file), 'utf8');
      expect(html, file).toContain('<title>No podés defender lo que no entendés · Valentín Torassa</title>');
      expect(html, file).toContain(`<link rel="canonical" href="${url}"`);
      expect(html, file).toContain(`<meta property="og:url" content="${url}"`);
      expect(html, file).toContain('<meta property="og:image" content="https://valentorassa.com/og-libro.png"');
      expect(html, file).toContain('<meta name="robots" content="index, follow"');
    }
    expect(readFileSync(path.join(root, 'dist/robots.txt'), 'utf8')).toContain('Disallow: /geo/');
    const image = readFileSync(path.join(root, 'dist/og-libro.png'));
    expect(image.readUInt32BE(16)).toBe(1200);
    expect(image.readUInt32BE(20)).toBe(630);
    expect(readFileSync(path.join(root, 'dist/sitemap.xml'), 'utf8')).toContain(`<loc>${url}</loc>`);
  });

  test('the home hero and the main menu link here', async ({ page }) => {
    desktopOnly();
    await page.goto('/?lang=es');
    await expect(page.locator('.hero-announce[href="/libro"]')).toContainText('Leé gratis el capítulo 1 de mi libro');
    await expect(page.locator('.nav-links a[href="/libro"]')).toHaveText('Libro');
    await page.goto('/libro?lang=es');
    await expect(page.locator('.nav-links a[aria-current="page"]')).toHaveAttribute('href', '/libro');
  });
});

test.describe('/libro by country', () => {
  test('routes Argentina to the print pre-order and other countries to the e-book', async ({ request }) => {
    desktopOnly();
    const market = async (url: string, headers: Record<string, string>) =>
      (await (await request.get(url, { headers })).text()).match(/<html[^>]* data-market="([a-z]+)"/)?.[1];
    // Through Cloudflare (valentorassa.com), its CF-IPCountry decides.
    expect(await market('/libro', {})).toBe('intl');
    expect(await market('/libro', { 'cf-ipcountry': 'AR' })).toBe('ar');
    expect(await market('/en/libro', { 'cf-ipcountry': 'AR' })).toBe('ar');
    for (const country of ['CL', 'MX', 'ES', 'UY', 'US', 'XX', 'T1']) {
      expect(await market('/libro', { 'cf-ipcountry': country }), country).toBe('intl');
    }
    // Straight to Vercel, with no Cloudflare header, Vercel's own country decides; behind Cloudflare it would be Cloudflare's.
    expect(await market('/libro', { 'x-vercel-ip-country': 'AR' })).toBe('ar');
    expect(await market('/libro', { 'cf-ipcountry': 'UY', 'x-vercel-ip-country': 'AR' })).toBe('intl');
    expect(await market('/libro?ref=links-ig', { 'cf-ipcountry': 'AR' })).toBe('ar');
  });

  test('each version hydrates without a mismatch, before and after the pre-order closes and once the run sold out', async ({ browser }) => {
    desktopOnly();
    for (const headers of [{}, FROM_ARGENTINA]) {
      for (const time of [BEFORE_THE_CLOSE, AFTER_THE_CLOSE, SOLD_OUT]) {
        const context = await browser.newContext({ extraHTTPHeaders: headers });
        const page = await context.newPage();
        await page.clock.setFixedTime(time);
        const errors: string[] = [];
        page.on('pageerror', (error) => errors.push(error.message));
        page.on('console', (message) => {
          if (message.type() === 'error') errors.push(message.text());
        });
        for (const url of ['/libro', '/en/libro']) {
          await page.goto(url);
          await page.waitForLoadState('networkidle');
        }
        const label = `${JSON.stringify(headers)} ${time.toISOString()}`;
        expect(errors.filter((error) => /hydrat|Minified React error|did not match/i.test(error)), label).toEqual([]);
        await context.close();
      }
    }
  });
});

test.describe('/libro from Argentina', () => {
  test.use({ extraHTTPHeaders: FROM_ARGENTINA });
  // Before the pre-order closes; the sale after it is in the next block.
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(BEFORE_THE_CLOSE);
  });

  test('offers the Rosario print pre-order and the e-book waitlist, and fits the viewport', async ({ page }) => {
    await page.goto('/libro');
    await expect(page.locator('html')).toHaveAttribute('data-market', 'ar');
    await expect(page.locator('.book-hero .eyebrow')).toContainText('primer retiro el 16 de diciembre en la Tecnoteca');
    const primary = page.locator('.book-hero-actions .btn-primary');
    await expect(primary).toHaveAttribute('href', '#preventa');
    await expect(primary).toContainText('Preventa del impreso');
    await expect(primary).toHaveAccessibleName(/solo en rosario/i);
    await expect(primary).toContainText('$ 30.000');
    await expect(page.locator('.book-hero-actions a[href="#lista"]')).toHaveCount(0);
    await expect(page.locator('#preventa-area')).toBeVisible();
    await expect(page.locator('#preventa a.btn')).toHaveAccessibleDescription(/solo en rosario/i);
    await expect(page.locator('#preventa-entrega dt')).toHaveText(['El 16 de diciembre', 'Después del 16 de diciembre']);
    await expect(page.locator('#preventa-entrega dd')).toHaveText([
      /presentación del libro en la Tecnoteca/,
      /punto de retiro o pedí envío a domicilio dentro de Rosario/,
    ]);
    await expect(page.locator('#preventa')).toContainText('$ 30.000');
    await expect(page.locator('#preventa a.btn')).toHaveAttribute('href', presaleFor());
    await expect(page.locator('#comprar')).toHaveCount(0);
    await expect(page.locator('#librerias')).toHaveCount(0);
    await expect(page.locator('#lista h2')).toContainText('lista de espera');
    await expect(page.locator('#lista a.btn')).toHaveAttribute('href', WAITLIST);
    await expect(page.locator('#muestra')).toContainText('Podés leer la muestra sin anotarte.');
    await expect(page.locator('#indice .book-toc-part li')).toHaveCount(12);
    await expect(page.locator('main')).not.toContainText(/USD|PayPal/);
    await expect(page.locator('form')).toHaveCount(0);
    if (onAPhone()) expect(await widthOf(page, '#preventa a.btn')).toBeCloseTo(await widthOf(page, '#lista a.btn'), 0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  });

  test('in English too', async ({ page }) => {
    desktopOnly();
    await page.goto('/en/libro');
    await expect(page.locator('html')).toHaveAttribute('data-market', 'ar');
    await expect(page.locator('.book-hero .eyebrow')).toContainText('first pickup on December 16 at the Tecnoteca');
    const primary = page.locator('.book-hero-actions .btn-primary');
    await expect(primary).toHaveAttribute('href', '#preventa');
    await expect(primary).toContainText('Print pre-order');
    await expect(primary).toHaveAccessibleName(/rosario only/i);
    await expect(primary).toContainText('ARS 30,000');
    await expect(page.locator('#preventa-area')).toBeVisible();
    await expect(page.locator('#preventa a.btn')).toHaveAccessibleDescription(/rosario only/i);
    await expect(page.locator('#preventa-entrega dt')).toHaveText(['December 16', 'After December 16']);
    await expect(page.locator('#preventa-entrega dd')).toHaveText([
      /book launch at the Tecnoteca/,
      /pickup location or have your copy delivered to your home in Rosario/,
    ]);
    await expect(page.locator('#preventa')).toContainText('ARS 30,000');
    await expect(page.locator('#preventa a.btn')).toHaveAttribute('href', presaleFor());
    await expect(page.locator('#comprar')).toHaveCount(0);
    await expect(page.locator('#lista h2')).toContainText('waitlist');
    await expect(page.locator('#lista a.btn')).toHaveAttribute('href', WAITLIST);
    await expect(page.locator('main')).not.toContainText(/USD|PayPal/);
  });

  test('preserves the campaign ref for the pre-order and the waitlist across languages', async ({ page }) => {
    desktopOnly();
    const events: unknown[] = [];
    await page.route('https://vtsecurity.com.ar/api/book-click', async (route) => {
      events.push(route.request().postDataJSON());
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"counted":true}' });
    });
    await page.goto('/libro?ref=muestra-linkedin');
    await expect(page.locator('#preventa a.btn')).toHaveAttribute('href', presaleFor('muestra-linkedin'));
    await expect(page.locator('#lista a.btn')).toHaveAttribute('href', waitlistFor('muestra-linkedin'));
    await page.locator('.language-toggle').click();
    await expect(page).toHaveURL(/\/en\/libro\?ref=muestra-linkedin$/);
    await expect(page.locator('#preventa a.btn')).toHaveAttribute('href', presaleFor('muestra-linkedin'));
    await expect(page.locator('#lista a.btn')).toHaveAttribute('href', waitlistFor('muestra-linkedin'));
    await page.evaluate(() => {
      const link = document.querySelector<HTMLAnchorElement>('#lista a.btn')!;
      link.addEventListener('click', (event) => event.preventDefault());
      link.click();
    });
    await expect.poll(() => events.length).toBe(1);
    expect(events).toEqual([{ event: 'lista', ref: 'muestra-linkedin' }]);
    await page.goto('/libro?ref=reader%40example.com');
    await expect(page.locator('#preventa a.btn')).toHaveAttribute('href', presaleFor());
  });

  test('the strip on the other pages is the same as everywhere', async ({ page }) => {
    desktopOnly();
    await page.goto('/');
    await expect(page.locator('.book-bar a')).toHaveAttribute('href', '/libro');
    await expect(page.locator('.book-bar')).not.toContainText(/\$|USD|compr/i);
  });
});

test.describe('/libro from Argentina after the pre-order closes, until the first run sold out', () => {
  test.use({ extraHTTPHeaders: FROM_ARGENTINA });
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(AFTER_THE_CLOSE);
  });

  test('offers the print on Mercado Libre only at the cover price, and the e-book waitlist, and fits the viewport', async ({ page }) => {
    await page.goto('/libro');
    await expect(page.locator('html')).toHaveAttribute('data-market', 'ar');
    await expect(page.locator('.book-hero .eyebrow')).toHaveText('Libro · ya salió');
    const primary = page.locator('.book-hero-actions .btn-primary');
    await expect(primary).toHaveAttribute('href', '#impreso');
    await expect(primary).toContainText('El libro impreso');
    await expect(primary).toHaveAccessibleName(/envío a todo el país/i);
    await expect(primary).toContainText('$ 35.000');
    await expect(page.locator('#preventa')).toHaveCount(0);
    await expect(page.locator('#impreso-area')).toHaveText('Envío a todo el país');
    await expect(page.locator('#impreso-entrega dt')).toHaveText(['En todo el país']);
    await expect(page.locator('#impreso-entrega dd')).toHaveText([/Por Mercado Libre, con envío a domicilio/]);
    await expect(page.locator('#impreso')).toContainText('$ 35.000');
    // Only Mercado Libre (printMercadoLibreUrl in src/libroContent.ts): the Rosario sale closed when the run sold out.
    const buy = page.locator('#impreso a.btn');
    await expect(buy).toHaveText(['Comprar en Mercado Libre']);
    await expect(buy).toHaveClass(/btn-primary/);
    await expect(buy).toHaveAttribute('href', MERCADO_LIBRE);
    await expect(buy).toHaveAccessibleDescription(/envío a todo el país/i);
    await expect(page.locator('#comprar')).toHaveCount(0);
    await expect(page.locator('#lista a.btn')).toHaveAttribute('href', WAITLIST);
    await expect(page.locator('main')).not.toContainText(/preventa|30\.000|USD|PayPal|solo en rosario/i);

    // The bookstores in Rosario that carry it, each opening the map at its address.
    const stores = page.locator('#librerias');
    await expect(stores.locator('h2')).toHaveText('En librerías de Rosario');
    await expect(stores.locator('.book-store-name')).toHaveText(['Homo Sapiens', 'Buchín Libros', 'Paradoxa Libros', 'Fantasía Libros', 'Librería Municipal']);
    await expect(stores.locator('.book-store-address')).toHaveText(['Sarmiento 829', 'Entre Ríos 735', 'Mendoza 923', 'Mendoza 1127', 'Pte. Roca 731']);
    await expect(stores.locator('a').first()).toHaveAttribute(
      'href',
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('Homo Sapiens, Sarmiento 829, Rosario')}`,
    );
    await stores.scrollIntoViewIfNeeded();
    await expect(stores.locator('img')).toHaveCount(5);
    await expect
      .poll(() => stores.locator('img').evaluateAll((images) => images.every((image) => (image as HTMLImageElement).naturalWidth > 0)))
      .toBe(true);
    // Each logo is drawn inside its tile, whatever its shape.
    expect(
      await stores.locator('.book-store-logo').evaluateAll((tiles) =>
        tiles.every((tile) => {
          const box = tile.getBoundingClientRect();
          const logo = tile.querySelector('img')!.getBoundingClientRect();
          return logo.width > 0 && logo.left >= box.left && logo.right <= box.right && logo.top >= box.top && logo.bottom <= box.bottom;
        }),
      ),
    ).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  });

  test('in English too', async ({ page }) => {
    desktopOnly();
    await page.goto('/en/libro');
    await expect(page.locator('.book-hero .eyebrow')).toHaveText('Book · out now');
    const primary = page.locator('.book-hero-actions .btn-primary');
    await expect(primary).toHaveAttribute('href', '#impreso');
    await expect(primary).toContainText('The printed book');
    await expect(primary).toHaveAccessibleName(/ships across argentina/i);
    await expect(primary).toContainText('ARS 35,000');
    await expect(page.locator('#impreso-entrega dt')).toHaveText(['Across Argentina']);
    await expect(page.locator('#impreso a.btn')).toHaveText(['Buy on Mercado Libre']);
    await expect(page.locator('#impreso a.btn-primary')).toHaveAttribute('href', MERCADO_LIBRE);
    await expect(page.locator('#lista a.btn')).toHaveAttribute('href', WAITLIST);
    await expect(page.locator('main')).not.toContainText(/pre-order|30,000|USD|PayPal|rosario only/i);
    await expect(page.locator('#librerias h2')).toHaveText('In bookstores in Rosario');
    await expect(page.locator('#librerias li')).toHaveCount(5);
  });

  test('switches with the date in Argentina on the day the pre-order closed, keeping the campaign ref', async ({ page }) => {
    desktopOnly();
    await page.clock.setFixedTime(new Date('2026-12-15T02:59:00Z')); // 14 Dec, 23:59 in Argentina
    await page.goto('/libro?ref=muestra-linkedin');
    await expect(page.locator('#preventa a.btn')).toHaveAttribute('href', presaleFor('muestra-linkedin'));
    await expect(page.locator('#impreso')).toHaveCount(0);

    await page.clock.setFixedTime(new Date('2026-12-15T03:00:00Z')); // 15 Dec, 00:00 in Argentina
    await page.reload();
    await expect(page.locator('#impreso a.btn-primary')).toHaveAttribute('href', MERCADO_LIBRE);
    await expect(page.locator('#impreso a.btn')).toHaveCount(1);
    await expect(page.locator('#preventa')).toHaveCount(0);
    // The bookstores wait a day more, until the copies reach them.
    await expect(page.locator('#librerias')).toHaveCount(0);

    await page.clock.setFixedTime(new Date('2026-12-16T03:00:00Z')); // 16 Dec, 00:00 in Argentina
    await page.reload();
    await expect(page.locator('#librerias li')).toHaveCount(5);
  });
});

test.describe('/libro from Argentina once the first run sold out', () => {
  test.use({ extraHTTPHeaders: FROM_ARGENTINA });
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(SOLD_OUT);
  });

  test('says the first run is sold out and the second comes before February, with its waitlist and nothing to buy, and fits the viewport', async ({ page }) => {
    await page.goto('/libro');
    await expect(page.locator('html')).toHaveAttribute('data-market', 'ar');
    await expect(page.locator('.book-hero .eyebrow')).toHaveText('Libro · primera tirada agotada');
    // No print button in the hero: reading the sample comes first, and the e-book waitlist stays where it was.
    const primary = page.locator('.book-hero-actions .btn-primary');
    await expect(primary).toHaveCount(1);
    await expect(primary).toHaveAttribute('href', '/libro/muestra-capitulo-1.pdf');
    await expect(page.locator('.book-hero-actions a[href="#impreso"]')).toHaveCount(0);
    await expect(page.locator('.book-hero-actions a[href="#lista"]')).toHaveCount(0);

    const notice = page.locator('#impreso');
    await expect(notice.locator('.eyebrow')).toHaveText('El libro impreso');
    await expect(notice.locator('h2')).toHaveText('Primera tirada agotada');
    await expect(notice.locator('p')).toHaveText('La segunda tirada llega antes de febrero.');
    // One button, to the second run's waitlist on VT Security (not the e-book's)
    const waitlist = notice.locator('a');
    await expect(waitlist).toHaveCount(1);
    await expect(waitlist).toHaveText('Anotarme en la lista de espera');
    await expect(waitlist).toHaveClass(/btn-primary/);
    await expect(waitlist).toHaveAttribute('href', secondRunFor());
    await expect(waitlist).toHaveAttribute('target', '_blank');
    await expect(waitlist).toHaveAttribute('rel', /noopener/);
    await expect(page.locator('a[href*="mercadolibre"]')).toHaveCount(0);
    await expect(page.locator('#preventa')).toHaveCount(0);
    await expect(page.locator('main')).not.toContainText(/35\.000|Mercado Libre|preventa|USD|PayPal/i);

    // The e-book, as before: the waitlist, not on sale.
    await expect(page.locator('#comprar')).toHaveCount(0);
    await expect(page.locator('#lista a.btn')).toHaveAttribute('href', WAITLIST);
    await expect(page.locator('#librerias li')).toHaveCount(5);
    const text = await page.locator('#impreso').innerText();
    expect(text).not.toMatch(/[!¡—–]/);
    // On a phone the button fills the card, as the other cards' buttons do
    if (onAPhone()) expect(await widthOf(page, '#impreso a.btn')).toBeCloseTo(await widthOf(page, '#lista a.btn'), 0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  });

  test('in English too', async ({ page }) => {
    desktopOnly();
    await page.goto('/en/libro');
    await expect(page.locator('.book-hero .eyebrow')).toHaveText('Book · first print run sold out');
    await expect(page.locator('.book-hero-actions a[href="#impreso"]')).toHaveCount(0);
    await expect(page.locator('#impreso .eyebrow')).toHaveText('The printed book');
    await expect(page.locator('#impreso h2')).toHaveText('First print run sold out');
    await expect(page.locator('#impreso p')).toHaveText('The second run arrives before February.');
    await expect(page.locator('#impreso a')).toHaveText(['Join the waitlist']);
    await expect(page.locator('#impreso a')).toHaveAttribute('href', secondRunFor());
    await expect(page.locator('a[href*="mercadolibre"]')).toHaveCount(0);
    await expect(page.locator('#lista a.btn')).toHaveAttribute('href', WAITLIST);
  });

  test('switches with the date in Argentina on the day the run sold out, keeping the campaign ref', async ({ page }) => {
    desktopOnly();
    await page.clock.setFixedTime(new Date('2026-12-19T02:59:00Z')); // 18 Dec, 23:59 in Argentina
    await page.goto('/libro?ref=muestra-linkedin');
    await expect(page.locator('#impreso a.btn-primary')).toHaveAttribute('href', MERCADO_LIBRE);
    await expect(page.locator('#impreso h2')).toHaveText('El libro impreso');

    await page.clock.setFixedTime(new Date('2026-12-19T03:00:00Z')); // 19 Dec, 00:00 in Argentina
    await page.reload();
    await expect(page.locator('#impreso h2')).toHaveText('Primera tirada agotada');
    await expect(page.locator('#impreso a')).toHaveAttribute('href', secondRunFor('muestra-linkedin'));
    await expect(page.locator('#lista a.btn')).toHaveAttribute('href', waitlistFor('muestra-linkedin'));
  });
});

test.describe('/libro outside Argentina, the print', () => {
  // The first run sold out in Argentina; Amazon prints each copy, so nothing changes here.
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(SOLD_OUT);
  });

  test('offers the paperback on Amazon.com after the e-book, and fits the viewport', async ({ page }) => {
    await page.goto('/libro');
    await expect(page.locator('html')).toHaveAttribute('data-market', 'intl');
    await expect(page.locator('.book-hero .eyebrow')).toHaveText('Libro · ya salió');
    // One primary button in the hero, the e-book's, and the print next to it.
    await expect(page.locator('.book-hero-actions .btn-primary')).toHaveAttribute('href', '#comprar');
    const hero = page.locator('.book-hero-actions a[href="#impreso"]');
    await expect(hero).toContainText('El libro impreso');
    await expect(hero).toContainText('USD 24,99');
    await expect(page.locator('#comprar .book-buy-price')).toHaveText(['USD 5,61']);
    await expect(page.locator('#comprar + #impreso')).toHaveCount(1);
    await expect(page.locator('#impreso h2')).toHaveText('El libro impreso');
    await expect(page.locator('#impreso .book-buy-price')).toHaveText('USD 24,99');
    await expect(page.locator('#impreso-area')).toHaveText('En Amazon.com');
    await expect(page.locator('#impreso-entrega dd')).toHaveText([/Antes de pagar ves si llega a tu dirección y cuánto cuesta/]);
    const buy = page.locator('#impreso a.btn');
    await expect(buy).toHaveText(['Comprar en Amazon.com']);
    await expect(buy).toHaveAttribute('href', AMAZON);
    await expect(buy).toHaveAttribute('target', '_blank');
    await expect(buy).toHaveAttribute('rel', /noopener/);
    await expect(page.locator('main')).not.toContainText(/agotada|Mercado Libre/);
    if (onAPhone()) expect(await widthOf(page, '#impreso a.btn')).toBeCloseTo(await widthOf(page, '#comprar a.btn'), 0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  });

  test('in English too', async ({ page }) => {
    desktopOnly();
    await page.goto('/en/libro');
    await expect(page.locator('#impreso h2')).toHaveText('The printed book');
    await expect(page.locator('#impreso .book-buy-price')).toHaveText('USD 24.99');
    await expect(page.locator('#impreso a.btn')).toHaveText(['Buy on Amazon.com']);
    await expect(page.locator('#impreso a.btn')).toHaveAttribute('href', AMAZON);
  });

  test('visitors from Argentina are not sent to Amazon', async ({ browser }) => {
    desktopOnly();
    const context = await browser.newContext({ extraHTTPHeaders: FROM_ARGENTINA });
    const page = await context.newPage();
    for (const time of [BEFORE_THE_CLOSE, AFTER_THE_CLOSE, SOLD_OUT]) {
      await page.clock.setFixedTime(time);
      await page.goto('/libro');
      await expect(page.locator('html')).toHaveAttribute('data-market', 'ar');
      await expect(page.locator('a[href*="amazon."]')).toHaveCount(0);
      await expect(page.locator('main')).not.toContainText('Amazon');
    }
    await context.close();
  });
});
