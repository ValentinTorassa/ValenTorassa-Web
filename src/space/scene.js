// Pingüino en el espacio: escena pixel art determinística y en loop.
//
// Todo se dibuja en un buffer "fino": un pixel del pingüino es un pixel fino y la grilla de
// puntos del fondo va cada 6, como en la referencia.
// Para mostrarlo se agranda cada pixel fino a un número entero de pixeles de pantalla.
// La misma función dibuja el navegador y los videos: render(t) depende solo de t.

export const LOOP = 24; // segundos; todos los ciclos dividen este número
export const FPS = 12; // cuadros por segundo de la animación
const S = 1; // pixeles finos por pixel del sprite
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

export const PALETTES = {
  noche: {
    heart: '#ef8f9f',
    label: 'Noche',
    note: 'La de la referencia: negro cálido, puntos grises y el pingüino a color.',
    bg: '#141413',
    dots: ['#1f1f1d', '#353532', '#65645f', '#8f8d86', '#e2dfd5'],
    p: { dark: ['#5a6274', '#2e333d', '#21252c', '#17191e'], light: ['#f6f3ea', '#dcd7ca', '#bbb5a6', '#99937f'], rim: '#6c7487', rimBack: '#3b4250', W: '#ffffff', w: '#cfcabe', E: '#0e0f12', Bh: '#fbd889', B: '#f2b552', b: '#cf8434', F: '#f2b552', f: '#c27a2e', P: '#d9848c' },
    helmet: { ring: '#dddbd2', shade: '#8a8880', glint: '#ffffff', collarLight: '#eeece4', collar: '#c9c7bf', collarShade: '#8f8d85', glass: '#181817' },
    sparkle: ['#f6dc9c', '#a88e50'],
  },
  tinta: {
    heart: '#e6e5e1',
    label: 'Tinta',
    note: 'Sin color: grises y el negro del blog, como el ícono en modo oscuro.',
    bg: '#191a1c',
    dots: ['#202124', '#36373b', '#5d5e63', '#8a8b90', '#e6e5e1'],
    p: { dark: ['#6a6b70', '#3a3b40', '#2c2d31', '#202124'], light: ['#ecebe7', '#cfcec9', '#acaba6', '#8b8a85'], rim: '#77787d', rimBack: '#47484d', W: '#ffffff', w: '#c4c3be', E: '#111214', Bh: '#f0efea', B: '#c9c8c3', b: '#8e8d88', F: '#c9c8c3', f: '#8e8d88', P: null },
    helmet: { ring: '#e6e5e1', shade: '#7c7d82', glint: '#ffffff', collarLight: '#f0efeb', collar: '#cfcec9', collarShade: '#7c7d82', glass: '#1d1e21' },
    sparkle: ['#e6e5e1', '#6f7075'],
  },
  papel: {
    heart: '#e46f82',
    label: 'Papel',
    note: 'Fondo blanco, como tu web y el blog en modo claro.',
    bg: '#f3f3ef',
    dots: ['#e5e5df', '#d0d0c9', '#a9a9a1', '#7f7f78', '#3a3a36'],
    outline: '#1d1e20',
    p: { dark: ['#5a6274', '#2e333d', '#21252c', '#17191e'], light: ['#ffffff', '#e6e3da', '#c9c5ba', '#a9a497'], rim: '#4a5263', rimBack: '#2e333d', W: '#ffffff', w: '#d6d3ca', E: '#0e0f12', Bh: '#fbd889', B: '#f2b552', b: '#cf8434', F: '#f2b552', f: '#c27a2e', P: '#e88f98' },
    helmet: { ring: '#4a4c52', shade: '#9a9ba0', glint: '#ffffff', collarLight: '#7a7c83', collar: '#5b5d63', collarShade: '#3f4146', glass: '#e9e9e3' },
    sparkle: ['#e0a040', '#b8862e'],
  },
  fosforo: {
    heart: '#d8ffde',
    label: 'Fósforo',
    note: 'Verde de terminal, como la pantalla de la computadora de tu web.',
    bg: '#050906',
    dots: ['#0c1a10', '#143020', '#1f5a30', '#3a9c52', '#c4ffcf'],
    p: { dark: ['#3f9b54', '#1b5228', '#143f1f', '#0d2c15'], light: ['#c9ffd2', '#9ae7a8', '#6cc57e', '#4a9e5c'], rim: '#4fb867', rimBack: '#235f31', W: '#e9ffec', w: '#9ae7a8', E: '#03110a', Bh: '#f4fff0', B: '#d4f7c8', b: '#8fdc9c', F: '#d4f7c8', f: '#8fdc9c', P: null },
    helmet: { ring: '#9df0ab', shade: '#2f8443', glint: '#effff1', collarLight: '#c4f7cd', collar: '#86e098', collarShade: '#2f8443', glass: '#07100a' },
    sparkle: ['#d8ffde', '#3a9c52'],
    scanlines: 0.16,
  },
  ambar: {
    heart: '#fff3d6',
    label: 'Ámbar',
    note: 'Monitor ámbar: el mismo dibujo en tonos de fósforo naranja.',
    bg: '#0b0804',
    dots: ['#1c1408', '#33230d', '#6e4b18', '#b47a2c', '#ffe4b0'],
    p: { dark: ['#a2702f', '#5e3e12', '#47300d', '#33220a'], light: ['#ffe6b8', '#ffcf86', '#d9a253', '#b07f37'], rim: '#b9843b', rimBack: '#6f4a17', W: '#fff6e6', w: '#e3b56d', E: '#120b03', Bh: '#fffaf0', B: '#ffe9bf', b: '#e3b56d', F: '#ffe9bf', f: '#e3b56d', P: null },
    helmet: { ring: '#ffd99c', shade: '#93652a', glint: '#fff8ea', collarLight: '#ffe6b8', collar: '#f2c47e', collarShade: '#93652a', glass: '#100b05' },
    sparkle: ['#fff3d6', '#b47a2c'],
    scanlines: 0.16,
  },
  vt: {
    heart: '#f0a08f',
    label: 'VT',
    note: 'Con los colores del libro: verde petróleo, crema y el pico ámbar.',
    bg: '#071614',
    dots: ['#0d2421', '#16362f', '#2c6158', '#4f9c8f', '#d4f5ee'],
    p: { dark: ['#3d8a7f', '#17443f', '#10332f', '#0a2421'], light: ['#f7f3e8', '#e2dccb', '#c4bca5', '#a39b84'], rim: '#4f9c8f', rimBack: '#1e534c', W: '#ffffff', w: '#cfc8b4', E: '#05100f', Bh: '#fbd889', B: '#f2b552', b: '#cf8434', F: '#f2b552', f: '#c27a2e', P: '#e59a8c' },
    helmet: { ring: '#e9f6f2', shade: '#4f9c8f', glint: '#ffffff', collarLight: '#f3fbf9', collar: '#cfe9e3', collarShade: '#4f9c8f', glass: '#0a1c19' },
    sparkle: ['#86dccf', '#2c6158'],
  },
};

