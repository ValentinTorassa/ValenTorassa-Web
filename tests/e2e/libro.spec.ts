import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

/**
 * /libro is the page for the book (src/LibroPage.tsx). Its purchase section
 * links to vtsecurity.com.ar/libro#comprar, where the payment links live (in
 * Pluma's Vercel env, never in this repo); nothing here takes a payment.
 */
const PURCHASE = 'https://vtsecurity.com.ar/libro?ref=web-libro#comprar';
const purchaseFor = (ref: string) => `https://vtsecurity.com.ar/libro?ref=${ref}#comprar`;
const desktopOnly = () => test.skip(test.info().project.name !== 'desktop', 'viewport independent; run once');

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
    await expect(page.locator('.book-hero-actions a[href="#comprar"]')).toContainText('Comprar el e-book');
    await expect(page.locator('.book-hero-actions a[href="#comprar"]')).toContainText('$ 8.500');
    await expect(page.locator('.book-hero-actions a[href="/libro/muestra-capitulo-1.pdf"]')).toHaveText('Leer el capítulo gratis');
    await expect(page.locator('#comprar .book-buy-price')).toHaveText(['$ 8.500', 'USD 5,61']);
    await expect(page.locator('#comprar .book-buy-provider')).toHaveText(['Mercado Pago', 'PayPal']);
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
    for (const file of ['dist/libro.html', 'dist/en/libro.html', 'dist/index.html']) {
      const html = readFileSync(path.join(process.cwd(), file), 'utf8');
      expect(html, file).not.toMatch(/news\.valentorassa\.com|subscription\/form/);
      expect(html, file).not.toMatch(/mpago\.l[ai]|mercadopago\.com|paypal\.(me|com)/);
    }
  });

  test('a strip above the header on every page but /libro leads to the purchase', async ({ page }) => {
    desktopOnly();
    for (const [url, href, cta] of [
      ['/', '/libro#comprar', 'Comprá el e-book · $ 8.500'],
      ['/eventos', '/libro#comprar', 'Comprá el e-book · $ 8.500'],
      ['/en/', '/en/libro#comprar', 'Get the e-book · USD 5.61'],
    ]) {
      await page.goto(url);
      const bar = page.locator('.book-bar a');
      await expect(bar, url).toHaveAttribute('href', href);
      await expect(bar.locator('.book-bar-cta'), url).toHaveText(cta);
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
    await expect(page.locator('#comprar .book-buy-price')).toHaveText(['$ 8.500', 'USD 5.61']);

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
    const html = readFileSync(path.join(root, 'dist/libro.html'), 'utf8');
    const url = 'https://valentorassa.com/libro';
    expect(html).toContain('<title>No podés defender lo que no entendés · Valentín Torassa</title>');
    expect(html).toContain(`<link rel="canonical" href="${url}"`);
    expect(html).toContain(`<meta property="og:url" content="${url}"`);
    expect(html).toContain('<meta property="og:image" content="https://valentorassa.com/og-libro.png"');
    expect(html).toContain('<meta name="robots" content="index, follow"');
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
