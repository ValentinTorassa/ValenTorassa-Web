// Pingüino en el espacio: escena pixel art determinística y en loop.
//
// Todo se dibuja en un buffer "fino": un pixel del pingüino es un pixel fino y la grilla de
// puntos del fondo va cada 6, como en la referencia.
// Para mostrarlo se agranda cada pixel fino a un número entero de pixeles de pantalla.
// La misma función dibuja el navegador y los videos: render(t) depende solo de t.

import { SPRITE } from './sprite.js';

export const LOOP = 24; // segundos; todos los ciclos dividen este número
export const FPS = 12; // cuadros por segundo de la animación
const G = 6; // separación de la grilla de puntos, en pixeles finos

// ABGR para Uint32Array (little endian)
const hex = (h) => {
  const n = parseInt(h.slice(1), 16);
  return ((255 << 24) | ((n & 255) << 16) | (((n >> 8) & 255) << 8) | ((n >> 16) & 255)) >>> 0;
};

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- paletas

// tone: si está, el pingüino se pinta en esos tonos (de oscuro a claro) según el brillo de cada
// color suyo; si no, va con sus colores. ink: el color de su negro donde el fondo es oscuro,
// para que no desaparezca.
export const PALETTES = {
  noche: {
    heart: '#ef8f9f',
    label: 'Noche',
    ink: '#3a3f49',
    note: 'La de la referencia: negro cálido, puntos grises y el pingüino a color.',
    bg: '#141413',
    dots: ['#1f1f1d', '#353532', '#65645f', '#8f8d86', '#e2dfd5'],
    sparkle: ['#f6dc9c', '#a88e50'],
  },
  tinta: {
    heart: '#e6e5e1',
    label: 'Tinta',
    ink: '#4a4b50',
    note: 'Sin color: grises y el negro del blog, como el ícono en modo oscuro.',
    bg: '#191a1c',
    dots: ['#202124', '#36373b', '#5d5e63', '#8a8b90', '#e6e5e1'],
    tone: ['#111214', '#202124', '#2c2d31', '#3a3b40', '#55565b', '#6a6b70', '#8b8a85', '#acaba6', '#cfcec9', '#ecebe7', '#ffffff'],
    sparkle: ['#e6e5e1', '#6f7075'],
  },
  papel: {
    heart: '#e46f82',
    label: 'Papel',
    note: 'Fondo blanco, como tu web y el blog en modo claro.',
    bg: '#f3f3ef',
    dots: ['#e5e5df', '#d0d0c9', '#a9a9a1', '#7f7f78', '#3a3a36'],
    sparkle: ['#e0a040', '#b8862e'],
  },
  fosforo: {
    heart: '#d8ffde',
    label: 'Fósforo',
    ink: '#1f5a30',
    note: 'Verde de terminal, como la pantalla de la computadora de tu web.',
    bg: '#050906',
    dots: ['#0c1a10', '#143020', '#1f5a30', '#3a9c52', '#c4ffcf'],
    tone: ['#03110a', '#0d2c15', '#143f1f', '#1b5228', '#2f8443', '#3f9b54', '#4fb867', '#6cc57e', '#9ae7a8', '#c9ffd2', '#e9ffec'],
    sparkle: ['#d8ffde', '#3a9c52'],
    scanlines: 0.16,
  },
  ambar: {
    heart: '#fff3d6',
    label: 'Ámbar',
    ink: '#6e4b18',
    note: 'Monitor ámbar: el mismo dibujo en tonos de fósforo naranja.',
    bg: '#0b0804',
    dots: ['#1c1408', '#33230d', '#6e4b18', '#b47a2c', '#ffe4b0'],
    tone: ['#120b03', '#33220a', '#47300d', '#5e3e12', '#93652a', '#a2702f', '#b9843b', '#d9a253', '#ffcf86', '#ffe6b8', '#fff6e6'],
    sparkle: ['#fff3d6', '#b47a2c'],
    scanlines: 0.16,
  },
  vt: {
    heart: '#f0a08f',
    label: 'VT',
    ink: '#1e4a44',
    note: 'Con los colores del libro: verde petróleo de fondo y el pingüino a color.',
    bg: '#071614',
    dots: ['#0d2421', '#16362f', '#2c6158', '#4f9c8f', '#d4f5ee'],
    sparkle: ['#86dccf', '#2c6158'],
  },
};

