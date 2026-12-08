// Renders the hero's still pictures, src/hero/assets/poster-<es|en>-<light|dark>.webp: the 3D
// scene at rest, which the page shows until three.js has drawn its first frame, and keeps where
// WebGL is missing or drawn in software (src/hero/gl.ts). Run it after changing the terminal or
// its copy, against `npm run dev` or `npm run preview`:
//
//   node scripts/render-hero-posters.mjs [base URL, default http://127.0.0.1:5173]
//
// It needs a real GPU: with a software renderer the page keeps the old poster and the script
// stops. Look at the four files afterwards: the screen should show the menu and an empty prompt,
// nothing typed and no date, so the picture does not age. Each is cut to the objects and the
// margins the scene keeps round them (scene.ts, framing()), so it lands where the live scene draws
// them in a box of any shape (hero.css shows it with `contain`, against the side by the text). Pillow encodes the WebP, as for the talk cards (scripts/generate-talk-og.py): at the same size
// it keeps more detail than Chromium's encoder.
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ENCODE = `import sys
from PIL import Image
Image.open(sys.argv[1]).save(sys.argv[2], 'WEBP', quality=78, method=6, alpha_quality=80)`;

const base = (process.argv[2] ?? 'http://127.0.0.1:5173').replace(/\/$/, '');
const outDir = fileURLToPath(new URL('../src/hero/assets/', import.meta.url));
const work = await mkdtemp(join(tmpdir(), 'hero-posters-'));
const browser = await chromium.launch({
  channel: 'chromium', // the full browser: the headless shell draws WebGL in software
  headless: true,
  args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=vulkan', '--enable-features=Vulkan'],
});

try {
  for (const lang of ['es', 'en']) {
    for (const theme of ['light', 'dark']) {
      // the box at this width is the one most visitors see; 2x keeps it sharp on dense screens
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
      await context.addInitScript((t) => {
        try {
          localStorage.setItem('vt-theme', t);
        } catch {
          /* the page falls back to white */
        }
      }, theme);
      const page = await context.newPage();
      await page.goto(`${base}/${lang === 'en' ? 'en/' : ''}`, { waitUntil: 'load' });
      await page.waitForSelector('.stage3d.is-ready', { timeout: 20000 }).catch(() => {
        throw new Error('the 3D scene never drew (no GPU here?): nothing written');
      });
      await page.mouse.move(5, 895); // outside the hero: no tilt toward the pointer, no tip
      await page.waitForTimeout(1500); // the canvas has faded in
      await page.addStyleTag({
        content: `html, body { background: transparent !important; }
          body * { visibility: hidden !important; }
          .stage3d, .stage3d canvas { visibility: visible !important; }
          .stage3d::before, .tip3d { display: none !important; }`,
      });
      await page.waitForTimeout(300);
      const clip = await page.evaluate(() => {
        const { left, top, right, bottom, margin: m } = window.__vtHero.framing();
        const w = (right - left) / ((m.x1 - m.x0) / 2);
        const h = (bottom - top) / ((m.y1 - m.y0) / 2);
        return { x: left - (w * (1 + m.x0)) / 2, y: top - (h * (1 - m.y1)) / 2, width: w, height: h };
      });
      const png = join(work, `poster-${lang}-${theme}.png`);
      await writeFile(png, await page.screenshot({ clip, omitBackground: true }));
      const file = `${outDir}poster-${lang}-${theme}.webp`;
      execFileSync('python3', ['-c', ENCODE, png, file], { stdio: 'inherit' });
      console.log(file);
      await context.close();
    }
  }
} finally {
  await browser.close();
  await rm(work, { recursive: true, force: true });
}
