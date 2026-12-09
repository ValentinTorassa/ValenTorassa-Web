// Screenshots of every version for the lab board (shots/, not in git): a 1347×646 window (Valen's laptop),
// light and dark, and the whole hero on a phone. Also checks that the hero still fits the first screen and
// that nothing overflows. Needs the lab server on :8794 (see README.md).   node tools/capture.mjs [id …]
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = 'http://127.0.0.1:8794';
const OUT = new URL('../shots/', import.meta.url).pathname;
const ALL = ['actual', 'fixed', 'session', 'dialog', 'keys', 'scan', 'matrix', 'label', 'screen'];
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ALL;
fs.mkdirSync(OUT, { recursive: true });

// WebGL on the GPU: Vulkan on Linux (the default headless shell leaves the 3D stage on its poster); macOS uses Metal by itself
const gpu = process.platform === 'linux' ? ['--use-angle=vulkan', '--enable-features=Vulkan'] : [];
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', ...gpu] });
const modes = [
  { key: 'desk-light', viewport: { width: 1347, height: 646 }, dpr: 1.5, theme: 'light' },
  { key: 'desk-dark', viewport: { width: 1347, height: 646 }, dpr: 1.5, theme: 'dark' },
  { key: 'phone-light', viewport: { width: 390, height: 1300 }, dpr: 2, theme: 'light', mobile: true },
];
const report = {};
for (const id of ids) {
  for (const m of modes) {
    const ctx = await browser.newContext({ viewport: m.viewport, deviceScaleFactor: m.dpr, isMobile: !!m.mobile, hasTouch: !!m.mobile, locale: 'es-AR' });
    await ctx.addInitScript((t) => { try { localStorage.setItem('vt-theme', t); } catch {} }, m.theme);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.goto(`${BASE}/?hero=${id}&shot`, { waitUntil: 'load' });
    await page.waitForSelector('.stage3d.is-ready', { timeout: 20000 }).catch(() => errors.push('stage not ready'));
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(2400);
    const info = await page.evaluate(() => {
      const r = (sel) => { const el = document.querySelector(sel); if (!el) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), right: Math.round(b.right) }; };
      const name = document.querySelector('.hero-name');
      const copy = document.querySelector('.hero-copy');
      const over = [...document.querySelectorAll('.hero-copy *')].filter((el) => el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'visible').length;
      return {
        copy: r('.hero-copy'), hero: r('.hero'), name: r('.hero-name'), socials: r('.hero-socials'),
        nameFont: getComputedStyle(name).fontSize + ' ' + getComputedStyle(name).fontFamily.split(',')[0],
        nameLines: Math.round(name.getBoundingClientRect().height / parseFloat(getComputedStyle(name).lineHeight || '1')),
        fixed: document.fonts.check('20px "VT Fixed"'), matrix: document.fonts.check('20px "VT Matrix"'),
        pageWidth: document.documentElement.scrollWidth, over, copyOverflowX: copy.scrollWidth > copy.clientWidth + 1,
      };
    });
    const file = `${OUT}${id}-${m.key}.jpg`;
    if (m.mobile) await page.locator('.hero').screenshot({ path: file, type: 'jpeg', quality: 88 });
    else await page.screenshot({ path: file, type: 'jpeg', quality: 88 });
    report[`${id}/${m.key}`] = { ...info, errors };
    await ctx.close();
  }
  console.log(id, JSON.stringify(report[`${id}/desk-light`]), '| phone copy', JSON.stringify(report[`${id}/phone-light`].copy), 'pageW', report[`${id}/phone-light`].pageWidth, 'errors', [...report[`${id}/desk-light`].errors, ...report[`${id}/desk-dark`].errors, ...report[`${id}/phone-light`].errors].join(' | ') || 'none');
}
fs.writeFileSync(`${OUT}report.json`, JSON.stringify(report, null, 1));
await browser.close();