// ---------------------------------------------------------------- sprite

// El pingüino es pixel art de verdad: lo dibujó un modelo de imágenes y tools/pixelate.mjs lo
// pasó a su grilla real. Las aletas arriba salen de cuadros que editó el mismo modelo; los ojos
// cerrados, contentos y corridos los arma tools/build-sprite.mjs. Todo eso vive en sprite.js.
const ABC = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const decode = (rows) => rows.map((r) => Int8Array.from(r, (c) => (c === '.' ? -1 : c === '_' ? -2 : ABC.indexOf(c))));
const S = SPRITE.scale || 1; // pixeles finos por pixel del sprite
const SW = SPRITE.w;
const SH = SPRITE.h;
const [PX, PY] = SPRITE.pivot; // el punto que se ubica en la escena
const BASE = new Int8Array(SW * SH);
decode(SPRITE.rows).forEach((row, j) => BASE.set(row, j * SW));
const PATCHES = Object.fromEntries(Object.entries(SPRITE.patches).map(([k, p]) => [k, { x: p.x, y: p.y, rows: decode(p.rows) }]));
const frame = new Int8Array(SW * SH); // el cuadro que se arma en cada llamada
// caja y alto del pingüino en pixeles finos, alrededor del pivote
export const SPRITE_BOX = { x0: -PX * S, x1: (SW - PX) * S - 1, y0: -PY * S, y1: (SH - PY) * S - 1 };
export const SPRITE_SIZE = SH * S; // casco y patas incluidos
const LOOKS = SPRITE.looks || [[2, -2], [2, -1]];

// Pose del pingüino en el instante t. Todos los ciclos dividen LOOP.
export function poseAt(t) {
  t = ((t % LOOP) + LOOP) % LOOP;
  const wave = (period, phase = 0) => Math.sin(2 * Math.PI * (t / period + phase));
  const within = (a, b) => t >= a && t < b;
  const sweep = (t % 8) - 6.0;
  const sp = t % 4;
  const p = {
    // flota y se mece de a pixeles del sprite (render los multiplica por S)
    bob: S > 1 ? Math.round(1.3 * wave(6)) : Math.round(3 * wave(6)),
    sway: S > 1 ? Math.round(0.7 * wave(12, 0.15)) : Math.round(1.6 * wave(12, 0.15)),
    arms: null, // 'wave' saluda con una aleta · 'cheer' las dos arriba
    eyes: 'open', // 'blink' · 'happy'
    look: null, // [dx, dy] de las pupilas
    heart: within(14.8, 16.6) ? (t - 14.8) / 1.8 : -1,
    shine: sweep >= 0 && sweep < 0.5 ? sweep / 0.5 : -1,
    sparkle: sp < 2.6 ? 0 : sp < 2.8 ? 1 : sp < 3.0 ? 2 : sp < 3.3 ? 3 : sp < 3.5 ? 2 : sp < 3.7 ? 1 : 0,
  };
  // saluda: la aleta sube y baja tres veces (la primera, apenas aparece en pantalla)
  for (const s of [1.0, 17.6]) {
    const u = t - s;
    if (u >= 0 && u < 1.6 && u % 0.55 < 0.38) p.arms = 'wave';
  }
  if ([4.2, 8.6, 8.95, 10.9, 20.3].some((b) => within(b, b + 2 / FPS))) p.eyes = 'blink';
  // sigue la estrella fugaz con la mirada y después festeja
  if (within(12.6, 13.5)) p.look = LOOKS[0];
  else if (within(13.5, 14.6)) p.look = LOOKS[1];
  if (within(14.6, 15.9)) {
    p.eyes = 'happy';
    p.arms = Math.floor(t / 0.2) % 2 === 0 ? 'cheer' : null;
  }
  return p;
}

