/**
 * The terminal's screen: a little shell drawn on a canvas that the CRT shows, the way a video
 * terminal draws it. Every character is a cell of the X11 fixed 8×13 bitmap font (ttyFont.ts),
 * its pixels taller than wide; the title bar and the option under the pointer are in reverse
 * video; answers print a few characters at a time, as if down a serial line. It lists the site's
 * menu in two columns (1…0, like the keyboard's number row), answers a handful of commands and
 * says what it opens. It can also show a picture read from the floppy: one bit a font pixel,
 * drawn down the screen the way it arrives, until a key or a click brings the menu back.
 * The canvas only says how bright each pixel is: the CRT's shader (terminal.ts) turns that into
 * green phosphor, scan lines and glow. Nothing here knows three.js: terminal.ts feeds it keys and
 * clicks and acts on what it returns.
 */
import type { HeroCopy } from './heroContent';
import { GLYPH_H, GLYPH_W, glyph } from './ttyFont';

export type TtyAction = { kind: 'open'; index: number } | { kind: 'blur' } | { kind: 'eject'; raw: string };
export type TtyHit = { kind: 'item'; index: number } | { kind: 'screen' };
type Ink = 'bright' | 'dim' | 'reverse';
type Line = { text: string; echo: boolean };

export const SCREEN = { w: 1024, h: 768 };
/** How fast an answer prints, in characters a second: a 4800-baud line, roughly. */
const CPS = 420;
const DIM = 0.5;
const SLOTS_X = 32;

/** Characters the font (ISO 8859-1) lacks, drawn the same way: 13 rows of 8 pixels; and a tilde
 * at mid height (the font's sits so high the prompt's `~` reads as a quote). */
const EXTRA: Record<string, number[]> = {
  '~': [0, 0, 0, 0, 0, 0x32, 0x4c, 0, 0, 0, 0, 0, 0],
  '…': [0, 0, 0, 0, 0, 0, 0, 0, 0, 0x92, 0x92, 0, 0],
  '’': [0, 0, 0x18, 0x08, 0x10, 0, 0, 0, 0, 0, 0, 0, 0],
  '—': [0, 0, 0, 0, 0, 0, 0xff, 0, 0, 0, 0, 0, 0],
};

