// Draws the share cards (1200×630) of the home, /charlas and /eventos into public/, in Spanish and
// in English. The home's is the page itself as it first opens, in the white theme: the hero with the
// 3D computer, so it needs a real GPU and the site running (`npm run preview` or `npm run dev`).
// /charlas and /eventos are drawn from scripts/site-og/card.html, which loads IBM Plex from Google
// Fonts, so it needs the network.
//
//   node scripts/generate-site-og.mjs [base URL, default http://127.0.0.1:4173]
//
// A new design gets new file names (src/socialImages.ts), so networks that cache the old picture
// by its URL fetch the new one. Each file is taken at 2x and scaled down with Pillow, which keeps
// the text and the computer's edges sharper than a 1x capture, and stays well under 300 KB, the
// size WhatsApp still shows.
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ENCODE = `import sys
from PIL import Image
Image.open(sys.argv[1]).convert('RGB').resize((1200, 630), Image.LANCZOS).save(sys.argv[2], 'JPEG', quality=88, optimize=True)`;

const base = (process.argv[2] ?? 'http://127.0.0.1:4173').replace(/\/$/, '');
const publicDir = fileURLToPath(new URL('../public/', import.meta.url));
const card = fileURLToPath(new URL('./site-og/card.html', import.meta.url));
const work = await mkdtemp(join(tmpdir(), 'site-og-'));
const browser = await chromium.launch({
  channel: 'chromium', // the full browser: the headless shell draws WebGL in software
  headless: true,
  args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=vulkan', '--enable-features=Vulkan'],
});

async function shoot(url, file, prepare) {
  const context = await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('vt-theme', 'light');
    } catch {
      /* the card pages have no theme */
    }
  });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'networkidle' });
  await prepare?.(page);
  await page.evaluate(() => document.fonts.ready);
  const png = join(work, 'shot.png');
  await page.screenshot({ path: png });
  await context.close();
  execFileSync('python3', ['-c', ENCODE, png, join(publicDir, file)]);
  console.log(`wrote public/${file}`);
}

try {
  for (const lang of ['es', 'en']) {
    const suffix = lang === 'en' ? '-en' : '';
    await shoot(`${base}/${lang === 'en' ? 'en/' : ''}`, `og-valentin-torassa-2026-12${suffix}.jpg`, async (page) => {
      await page.waitForSelector('.stage3d.is-ready', { timeout: 20000 }).catch(() => {
        throw new Error('the 3D scene never drew (no GPU here?): nothing written');
      });
      // the screen's first frames fade in; wait until it rests on the menu
      await page.waitForTimeout(2500);
    });
    for (const name of ['charlas', 'eventos']) {
      await shoot(`file://${card}?page=${name}&lang=${lang}`, `og-${name}-2026-12${suffix}.jpg`, (page) =>
        page.waitForFunction(() => [...document.images].every((img) => img.complete && img.naturalWidth > 0)),
      );
    }
  }
} finally {
  await browser.close();
  await rm(work, { recursive: true, force: true });
}