// ---------------------------------------------------------------- sprite

// El pingüino es un Tux parado, de frente, armado con elipses que se rasterizan a pixeles enteros
// en cada cuadro: bordes duros, paleta corta y sombreado en bandas con la luz arriba a la
// izquierda. Así se anima (aletas, ojos, patas) sin perder el pixel art.
// Coordenadas del sprite: x = 0 en el centro, y = 0 arriba de la cabeza, y crece hacia abajo.
const TUX = {
  head: { cx: 0, cy: 21, rx: 19.5, ry: 20.5 },
  body: { cx: 0, cy: 55, rx: 27, ry: 26 },
  belly: { cx: 0, cy: 57.5, rx: 20, ry: 23 },
  eye: { cx: 6.5, cy: 18, rx: 5.6, ry: 7.6 },
  pupil: { cx: 5.4, cy: 19.6, rx: 2.9, ry: 3.9 },
  beakTop: { cx: 0, cy: 28.6, rx: 9.6, ry: 4.3 },
  beakBot: { cx: 0, cy: 31.6, rx: 7.4, ry: 3.4 },
  cheek: { cx: 12.6, cy: 27.6, rx: 2.9, ry: 1.7 },
  shoulder: { x: 19.5, y: 41 },
  flipper: { len: 33, w: 7.2 },
  foot: { cx: 12.5, cy: 81.4, rx: 11.6, ry: 4.7, rot: 7 },
  helmet: { cx: 0, cy: 20, r: 28 },
  collar: { y: 38.5, sag: 3.2, h: 5, r: 27.5 },
};
const PIVOT = { x: 0, y: 38 }; // el punto que se ubica en la escena
const BOX = { x0: -46, x1: 46, y0: -12, y1: 90 }; // lo que se evalúa en cada cuadro
export const SPRITE_BOX = { x0: BOX.x0 - PIVOT.x, x1: BOX.x1 - PIVOT.x, y0: BOX.y0 - PIVOT.y, y1: BOX.y1 - PIVOT.y };
export const SPRITE_SIZE = 98; // alto en pixeles del sprite, casco y patas incluidos

