/**
 * The hero's picture: a green-screen computer running the site's menu, on the page's floor, lit
 * like a product photo. The screen's options open, your keyboard types on it, the knobs, the rocker
 * and the floppy drive work, and the computer turns when dragged. Loaded on demand by HeroArt.
 */
import { Box3, Vector3, type BufferAttribute, type Mesh, type Object3D } from 'three';
import type { Language } from '../siteContent';
import markUrl from './assets/vt-mark-256.webp';
import { heroCopy } from './heroContent';
import type { Part, Target } from './parts';
import { boxOf, createStage } from './stage';
import { buildTerminal } from './terminal';

export type Hero = {
  dispose: () => void;
  /** Where a part sits on screen, in client pixels (for tests and tools). */
  locate: (name: string, arg?: number) => { x: number; y: number } | null;
  /**
   * Where the objects at rest fall, in client pixels, and the margins the scene keeps round them
   * (as fractions of the frame): the posters are cut to that.
   */
  framing: () => { left: number; top: number; right: number; bottom: number; margin: typeof FRAME };
};

/** The key light, high and in front: the monitor's long shadow falls mostly behind it. */
const KEY: [number, number, number] = [-10, 46, 28];

/** Where the objects go in the frame (−1…1 each way): what is left is margin. */
const FRAME = { x0: -0.9, x1: 0.92, y0: -0.88, y1: 0.84 };

/** Directions to the corners, edges and faces of a cube: where to look for an object's outermost points. */
const DIRS = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => new Vector3(x, y, z).normalize())))
  .filter((d) => d.lengthSq() > 0);

/**
 * The outermost points of the objects' meshes, one each way: what their outline can be framed by
 * (their boxes' corners stand well off a rounded, tapering case).
 */
function outermost(objects: Object3D[]) {
  const best = DIRS.map(() => ({ s: -Infinity, p: new Vector3() }));
  const v = new Vector3();
  for (const o of objects) {
    o.updateWorldMatrix(true, true);
    o.traverse((m) => {
      const pos = (m as Mesh).geometry?.attributes.position as BufferAttribute | undefined;
      if (!pos) return;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
        for (let k = 0; k < DIRS.length; k++) {
          const s = v.dot(DIRS[k]);
          if (s > best[k].s) { best[k].s = s; best[k].p.copy(v); }
        }
      }
    });
  }
  return best.map((b) => b.p);
}

