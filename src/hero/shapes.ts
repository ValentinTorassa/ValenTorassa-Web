/**
 * Geometry and textures the hero's objects share: the orange-peel skin of moulded plastic, knurled
 * knobs, rounded outlines placed anywhere, and lofts between outlines (the tube's surround).
 */
import { BufferGeometry, Float32BufferAttribute, LatheGeometry, Path, Vector2, type Vector3 } from 'three';

/**
 * A tileable normal map of soft, fine bumps: the orange-peel skin of moulded plastic, which
 * breaks up the highlights where a perfectly smooth surface would look computer-made.
 */
export function orangePeel(size = 256, cells = 40) {
  let seed = 23;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const octave = (n: number) => {
    const grid = Float32Array.from({ length: n * n }, rnd);
    const at = (i: number, j: number) => grid[(((j % n) + n) % n) * n + (((i % n) + n) % n)];
    return (x: number, y: number) => {
      const gx = (x / size) * n;
      const gy = (y / size) * n;
      const x0 = Math.floor(gx);
      const y0 = Math.floor(gy);
      const fx = gx - x0;
      const fy = gy - y0;
      const sx = fx * fx * (3 - 2 * fx);
      const sy = fy * fy * (3 - 2 * fy);
      const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx;
      const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx;
      return a + (b - a) * sy;
    };
  };
  const coarse = octave(cells);
  const fine = octave(cells * 2);
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) h[y * size + x] = coarse(x, y) + 0.5 * fine(x, y);
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const g = cv.getContext('2d')!;
  const img = g.createImageData(size, size);
  const k = (size / cells) * 0.5;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const hx = h[y * size + ((x + 1) % size)] - h[y * size + ((x - 1 + size) % size)];
      const hy = h[((y + 1) % size) * size + x] - h[((y - 1 + size) % size) * size + x];
      const nx = -hx * k;
      const ny = -hy * k;
      const l = Math.hypot(nx, ny, 1);
      const i = (y * size + x) * 4;
      img.data[i] = (nx / l / 2 + 0.5) * 255;
      img.data[i + 1] = (ny / l / 2 + 0.5) * 255;
      img.data[i + 2] = (1 / l / 2 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return cv;
}

/**
 * Replaces a geometry's UVs with a box projection in its own units (centimetres), so one texture
 * repeat gives every part the same grain whatever its shape.
 */
export function boxUv<G extends BufferGeometry>(geo: G): G {
  const pos = geo.attributes.position;
  const nrm = geo.attributes.normal;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const ax = Math.abs(nrm.getX(i));
    const ay = Math.abs(nrm.getY(i));
    const az = Math.abs(nrm.getZ(i));
    const [u, v] = ax >= ay && ax >= az ? [pos.getZ(i), pos.getY(i)] : ay >= az ? [pos.getX(i), pos.getZ(i)] : [pos.getX(i), pos.getY(i)];
    uv[i * 2] = u;
    uv[i * 2 + 1] = v;
  }
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  return geo;
}

/** A knob: chamfered top, straight knurl on the side; its axis is +z and its base sits at z = 0. */
export function knurledKnob(r: number, h: number, seg = 144) {
  // bottom to top, so the faces point outwards (top to bottom turns them inside out)
  const pts = [[r - 0.05, 0], [r, 0.1], [r, h - 0.15], [r - 0.07, h - 0.04], [r - 0.18, h], [0, h]].map(([x, y]) => new Vector2(x, y));
  const g = new LatheGeometry(pts, seg);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const rad = Math.hypot(x, z);
    if (Math.abs(rad - r) > 0.004 || y < 0.05 || y > h - 0.1) continue;
    const j = Math.round(((Math.atan2(z, x) / (Math.PI * 2)) + 1) * seg) % seg;
    const k = j % 2 ? 0.955 : 1;
    pos.setXYZ(i, x * k, y, z * k);
  }
  g.computeVertexNormals();
  g.rotateX(Math.PI / 2);
  return g;
}

/** A rounded rectangle centred on (cx, cy), as a path (for holes) or appended to one. */
export function roundedRectAt(cx: number, cy: number, w: number, h: number, r: number, path = new Path()) {
  const x = cx - w / 2;
  const y = cy - h / 2;
  const rr = Math.min(r, w / 2, h / 2);
  path.moveTo(x + rr, y);
  path.lineTo(x + w - rr, y);
  path.quadraticCurveTo(x + w, y, x + w, y + rr);
  path.lineTo(x + w, y + h - rr);
  path.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  path.lineTo(x + rr, y + h);
  path.quadraticCurveTo(x, y + h, x, y + h - rr);
  path.lineTo(x, y + rr);
  path.quadraticCurveTo(x, y, x + rr, y);
  return path;
}

/**
 * A surface through rings of points (each ring the same length, in the same order): ring i is
 * joined to ring i + 1. Faces point outwards when the rings run counter-clockwise seen from the
 * side the loft advances towards... flip `inward` for a tunnel seen from inside.
 */
export function loft(rings: Vector3[][], { inward = false } = {}) {
  const n = rings[0].length;
  const pos: number[] = [];
  const uv: number[] = [];
  rings.forEach((ring, i) => ring.forEach((p, j) => {
    pos.push(p.x, p.y, p.z);
    uv.push(j / (n - 1), i / (rings.length - 1));
  }));
  const index: number[] = [];
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < n - 1; j++) {
      const a = i * n + j;
      const b = a + 1;
      const c = a + n;
      const d = c + 1;
      if (inward) index.push(a, b, c, b, d, c);
      else index.push(a, c, b, b, c, d);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