const LIGHT = (() => {
  const v = [-0.5, -0.62, 0.6];
  const n = Math.hypot(...v);
  return v.map((c) => c / n);
})();

// Banda de luz (0 = la más clara) para un punto de una elipse, como si fuera una esfera.
function band(u, v, cuts) {
  const z = Math.sqrt(Math.max(0, 1 - u * u - v * v));
  const n = Math.hypot(u, v, z) || 1;
  const I = (u * LIGHT[0] + v * LIGHT[1] + z * LIGHT[2]) / n;
  for (let i = 0; i < cuts.length; i++) if (I > cuts[i]) return i;
  return cuts.length;
}
const CUT_DARK = [0.86, 0.42, 0.08];
const CUT_LIGHT = [0.5, 0.12, -0.2];
const CUT_BEAK = [0.62, 0.2];

const ell = (x, y, e, cx = e.cx, cy = e.cy, rx = e.rx, ry = e.ry) => {
  const u = (x - cx) / rx;
  const v = (y - cy) / ry;
  return [u, v, u * u + v * v];
};

// Pose del pingüino en el instante t. Todos los ciclos dividen LOOP.
export function poseAt(t) {
  t = ((t % LOOP) + LOOP) % LOOP;
  const wave = (period, phase = 0) => Math.sin(2 * Math.PI * (t / period + phase));
  const within = (a, b) => t >= a && t < b;
  const sweep = (t % 8) - 6.0;
  const sp = t % 4;
  const p = {
    bob: Math.round(3 * wave(6)),
    sway: Math.round(1.6 * wave(12, 0.15)),
    flipL: 22,
    flipR: 22,
    footL: 0,
    footR: 0,
    eyes: 'open',
    lookX: 0,
    lookY: 0,
    heart: within(14.8, 16.6) ? (t - 14.8) / 1.8 : -1,
    shine: sweep >= 0 && sweep < 0.5 ? sweep / 0.5 : -1,
    sparkle: sp < 2.6 ? 0 : sp < 2.8 ? 1 : sp < 3.0 ? 2 : sp < 3.3 ? 3 : sp < 3.5 ? 2 : sp < 3.7 ? 1 : 0,
  };
  // aletea de a ratos: sube, baja y vuelve
  for (const s of [1.0, 2.2, 9.4, 21.0]) {
    const u = (t - s) / 1.2;
    if (u >= 0 && u < 1) {
      const a = u < 0.15 ? 40 : u < 0.45 ? 64 : u < 0.6 ? 40 : u < 0.9 ? 12 : 22;
      p.flipL = a;
      p.flipR = a;
      p.footL = u >= 0.3 && u < 0.6 ? 1 : 0;
      p.footR = u >= 0.6 && u < 0.9 ? 1 : 0;
    }
  }
  // saluda con la aleta derecha
  for (const s of [5.2, 17.6]) {
    const u = t - s;
    if (u >= 0 && u < 1.8) p.flipR = u < 0.2 || u > 1.6 ? 70 : Math.floor(u / 0.2) % 2 ? 118 : 132;
  }
  if ([4.2, 10.9, 20.3].some((b) => within(b, b + 2 / FPS))) p.eyes = 'blink';
  // sigue la estrella fugaz con la mirada y después se pone contento
  if (within(12.6, 13.4)) [p.lookX, p.lookY] = [1.4, -1.6];
  else if (within(13.4, 14.6)) [p.lookX, p.lookY] = [0, -1.2];
  if (within(14.6, 15.9)) {
    p.eyes = 'happy';
    const up = Math.floor(t / 0.2) % 2 === 0;
    p.flipL = up ? 96 : 64;
    p.flipR = up ? 96 : 64;
  }
  return p;
}

