/**
 * The 3D backdrop of /charlas: a figure drawn with dots, like an LED
 * display, that re-forms into each talk's icon. The icon is rasterized from its SVG and sampled on a regular grid, so
 * the dots keep the even spacing of a dot-matrix sign.
 *
 * The page says where the icon goes (`anchor`, in screen pixels) and its colours (`--hub-dots`,
 * `--hub-disc` and their `-alpha` on the canvas, read again when the theme changes).
 *
 * Loaded on demand (three.js is heavy); if WebGL is not there, the page keeps
 * its flat background and nothing else changes.
 */
type Three = typeof import('./threeRuntime');

const GRID = 60;          // sampling grid for an icon (dots per side, at most)
const MAX_DOTS = 2400;    // dots in the figure; unused ones stack on used ones
const DISC_DOTS = 520;    // the mint disc under the figure
const MORPH_SECONDS = 1.1;

export type HubScene = {
  setIcon: (svgMarkup: string) => void;
  dispose: () => void;
};

/**
 * Where the icon sits: its centre and its height, in CSS pixels of the viewport. `disc` moves the
 * mint disc from the icon's centre, in icon heights (x right, y down).
 */
export type HubAnchor = { x: number; y: number; size: number; disc?: { x: number; y: number } };

const DISC_OFFSET = { x: 0.45, y: 0.43 };
const DISC_RADIUS = 0.42;

/** The icon spans -1.05…1.05 in the figure's units (sampleIcon's -1…1, scaled in setIcon). */
const ICON_UNITS = 2.1;
const FIGURE_Z = -1.6;

/** Sample the icon on a GRID×GRID lattice: a dot wherever the stroke covers the cell. */
export async function sampleIcon(svgMarkup: string): Promise<Array<[number, number]>> {
  const svg = svgMarkup
    .replace(/stroke-width="[^"]*"/, 'stroke-width="2.9"')
    .replace(/stroke="currentColor"/, 'stroke="#fff"');
  // Lucide already writes the namespace; a second one makes the SVG invalid.
  const markup = svg.includes('xmlns=') ? svg : svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  const size = GRID * 4;
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(image, 0, 0, size, size);
  const { data } = context.getImageData(0, 0, size, size);
  const cell = size / GRID;
  const points: Array<[number, number]> = [];

  for (let row = 0; row < GRID; row += 1) {
    for (let col = 0; col < GRID; col += 1) {
      const x = Math.floor((col + 0.5) * cell);
      const y = Math.floor((row + 0.5) * cell);
      if (data[(y * size + x) * 4 + 3] > 110) points.push([col / (GRID - 1) * 2 - 1, 1 - row / (GRID - 1) * 2]);
    }
  }

  return points;
}

export function dotTexture(THREE: Three) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#fff';
  context.beginPath();
  context.arc(32, 32, 26, 0, Math.PI * 2);
  context.fill();
  return new THREE.CanvasTexture(canvas);
}