// Dibuja el pingüino con su pivote en el pixel fino (px, py).
export function drawPenguin(buf, W, H, px, py, pose, pal) {
  const col = pal._c;
  frame.set(BASE);
  const paste = (name) => {
    const p = PATCHES[name];
    if (!p) return;
    p.rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) if (row[i] !== -1) frame[(p.y + j) * SW + p.x + i] = row[i] === -2 ? -1 : row[i];
    });
  };
  if (pose.arms) paste(pose.arms);
  if (pose.eyes !== 'open') paste(pose.eyes);
  else if (pose.look) paste(`look${pose.look[0]},${pose.look[1]}`);

  const put = (x, y, c) => {
    if (x >= 0 && y >= 0 && x < W && y < H) buf[y * W + x] = c;
  };
  // (px, py) es el pivote en pixeles finos; cada pixel del sprite es un bloque de S×S
  const ox = px - PX * S;
  const oy = py - PY * S;
  const block = (i, j, c) => {
    for (let dy = 0; dy < S; dy++) for (let dx = 0; dx < S; dx++) put(ox + i * S + dx, oy + j * S + dy, c);
  };
  for (let j = 0; j < SH; j++) {
    for (let i = 0; i < SW; i++) {
      const v = frame[j * SW + i];
      if (v >= 0) block(i, j, col.sprite[v]);
    }
  }

  // un reflejo que cruza el vidrio del casco de a ratos, solo donde hay vidrio
  const hc = SPRITE.helmet;
  if (pose.shine >= 0) {
    const a0 = -2.3 + pose.shine * 1.5;
    const radii = S > 1 ? [hc.r * 0.78] : [hc.r - 6, hc.r - 7];
    for (let a = a0; a < a0 + 0.28; a += 0.02) {
      for (const r of radii) {
        const i = Math.round(hc.cx + Math.cos(a) * r - 0.5);
        const j = Math.round(hc.cy + Math.sin(a) * r - 0.5);
        if (i >= 0 && j >= 0 && i < SW && j < SH && frame[j * SW + i] < 0) block(i, j, col.glint);
      }
    }
  }

  // destello junto al casco y corazón después de la estrella fugaz, en los mismos pixeles
  const [s1, s2] = col.sparkle;
  const si = Math.round(hc.cx + Math.cos(-0.72) * (hc.r + 6 / S));
  const sj = Math.round(hc.cy + Math.sin(-0.72) * (hc.r + 6 / S));
  const plus = (r, c) => {
    for (let d = -r; d <= r; d++) {
      block(si + d, sj, c);
      block(si, sj + d, c);
    }
  };
  if (S > 1) {
    if (pose.sparkle === 1) plus(0, s2);
    if (pose.sparkle === 2) plus(1, s2);
    if (pose.sparkle === 3) {
      plus(1, s2);
      block(si, sj, s1);
    }
  } else {
    if (pose.sparkle === 1) plus(0, s2);
    if (pose.sparkle === 2) {
      plus(1, s2);
      block(si, sj, s1);
    }
    if (pose.sparkle === 3) {
      plus(2, s2);
      plus(1, s1);
    }
  }
  if (pose.heart >= 0) {
    const u = pose.heart;
    const c = u < 0.6 ? col.heart : u < 0.8 ? col.dots[3] : col.dots[2];
    const HEART = S > 1 ? ['X.X', 'XXX', '.X.'] : ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
    const rise = S > 1 ? 3 : 10;
    const hi = Math.round(hc.cx + hc.r * 0.55) + Math.round(u * (S > 1 ? 1 : 4));
    const hj = Math.round(hc.cy - hc.r) - HEART.length - (S > 1 ? 1 : 2) - Math.round(u * rise);
    HEART.forEach((row, dy) => [...row].forEach((ch, dx) => ch === 'X' && block(hi + dx, hj + dy, c)));
  }
}

// ---------------------------------------------------------------- cielo

export function preparePalette(pal) {
  if (typeof pal === 'string') pal = PALETTES[pal];
  pal._c = compileColors(pal);
  return pal;
}