// Dibuja el pingüino con su pivote en el pixel fino (px, py).
export function drawPenguin(buf, W, H, px, py, pose, pal) {
  const col = pal._c;
  const T = TUX;
  const bw = BOX.x1 - BOX.x0 + 1;
  const bh = BOX.y1 - BOX.y0 + 1;
  const cls = new Uint8Array(bw * bh); // 0 vacío · 1 pingüino oscuro · 2 pingüino · 3 vidrio · 4 casco
  const out = new Uint32Array(bw * bh);
  const hc = T.helmet;
  const collarTop = (x) => T.collar.y + T.collar.sag * (1 - Math.min(1, (x / T.collar.r) ** 2));
  const above = (x, y) => y < collarTop(x);

  // aletas: elipses a lo largo de un eje que sale del hombro, más finas en la punta
  const flippers = [-1, 1].map((sx) => {
    const a = ((sx < 0 ? pose.flipL : pose.flipR) * Math.PI) / 180;
    const dir = [sx * Math.sin(a), Math.cos(a)];
    const half = T.flipper.len / 2;
    return { sx, dir, perp: [dir[1], -dir[0]], cx: sx * T.shoulder.x + dir[0] * (half - 3), cy: T.shoulder.y + dir[1] * (half - 3), half };
  });
  const flipperAt = (x, y) => {
    for (const f of flippers) {
      const dx = x - f.cx;
      const dy = y - f.cy;
      const v = (dx * f.dir[0] + dy * f.dir[1]) / f.half;
      const w = T.flipper.w * (1 - 0.24 * Math.max(0, v));
      const u = (dx * f.perp[0] + dy * f.perp[1]) / w;
      if (u * u + v * v <= 1) {
        // normal en pantalla para sombrear
        const nx = u * f.perp[0] + v * f.dir[0];
        const ny = u * f.perp[1] + v * f.dir[1];
        return band(nx, ny, CUT_DARK);
      }
    }
    return -1;
  };
  const footAt = (x, y) => {
    for (const sx of [-1, 1]) {
      const kick = sx < 0 ? pose.footL : pose.footR;
      const r = ((-sx * T.foot.rot + sx * kick * 6) * Math.PI) / 180;
      const dx = x - sx * T.foot.cx;
      const dy = y - (T.foot.cy + kick);
      const c = Math.cos(r);
      const s = Math.sin(r);
      const u = (dx * c + dy * s) / T.foot.rx;
      const v = (-dx * s + dy * c) / T.foot.ry;
      if (u * u + v * v <= 1) return band(u * 0.7, v, CUT_BEAK);
    }
    return -1;
  };

  for (let j = 0; j < bh; j++) {
    const y = BOX.y0 + j + 0.5;
    for (let i = 0; i < bw; i++) {
      const x = BOX.x0 + i + 0.5;
      const k = j * bw + i;
      const dh = Math.hypot(x - hc.cx, y - hc.cy);
      const inDome = dh < hc.r - 0.5 && above(x, y);

      // aro del casco
      if (dh >= hc.r - 0.5 && dh < hc.r + 1.3 && above(x, y)) {
        const ang = Math.atan2(y - hc.cy, x - hc.cx);
        out[k] = ang > 0.15 && ang < 2.2 ? col.helmet.shade : col.helmet.ring;
        cls[k] = 4;
        continue;
      }
      // cuello del casco: una banda que se curva un poco hacia abajo en el medio
      const ct = collarTop(x);
      if (Math.abs(x) <= T.collar.r && y >= ct && y < ct + T.collar.h) {
        const f = (y - ct) / T.collar.h;
        const edge = Math.abs(x) > T.collar.r - 2.5;
        out[k] = f < 0.3 ? col.helmet.collarLight : f < 0.72 && !edge ? col.helmet.collar : col.helmet.collarShade;
        cls[k] = 4;
        continue;
      }

      const [hu, hv, hr] = ell(x, y, T.head);
      const [bu, bv, br] = ell(x, y, T.body);
      const inHead = hr <= 1;
      const inBody = br <= 1;

      // cara
      if (inHead && above(x, y)) {
        let face = -1;
        for (const sx of [-1, 1]) {
          const e = T.eye;
          const ecx = sx * e.cx;
          let [, , er] = ell(x, y, e, ecx);
          if (pose.eyes === 'blink') [, , er] = ell(x, y, e, ecx, e.cy + e.ry * 0.62, e.rx * 0.92, 1.7);
          if (er > 1) continue;
          if (pose.eyes === 'happy') {
            const [, , cut] = ell(x, y, e, ecx, e.cy + 4.2, e.rx * 1.05, e.ry * 0.95);
            if (cut <= 1) continue;
            face = col.p.W;
            break;
          }
          if (pose.eyes === 'open') {
            const pc = { cx: sx * T.pupil.cx + pose.lookX, cy: T.pupil.cy + pose.lookY };
            const [, , pr] = ell(x, y, T.pupil, pc.cx, pc.cy);
            if (pr <= 1) {
              // brillo de 2×2 arriba a la izquierda y uno de 1 pixel abajo a la derecha
              const dx = x - Math.round(pc.cx);
              const dy = y - Math.round(pc.cy);
              const big = dx > -2.1 && dx < -0.1 && dy > -3.1 && dy < -1.1;
              const small = dx > 0.9 && dx < 1.9 && dy > 0.9 && dy < 1.9;
              face = big || small ? col.helmet.glint : col.p.E;
              break;
            }
          }
          const [eu, ev] = ell(x, y, e, ecx);
          face = eu * 0.6 + ev > 0.72 ? col.p.w : col.p.W; // sombra abajo a la derecha del ojo
          break;
        }
        if (face < 0) {
          const [, , tr] = ell(x, y, T.beakTop);
          const [lu, lv, lr] = ell(x, y, T.beakBot);
          if (tr <= 1) {
            const [tu, tv] = ell(x, y, T.beakTop);
            const b = band(tu, tv, CUT_BEAK);
            face = tv > 0.55 && lr <= 1.05 ? col.p.b : b === 0 ? col.p.Bh : b === 1 ? col.p.B : col.p.b;
          } else if (lr <= 1) face = band(lu, lv, CUT_BEAK) === 0 ? col.p.B : col.p.b;
          else if (col.p.P != null) {
            for (const sx of [-1, 1]) {
              const [, , cr] = ell(x, y, T.cheek, sx * T.cheek.cx);
              if (cr <= 1) face = col.p.P;
            }
          }
        }
        if (face >= 0) {
          out[k] = face;
          cls[k] = 2;
          continue;
        }
      }

      const fl = flipperAt(x, y);
      if (fl >= 0) {
        out[k] = col.p.dark[fl];
        cls[k] = 5;
        continue;
      }
      const ft = footAt(x, y);
      if (ft >= 0) {
        out[k] = ft === 0 ? col.p.Bh : ft === 1 ? col.p.F : col.p.f;
        cls[k] = 2;
        continue;
      }
      if (inBody || inHead) {
        // la normal sale de la elipse que está más adelante en ese punto
        const useHead = inHead && (!inBody || 1 - hr > 1 - br);
        const [u, v] = useHead ? [hu, hv] : [bu, bv];
        const [, , lr] = ell(x, y, T.belly);
        if (inBody && lr <= 1 && !useHead) out[k] = col.p.light[band(bu, bv, CUT_LIGHT)];
        else if (inBody && lr <= 1) out[k] = col.p.light[band(bu, bv, CUT_LIGHT)];
        else out[k] = col.p.dark[band(u, v, CUT_DARK)];
        cls[k] = lr <= 1 && inBody ? 2 : 1;
        continue;
      }
      if (inDome && col.helmet.glass != null) {
        out[k] = col.helmet.glass;
        cls[k] = 3;
      }
    }
  }

  // borde: luz de recorte sobre el plumaje oscuro, así no se pierde contra el fondo
  const isP = (c) => c === 1 || c === 2 || c === 5;
  const at = (i, j) => (i >= 0 && j >= 0 && i < bw && j < bh ? cls[j * bw + i] : 0);
  const rim = new Uint32Array(bw * bh);
  for (let j = 0; j < bh; j++) {
    for (let i = 0; i < bw; i++) {
      const c = at(i, j);
      if (c === 1 || c === 5) {
        const lit = !isP(at(i - 1, j)) || !isP(at(i, j - 1));
        const back = !isP(at(i + 1, j)) || !isP(at(i, j + 1));
        if (lit) rim[j * bw + i] = col.p.rim;
        else if (back) rim[j * bw + i] = col.p.rimBack;
        else if (c === 5 && (at(i + 1, j) === 1 || at(i, j + 1) === 1 || at(i - 1, j) === 1)) rim[j * bw + i] = col.p.dark[3]; // la aleta se separa del cuerpo
      } else if (!isP(c) && c !== 4 && col.outline != null) {
        if (isP(at(i - 1, j)) || isP(at(i + 1, j)) || isP(at(i, j - 1)) || isP(at(i, j + 1))) rim[j * bw + i] = col.outline;
      }
    }
  }

  // reflejos del vidrio, encima de la cabeza
  const glintAt = (ang, r) => {
    const i = Math.round(hc.cx + Math.cos(ang) * r - 0.5) - BOX.x0;
    const j = Math.round(hc.cy + Math.sin(ang) * r - 0.5) - BOX.y0;
    if (i >= 0 && j >= 0 && i < bw && j < bh) {
      out[j * bw + i] = col.helmet.glint;
      rim[j * bw + i] = 0;
      if (!cls[j * bw + i]) cls[j * bw + i] = 3;
    }
  };
  for (let a = -1.32; a <= -0.62; a += 0.02) {
    glintAt(a, hc.r - 3);
    if (a > -1.2 && a < -0.75) glintAt(a, hc.r - 4);
  }
  glintAt(-0.36, hc.r - 3.5);
  glintAt(-0.3, hc.r - 3.5);
  if (pose.shine >= 0) {
    const a0 = -2.1 + pose.shine * 1.4;
    for (let a = a0; a < a0 + 0.3; a += 0.02) glintAt(a, hc.r - 6);
  }

  const put = (x, y, c) => {
    if (x >= 0 && y >= 0 && x < W && y < H) buf[y * W + x] = c;
  };
  for (let j = 0; j < bh; j++) {
    for (let i = 0; i < bw; i++) {
      const k = j * bw + i;
      const c = rim[k] || (cls[k] ? out[k] : 0);
      if (c) put(px + BOX.x0 - PIVOT.x + i, py + BOX.y0 - PIVOT.y + j, c);
    }
  }

  // destello junto al casco, corazón después de la estrella fugaz
  const ox = px - PIVOT.x;
  const oy = py - PIVOT.y;
  const sx0 = ox + 36;
  const sy0 = oy - 2;
  const [s1, s2] = col.sparkle;
  const plus = (cx, cy, r, c) => {
    for (let d = -r; d <= r; d++) {
      put(cx + d, cy, c);
      put(cx, cy + d, c);
    }
  };
  if (pose.sparkle === 1) plus(sx0, sy0, 0, s2);
  if (pose.sparkle === 2) {
    plus(sx0, sy0, 1, s2);
    put(sx0, sy0, s1);
  }
  if (pose.sparkle === 3) {
    plus(sx0, sy0, 2, s2);
    plus(sx0, sy0, 1, s1);
  }
  if (pose.heart >= 0) {
    const u = pose.heart;
    const hx = ox + 30 + Math.round(u * 4);
    const hy = oy - 14 - Math.round(u * 10);
    const c = u < 0.6 ? col.heart : u < 0.8 ? col.dots[3] : col.dots[2];
    const HEART = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
    HEART.forEach((row, dy) => [...row].forEach((ch, dx) => ch === 'X' && put(hx + dx, hy + dy, c)));
  }
}

