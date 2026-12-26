// Draws the book's share card (scripts/libro-og/card.html, 1200×630) into public/:
//   node scripts/generate-libro-og.mjs
// It loads Google Fonts, so it needs the network. PLAYWRIGHT_CHROME_PATH picks the browser, as in
// playwright.config.ts. Taken at 2x and scaled down with Pillow, like generate-site-og.mjs, so the
// text and the drawing's lines stay sharp. vtsecurity.com.ar/libro uses the same file: copy it to
// Pluma's src/tenants/vt/assets/libro/og.jpg. A new design gets a new file name (src/socialImages.ts).
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ENCODE = `import sys
from PIL import Image
Image.open(sys.argv[1]).convert('RGB').resize((1200, 630), Image.LANCZOS).save(sys.argv[2], 'JPEG', quality=90, optimize=True)`;

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'public', 'og-libro-2026-12.jpg');
const work = await mkdtemp(path.join(tmpdir(), 'libro-og-'));

const browser = await chromium.launch(
  process.env.PLAYWRIGHT_CHROME_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROME_PATH } : {},
);
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 });
  await page.goto(`file://${path.join(root, 'scripts', 'libro-og', 'card.html')}`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const png = path.join(work, 'shot.png');
  await page.screenshot({ path: png });
  execFileSync('python3', ['-c', ENCODE, png, out]);
  console.log(`wrote ${path.relative(root, out)}`);
} finally {
  await browser.close();
  await rm(work, { recursive: true, force: true });
}