export async function mountHero(box: HTMLElement, language: Language, today: string): Promise<Hero> {
  // nearly from the front, a little from the right and above: the case shows a sliver of its side
  const stage = createStage(box, { fov: 22, view: [0.27, 0.27, 1], key: KEY, shadowOpacity: 0.12, shadowBox: 70 });
  try {
    return await assemble();
  } catch (error) {
    stage.dispose();
    throw error;
  }

  async function assemble(): Promise<Hero> {
    const copy = heroCopy(language, today);
    const terminal = await buildTerminal(stage, copy, markUrl);
    const parts: Part[] = [terminal];
    // Where the browser compiles shaders in the background (KHR_parallel_shader_compile), do it
    // before the first frame, which otherwise holds the page while they compile. (has() asks
    // without the console warning get() prints when the extension is missing.)
    stage.scene.add(terminal.root);
    if (stage.renderer.extensions.has('KHR_parallel_shader_compile')) {
      await stage.renderer.compileAsync(stage.scene, stage.camera).catch(() => undefined);
    }
    stage.contact.ignore(stage.floor);

    // ── composition: placed for the box's shape, framed by projecting the objects' corners ──
    // (the computer at rest; the long shadow may run off the canvas, which fades out at its edges
    // anyway)
    let bounds = new Box3();
    // a new framing moves the model under a resting pointer, which then picks again (see below)
    let framing = 0;
    // where the objects fell, for framing()
    let placed = { x0: 0, x1: 0, y0: 0, y1: 0 };
    const p = new Vector3();
    const right = new Vector3();
    const up = new Vector3();
    /** Where the points fall in the frame (−1…1 each way). */
    function extent(points: Vector3[]) {
      stage.camera.updateMatrixWorld();
      const e = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
      for (const c of points) {
        p.copy(c).project(stage.camera);
        e.x0 = Math.min(e.x0, p.x); e.x1 = Math.max(e.x1, p.x);
        e.y0 = Math.min(e.y0, p.y); e.y1 = Math.max(e.y1, p.y);
      }
      return e;
    }
    function compose() {
      const w = box.clientWidth;
      const h = box.clientHeight;
      if (!w || !h) return;
      framing++;
      const yaw = terminal.swivel.rotation.y;
      terminal.swivel.rotation.y = 0;
      stage.scene.updateMatrixWorld(true);
      // its outermost points: a box round it would frame the air past its rounded corners
      const points = outermost(terminal.framed);
      bounds = new Box3();
      for (const o of terminal.framed) bounds.union(boxOf(o));
      terminal.swivel.rotation.y = yaw;
      // Where they go: the frame less a margin (the canvas fades out at its edges; the posters are
      // cut with the same one), against the side by the text where the text is beside them
      // (HeroArt puts that side just past it), in the middle where the text is under them.
      const wide = window.matchMedia('(min-width: 900px)').matches;
      const goal = FRAME;
      const center = bounds.getCenter(new Vector3());
      let r = 20;
      for (let pass = 0; pass < 3; pass++) {
        // the biggest they can be: the smallest framing sphere their extent fits in
        let lo = 1;
        let hi = 80;
        for (let i = 0; i < 20; i++) {
          r = (lo + hi) / 2;
          stage.setFit([center.x, center.y, center.z], r);
          const e = extent(points);
          if (e.x1 - e.x0 <= goal.x1 - goal.x0 && e.y1 - e.y0 <= goal.y1 - goal.y0) hi = r;
          else lo = r;
        }
        r = hi;
        stage.setFit([center.x, center.y, center.z], r);
        // then move the frame so they sit where they go
        const e = extent(points);
        const dx = wide ? e.x0 - goal.x0 : (e.x0 + e.x1 - goal.x0 - goal.x1) / 2;
        const dy = (e.y0 + e.y1 - goal.y0 - goal.y1) / 2;
        const { camera } = stage;
        const half = camera.position.distanceTo(center) * Math.tan((camera.fov * Math.PI) / 360);
        right.setFromMatrixColumn(camera.matrixWorld, 0);
        up.setFromMatrixColumn(camera.matrixWorld, 1);
        center.addScaledVector(right, dx * half * camera.aspect).addScaledVector(up, dy * half);
        stage.setFit([center.x, center.y, center.z], r);
      }
      placed = extent(points);
      stage.contact.place((bounds.min.x + bounds.max.x) / 2, (bounds.min.z + bounds.max.z) / 2, bounds.max.x - bounds.min.x + 10, bounds.max.z - bounds.min.z + 10, 4, 2.6);
    }
    stage.onResize(compose);
    compose();

    // ── pointer: hover tips, presses, clicks and drags ──
    const { canvas } = stage;
    canvas.style.touchAction = 'pan-y';
    let hover: Target | null = null;
    let dragging: Target | null = null;
    type Press = { id: number; target: Target; x0: number; y0: number; x: number; y: number; vx: number; moved: boolean };
    let press: Press | null = null;

    const pickables = parts.flatMap((part) => part.pickables);
    // What the last pick saw. A pick walks thousands of triangles (the rounded front, the knurled
    // knobs), so a resting pointer picks again only once something moved.
    const picked = { nx: Number.NaN, ny: Number.NaN, yaw: Number.NaN, framing: -1, changes: -1 };
    function under(e?: PointerEvent): Target | null {
      const hit = stage.pick(pickables, e);
      picked.nx = stage.pointer.nx;
      picked.ny = stage.pointer.ny;
      picked.yaw = terminal.swivel.rotation.y;
      picked.framing = framing;
      picked.changes = terminal.changes();
      let found: Target | null = null;
      if (hit) {
        for (const part of parts) {
          let o: Object3D | null = hit.object;
          while (o && o !== part.root) o = o.parent;
          if (o) {
            found = part.resolve(hit);
            break;
          }
        }
      }
      // a fingertip is wider than the knobs and the switch: a touch near one, on the case or off it, works it
      return e && e.pointerType !== 'mouse' && !found?.click ? (nearControl(e) ?? found) : found;
    }
    const REACH = 22;
    function nearControl(e: PointerEvent): Target | null {
      const r = canvas.getBoundingClientRect();
      let best: Target | null = null;
      let bestDistance = REACH;
      for (const { target, at } of terminal.controls) {
        const v = at().project(stage.camera);
        const d = Math.hypot(r.left + ((v.x + 1) / 2) * r.width - e.clientX, r.top + ((1 - v.y) / 2) * r.height - e.clientY);
        if (d < bestDistance) {
          bestDistance = d;
          best = target;
        }
      }
      return best;
    }
    function setHover(target: Target | null) {
      hover = target;
      canvas.style.cursor = press?.moved ? 'grabbing' : target ? target.cursor : '';
    }

    const onMove = (e: PointerEvent) => {
      if (press && e.pointerId === press.id) {
        const dx = e.clientX - press.x;
        const dy = e.clientY - press.y;
        if (!press.moved && Math.hypot(e.clientX - press.x0, e.clientY - press.y0) > 5) {
          const target = press.target.drag ? press.target : press.target.grab;
          if (target?.drag) {
            press.moved = true;
            press.target.setDown?.(false);
            dragging = target;
            canvas.style.cursor = 'grabbing';
          }
        }
        if (press.moved && dragging?.drag) {
          dragging.drag(dx, dy);
          press.vx = dx;
        }
        press.x = e.clientX;
        press.y = e.clientY;
        stage.wake();
        return;
      }
      setHover(under(e));
      stage.wake();
    };
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const target = under(e);
      if (!target) return;
      press = { id: e.pointerId, target, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, vx: 0, moved: false };
      target.setDown?.(true);
      // keep a mouse drag going outside the canvas; a touch stays free to scroll the page
      if (e.pointerType === 'mouse') canvas.setPointerCapture(e.pointerId);
      stage.wake();
    };
    const finish = (e: PointerEvent, clicked: boolean) => {
      if (!press || e.pointerId !== press.id) return;
      const { target, moved, vx } = press;
      target.setDown?.(false);
      if (moved) dragging?.release?.(vx);
      else if (clicked) target.click?.(e);
      press = null;
      dragging = null;
      if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
      setHover(e.pointerType === 'mouse' ? under(e) : null);
      stage.wake();
    };
    const onUp = (e: PointerEvent) => finish(e, true);
    const onCancel = (e: PointerEvent) => finish(e, false);
    const onLeave = () => { if (!press) setHover(null); };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onCancel);
    canvas.addEventListener('pointerleave', onLeave);

    // ── every frame: the parts, the tip, and the contact shadow when something moved ──
    // (no entrance: the canvas fades in over the poster, which shows this same pose)
    let ready = false;
    let shadowKey = Number.NaN;
    stage.onFrame((t, dt) => {
      const { pointer } = stage;
      const moved = pointer.nx !== picked.nx || pointer.ny !== picked.ny || terminal.swivel.rotation.y !== picked.yaw
        || framing !== picked.framing || terminal.changes() !== picked.changes;
      if (!press && pointer.over && moved) setHover(under());
      for (const part of parts) part.frame(t, dt, hover, dragging);
      const tip = !dragging && hover?.tip ? hover.tip() : null;
      stage.tip(tip, tip ? hover?.anchor?.() : null);
      // the computer turning moves what touches the floor
      const key = terminal.swivel.rotation.y;
      if (key !== shadowKey) {
        shadowKey = key;
        stage.contact.dirty = true;
      }
      if (!ready) {
        ready = true;
        box.classList.add('is-ready');
      }
    });
    stage.wake();

    const locators: Record<string, (arg?: number) => Vector3> = { ...terminal.probe };

    return {
      dispose() {
        canvas.removeEventListener('pointermove', onMove);
        canvas.removeEventListener('pointerdown', onDown);
        canvas.removeEventListener('pointerup', onUp);
        canvas.removeEventListener('pointercancel', onCancel);
        canvas.removeEventListener('pointerleave', onLeave);
        for (const part of parts) part.dispose?.();
        box.classList.remove('is-ready');
        stage.dispose();
      },
      framing() {
        const c = canvas.getBoundingClientRect();
        const x = (v: number) => c.left + ((v + 1) / 2) * c.width;
        const y = (v: number) => c.top + ((1 - v) / 2) * c.height;
        return { left: x(placed.x0), right: x(placed.x1), top: y(placed.y1), bottom: y(placed.y0), margin: FRAME };
      },
      locate(name, arg) {
        const f = locators[name];
        if (!f) return null;
        const v = f(arg).project(stage.camera);
        const r = canvas.getBoundingClientRect();
        return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
      },
    };
  }
}
