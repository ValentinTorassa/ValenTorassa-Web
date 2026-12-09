// Draws the page icon's PNGs from public/icon.svg, which browsers that take an SVG icon use as is.
// The SVG is the blog's (Pluma, src/tenants/vt/icon.svg): the VT Security penguin on its tile, with a
// dark tile when the browser is dark. Copy it again from there if the blog's changes.
//   public/icon.png              512×512, the tile with its round corners: the fallback, and the
//                                icon of the slides and the static pages, which link it
//   public/apple-touch-icon.png  180×180, the tile to the edges (iOS fills transparency with black
//                                and rounds the corners itself)
// Run it after changing the SVG: node scripts/generate-icons.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const publicDir = fileURLToPath(new URL('../public/', import.meta.url));
const svg = `data:image/svg+xml;base64,${readFileSync(`${publicDir}icon.svg`).toString('base64')}`;
const icons = [
  { file: 'icon.png', size: 512, art: 512, background: 'transparent' },
  { file: 'apple-touch-icon.png', size: 180, art: 180, background: '#f5f5f2' },
];

const browser = await chromium.launch(
  process.env.PLAYWRIGHT_CHROME_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROME_PATH } : {},
);
try {
  for (const { file, size, art, background } of icons) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(
      `<body style="margin:0;width:${size}px;height:${size}px;display:grid;place-items:center;background:${background}">` +
        `<img src="${svg}" width="${art}" height="${art}"></body>`,
    );
    await page.waitForFunction(() => document.images[0].complete);
    await page.screenshot({ path: `${publicDir}${file}`, omitBackground: background === 'transparent' });
    await page.close();
    console.log(`wrote public/${file}`);
  }
} finally {
  await browser.close();
}