export function createTty(copy: HeroCopy, { compact, touch, instant }: { compact: boolean; touch: boolean; instant: boolean }) {
  const { tty, menu } = copy;
  const canvas = document.createElement('canvas');
  canvas.width = SCREEN.w;
  canvas.height = SCREEN.h;
  const g = canvas.getContext('2d')!;
  g.imageSmoothingEnabled = false;

  // 37 columns by 13 rows, three of them for answers; 29 by 9 on a phone, with bigger letters, where
  // an answer takes the menu's place until the next tap or key. A font pixel is 3×4 texels (4×6 on a
  // phone).
  const COLS = compact ? 29 : 37;
  const ROWS = compact ? 9 : 13;
  const OUT_ROWS = 3;
  const PX = compact ? 4 : 3;
  const PY = compact ? 6 : 4;
  const CW = GLYPH_W * PX;
  const CH = GLYPH_H * PY;
  const MX = Math.round((SCREEN.w - COLS * CW) / 2);
  const MY = Math.round((SCREEN.h - ROWS * CH) / 2);
  // the menu's two columns, in characters
  const cellW = compact ? 13 : 16;
  const cells = [1, compact ? 15 : 20];
  const PROMPT_ROW = compact ? 8 : 11;
  const MAX_INPUT = COLS - tty.prompt.length - 4;

  const state = { input: '', out: [] as Line[], printedAt: 0, hover: -1, sel: -1, focused: false, cursorOn: true };
  /** On a phone: the command the answer is for, and whether that answer is up in place of the menu. */
  let asked = '';
  let page = false;
  const PAGE_ROWS = 5;
  /** A picture on the screen in place of the menu: its bitmap (a pixel a font pixel), its lines, when it came. */
  let picture: { bits: HTMLCanvasElement; lines: string[]; status: string; at: number; until: number } | null = null;
  const PICTURE_ROWS = compact ? 7 : 10;
  /** How long a picture takes to come down the screen, and how long it stays (milliseconds). */
  const DRAWING = 900;
  const STAYS = 9000;
  const showing = (now = performance.now()) => picture !== null && now < picture.until;
  const label = (i: number) => {
    const name = menu[i].label.toUpperCase();
    return compact ? `${menu[i].key} ${name}` : `[${menu[i].key}] ${name}`;
  };
  const cellOf = (i: number) => ({ row: 2 + (i % 5), col: cells[i < 5 ? 0 : 1] });

  // ── the font: white on black and black on white, a glyph to a slot, made the first time it shows ──
  const sheets = { bright: document.createElement('canvas'), reverse: document.createElement('canvas') };
  for (const sheet of Object.values(sheets)) {
    sheet.width = SLOTS_X * GLYPH_W;
    sheet.height = 8 * GLYPH_H;
  }
  const slots = new Map<string, number>();
  /** Where a character's glyph sits; every character the font lacks shares the `?`. */
  function slot(char: string) {
    const code = char.charCodeAt(0);
    const ch = EXTRA[char] || (code >= 0x20 && code < 0x7f) || (code >= 0xa0 && code <= 0xff) ? char : '?';
    let s = slots.get(ch);
    if (s !== undefined) return s;
    s = slots.size;
    slots.set(ch, s);
    const rows = EXTRA[ch] ?? glyph(ch);
    for (const [ink, sheet] of Object.entries(sheets)) {
      const sg = sheet.getContext('2d')!;
      const img = sg.createImageData(GLYPH_W, GLYPH_H);
      for (let y = 0; y < GLYPH_H; y++) {
        for (let x = 0; x < GLYPH_W; x++) {
          const on = ((rows[y] >> (7 - x)) & 1) === 1;
          const v = on !== (ink === 'reverse') ? 255 : 0;
          const i = (y * GLYPH_W + x) * 4;
          img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
          img.data[i + 3] = 255;
        }
      }
      sg.putImageData(img, (s % SLOTS_X) * GLYPH_W, Math.floor(s / SLOTS_X) * GLYPH_H);
    }
    return s;
  }

  function put(ch: string, col: number, row: number, ink: Ink) {
    if (col < 0 || col >= COLS) return;
    const s = slot(ch);
    g.globalAlpha = ink === 'dim' ? DIM : 1;
    g.drawImage(
      ink === 'reverse' ? sheets.reverse : sheets.bright,
      (s % SLOTS_X) * GLYPH_W, Math.floor(s / SLOTS_X) * GLYPH_H, GLYPH_W, GLYPH_H,
      MX + col * CW, MY + row * CH, CW, CH,
    );
    g.globalAlpha = 1;
  }
  const text = (s: string, col: number, row: number, ink: Ink = 'bright') => [...s].forEach((ch, i) => put(ch, col + i, row, ink));
  /** A line one font pixel thick across the middle of a row. */
  function rule(row: number) {
    g.globalAlpha = 0.55;
    g.fillStyle = '#fff';
    g.fillRect(MX + CW, MY + row * CH + 6 * PY, CW * (COLS - 2), PY);
    g.globalAlpha = 1;
  }

  /** How many characters of the answer have printed by `now`. */
  const printed = (now: number) => (instant ? Infinity : Math.floor(((now - state.printedAt) / 1000) * CPS));
  const toPrint = () => (page ? pageLines() : state.out.slice(-OUT_ROWS)).reduce((n, line) => n + (line.echo ? 0 : [...line.text].length), 0);

  /** The answer as a phone shows it in place of the menu: wrapped, under its command when both fit. */
  function pageLines(): Line[] {
    const answer = state.out.filter((line) => !line.echo).flatMap((line) => wrap(line.text, COLS - 2).map((t) => ({ text: t, echo: false })));
    const lines = asked && answer.length < PAGE_ROWS ? [{ text: fit(`$ ${asked}`, COLS - 2), echo: true }, ...answer] : answer;
    return lines.slice(0, PAGE_ROWS);
  }

  /**
   * The picture as the screen can show it: one bit a font pixel, the lines lit and the paper dark,
   * `PICTURE_ROWS` rows of text tall (a font pixel is taller than wide, so it is narrower in them).
   */
  function bitmap(image: HTMLImageElement) {
    const h = PICTURE_ROWS * GLYPH_H;
    const w = Math.round(((h * PY) / PX) * (image.width / image.height));
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const pg = cv.getContext('2d', { willReadFrequently: true })!;
    pg.drawImage(image, 0, 0, w, h);
    const d = pg.getImageData(0, 0, w, h);
    for (let i = 0; i < d.data.length; i += 4) {
      const on = d.data[i] + d.data[i + 1] + d.data[i + 2] < 765 * 0.72;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = on ? 255 : 0;
      d.data[i + 3] = 255;
    }
    pg.putImageData(d, 0, 0);
    return cv;
  }

  function drawPicture(now: number) {
    if (!picture) return;
    const { bits, lines, status } = picture;
    // it comes down the screen as it is read
    const rows = instant ? bits.height : Math.min(bits.height, Math.ceil(bits.height * ((now - picture.at) / DRAWING)));
    if (rows > 0) g.drawImage(bits, 0, 0, bits.width, rows, MX + CW, MY + CH, bits.width * PX, rows * PY);
    const col = 1 + Math.ceil((bits.width * PX) / CW) + 1;
    lines.forEach((line, i) => text(fit(line, COLS - col - 1), col, 3 + i, i === 0 ? 'reverse' : i === 1 ? 'dim' : 'bright'));
    text(tty.prompt, 1, PROMPT_ROW, 'dim');
    if (!compact) text(fit(status, COLS - 1), 1, PROMPT_ROW + 1, 'dim');
  }

  function draw(now = performance.now()) {
    g.globalAlpha = 1;
    g.fillStyle = '#000';
    g.fillRect(0, 0, SCREEN.w, SCREEN.h);

    // the title bar, in reverse video
    const right = `${tty.tty} `;
    text(` ${tty.host}`.padEnd(COLS - right.length) + right, 0, 0, 'reverse');
    if (showing(now)) {
      drawPicture(now);
      return;
    }
    picture = null;

    if (page) {
      // on a phone the answer sits where the menu was, printing; the command it answers is dimmer
      let budget = printed(now);
      pageLines().forEach((line, i) => {
        if (line.echo) {
          text(line.text, 1, 2 + i, 'dim');
          return;
        }
        const chars = [...line.text];
        text(chars.slice(0, Math.max(0, budget)).join(''), 1, 2 + i);
        budget -= chars.length;
      });
    }
    for (let i = 0; i < menu.length && !page; i++) {
      const { row, col } = cellOf(i);
      const s = label(i);
      if (i === state.hover || i === state.sel) {
        text(` ${s}`.padEnd(cellW + 1), col - 1, row, 'reverse');
      } else {
        const k = compact ? 1 : 3;
        text(s.slice(0, k), col, row, 'dim');
        text(s.slice(k), col + k, row);
      }
    }
    rule(7);

    if (!compact) {
      // the answer sits right above the prompt, printing; the command it answers is dimmer
      const lines = state.out.slice(-OUT_ROWS);
      let budget = printed(now);
      lines.forEach((line, i) => {
        const row = 8 + i + (OUT_ROWS - lines.length);
        if (line.echo) {
          text(fit(line.text, COLS - 1), 1, row, 'dim');
          return;
        }
        const chars = [...fit(line.text, COLS - 1)];
        text(chars.slice(0, Math.max(0, budget)).join(''), 1, row);
        budget -= chars.length;
      });
    }

    // the prompt, what is being typed and the cursor: a block while it has the keyboard
    const shown = state.input.slice(-MAX_INPUT);
    text(tty.prompt, 1, PROMPT_ROW, 'dim');
    const at = tty.prompt.length + 2;
    text(shown, at, PROMPT_ROW);
    if (state.focused) {
      if (state.cursorOn) put(' ', at + shown.length, PROMPT_ROW, 'reverse');
    } else {
      put('_', at + shown.length, PROMPT_ROW, 'bright');
      // a phone has no line for the hint: it waits after the prompt
      if (compact && touch && !shown) text(fit(tty.tapToType, COLS - at - 2), at + 2, PROMPT_ROW, 'dim');
    }
    if (!compact) text(fit(state.focused ? tty.typing : touch ? tty.idleTouch : tty.idle, COLS - 1), 1, PROMPT_ROW + 1, 'dim');
  }

  /** What is under a point of the screen, in its texture coordinates (v up). */
  function hit(u: number, v: number): TtyHit {
    if (showing() || page) return { kind: 'screen' };
    const col = (u * SCREEN.w - MX) / CW;
    const row = Math.floor(((1 - v) * SCREEN.h - MY) / CH);
    if (row >= 2 && row <= 6) {
      for (const [k, c] of cells.entries()) {
        if (col >= c - 1 && col <= c + cellW) return { kind: 'item', index: row - 2 + k * 5 };
      }
    }
    return { kind: 'screen' };
  }

  /** Where a menu item sits, in texture coordinates (v up), for tips and tests. */
  function itemUv(i: number) {
    const { row, col } = cellOf(i);
    return { u: (MX + (col + cellW / 2 - 0.5) * CW) / SCREEN.w, v: 1 - (MY + (row + 0.5) * CH) / SCREEN.h };
  }

  /** Shows an answer, after the command it answers when there is room for both. */
  function say(lines: string[], raw?: string) {
    const answer = lines.map((t) => ({ text: t, echo: false }));
    state.out = raw && lines.length < OUT_ROWS ? [{ text: `$ ${raw}`, echo: true }, ...answer] : answer;
    state.printedAt = performance.now();
    asked = raw ?? '';
    page = compact;
  }

  function open(i: number, raw?: string): TtyAction {
    const verb = menu[i].href.startsWith('http') ? 'open' : 'cd';
    say([tty.opening(menu[i].label)], raw ?? `${verb} ${menu[i].label}`);
    // a phone keeps the menu up, the option lit, while the page goes there
    page = false;
    state.sel = i;
    return { kind: 'open', index: i };
  }

  /** Runs a command line; returns what the page should do about it, if anything. */
  function run(raw: string): TtyAction | null {
    const line = raw.trim();
    const cmd = line.toLowerCase();
    if (!cmd) return state.sel >= 0 ? open(state.sel) : null;
    const words = cmd.split(/\s+/);
    const arg = ['cd', 'open', 'cat', 'less', 'xdg-open'].includes(words[0]) && words[1] ? words.slice(1).join(' ') : cmd;
    const byKey = menu.findIndex((item) => item.key === arg);
    if (byKey >= 0) return open(byKey, line);
    const byName = tty.aliases[arg.replace(/[/@]$/, '')];
    if (byName !== undefined) return open(byName, line);
    switch (words[0]) {
      case 'ayuda': case 'help': case '?': case 'man':
        say(compact ? tty.phone.help : tty.help, line);
        return null;
      case 'ls': case 'dir':
        // like ls -F: the site's parts are folders, the other sites are links
        say(columns(menu.map((item) => `${item.label.replace(' ', '-')}${item.href.startsWith('http') ? '@' : '/'}`), COLS - (compact ? 2 : 1)).slice(0, compact ? PAGE_ROWS - 1 : OUT_ROWS), line);
        return null;
      case 'whoami': case 'id':
        say(compact ? tty.phone.whoami : tty.whoami, line);
        return null;
      case 'proxima': case 'próxima': case 'next':
        say(compact ? tty.phone.next : tty.next, line);
        return null;
      case 'date': case 'hora': case 'time':
        say([tty.date()], line);
        return null;
      case 'clear': case 'cls':
        state.out = [];
        page = false;
        return null;
      case 'eject': case 'expulsar':
        // the drive is terminal.ts's: it moves the disk and says what happened
        return { kind: 'eject', raw: line };
      case 'exit': case 'logout': case 'salir': case 'quit':
        say([tty.bye], line);
        return { kind: 'blur' };
      case 'sudo': case 'su':
        say(tty.sudo, line);
        return null;
      case 'rm':
        say([tty.nice], line);
        return null;
      case 'hola': case 'hello': case 'hi':
        say([tty.hello], line);
        return null;
      case 'echo':
        say([line.slice(5) || ' '], line);
        return null;
      default:
        say([tty.notFound(words[0])], line);
        return null;
    }
  }

  /** A key while the terminal has the keyboard: 'handled' when the page should not get it. */
  function key(e: KeyboardEvent): { handled: boolean; action: TtyAction | null } {
    if (e.ctrlKey || e.metaKey || e.altKey) return { handled: false, action: null };
    // a key while a picture or a phone's answer is up brings the menu back, and then does what it does
    picture = null;
    page = false;
    switch (e.key) {
      case 'Escape':
        return { handled: true, action: { kind: 'blur' } };
      case 'Enter': {
        const action = run(state.input);
        state.input = '';
        return { handled: true, action };
      }
      case 'Backspace':
        state.input = state.input.slice(0, -1);
        return { handled: true, action: null };
      case 'ArrowUp': case 'ArrowDown': case 'ArrowLeft': case 'ArrowRight': {
        const s = state.sel < 0 ? 0 : state.sel;
        const row = s % 5;
        const colIdx = s < 5 ? 0 : 1;
        if (state.sel < 0) state.sel = 0;
        else if (e.key === 'ArrowUp') state.sel = colIdx * 5 + ((row + 4) % 5);
        else if (e.key === 'ArrowDown') state.sel = colIdx * 5 + ((row + 1) % 5);
        else state.sel = (1 - colIdx) * 5 + row;
        return { handled: true, action: null };
      }
      default: {
        if (e.key.length !== 1) return { handled: false, action: null };
        if (state.input.length < 40) state.input += e.key;
        // a lone number shows which option Enter will open
        const n = menu.findIndex((item) => item.key === state.input);
        if (n >= 0) state.sel = n;
        return { handled: true, action: null };
      }
    }
  }

  return {
    canvas,
    state,
    draw,
    hit,
    itemUv,
    run,
    key,
    open,
    say,
    /** Shows a picture in place of the menu, with a few lines beside it and a status line under it. */
    show(image: HTMLImageElement, lines: string[], status: string) {
      const now = performance.now();
      picture = { bits: bitmap(image), lines, status, at: now, until: now + STAYS };
    },
    /** Takes the picture, or a phone's answer, down, if one is up. */
    hide() {
      const up = showing() || page;
      picture = null;
      page = false;
      return up;
    },
    /**
     * The line a phone's keyboard has typed so far (its field holds the line, so the keyboard's own
     * backspace and corrections work): the prompt shows it, and the menu comes back for it.
     */
    setInput(value: string) {
      picture = null;
      page = false;
      state.input = [...value].filter((ch) => ch >= ' ').slice(0, 40).join('');
      const n = menu.findIndex((item) => item.key === state.input);
      if (n >= 0) state.sel = n;
    },
    /** Enter on a phone's keyboard: runs the line. */
    enter() {
      const action = run(state.input);
      state.input = '';
      return action;
    },
    /** True while a picture is on the screen. */
    showing,
    /** True while an answer is still printing, or a picture still coming down: draw again next frame. */
    printing: (now = performance.now()) => printed(now) < toPrint() || (!instant && picture !== null && now - picture.at < DRAWING),
    /** True when a picture has just stayed its time: draw the menu again. */
    expired: (now = performance.now()) => picture !== null && now >= picture.until,
    /** Where the raster's rows of font pixels fall, for the shader's scan lines (v down). */
    raster: { top: MY / SCREEN.h, line: PY / SCREEN.h },
  };
}

export type Tty = ReturnType<typeof createTty>;

/** The text, cut with an ellipsis past `cols` characters. */
function fit(s: string, cols: number) {
  const chars = [...s];
  return chars.length > cols ? `${chars.slice(0, Math.max(1, cols - 1)).join('')}…` : s;
}

/** Names laid out in lines of at most `cols` characters, two spaces apart. */
function columns(names: string[], cols: number) {
  const lines: string[] = [];
  let line = '';
  for (const name of names) {
    if (line && `${line}  ${name}`.length > cols) {
      lines.push(line);
      line = name;
    } else {
      line = line ? `${line}  ${name}` : name;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** The text in lines of at most `cols` characters, broken between words (a word too long is cut). */
function wrap(s: string, cols: number) {
  const lines: string[] = [];
  let line = '';
  for (const word of s.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if ([...next].length <= cols) line = next;
    else {
      if (line) lines.push(line);
      line = fit(word, cols);
    }
  }
  lines.push(line);
  // the break does what a separator did: none starts or ends a line
  return lines.map((l) => l.replace(/^· /, '').replace(/ ·$/, '')).filter(Boolean);
}