function compileColors(pal) {
  const c = { bg: hex(pal.bg), dots: pal.dots.map(hex), sparkle: pal.sparkle.map(hex), heart: hex(pal.heart) };
  const lum = (h) => {
    const n = parseInt(h.slice(1), 16);
    return (0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) / 255;
  };
  const tone = (h) => (pal.tone ? pal.tone[Math.round(lum(h) * (pal.tone.length - 1))] : h);
  const darkest = SPRITE.palette.reduce((a, b) => (lum(b) < lum(a) ? b : a));
  c.sprite = SPRITE.palette.map((h) => hex(h === darkest && pal.ink ? pal.ink : tone(h)));
  c.glint = hex(tone('#ffffff'));
  return c;
}

function layout(cols, rows, kind) {
  if (kind === 'band') {
    // franja ancha y baja, al pie de una página: la luna a la izquierda, el planeta asomando
    // abajo a la derecha y los puntos que aparecen de a poco desde arriba
    const narrow = cols < rows * 2.2;
    return {
      moon: { x: cols * (narrow ? 0.14 : 0.12), y: rows * (narrow ? 0.34 : 0.42), r: rows * (narrow ? 0.17 : 0.22) },
      planet: { x: cols * (narrow ? 0.92 : 0.86), y: rows * 1.04, r: rows * (narrow ? 0.34 : 0.42), a: 1.9, b: 0.4, tilt: 0.22 },
      mini: { x: cols * (narrow ? 0.86 : 0.95), y: rows * 0.26, r: Math.max(2, rows * 0.05) },
      penguin: { x: 0.5, y: 0.56 },
      meteor: [[0.94, 0.1], [0.66, 0.5]],
      fade: 0.34,
    };
  }
  const land = cols >= rows;
  const m = Math.min(cols, rows);
  return land
    ? {
        moon: { x: cols * 0.16, y: rows * 0.3, r: m * 0.12 },
        planet: { x: cols * 0.8, y: rows * 1.0, r: m * 0.2, a: 1.9, b: 0.4, tilt: 0.22 },
        mini: { x: cols * 0.9, y: rows * 0.18, r: Math.max(2, m * 0.03) },
        penguin: { x: 0.5, y: 0.5 },
        meteor: [[0.95, 0.06], [0.6, 0.32]],
      }
    : {
        moon: { x: cols * 0.24, y: rows * 0.17, r: m * 0.15 },
        planet: { x: cols * 0.72, y: rows * 0.98, r: m * 0.3, a: 1.8, b: 0.4, tilt: 0.22 },
        mini: { x: cols * 0.84, y: rows * 0.34, r: Math.max(2, m * 0.04) },
        penguin: { x: 0.5, y: 0.47 },
        meteor: [[0.95, 0.06], [0.6, 0.32]],
      };
}

