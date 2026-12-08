/**
 * The studio the hero's objects sit in: renderer, light, the shadows on the page, pointer tracking,
 * hover tips, theme changes, and a loop that only runs while the hero is on screen.
 *
 * Objects add themselves to `stage.scene` and their per-frame work with `stage.onFrame`. Loaded on
 * demand by HeroArt (three.js is heavy); nothing here runs during the static render.
 */
import {
  Box3,
  CanvasTexture,
  CircleGeometry,
  Color,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshDepthMaterial,
  NeutralToneMapping,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Raycaster,
  Scene,
  ShaderMaterial,
  Shape,
  ShadowMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  VSMShadowMap,
  WebGLRenderer,
  WebGLRenderTarget,
  type Object3D,
  type Intersection,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { isSoftwareRenderer } from './gl';
import { HorizontalBlurShader } from 'three/examples/jsm/shaders/HorizontalBlurShader.js';
import { VerticalBlurShader } from 'three/examples/jsm/shaders/VerticalBlurShader.js';

export type Vec3 = [number, number, number];

export type StageOptions = {
  /** Vertical field of view in degrees: small reads like a product photo. */
  fov?: number;
  /** Direction from the target to the camera. */
  view?: Vec3;
  /** Key light position; it casts the long shadow. */
  key?: Vec3;
  /** Opacity of the key light's shadow on the page. */
  shadowOpacity?: number;
  /** Half size of the key light's shadow camera. */
  shadowBox?: number;
};

export type Stage = ReturnType<typeof createStage>;

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const isDarkPage = () => document.documentElement.dataset.theme === 'dark';

export function createStage(box: HTMLElement, {
  fov = 22,
  view = [0.3, 0.5, 1],
  key = [-9, 26, 13],
  shadowOpacity = 0.12,
  shadowBox = 24,
}: StageOptions = {}) {
  const reduceMotion = prefersReducedMotion();
  const canvas = document.createElement('canvas');
  box.prepend(canvas);
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  // WebGL drawn by the CPU: one pixel per CSS pixel, no long cast shadow (the soft one under the
  // objects stays), and the loop below drops the ambient motion.
  const software = isSoftwareRenderer(renderer.getContext());
  renderer.setPixelRatio(software ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = !software;
  renderer.shadowMap.type = VSMShadowMap;
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, 0.035).texture;
  scene.environmentIntensity = 0.9;
  room.dispose();
  pmrem.dispose();

  // the camera never comes closer than ~40 cm: a far near plane keeps thin layers from flickering
  const camera = new PerspectiveCamera(fov, 1, 4, 500);

  // A big soft key from the upper left that casts the long shadow, a cool rim from behind (keeps
  // dark objects readable on the dark page) and a low fill from the floor.
  const keyLight = new DirectionalLight(0xfff8f0, 2.1);
  keyLight.position.set(...key);
  keyLight.castShadow = true;
  const sh = keyLight.shadow;
  // variance shadows, blurred wide: a big softbox, not a spotlight
  sh.mapSize.set(1024, 1024);
  Object.assign(sh.camera, { left: -shadowBox, right: shadowBox, top: shadowBox, bottom: -shadowBox, near: 1, far: 140 });
  sh.camera.updateProjectionMatrix();
  sh.radius = 14;
  sh.blurSamples = 24;
  sh.bias = -0.0006;
  scene.add(keyLight, keyLight.target);
  const rim = new DirectionalLight(0xe4ecff, 1.1);
  rim.position.set(12, 10, -16);
  scene.add(rim);
  const fill = new HemisphereLight(0xffffff, 0xa0a6ae, 0.32);
  scene.add(fill);

  // The floor shows only shadows: the key light's long one, plus the soft contact shadow below.
  // A disc inside the key light's shadow box: past the box's edge VSM draws a thin false line.
  const floor = new Mesh(new CircleGeometry(shadowBox * 0.95, 96), new ShadowMaterial({ color: 0x000000, opacity: shadowOpacity }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // ── contact shadow: the objects seen from under the floor, blurred, laid on the floor ──
  const contact = createContactShadow(renderer, scene);

  // ── framing: keep a sphere in view at any aspect ratio ──
  const dir = new Vector3(...view).normalize();
  const center = new Vector3();
  let radius = 10;
  function frame() {
    const vf = MathUtils.degToRad(camera.fov) / 2;
    const hf = Math.atan(Math.tan(vf) * camera.aspect);
    const d = Math.max(radius / Math.sin(vf), radius / Math.sin(hf));
    camera.position.copy(center).addScaledVector(dir, d);
    camera.lookAt(center);
    camera.updateProjectionMatrix();
  }
  function setFit(c: Vec3, r: number, v: Vec3 = view) {
    center.set(...c);
    radius = r;
    dir.set(...v).normalize();
    frame();
  }

  // ── pointer: eased position over the whole hero, and the exact one over the canvas ──
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, nx: -9, ny: -9, over: false };
  const heroEl = (box.closest('.hero') as HTMLElement | null) ?? document.body;
  function track(e: PointerEvent) {
    const r = heroEl.getBoundingClientRect();
    pointer.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
    pointer.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
    const c = canvas.getBoundingClientRect();
    pointer.nx = ((e.clientX - c.left) / c.width) * 2 - 1;
    pointer.ny = -((e.clientY - c.top) / c.height) * 2 + 1;
    pointer.over = Math.abs(pointer.nx) <= 1 && Math.abs(pointer.ny) <= 1;
  }
  const onHeroMove = (e: PointerEvent) => { track(e); wake(); };
  const onHeroLeave = () => { pointer.tx = pointer.ty = 0; pointer.over = false; pointer.nx = pointer.ny = -9; wake(); };
  heroEl.addEventListener('pointermove', onHeroMove, { passive: true });
  heroEl.addEventListener('pointerleave', onHeroLeave);

  const ray = new Raycaster();
  const ndc = new Vector2();
  /** First hit among `objects` under the pointer (or under the event), or null. */
  function pick(objects: Object3D[], e?: PointerEvent): Intersection | null {
    if (e) track(e);
    if (!pointer.over) return null;
    ndc.set(pointer.nx, pointer.ny);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObjects(objects, true)[0] ?? null;
  }

  // ── a small tip that follows a point of the model ──
  const tipEl = document.createElement('div');
  tipEl.className = 'tip3d';
  tipEl.setAttribute('aria-hidden', 'true');
  box.append(tipEl);
  const tv = new Vector3();
  let tipAt: Vector3 | null = null;
  function tip(text: string | null, world?: Vector3 | null) {
    if (!text || !world) { tipEl.classList.remove('is-on'); tipAt = null; return; }
    if (tipEl.textContent !== text) tipEl.textContent = text;
    tipAt = world.clone();
    placeTip();
    tipEl.classList.add('is-on');
  }
  function placeTip() {
    if (!tipAt) return;
    tv.copy(tipAt).project(camera);
    let x = ((tv.x + 1) / 2) * canvas.clientWidth;
    const y = ((1 - tv.y) / 2) * canvas.clientHeight;
    // keep the whole tip on screen: the hero clips what spills past the page edge
    const left = box.getBoundingClientRect().left;
    const half = tipEl.offsetWidth / 2;
    x = Math.min(Math.max(x, 8 + half - left), window.innerWidth - 8 - half - left);
    tipEl.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, calc(-100% - 12px))`;
  }

  // ── theme ──
  const themeFns: Array<(dark: boolean) => void> = [];
  function applyTheme() {
    const dark = isDarkPage();
    (floor.material as ShadowMaterial).opacity = dark ? Math.min(0.5, shadowOpacity * 2.6) : shadowOpacity;
    contact.setDarkness(dark ? 1.9 : 1.25);
    rim.intensity = dark ? 2.4 : 1.1;
    fill.intensity = dark ? 0.24 : 0.32;
    scene.environmentIntensity = dark ? 0.8 : 0.9;
    for (const f of themeFns) f(dark);
    contact.dirty = true;
    wake();
  }
  window.addEventListener('themechange', applyTheme);

  // ── loop: runs while the hero is on screen and the tab is visible ──
  // A normal machine draws every frame. Reduced motion draws one frame per change. A slow one
  // (WebGL drawn in software, or a GPU under 20 fps here) keeps the picture and its answers to the
  // pointer, but drops the ambient motion and stops drawing a moment after the last change.
  const frameFns: Array<(t: number, dt: number) => void> = [];
  const resizeFns: Array<(w: number, h: number) => void> = [];
  let lowPower = !reduceMotion && software;
  const gaps: number[] = [];
  let awakeUntil = 0;
  let visible = true;
  let raf = 0;
  let last = 0;
  let t = 0;
  let disposed = false;
  // While a frame runs, a wake from inside it (a part that changed something) must not start a
  // second loop: it only asks this one for another frame.
  let running = false;
  let again = false;
  const active = () => !disposed && visible && !document.hidden && box.clientWidth > 0;
  function loop(now: number) {
    raf = 0;
    if (!active()) return;
    const gap = last ? now - last : 0;
    const dt = last ? Math.min(lowPower ? 0.25 : 0.05, gap / 1000) : 1 / 60;
    last = now;
    t += dt;
    const k = Math.min(1, dt * 5);
    pointer.x += (pointer.tx - pointer.x) * k;
    pointer.y += (pointer.ty - pointer.y) * k;
    // arrive, so what follows the pointer comes to rest (an ease alone only gets ever closer)
    if (Math.abs(pointer.tx - pointer.x) < 1e-4) pointer.x = pointer.tx;
    if (Math.abs(pointer.ty - pointer.y) < 1e-4) pointer.y = pointer.ty;
    running = true;
    again = false;
    try {
      for (const f of frameFns) f(t, dt);
      frame();
      contact.render();
      renderer.render(scene, camera);
      placeTip();
    } finally {
      running = false;
    }
    if (reduceMotion) {
      if (again && !raf) raf = requestAnimationFrame(loop);
      return;
    }
    if (!lowPower && gap && gaps.length < 12) {
      gaps.push(gap);
      // the median of ten frames, after two to settle in (shaders compile on the first ones)
      if (gaps.length === 12 && gaps.slice(2).sort((a, b) => a - b)[5] > 50) {
        lowPower = true;
        renderer.setPixelRatio(1);
        resize();
      }
    }
    if (!raf && (!lowPower || now < awakeUntil)) raf = requestAnimationFrame(loop);
  }
  /** Draw again: at once, and on a slow machine for `ms` more so what eases can finish. */
  function wake(ms = 1600) {
    awakeUntil = Math.max(awakeUntil, performance.now() + ms);
    if (running) {
      again = true;
      return;
    }
    if (!raf && active()) {
      last = 0;
      raf = requestAnimationFrame(loop);
    }
  }
  const onVisibility = () => wake();

  function resize() {
    const w = box.clientWidth;
    const h = box.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    for (const f of resizeFns) f(w, h);
    frame();
    wake();
  }

  const resizeObserver = new ResizeObserver(() => resize());
  resizeObserver.observe(box);
  const visibility = new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    if (visible) wake();
  });
  visibility.observe(box);
  document.addEventListener('visibilitychange', onVisibility);

  function dispose() {
    disposed = true;
    if (raf) cancelAnimationFrame(raf);
    resizeObserver.disconnect();
    visibility.disconnect();
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('themechange', applyTheme);
    heroEl.removeEventListener('pointermove', onHeroMove);
    heroEl.removeEventListener('pointerleave', onHeroLeave);
    contact.dispose();
    scene.traverse((o) => {
      const mesh = o as Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
      for (const m of materials) {
        for (const value of Object.values(m)) if (value && typeof value === 'object' && 'isTexture' in value) (value as { dispose(): void }).dispose();
        m.dispose();
      }
    });
    scene.environment?.dispose();
    renderer.dispose();
    canvas.remove();
    tipEl.remove();
  }

  resize();
  queueMicrotask(applyTheme);

  return {
    scene,
    camera,
    renderer,
    canvas,
    box,
    pointer,
    keyLight,
    floor,
    contact,
    reduceMotion,
    software,
    pick,
    tip,
    setFit,
    wake,
    dispose,
    isDark: isDarkPage,
    onFrame: (f: (t: number, dt: number) => void) => { frameFns.push(f); },
    onTheme: (f: (dark: boolean) => void) => { themeFns.push(f); f(isDarkPage()); },
    onResize: (f: (w: number, h: number) => void) => { resizeFns.push(f); },
    get time() { return t; },
    /** True on a slow machine: the parts leave out their ambient motion. */
    get lowPower() { return lowPower; },
  };
}

/**
 * A soft shadow right under the objects, like the ones in product photos: an orthographic camera
 * looks up at the scene from the floor, draws what is close to it dark, and the result is blurred
 * twice and laid on the floor. It is redrawn only when something moved (`dirty`).
 */
function createContactShadow(renderer: WebGLRenderer, scene: Scene) {
  const SIZE = 512;
  const target = new WebGLRenderTarget(SIZE, SIZE);
  target.texture.generateMipmaps = false;
  const blurTarget = new WebGLRenderTarget(SIZE, SIZE);
  blurTarget.texture.generateMipmaps = false;

  const group = new Group();
  scene.add(group);
  const geometry = new PlaneGeometry(1, 1).rotateX(Math.PI / 2);
  const material = new MeshBasicMaterial({ map: target.texture, transparent: true, depthWrite: false, opacity: 1 });
  const plane = new Mesh(geometry, material);
  plane.renderOrder = 1;
  plane.scale.y = -1; // the texture comes out upside down
  group.add(plane);
  const blurPlane = new Mesh(geometry);
  blurPlane.visible = false;
  group.add(blurPlane);

  const cam = new OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0, 1);
  cam.rotation.x = Math.PI / 2; // looks up
  group.add(cam);

  const darkness = { value: 1.25 };
  const depth = new MeshDepthMaterial();
  depth.onBeforeCompile = (shader) => {
    shader.uniforms.darkness = darkness;
    shader.fragmentShader = `uniform float darkness;\n${shader.fragmentShader.replace(
      'gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );',
      'gl_FragColor = vec4( vec3( 0.0 ), ( 1.0 - fragCoordZ ) * darkness );',
    )}`;
  };
  depth.depthTest = false;
  depth.depthWrite = false;
  const hBlur = new ShaderMaterial(HorizontalBlurShader);
  hBlur.depthTest = false;
  const vBlur = new ShaderMaterial(VerticalBlurShader);
  vBlur.depthTest = false;

  let blur = 2.6;
  const state = { dirty: true };

  function blurOnce(amount: number) {
    blurPlane.visible = true;
    blurPlane.material = hBlur;
    hBlur.uniforms.tDiffuse.value = target.texture;
    hBlur.uniforms.h.value = amount / 256;
    renderer.setRenderTarget(blurTarget);
    renderer.render(blurPlane, cam);
    blurPlane.material = vBlur;
    vBlur.uniforms.tDiffuse.value = blurTarget.texture;
    vBlur.uniforms.v.value = amount / 256;
    renderer.setRenderTarget(target);
    renderer.render(blurPlane, cam);
    blurPlane.visible = false;
  }

  const hidden: Object3D[] = [];
  return {
    group,
    get dirty() { return state.dirty; },
    set dirty(v: boolean) { state.dirty = v; },
    /** Place the shadow: a w × d patch of floor centred on (x, z), catching what is within `height` of it. */
    place(x: number, z: number, w: number, d: number, height: number, amount = 2.6) {
      group.position.set(x, 0.002, z);
      // the plane geometry lies on the floor (x by z); y = -1 flips it to face up
      plane.scale.set(w, -1, d);
      blurPlane.scale.set(w, 1, d);
      Object.assign(cam, { left: -w / 2, right: w / 2, top: d / 2, bottom: -d / 2, near: 0, far: height });
      cam.updateProjectionMatrix();
      blur = amount;
      state.dirty = true;
    },
    setDarkness(v: number) { darkness.value = v; state.dirty = true; },
    setOpacity(v: number) { material.opacity = v; },
    /** Objects that must not cast it (the floor, other shadows). */
    ignore(...objects: Object3D[]) { hidden.push(...objects); },
    render() {
      if (!state.dirty) return;
      state.dirty = false;
      const background = scene.background;
      scene.background = null;
      plane.visible = false;
      const was = hidden.map((o) => o.visible);
      hidden.forEach((o) => { o.visible = false; });
      scene.overrideMaterial = depth;
      const clearAlpha = renderer.getClearAlpha();
      const clearColor = renderer.getClearColor(new Color());
      renderer.setClearColor(0x000000, 0);
      const shadowsWere = renderer.shadowMap.autoUpdate;
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, cam);
      scene.overrideMaterial = null;
      blurOnce(blur);
      blurOnce(blur * 0.4);
      renderer.setRenderTarget(null);
      renderer.setClearColor(clearColor, clearAlpha);
      renderer.shadowMap.autoUpdate = shadowsWere;
      hidden.forEach((o, i) => { o.visible = was[i]; });
      plane.visible = true;
      scene.background = background;
    },
    dispose() {
      target.dispose();
      blurTarget.dispose();
      geometry.dispose();
      material.dispose();
      depth.dispose();
      hBlur.dispose();
      vBlur.dispose();
    },
  };
}

/** A rounded rectangle centred on 0,0, for ExtrudeGeometry and ShapeGeometry. */
export function roundedRect(w: number, h: number, r: number, shape = new Shape()) {
  const x = -w / 2;
  const y = -h / 2;
  const rr = Math.min(r, w / 2, h / 2);
  shape.moveTo(x + rr, y);
  shape.lineTo(x + w - rr, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + rr);
  shape.lineTo(x + w, y + h - rr);
  shape.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  shape.lineTo(x + rr, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - rr);
  shape.lineTo(x, y + rr);
  shape.quadraticCurveTo(x, y, x + rr, y);
  return shape;
}

/** A slab with rounded corners and bevelled edges: front face at z = 0, back at z = -depth. */
export function slab(w: number, h: number, depth: number, { r = 0.6, bevel = 0.2, segments = 6, curve = 24 } = {}) {
  const b = Math.min(bevel, depth / 2 - 0.001);
  const g = new ExtrudeGeometry(roundedRect(w - 2 * b, h - 2 * b, Math.max(0.01, r - b)), {
    depth: depth - 2 * b,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: segments,
    curveSegments: curve,
  });
  g.computeBoundingBox();
  const bb = g.boundingBox!;
  g.translate(-(bb.min.x + bb.max.x) / 2, -(bb.min.y + bb.max.y) / 2, -bb.max.z);
  g.computeVertexNormals();
  return g;
}

/** A canvas texture in sRGB, sharp at an angle. */
export function canvasTexture(canvas: HTMLCanvasElement, renderer: WebGLRenderer) {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return texture;
}

export const loadImage = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const image = new Image();
  image.decoding = 'async';
  image.onload = () => resolve(image);
  image.onerror = reject;
  image.src = src;
});

export const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/** The world-space box of an object, for framing and placing shadows. */
export const boxOf = (o: Object3D) => new Box3().setFromObject(o);