// ---------------------------------------------------------------- cielo

export function preparePalette(pal) {
  if (typeof pal === 'string') pal = PALETTES[pal];
  pal._c = compileColors(pal);
  return pal;
}

function compileColors(pal) {
  const c = { bg: hex(pal.bg), dots: pal.dots.map(hex), sparkle: pal.sparkle.map(hex) };
  const conv = (v) => (v == null ? null : Array.isArray(v) ? v.map(hex) : hex(v));
  c.p = Object.fromEntries(Object.entries(pal.p).map(([k, v]) => [k, conv(v)]));
  c.helmet = Object.fromEntries(Object.entries(pal.helmet).map(([k, v]) => [k, v == null ? null : hex(v)]));
  c.glass = c.helmet.glass;
  c.outline = pal.outline ? hex(pal.outline) : null;
  c.heart = hex(pal.heart);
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
    rx: ((SPRITE_BOX.x1 - SPRITE_BOX.x0) * S) / 2 / G,
    ry: ((SPRITE_BOX.y1 - SPRITE_BOX.y0) * S) / 2 / G,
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
  const spriteFine = SPRITE_SIZE * S;
  const target = Math.min(screenW, screenH) * size;
  const scale = Math.max(1, Math.round(target / spriteFine + 0.1)); // empate hacia arriba: en pantallas chicas se pierde
  return { scale, width: Math.ceil(screenW / scale), height: Math.ceil(screenH / scale) };
}