export async function createHubScene(
  canvas: HTMLCanvasElement,
  reducedMotion: boolean,
  anchor?: () => HubAnchor | null,
): Promise<HubScene | null> {
  const THREE = await import('./threeRuntime');
  let renderer: InstanceType<Three['WebGLRenderer']>;

  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    return null;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new THREE.Scene();
  // Straight on, so a point of the page maps to the figure's plane without any skew.
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 120);
  camera.position.set(0, 0, 8);
  camera.lookAt(0, 0, 0);

  const sprite = dotTexture(THREE);
  const figure = new THREE.Group();
  figure.position.set(-1.35, 2.35, FIGURE_Z);
  scene.add(figure);

  // The icon figure: violet dots that travel from one shape to the next.
  const positions = new Float32Array(MAX_DOTS * 3);
  const from = new Float32Array(MAX_DOTS * 3);
  const to = new Float32Array(MAX_DOTS * 3);
  const delay = new Float32Array(MAX_DOTS);
  for (let i = 0; i < MAX_DOTS; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 3 + Math.random() * 3;
    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = Math.sin(angle) * radius * 0.5;
    positions[i * 3 + 2] = -2 - Math.random() * 3;
    delay[i] = Math.random() * 0.35;
  }
  from.set(positions);
  to.set(positions);
  const iconGeometry = new THREE.BufferGeometry();
  iconGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const ICON_DOT = 0.05;
  const iconMaterial = new THREE.PointsMaterial({
    color: 0x7c82f2, size: ICON_DOT, map: sprite, transparent: true, alphaTest: 0.35, depthWrite: false, fog: false, opacity: 0.55,
  });
  figure.add(new THREE.Points(iconGeometry, iconMaterial));

  // A mint disc of dots below and to the right of it, the second shape of the composition.
  const disc = new Float32Array(DISC_DOTS * 3);
  const discRows = Math.ceil(Math.sqrt(DISC_DOTS / 0.785));
  let d = 0;
  for (let row = 0; row < discRows && d < DISC_DOTS; row += 1) {
    for (let col = 0; col < discRows && d < DISC_DOTS; col += 1) {
      const x = col / (discRows - 1) * 2 - 1;
      const y = row / (discRows - 1) * 2 - 1;
      if (x * x + y * y > 1) continue;
      disc[d * 3] = x * DISC_RADIUS;
      disc[d * 3 + 1] = y * DISC_RADIUS;
      disc[d * 3 + 2] = 0;
      d += 1;
    }
  }
  const discGeometry = new THREE.BufferGeometry();
  discGeometry.setAttribute('position', new THREE.BufferAttribute(disc.subarray(0, d * 3), 3));
  const DISC_DOT = 0.042;
  const discMaterial = new THREE.PointsMaterial({
    color: 0x62dfd2, size: DISC_DOT, map: sprite, transparent: true, alphaTest: 0.35, depthWrite: false, fog: false, opacity: 0.6,
  });
  const discPoints = new THREE.Points(discGeometry, discMaterial);
  figure.add(discPoints);

  // Colours from the page, so the white and the dark page each get theirs.
  const paint = () => {
    const style = getComputedStyle(canvas);
    const read = (name: string) => style.getPropertyValue(name).trim();
    const alpha = (name: string, fallback: number) => {
      const value = Number.parseFloat(read(name));
      return Number.isFinite(value) ? value : fallback;
    };
    if (read('--hub-dots')) iconMaterial.color.set(read('--hub-dots'));
    if (read('--hub-disc')) discMaterial.color.set(read('--hub-disc'));
    // alphaTest cuts the sprite's soft rim; it compares against alpha × opacity, so it scales with it.
    for (const [material, name, fallback] of [[iconMaterial, '--hub-dots-alpha', 0.55], [discMaterial, '--hub-disc-alpha', 0.6]] as const) {
      material.opacity = alpha(name, fallback);
      material.alphaTest = Math.min(0.35, material.opacity * 0.5);
      material.needsUpdate = true;
    }
  };
  paint();
  window.addEventListener('themechange', paint);

  let morphStart = -1;
  let pending = 0;
  const start = performance.now();
  const elapsed = () => (performance.now() - start) / 1000;

  async function setIcon(svgMarkup: string) {
    const ticket = (pending += 1);
    let points: Array<[number, number]>;
    try {
      points = await sampleIcon(svgMarkup);
    } catch {
      return;
    }
    if (ticket !== pending || points.length === 0) return;

    from.set(positions);
    const scale = 1.05;
    for (let i = 0; i < MAX_DOTS; i += 1) {
      // Every dot gets a place: past the icon's own count they double up on it.
      const [x, y] = points[i < points.length ? i : Math.floor(Math.random() * points.length)];
      to[i * 3] = x * scale;
      to[i * 3 + 1] = y * scale;
      to[i * 3 + 2] = 0;
    }
    morphStart = reducedMotion ? -1 : elapsed();
    if (reducedMotion) positions.set(to);
    iconGeometry.attributes.position.needsUpdate = true;
  }

  const pointer = { x: 0, y: 0 };
  const onPointer = (event: PointerEvent) => {
    pointer.x = event.clientX / window.innerWidth - 0.5;
    pointer.y = event.clientY / window.innerHeight - 0.5;
  };
  window.addEventListener('pointermove', onPointer);

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    renderer.setSize(width, height, false);
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
  };

  /**
   * Put the figure where the page asked, at the size it asked: a pixel of the page is
   * `perPixel` units on the figure's plane. Without an anchor it keeps its old place.
   * The dots grow with the figure, so the matrix keeps its spacing at any size.
   */
  const place = (bob: number) => {
    const spot = anchor?.();
    let scale = camera.aspect < 1 ? 0.75 : 1;
    if (spot) {
      const box = canvas.getBoundingClientRect();
      const perPixel = (2 * (camera.position.z - FIGURE_Z) * Math.tan((camera.fov * Math.PI) / 360)) / Math.max(1, box.height);
      scale = (spot.size * perPixel) / ICON_UNITS;
      figure.position.set(
        (spot.x - box.left - box.width / 2) * perPixel,
        -(spot.y - box.top - box.height / 2) * perPixel + bob * scale,
        FIGURE_Z,
      );
    } else {
      figure.position.set(camera.aspect < 1 ? -0.4 : -1.35, 2.35 + bob, FIGURE_Z);
    }
    const disc = spot?.disc ?? DISC_OFFSET;
    discPoints.position.set(disc.x * ICON_UNITS, -disc.y * ICON_UNITS, 0);
    figure.scale.setScalar(scale);
    iconMaterial.size = ICON_DOT * scale;
    discMaterial.size = DISC_DOT * scale;
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  let frame = 0;
  const tick = () => {
    const time = elapsed();

    if (morphStart >= 0) {
      let done = true;
      for (let i = 0; i < MAX_DOTS; i += 1) {
        const t = Math.min(1, Math.max(0, (time - morphStart - delay[i]) / MORPH_SECONDS));
        if (t < 1) done = false;
        const k = ease(t);
        for (let a = 0; a < 3; a += 1) positions[i * 3 + a] = from[i * 3 + a] + (to[i * 3 + a] - from[i * 3 + a]) * k;
      }
      iconGeometry.attributes.position.needsUpdate = true;
      if (done) morphStart = -1;
    }

    if (!reducedMotion) {
      figure.rotation.y = Math.sin(time * 0.25) * 0.12 + pointer.x * 0.25;
      figure.rotation.x = pointer.y * 0.12;
    }
    place(reducedMotion ? 0 : Math.sin(time * 0.6) * 0.06);

    renderer.render(scene, camera);
    frame = requestAnimationFrame(tick);
  };
  tick();

  return {
    setIcon: (svgMarkup: string) => {
      void setIcon(svgMarkup);
    },
    dispose: () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('themechange', paint);
      iconGeometry.dispose();
      discGeometry.dispose();
      sprite.dispose();
      renderer.dispose();
    },
  };
}
