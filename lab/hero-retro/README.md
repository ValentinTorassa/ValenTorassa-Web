# Retro hero lab

Eight versions of the home hero's text column, each closer to the terminal screen of the 3D computer next to it. They are CSS over the built site, so every version runs on the real page with the real computer. The site's build never includes this folder: Vite ships only the HTML entries and `public/`.

| `?hero=` | Version | What changes |
|---|---|---|
| `actual` | Current | Nothing, to compare |
| `fixed` | Fixed | The name in the CRT's own font (bold), the screen's `_` cursor, the tagline as its reverse-video title bar, square buttons |
| `session` | Session | A shell session: `valen@vt:~$ whoami`, the name as its output, `[ … ]` links, a blinking prompt |
| `dialog` | Dialog | A text-mode dialog box: double border, the title on the frame, `< buttons >` |
| `keys` | Keys | The computer's hardware: cream F1–F3 keycaps, a metal model plate, the ON LINE lamp |
| `scan` | Scanlines | Today's type drawn in raster lines; phosphor strips for the tagline and "Nuevo" |
| `matrix` | Dot matrix | The name in dots on fan-fold paper with tractor holes |
| `label` | Label | The floppy label's three stripes and its italic |
| `screen` | Screen | The column on a second green phosphor tube in the same cream case |

Valen chose **Fixed** on 09/12/2026, and it shipped: its rules are in `src/home.css` without the scope and its font is `public/fonts/vt-fixed-bold.woff2`. So `actual` is now Fixed, and the other versions apply on top of it. The cursor stays in CSS, with an empty alternative text (`content: '_' / ''`): the home's `<h1>` must stay plain text (`tests/e2e/indexability.spec.ts`).

## Run it

```sh
npm run build
python3 lab/hero-retro/tools/labserve.py 8794 dist lab/hero-retro
```

Then open `http://127.0.0.1:8794/_lab/` for the board, or a version directly, such as `http://127.0.0.1:8794/?hero=fixed`. On a version, ← → or the bar at the bottom switch versions; `&shot` hides the bar. The server adds `hero-retro.css` and `switch.js` to every page of `dist`, sends nothing cacheable and listens only on 127.0.0.1.

The board's screenshots are not in git. With the server running, `node lab/hero-retro/tools/capture.mjs [id …]` writes them to `shots/` and prints, for each version, where the hero ends in a 1347×646 window, the name's font and any page error.

## Fonts

`fonts/` holds the screen's font as web fonts: `vt-fixed.woff` (what the CRT draws, `src/hero/ttyFont.ts`), `vt-fixed-bold.woff` (the same font's bold, X11 8x13B) and `vt-matrix.woff` (the same glyphs as round dots). Their pixels are taller than wide, 3:4, as on the screen. Both X11 fonts are public domain. `tools/bitmap-font.py` makes them again.

To ship a version, move its rules from `hero-retro.css` into `src/home.css` without the `html[data-hero=…]` scope, the font it uses into `public/fonts/` (as woff2), and the prompts and cursors from CSS `content` into `aria-hidden` spans, so screen readers don't read them as part of the name.