export function createScene(opts = {}) {
  const W = opts.width | 0;
  const H = opts.height | 0;
  const pal = typeof opts.palette === 'object' ? opts.palette : PALETTES[opts.palette || 'noche'];
  const colors = compileColors(pal);
  pal._c = colors;
  const rand = mulberry(opts.seed ?? 1210);
  const cols = Math.floor((W - 2) / G) + 1;
  const rows = Math.floor((H - 2) / G) + 1;
  const gox = Math.floor((W - 2 - (cols - 1) * G) / 2);
  const goy = Math.floor((H - 2 - (rows - 1) * G) / 2);
  const L = layout(cols, rows, opts.layout);

  // pivote del pingüino en pixeles finos
  const pcx = Math.round(W * L.penguin.x);
  const pcy = Math.round(H * L.penguin.y);
  const penguinCell = {
    x: (pcx - gox) / G,
    y: (pcy - goy) / G,
    rx: (SPRITE_BOX.x1 - SPRITE_BOX.x0) / 2 / G,
    ry: (SPRITE_BOX.y1 - SPRITE_BOX.y0) / 2 / G,
  };

  const base = new Uint8Array(cols * rows);
  const idx = (x, y) => y * cols + x;
  const nearPenguin = (x, y) => ((x - penguinCell.x) / penguinCell.rx) ** 2 + ((y - penguinCell.y) / penguinCell.ry) ** 2 < 1;

  // luna en cuarto creciente: un círculo menos otro corrido a la derecha
  const { moon } = L;
  const m2 = { x: moon.x + moon.r * 0.42, y: moon.y - moon.r * 0.1, r: moon.r * 0.9 };
  const inMoonBox = (x, y) => (x - moon.x) ** 2 + (y - moon.y) ** 2 < (moon.r + 1.5) ** 2;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const d1 = Math.hypot(x - moon.x, y - moon.y);
      if (d1 > moon.r) continue;
      const d2 = Math.hypot(x - m2.x, y - m2.y);
      if (d2 < m2.r) {
        if (rand() < 0.05) base[idx(x, y)] = 1; // la parte oscura apenas se insinúa
        continue;
      }
      const depth = Math.min(moon.r - d1, d2 - m2.r);
      base[idx(x, y)] = depth > 1.5 ? 3 : 2;
    }
  }

  // planeta chico arriba a la derecha
  const { mini } = L;
  for (let y = Math.floor(mini.y - mini.r - 1); y <= mini.y + mini.r + 1; y++) {
    for (let x = Math.floor(mini.x - mini.r - 1); x <= mini.x + mini.r + 1; x++) {
      if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
      const nx = (x - mini.x) / mini.r;
      const ny = (y - mini.y) / mini.r;
      const r2 = nx * nx + ny * ny;
      if (r2 > 1) continue;
      const lit = -0.6 * nx - 0.5 * ny + 0.62 * Math.sqrt(1 - r2);
      base[idx(x, y)] = lit > 0.55 ? 3 : lit > 0.1 ? 2 : 1;
    }
  }

  // el planeta grande se dibuja en cada cuadro porque gira
  const { planet } = L;
  const pr = planet.r;
  const ca = Math.cos(planet.tilt);
  const sa = Math.sin(planet.tilt);
  const planetCells = [];
  const ringCells = [];
  const ext = pr * planet.a + 1;
  for (let y = Math.floor(planet.y - ext); y <= planet.y + ext; y++) {
    for (let x = Math.floor(planet.x - ext); x <= planet.x + ext; x++) {
      if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
      const dx = x - planet.x;
      const dy = y - planet.y;
      const nx = dx / pr;
      const ny = dy / pr;
      const r2 = nx * nx + ny * ny;
      // anillo en su propio marco
      const u = (dx * ca + dy * sa) / pr;
      const v = (-dx * sa + dy * ca) / pr;
      const q = Math.hypot(u / planet.a, v / planet.b);
      const onRing = (q > 0.9 && q < 1.0) || (q > 0.74 && q < 0.83);
      if (onRing && !(r2 < 1 && v < 0)) {
        const lit = u < 0 ? 4 : 3;
        ringCells.push([idx(x, y), q > 0.9 ? lit : 2]);
        continue;
      }
      if (r2 <= 1) planetCells.push([idx(x, y), nx, ny, Math.sqrt(1 - r2)]);
    }
  }

  // estrellas sueltas y grupitos, lejos de todo lo demás
  const blocked = (x, y) => {
    if (nearPenguin(x, y) || inMoonBox(x, y)) return true;
    if (Math.hypot(x - mini.x, y - mini.y) < mini.r + 1.5) return true;
    const dx = x - planet.x;
    const dy = y - planet.y;
    if (Math.hypot(dx, dy) < pr + 1.5) return true;
    const u = (dx * ca + dy * sa) / pr;
    const v = (-dx * sa + dy * ca) / pr;
    return Math.hypot(u / planet.a, v / planet.b) < 1.12;
  };
  const twinkles = [];
  const pick = () => {
    const r = rand();
    return r < 0.4 ? 1 : r < 0.84 ? 2 : r < 0.96 ? 3 : 4;
  };
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (blocked(x, y) || rand() > 0.03) continue;
      const lv = pick();
      base[idx(x, y)] = lv;
      if (rand() < 0.3) {
        const k = [1, 2, 3, 4, 6][Math.floor(rand() * 5)];
        twinkles.push({ i: idx(x, y), period: LOOP / k, phase: rand(), len: 0.6 + rand() * 0.9, boost: rand() < 0.25 ? 2 : 1 });
      }
    }
  }
  const nClusters = Math.round((cols * rows) / 650);
  for (let n = 0; n < nClusters; n++) {
    let x = Math.floor(rand() * cols);
    let y = Math.floor(rand() * rows);
    const dir = [[1, 0], [0, 1], [1, 1], [1, -1]][Math.floor(rand() * 4)];
    const len = 2 + Math.floor(rand() * 5);
    for (let k = 0; k < len; k++) {
      if (x >= 0 && y >= 0 && x < cols && y < rows && !blocked(x, y) && rand() > 0.2) base[idx(x, y)] = Math.max(base[idx(x, y)], rand() < 0.7 ? 1 : 2);
      x += dir[0];
      y += dir[1];
      if (rand() < 0.3) x += dir[1];
    }
  }
  // unas pocas estrellas grandes que titilan con cruz
  const bigStars = [];
  for (let n = 0, tries = 0; n < Math.max(3, Math.round((cols * rows) / 3500)) && tries < 500; tries++) {
    const x = 2 + Math.floor(rand() * (cols - 4));
    const y = 2 + Math.floor(rand() * (rows - 4));
    if (blocked(x, y)) continue;
    base[idx(x, y)] = 3;
    bigStars.push({ i: idx(x, y), period: LOOP / [2, 3, 4][n % 3], phase: rand() });
    n++;
  }

  // estrella fugaz por la grilla: arriba a la derecha hacia el centro
  const meteor = (() => {
    const a = [Math.round(cols * L.meteor[0][0]), Math.round(rows * L.meteor[0][1])];
    const b = [Math.round(cols * L.meteor[1][0]), Math.round(rows * L.meteor[1][1])];
    const path = [];
    let [x0, y0] = a;
    const [x1, y1] = b;
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      path.push([x0, y0]);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
    return { t0: 13.0, dur: 1.1, path };
  })();

  const levels = new Uint8Array(cols * rows);
  const lift = new Uint8Array(cols * rows); // 1 = estrella con cruz encendida
  const C = colors;
  const dots = C.dots;

  function dot(buf, x, y, lv, cross) {
    const p = (xx, yy, c) => {
      if (xx >= 0 && yy >= 0 && xx < W && yy < H) buf[yy * W + xx] = c;
    };
    if (lv === 1) p(x, y, dots[1]);
    else if (lv === 2) p(x, y, dots[2]);
    else if (lv === 3) {
      p(x, y, dots[2]);
      p(x + 1, y, dots[2]);
      p(x, y + 1, dots[2]);
      p(x + 1, y + 1, dots[2]);
    } else if (lv >= 4) {
      const core = lv >= 5 ? dots[4] : dots[3];
      p(x, y, core);
      p(x + 1, y, core);
      p(x, y + 1, core);
      p(x + 1, y + 1, core);
      const halo = lv >= 5 ? dots[2] : dots[1];
      for (const [a, b] of [[-1, 0], [-1, 1], [2, 0], [2, 1], [0, -1], [1, -1], [0, 2], [1, 2]]) p(x + a, y + b, halo);
      if (cross) {
        for (const [a, b] of [[-2, 0], [-2, 1], [3, 0], [3, 1], [0, -2], [1, -2], [0, 3], [1, 3]]) p(x + a, y + b, dots[2]);
        for (const [a, b] of [[-3, 0], [-3, 1], [4, 0], [4, 1], [0, -3], [1, -3], [0, 4], [1, 4]]) p(x + a, y + b, dots[1]);
      }
    }
  }

  function render(t, out) {
    t = ((t % LOOP) + LOOP) % LOOP;
    const buf = out instanceof Uint32Array ? out : new Uint32Array(out.buffer, out.byteOffset, W * H);
    buf.fill(C.bg);
    levels.set(base);
    lift.fill(0);

    for (const s of twinkles) {
      const ph = (t / s.period + s.phase) % 1;
      const w = s.len / s.period;
      if (ph < w) {
        const u = ph / w;
        const b = s.boost === 2 && u > 0.33 && u < 0.67 ? 2 : 1;
        levels[s.i] = Math.min(4, levels[s.i] + b);
      }
    }
    for (const s of bigStars) {
      const ph = (t / s.period + s.phase) % 1;
      if (ph < 0.1) {
        const u = ph / 0.1;
        levels[s.i] = u < 0.2 || u > 0.8 ? 4 : 5;
        if (u >= 0.35 && u <= 0.65) lift[s.i] = 1;
      }
    }

    // planeta: bandas y una mancha que dan una vuelta por loop (la textura se repite 3 veces)
    const lx = -0.62;
    const ly = -0.5;
    const lz = 0.6;
    const spin = ((2 * Math.PI) / 3) * (t / LOOP);
    for (const [i, nx, ny, nz] of planetCells) {
      const lam = Math.max(0, nx * lx + ny * ly + nz * lz);
      const lon = Math.atan2(nx, nz) + spin;
      const lat = Math.asin(Math.max(-1, Math.min(1, ny)));
      const band = 0.5 + 0.5 * Math.cos(lat * 9 + 0.8);
      const spot = Math.max(0, Math.cos(3 * (lon - 0.4))) ** 8 * Math.exp(-(((lat - 0.25) / 0.16) ** 2));
      const v = lam * (0.62 + 0.28 * band + 0.6 * spot);
      levels[i] = v > 0.78 ? 3 : v > 0.36 ? 2 : v > 0.06 || nz < 0.45 ? 1 : 0;
    }
    for (const [i, lv] of ringCells) levels[i] = lv;

    // estrella fugaz
    const mu = (t - meteor.t0) / meteor.dur;
    if (mu >= 0 && mu < 1.25) {
      const n = meteor.path.length;
      const head = Math.min(n - 1, Math.floor(Math.min(mu, 1) * (n - 1)));
      const fade = mu > 1 ? Math.floor((mu - 1) * 4 * 8) : 0;
      const trail = [5, 4, 3, 3, 2, 2, 1, 1];
      for (let k = 0; k < trail.length; k++) {
        const j = head - k;
        if (j < 0) break;
        let lv = trail[k] - (mu > 1 ? Math.min(trail[k], 1 + fade) : 0);
        if (mu > 1 && k === 0) lv = 0;
        if (lv <= 0) continue;
        const [x, y] = meteor.path[j];
        if (x >= 0 && y >= 0 && x < cols && y < rows) levels[idx(x, y)] = Math.max(levels[idx(x, y)], lv);
      }
    }

    for (let y = 0; y < rows; y++) {
      // en la franja, los puntos se apagan hacia el borde de arriba
      const cap = L.fade ? Math.min(5, Math.floor((y / (rows * L.fade)) * 5)) : 5;
      for (let x = 0; x < cols; x++) {
        const lv = Math.min(cap, levels[idx(x, y)]);
        if (lv) dot(buf, gox + x * G, goy + y * G, lv, lift[idx(x, y)]);
      }
    }

    const pose = poseAt(t);
    drawPenguin(buf, W, H, pcx + pose.sway * S, pcy + pose.bob * S, pose, pal);

    return buf;
  }

  return { width: W, height: H, loop: LOOP, fps: FPS, palette: pal, render, cols, rows };
}

// Elige el tamaño del buffer fino para una pantalla: cuántos pixeles de pantalla mide
// cada pixel fino (entero) para que el pingüino ocupe cerca de `size` de la altura.
export function fitScreen(screenW, screenH, size = 0.3) {
  const spriteFine = SPRITE_SIZE;
  const target = Math.min(screenW, screenH) * size;
  const scale = Math.max(1, Math.round(target / spriteFine + 0.1)); // empate hacia arriba: en pantallas chicas se pierde
  return { scale, width: Math.ceil(screenW / scale), height: Math.ceil(screenH / scale) };
}
