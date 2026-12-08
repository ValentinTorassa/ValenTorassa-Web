/**
 * A personal computer from the early eighties, built from primitives: a putty all-in-one with its
 * green CRT and a floppy drive in one case, a smoked surround round the tube, on a dark brown
 * plinth. No keyboard of its own: yours types on it. The site's menu runs on its screen (tty.ts):
 * click an option or type its number. One knob sets the brightness, the other switches the page's
 * theme, the rocker turns the tube off and on, the amber lamp is lit while the computer has the
 * keyboard, and the drive's light flickers while an answer prints. Its eject button (or `eject`)
 * brings out a floppy with the VT Security penguin on its label, which rises to show it; put back,
 * the computer reads it and shows the penguin on the screen.
 * Centimetres, floor at y = 0, the screen facing +z. No model file to download.
 */
import {
  CylinderGeometry,
  DoubleSide,
  Euler,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NoColorSpace,
  PlaneGeometry,
  PointLight,
  Quaternion,
  RepeatWrapping,
  ShaderMaterial,
  Vector2,
  Vector3,
  Shape,
  type Intersection,
  type Object3D,
  type Texture,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import penguinUrl from './assets/pinguino-front.webp';
import type { HeroCopy } from './heroContent';
import { follow, type Part, type Target } from './parts';
import { boxUv, knurledKnob, loft, orangePeel, roundedRectAt } from './shapes';
import { canvasTexture, clamp, loadImage, roundedRect, smoothstep, type Stage } from './stage';
import { createTty } from './tty';

// ── the computer, in its own frame: bottom at y = 0, front face at z = FRONT ──
// Mostly screen: thin bezels round a big tube, and one slim band under it with everything else.
/** The band under the screen: the badge, the lamps, the rocker, the knobs and the drive, in a row. */
const BAND = 4.6;
/** The bezel round the opening, at the sides and the top. */
const RIM = 1.4;
/** The opening round the tube; the smoked surround inside it sits `step` behind the front. */
const PANEL = { w: 27.2, h: 20.6, r: 1.3, y: BAND + 10.3, step: 0.5 };
const MON = { w: PANEL.w + 2 * RIM, h: BAND + PANEL.h + RIM, depth: 5, r: 1.7, bevel: 0.8 };
const FRONT = 12;
const GLASS = { w: 22.4, h: 16.8, recess: 2.5, bulge: 0.85, barrel: 0.055 };
/** The case's body behind the front: nearly as big, narrowing and dropping a little to the back. */
const HOOD = { w: MON.w - 0.3, h: MON.h - 0.3, d: 15, back: 0.9, drop: 0.12, r: 1.6 };
/** The dark plinth it stands on, set in from the case. */
const PLINTH = { w: 25, h: 0.9, d: 15, z: 0.5 };
/** The height of the controls' line on the band. */
const CHIN = BAND / 2 + 0.2;
/** Where the controls sit along the band (x), left to right; the drive takes its right end. */
const AT = { plate: -11, online: -6.6, local: -4.8, rocker: -2.5, knobs: [0, 2.3] };
/** The floppy drive's bezel, at the band's right end. */
const DRIVE = { x: 8.6, y: CHIN, w: 9.6, h: 2.0 };
/** A 3.5-inch floppy, lying in the drive with its shutter in first. */
const DISK = { w: 9, d: 9.4, t: 0.33 };
const SANS = '"IBM Plex Sans", "Helvetica Neue", Arial, sans-serif';
const MONO = '"IBM Plex Mono", ui-monospace, Menlo, monospace';
const SERIF = 'Newsreader, Georgia, serif';
const LAMP = { green: '#8dff9c', amber: '#ffb54a', red: '#ff6a3d', off: '#2a2723' };
/** How much the screen lights what is in front of it, at full brightness. */
const SPILL = 40;

export type Terminal = Part & {
  /** The computer's turntable: its yaw is the drag. */
  swivel: Group;
  /** What sets its size for the framing (the case and what stands out of it, not the floppy). */
  framed: Object3D[];
  /** Goes up when something under a resting pointer may have changed (the floppy moved). */
  changes: () => number;
  probe: Record<string, (arg?: number) => Vector3>;
  /** The knobs, the switch and the eject button, where they are: a finger near one works it. */
  controls: { target: Target; at: () => Vector3 }[];
};

export async function buildTerminal(stage: Stage, copy: HeroCopy, markUrl: string): Promise<Terminal> {
  const { renderer } = stage;
  const reduce = stage.reduceMotion;
  const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
  const compact = stage.box.clientWidth < 520;
  const touch = window.matchMedia('(pointer: coarse)').matches;

  const [mark, penguin] = await Promise.all([loadImage(markUrl), loadImage(penguinUrl)]);
  await Promise.all([`600 20px ${SANS}`, `700 40px ${SANS}`, `500 28px ${MONO}`, `italic 500 60px ${SERIF}`].map((f) => document.fonts.load(f))).catch(() => undefined);

  // ── materials: moulded plastic with an orange-peel skin, smoked plastic, brushed metal ──
  const peel = canvasTexture(orangePeel(256, 56), renderer);
  peel.colorSpace = NoColorSpace; // normals, not colours
  peel.wrapS = peel.wrapT = RepeatWrapping;
  peel.repeat.set(1 / 6, 1 / 6); // the uvs are in centimetres: a tile every 6 cm
  const plastic = (color: number, roughness: number) =>
    new MeshStandardMaterial({ color, roughness, normalMap: peel, normalScale: new Vector2(0.07, 0.07), envMapIntensity: 0.55 });
  const M = {
    shell: plastic(0xc4bdaa, 0.62),
    hood: plastic(0xbbb3a0, 0.66),
    umber: plastic(0x483d34, 0.56),
    drive: plastic(0x2e2a26, 0.5),
    smoke: new MeshStandardMaterial({ color: 0x1f1c1a, roughness: 0.42, envMapIntensity: 0.7, side: DoubleSide }),
    slot: new MeshBasicMaterial({ color: 0x141210 }),
    metal: new MeshStandardMaterial({ color: 0xcfccc4, metalness: 1, roughness: 0.34 }),
    online: new MeshBasicMaterial({ color: LAMP.green, toneMapped: false }),
    local: new MeshBasicMaterial({ color: LAMP.off, toneMapped: false }),
    disk: new MeshBasicMaterial({ color: LAMP.off, toneMapped: false }),
    floppy: new MeshStandardMaterial({ color: 0x2a2c31, roughness: 0.4, envMapIntensity: 0.7 }),
    medium: new MeshStandardMaterial({ color: 0x3b2e24, roughness: 0.32, metalness: 0.2 }),
    shutter: new MeshStandardMaterial({ color: 0xaeb2b6, metalness: 1, roughness: 0.4 }),
  };

  // ── the screen: the shell's canvas behind curved glass ──
  const tty = createTty(copy, { compact, touch, instant: reduce });
  tty.draw();
  const screenTex = canvasTexture(tty.canvas, renderer);
  screenTex.colorSpace = NoColorSpace; // brightness, not colour: the shader makes it phosphor
  const crt = crtMaterial(screenTex, tty.raster);

  const root = new Group();
  const swivel = new Group(); // yaw: drag the computer round
  const head = new Group(); // the case, on the plinth
  root.add(swivel);
  swivel.add(head);
  head.position.y = PLINTH.h;

  const plinth = new Mesh(boxUv(new RoundedBoxGeometry(PLINTH.w, PLINTH.h, PLINTH.d, 3, 0.35)), M.umber);
  plinth.position.set(0, PLINTH.h / 2, PLINTH.z);
  plinth.castShadow = plinth.receiveShadow = true;
  swivel.add(plinth);

  // the front: a slab with the opening for the tube, its edges rounded
  const b = MON.bevel;
  const outline = roundedRect(MON.w - 2 * b, MON.h - 2 * b, MON.r - b);
  outline.holes.push(roundedRectAt(0, PANEL.y - MON.h / 2, PANEL.w, PANEL.h, PANEL.r));
  const frontGeo = new ExtrudeGeometry(outline, { depth: MON.depth - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 6, curveSegments: 32 });
  frontGeo.translate(0, 0, -(MON.depth - b));
  frontGeo.computeVertexNormals();
  const front = new Mesh(boxUv(frontGeo), M.shell);
  front.position.set(0, MON.h / 2, FRONT);
  front.castShadow = front.receiveShadow = true;

  // the smoked surround: a flat face set back in the opening, then a slope down to the glass
  const ring = (w: number, h: number, r: number, z: number) =>
    roundedRectAt(0, PANEL.y, w, h, r).getSpacedPoints(160).map((p) => V(p.x, p.y, z));
  const faceZ = FRONT - b - PANEL.step;
  const surround = new Mesh(loft([
    ring(PANEL.w - 2 * b - 0.02, PANEL.h - 2 * b - 0.02, PANEL.r - b, faceZ),
    ring(GLASS.w + 1.6, GLASS.h + 1.6, 1.1, faceZ - 0.1),
    ring(GLASS.w - 0.16, GLASS.h - 0.16, 0.8, FRONT - GLASS.recess + 0.03),
  ], { inward: true }), M.smoke);
  surround.receiveShadow = true;

  // the tube's glass, bulging
  const glassGeo = new PlaneGeometry(GLASS.w, GLASS.h, 48, 36);
  const gp = glassGeo.attributes.position;
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i) / (GLASS.w / 2);
    const y = gp.getY(i) / (GLASS.h / 2);
    gp.setZ(i, GLASS.bulge * (1 - x * x) * (1 - y * y));
  }
  glassGeo.computeVertexNormals();
  const glass = new Mesh(glassGeo, crt);
  glass.position.set(0, PANEL.y, FRONT - GLASS.recess);
  const backing = new Mesh(new PlaneGeometry(GLASS.w + 1, GLASS.h + 1), M.slot);
  backing.position.set(0, PANEL.y, FRONT - GLASS.recess - 0.3);

  // the case behind, narrowing and dropping towards the back, its bottom flat on the plinth
  const hoodGeo = new RoundedBoxGeometry(HOOD.w, HOOD.h, HOOD.d, 5, HOOD.r);
  const hp = hoodGeo.attributes.position;
  const hoodAt = (z: number) => (HOOD.d / 2 - z) / HOOD.d; // 0 at its front, 1 at its back
  for (let i = 0; i < hp.count; i++) {
    const t = hoodAt(hp.getZ(i));
    hp.setX(i, hp.getX(i) * (1 - (1 - HOOD.back) * t));
    hp.setY(i, -HOOD.h / 2 + (hp.getY(i) + HOOD.h / 2) * (1 - HOOD.drop * t));
  }
  hoodGeo.computeVertexNormals();
  const hood = new Mesh(boxUv(hoodGeo), M.hood);
  const hoodZ = FRONT - MON.depth - HOOD.d / 2 + 1;
  hood.position.set(0, HOOD.h / 2, hoodZ);
  hood.castShadow = hood.receiveShadow = true;

  // vents: slots down the back of both sides, and across the top
  const vents = new Group();
  const hoodZAt = (t: number) => hoodZ + HOOD.d / 2 - t * HOOD.d;
  const draft = Math.atan(((1 - HOOD.back) * HOOD.w) / 2 / HOOD.d); // how much the sides lean in
  const sideSlot = new PlaneGeometry(3.8, 0.3);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const t = 0.68;
      const v = new Mesh(sideSlot, M.slot);
      v.rotation.y = side * (Math.PI / 2 + draft);
      v.position.set(side * ((HOOD.w / 2) * (1 - (1 - HOOD.back) * t) + 0.006), HOOD.h * (0.36 + i * 0.04), hoodZAt(t));
      vents.add(v);
    }
  }
  const topSlope = (HOOD.h * HOOD.drop) / HOOD.d;
  const topSlot = new PlaneGeometry(17, 0.34);
  for (let i = 0; i < 9; i++) {
    const t = 0.42 + i * 0.045;
    const v = new Mesh(topSlot, M.slot);
    v.rotation.x = -Math.PI / 2 - Math.atan(topSlope);
    v.position.set(0, HOOD.h * (1 - HOOD.drop * t) + 0.012, hoodZAt(t));
    vents.add(v);
  }

  // the band under the screen: the badge, two lamps, the rocker and two knobs, with their legends,
  // then the drive
  const plateMap = canvasTexture(plateCanvas(mark), renderer);
  const plateFace = new MeshStandardMaterial({ color: 0xcfccc4, metalness: 1, roughness: 0.34, map: plateMap });
  const plate = new Mesh(new RoundedBoxGeometry(5.6, 1.48, 0.12, 2, 0.05), [M.metal, M.metal, M.metal, M.metal, plateFace, M.metal]);
  plate.position.set(AT.plate, CHIN, FRONT + 0.04);
  const lampGeo = new RoundedBoxGeometry(0.95, 0.4, 0.16, 2, 0.06);
  const online = new Mesh(lampGeo, M.online);
  online.position.set(AT.online, CHIN + 0.25, FRONT + 0.03);
  const local = new Mesh(lampGeo, M.local);
  local.position.set(AT.local, CHIN + 0.25, FRONT + 0.03);
  const rocker = new Mesh(new RoundedBoxGeometry(1.25, 0.9, 0.62, 2, 0.14), M.umber);
  rocker.position.set(AT.rocker, CHIN + 0.2, FRONT + 0.2);
  rocker.castShadow = true;
  const knobGeo = knurledKnob(0.72, 0.78, 96);
  const capGeo = new CylinderGeometry(0.5, 0.5, 0.05, 48).rotateX(Math.PI / 2).translate(0, 0, 0.8);
  const tickGeo = new PlaneGeometry(0.07, 0.34).translate(0, 0.25, 0.83);
  const tickMat = new MeshBasicMaterial({ color: 0x2a241f });
  const knobs = AT.knobs.map((x, j) => {
    const g = new Group();
    g.position.set(x, CHIN + 0.2, FRONT);
    const m = new Mesh(knobGeo, M.umber);
    m.castShadow = true;
    m.add(new Mesh(capGeo, M.metal), new Mesh(tickGeo, tickMat));
    g.add(m);
    g.userData.knob = { j, m, angle: j ? -0.6 : 0.5 };
    return g;
  });
  const legends = new Mesh(
    new PlaneGeometry(28, 4.4),
    new MeshStandardMaterial({ map: canvasTexture(chinCanvas(), renderer), transparent: true, roughness: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }),
  );
  legends.position.set(0, CHIN, FRONT + 0.006);

  // the floppy drive, with its light and its eject button
  const drive = new Group();
  drive.position.set(DRIVE.x, DRIVE.y, FRONT);
  const bezel = new Mesh(new RoundedBoxGeometry(DRIVE.w, DRIVE.h, 0.36, 2, 0.14), M.drive);
  bezel.position.z = 0.06; // stands a little proud of the front
  bezel.castShadow = bezel.receiveShadow = true;
  const slit = new Mesh(new PlaneGeometry(DRIVE.w - 1.6, 0.3), M.slot);
  slit.position.set(0, 0.3, 0.245);
  const eject = new Mesh(new RoundedBoxGeometry(1.3, 0.46, 0.24, 2, 0.08), M.umber);
  eject.position.set(DRIVE.w / 2 - 1.45, -0.46, 0.28);
  const disk = new Mesh(new RoundedBoxGeometry(0.62, 0.2, 0.08, 2, 0.03), M.disk);
  disk.position.set(-DRIVE.w / 2 + 1.25, -0.46, 0.25);
  drive.add(bezel, slit, eject, disk);

  // the floppy, in the drive's frame: its shutter towards the computer, the label towards you; one
  // corner cut, as on every 3.5-inch disk (and every save icon)
  const floppy = new Group();
  const shell = new Mesh(floppyShell(), M.floppy);
  shell.castShadow = true;
  const shutter = new Mesh(new RoundedBoxGeometry(5.2, DISK.t + 0.04, 3.6, 1, 0.012), M.shutter);
  shutter.position.set(0.3, 0, -DISK.d / 2 + 1.8 - 0.01);
  const opening = new Mesh(new PlaneGeometry(1.25, 2.3).rotateX(-Math.PI / 2), M.medium);
  opening.position.set(0.9, DISK.t / 2 + 0.025, -DISK.d / 2 + 1.55);
  // the write-protect window, in the margin beside the label
  const notch = new Mesh(new PlaneGeometry(0.42, 0.42).rotateX(-Math.PI / 2), M.slot);
  notch.position.set(-DISK.w / 2 + 0.55, DISK.t / 2 + 0.004, DISK.d / 2 - 0.75);
  const label = new Mesh(
    new PlaneGeometry(7.4, 5.6).rotateX(-Math.PI / 2),
    new MeshStandardMaterial({ map: canvasTexture(labelCanvas(penguin), renderer), roughness: 0.78, polygonOffset: true, polygonOffsetFactor: -1 }),
  );
  label.position.set(0, DISK.t / 2 + 0.004, DISK.d / 2 - 3.1);
  floppy.add(shell, shutter, opening, notch, label);
  floppy.rotation.order = 'YXZ';
  floppy.visible = false;
  drive.add(floppy);

  // the tube lights what is in front of it a little
  const spill = new PointLight(0x5dff82, SPILL, 80, 2);
  spill.position.set(0, PANEL.y - 3, FRONT + 6);
  head.add(front, surround, glass, backing, hood, vents, plate, online, local, rocker, ...knobs, legends, drive, spill);

  // ── behaviour ──
  let yawUser = 0;
  let yawVel = 0;
  let bright = 1;
  let power = 1;
  let powerTarget = 1;
  let redrawNeeded = false;
  const redraw = () => { redrawNeeded = true; stage.wake(); };
  const flush = () => {
    if (!redrawNeeded) return;
    redrawNeeded = false;
    tty.draw();
    screenTex.needsUpdate = true;
  };

  // A phone has no keys to listen to: a tap on the screen focuses a field its keyboard types into.
  // The field holds the line, so the keyboard's own backspace and corrections work, and the screen
  // shows it; Enter runs it. It sits on the screen, invisible (hero.css), made on the first tap.
  let field: HTMLInputElement | null = null;
  const focus = () => {
    if (tty.state.focused || powerTarget < 1) return;
    tty.state.focused = true;
    stage.box.classList.add('is-typing');
    redraw();
  };
  const blur = () => {
    if (!tty.state.focused) return;
    tty.state.focused = false;
    stage.box.classList.remove('is-typing');
    if (field && document.activeElement === field) field.blur();
    redraw();
  };
  function keyboard() {
    if (!field) {
      const f = document.createElement('input');
      f.type = 'text';
      f.className = 'tty-field';
      f.tabIndex = -1;
      f.maxLength = 40;
      f.autocomplete = 'off';
      f.spellcheck = false;
      f.enterKeyHint = 'go';
      f.setAttribute('autocapitalize', 'none');
      f.setAttribute('autocorrect', 'off');
      f.addEventListener('input', () => {
        tty.setInput(f.value);
        redraw();
      });
      f.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const action = tty.enter();
          f.value = '';
          act(action);
        } else if (e.key === 'Escape') f.blur();
      });
      // the keyboard closed (its own button, the back gesture): the computer lets go too
      f.addEventListener('blur', blur);
      stage.box.append(f);
      field = f;
    }
    field.value = tty.state.input;
    field.focus({ preventScroll: true });
  }
  // a tap on the canvas while typing must not take the focus from the field, closing the keyboard
  const keepField = (e: MouseEvent) => { if (field && document.activeElement === field) e.preventDefault(); };
  stage.canvas.addEventListener('mousedown', keepField);
  let pending = 0;
  /** Until when the drive's light is on (the clock's time, ms: it must go out where frames are few). */
  let diskUntil = 0;
  function act(action: ReturnType<typeof tty.run>) {
    redraw();
    if (!action) return;
    if (action.kind === 'blur') { blur(); return; }
    if (action.kind === 'eject') {
      if (flop.phase === 'in') { tty.say([copy.disk.ejected], action.raw); toggleDisk(); }
      else tty.say([copy.disk.already], action.raw);
      return;
    }
    const { href } = copy.menu[action.index];
    window.clearTimeout(pending);
    pending = window.setTimeout(() => {
      if (href.startsWith('#')) blur();
      follow(href, reduce);
    }, reduce ? 0 : 420);
  }

  const toggleTheme = () => (document.querySelector('.theme-toggle') as HTMLButtonElement | null)?.click();
  const monitorTarget: Target = {
    id: 'monitor',
    cursor: 'grab',
    drag: (dx) => { yawUser = clamp(yawUser + dx * 0.006, -0.75, 0.75); yawVel = 0; },
    release: (vx) => { yawVel = vx * 0.3; },
  };
  const screenTarget: Target = {
    id: 'screen',
    cursor: 'pointer',
    // a click takes the keyboard (a finger's opens the phone's), and takes down a picture if one is up
    click: (e) => {
      if (tty.hide()) redraw();
      focus();
      if (e && e.pointerType !== 'mouse' && tty.state.focused) keyboard();
    },
    grab: monitorTarget,
  };
  const menuTargets: Target[] = copy.menu.map((_, i) => ({
    id: `menu:${i}`,
    cursor: 'pointer',
    click: () => { if (powerTarget === 1) act(tty.open(i)); },
    grab: monitorTarget,
  }));
  const knobTargets: Target[] = knobs.map((g, j) => {
    const s = g.userData.knob as { j: number; m: Mesh; angle: number };
    return {
      id: `knob:${j}`,
      cursor: 'pointer',
      tip: () => (j === 0 ? copy.knobs.brightness : stage.isDark() ? copy.knobs.light : copy.knobs.dark),
      anchor: () => g.localToWorld(V(0, 0.9, 0.8)),
      click: () => { if (j === 0) bright = 1; else toggleTheme(); },
      drag: j === 0 ? (dx, dy) => { const d = (dx - dy) * 0.016; s.angle -= d; bright = clamp(bright + d * 0.4, 0.45, 1.6); } : undefined,
    };
  });
  const powerTarget_: Target = {
    id: 'power',
    cursor: 'pointer',
    tip: () => (powerTarget ? copy.power.off : copy.power.on),
    anchor: () => rocker.localToWorld(V(0, 0.7, 0.4)),
    click: () => {
      powerTarget = powerTarget ? 0 : 1;
      if (!powerTarget) blur();
      stage.wake(1400);
    },
  };

  // ── the floppy: out with a spring, up to show its label, and back in to be read ──
  // phases: in (hidden) → out (springs out, rests a moment) → up (rises and turns to you) →
  // shown (floats) → down (back to the slot) → back (slides in; the computer reads it)
  type Phase = 'in' | 'out' | 'up' | 'shown' | 'down' | 'back';
  // (`at` in the stage's time, which runs with the frames; `upAt` and `heldAt`, for how long it has
  // been up, in the clock's, which also runs where frames are few)
  const flop = { phase: 'in' as Phase, at: 0, changes: 0, upAt: 0, heldAt: -Infinity, held: false };
  // where the loop rests between changes (reduced motion, a slow machine), these wake it when the
  // disk is due back, when the drive's light is due out and when the picture is due down
  let dueBack = 0;
  let dueLight = 0;
  let dueDown = 0;
  // shown: well in front of the case, over the drive and the controls (the menu stays in sight),
  // a third bigger (a close look at the label), facing the camera
  const POSE = {
    inside: V(0, 0.36, -DISK.d / 2 - 0.4),
    ejected: V(0, 0.36, -DISK.d / 2 + 3.3),
    shown: V(1.9, 11.4, 18),
    // the curve up passes in front of the slot first, so the disk clears it before it turns
    via: V(1, 1.4, 20),
  };
  const SHOWN_SCALE = 1.35;
  /** How long it stays up when nobody points at it (seconds). */
  const SHOWN_FOR = 7;
  const LENGTH: Record<Phase, number> = { in: 0, out: 0.55, up: 0.8, shown: 0, down: 0.6, back: 0.28 };
  const flat = new Quaternion();
  // put away: behind the bezel, where nothing reaches it (the pointer's ray meets the case first)
  floppy.position.copy(POSE.inside);
  const facing = (t: number) =>
    new Quaternion().setFromEuler(new Euler(Math.PI / 2 - 0.26 + 0.03 * Math.sin(t * 1.1), 0.27 + 0.04 * Math.sin(t * 0.8), 0, 'YXZ'));
  const from = { pos: V(), rot: new Quaternion() };
  const bezier = (a: Vector3, c: Vector3, b: Vector3, q: number) =>
    V().addScaledVector(a, (1 - q) * (1 - q)).addScaledVector(c, 2 * (1 - q) * q).addScaledVector(b, q * q);
  function setPhase(phase: Phase) {
    flop.phase = phase;
    flop.at = stage.time;
    flop.changes++;
    floppy.visible = phase !== 'in';
    stage.wake(1600);
    window.clearTimeout(dueBack);
    if (phase === 'shown') {
      flop.upAt = performance.now();
      dueBack = window.setTimeout(() => stage.wake(), SHOWN_FOR * 1000 + 100);
    }
  }
  function toggleDisk() {
    if (flop.phase === 'in') {
      setPhase(reduce ? 'shown' : 'out');
    } else if (flop.phase === 'shown') {
      from.pos.copy(floppy.position);
      from.rot.copy(floppy.quaternion);
      if (reduce) { setPhase('in'); readDisk(); } else setPhase('down');
    }
  }
  // read back in: the screen shows what is on it (the drive's light flickers while it comes down)
  function readDisk() {
    diskUntil = performance.now() + 500;
    window.clearTimeout(dueLight);
    dueLight = window.setTimeout(() => stage.wake(), 530);
    tty.show(penguin, copy.disk.screen, copy.disk.status);
    redraw();
    window.clearTimeout(dueDown);
    dueDown = window.setTimeout(() => stage.wake(), 9100);
  }
  /** Where the floppy is at time t; `held` while the pointer is on it (it stays up). */
  function placeDisk(t: number, held: boolean) {
    const k = (t - flop.at) / (LENGTH[flop.phase] || 1);
    floppy.scale.setScalar(1);
    switch (flop.phase) {
      case 'in':
        floppy.position.copy(POSE.inside);
        floppy.quaternion.copy(flat);
        return;
      case 'out': {
        // a spring: out past its rest and back a little, then still
        const s = Math.min(1, k / 0.45);
        const spring = 1 - Math.cos(s * Math.PI * 1.25) * Math.exp(-s * 4) * (1 - s);
        floppy.position.lerpVectors(POSE.inside, POSE.ejected, Math.min(1.04, spring));
        floppy.quaternion.copy(flat);
        if (k >= 1) setPhase('up');
        return;
      }
      case 'up': {
        const q = smoothstep(0, 1, Math.min(1, k));
        const turn = smoothstep(0.3, 0.95, q);
        floppy.position.copy(bezier(POSE.ejected, POSE.via, POSE.shown, q));
        floppy.quaternion.slerpQuaternions(flat, facing(0), turn);
        floppy.scale.setScalar(1 + (SHOWN_SCALE - 1) * turn);
        if (k >= 1) setPhase('shown');
        return;
      }
      case 'shown': {
        const f = reduce || stage.lowPower ? 0 : t - flop.at;
        floppy.position.copy(POSE.shown);
        floppy.position.y += Math.sin(f * 1.4) * 0.22;
        floppy.quaternion.copy(facing(f));
        floppy.scale.setScalar(SHOWN_SCALE);
        // back in by itself after a while, unless the pointer is on it
        const now = performance.now();
        const due = () => Math.max(flop.upAt + SHOWN_FOR * 1000, flop.heldAt + 2000);
        if (held) {
          flop.heldAt = now;
          flop.held = true;
          return;
        }
        if (flop.held) {
          // the pointer has just left it: where frames are few, one when it is due back
          flop.held = false;
          window.clearTimeout(dueBack);
          dueBack = window.setTimeout(() => stage.wake(), due() - now + 100);
        }
        if (now > due()) toggleDisk();
        return;
      }
      case 'down': {
        const q = smoothstep(0, 1, Math.min(1, k));
        const turn = smoothstep(0.05, 0.7, q);
        floppy.position.copy(bezier(from.pos, POSE.via, POSE.ejected, q));
        floppy.quaternion.slerpQuaternions(from.rot, flat, turn);
        floppy.scale.setScalar(SHOWN_SCALE + (1 - SHOWN_SCALE) * turn);
        if (k >= 1) setPhase('back');
        return;
      }
      case 'back': {
        floppy.position.lerpVectors(POSE.ejected, POSE.inside, smoothstep(0, 1, Math.min(1, k)));
        floppy.quaternion.copy(flat);
        if (k >= 1) { setPhase('in'); readDisk(); }
        return;
      }
    }
  }

  let ejectDown = false;
  const ejectTarget: Target = {
    id: 'eject',
    cursor: 'pointer',
    tip: () => (flop.phase === 'in' ? copy.disk.eject : copy.disk.insert),
    anchor: () => eject.localToWorld(V(0, 0.5, 0.2)),
    setDown: (down) => { ejectDown = down; stage.wake(); },
    click: () => toggleDisk(),
  };
  const diskTarget: Target = {
    id: 'disk',
    cursor: 'pointer',
    tip: () => copy.disk.insert,
    anchor: () => floppy.localToWorld(V(0, 0, -DISK.d / 2 - 0.2)),
    click: () => toggleDisk(),
  };

  function resolve(hit: Intersection): Target | null {
    const o = hit.object;
    // the whole drive works the button: it alone is too small to hit on a phone
    if (o === eject || o === bezel) return ejectTarget;
    if (o.parent === floppy) return flop.phase === 'shown' ? diskTarget : monitorTarget;
    if (o === glass) {
      if (!hit.uv || powerTarget < 1) return screenTarget;
      const q = barrel(hit.uv.x, hit.uv.y);
      const h = tty.hit(q.u, q.v);
      return h.kind === 'item' ? menuTargets[h.index] : screenTarget;
    }
    if (o === rocker) return powerTarget_;
    let x: Object3D | null = o;
    while (x && !x.userData.knob) x = x.parent;
    if (x) return knobTargets[(x.userData.knob as { j: number }).j];
    return monitorTarget;
  }

  // while the computer has the focus, your keyboard types on it
  const editable = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
  const onKeyDown = (e: KeyboardEvent) => {
    if (!tty.state.focused || editable(e.target)) return;
    const r = stage.box.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight) { blur(); return; }
    if (e.key === 'Tab') { blur(); return; }
    const { handled, action } = tty.key(e);
    if (handled) {
      e.preventDefault();
      act(action);
    }
  };
  const onPointerDown = (e: PointerEvent) => { if (e.target !== stage.canvas) blur(); };
  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('pointerdown', onPointerDown, true);

  stage.onTheme((dark) => {
    crt.uniforms.glare.value = dark ? 0.5 : 1;
  });

  let blinkPhase = -1;
  let wasPrinting = false;
  function frame(t: number, dt: number, hover: Target | null, dragging: Target | null) {
    // the turntable: drag with a little inertia, the pointer, and a slow drift back to rest
    if (dragging?.id !== 'monitor') {
      yawUser += yawVel * dt;
      yawVel *= Math.pow(0.03, dt);
      if (Math.abs(yawVel) < 0.05) yawUser += (0 - yawUser) * Math.min(1, dt * 0.35);
      yawUser = clamp(yawUser, -0.75, 0.75);
      // the ease never quite arrives: stop it once what is left cannot be seen, or the floor's
      // shadow would be drawn again every frame for half an hour
      if (Math.abs(yawUser) < 1e-4 && Math.abs(yawVel) < 1e-3) yawUser = yawVel = 0;
    }
    swivel.rotation.y = yawUser + stage.pointer.x * 0.06;

    // the menu item under the pointer lights up
    const h = hover?.id.startsWith('menu:') ? Number(hover.id.slice(5)) : -1;
    if (h !== tty.state.hover) { tty.state.hover = h; redraw(); }
    // the cursor blinks while the computer takes the keyboard (steady where the loop rests between
    // changes: it could stop blinking while hidden)
    const phase = tty.state.focused && !reduce && !stage.lowPower ? Math.floor(t / 0.53) % 2 : 0;
    if (phase !== blinkPhase) { blinkPhase = phase; tty.state.cursorOn = phase === 0; redraw(); }
    // an answer prints a few characters a frame; the drive's light flickers while it does, and a
    // moment after, as a drive finishing a read
    // (and once more when it ends, or its last characters would wait for the next redraw)
    const now = performance.now();
    const printing = tty.printing(now);
    if (printing || wasPrinting) redraw();
    if (printing) diskUntil = Math.max(diskUntil, now + 350);
    wasPrinting = printing;
    flush();
    // (steady where nothing should flicker)
    M.disk.color.set(now < diskUntil && (reduce || Math.sin(t * 41) + Math.sin(t * 17) > -0.8) ? LAMP.red : LAMP.off);

    // power: the picture folds into a line and a dot, and comes back
    power += (powerTarget - power) * (reduce ? 1 : Math.min(1, dt * (powerTarget ? 3.2 : 2.6)));
    if (Math.abs(powerTarget - power) < 0.002) power = powerTarget;
    rocker.rotation.x = powerTarget ? -0.22 : 0.22;
    M.online.color.set(powerTarget ? LAMP.green : LAMP.off);
    M.local.color.set(tty.state.focused ? LAMP.amber : LAMP.off);
    knobs.forEach((g) => { const s = g.userData.knob as { m: Mesh; angle: number }; s.m.rotation.z = s.angle; });
    eject.position.z = ejectDown ? 0.2 : 0.28;
    placeDisk(t, hover === diskTarget);
    // the picture read from the floppy has stayed its time: the menu again
    if (tty.expired()) redraw();
    spill.intensity = SPILL * bright * power * power;

    const u = crt.uniforms;
    u.time.value = t;
    u.bright.value = bright;
    u.power.value = power;
    u.motion.value = reduce || stage.lowPower ? 0 : 1;
  }

  const project = (q: { u: number; v: number }) => {
    // the point of the glass whose picture shows texture point q (undo the barrel)
    let pu = q.u;
    let pv = q.v;
    for (let n = 0; n < 5; n++) {
      const d = barrel(pu, pv);
      pu -= d.u - q.u;
      pv -= d.v - q.v;
    }
    const x = (pu - 0.5) * GLASS.w;
    const y = (pv - 0.5) * GLASS.h;
    const z = GLASS.bulge * (1 - (2 * x / GLASS.w) ** 2) * (1 - (2 * y / GLASS.h) ** 2);
    return glass.localToWorld(V(x, y, z));
  };
  const probe: Terminal['probe'] = {
    screen: () => glass.localToWorld(V(0, 0, GLASS.bulge)),
    menu: (i = 0) => project(tty.itemUv(i)),
    knob: (j = 0) => knobs[j].localToWorld(V(0, 0, 0.8)),
    power: () => rocker.localToWorld(V(0, 0, 0.4)),
    drive: () => drive.localToWorld(V(0, 0, 0.3)),
    eject: () => eject.localToWorld(V(0, 0, 0.14)),
    disk: () => floppy.localToWorld(V(0, 0, 1.5)),
    body: () => front.localToWorld(V(-MON.w / 2 + 1.2, -MON.h / 2 + 1.2, 0.01)),
  };

  function dispose() {
    window.clearTimeout(pending);
    window.clearTimeout(dueBack);
    window.clearTimeout(dueLight);
    window.clearTimeout(dueDown);
    document.removeEventListener('keydown', onKeyDown);
    document.removeEventListener('pointerdown', onPointerDown, true);
    stage.canvas.removeEventListener('mousedown', keepField);
    field?.remove();
    stage.box.classList.remove('is-typing');
  }

  return {
    root,
    swivel,
    framed: [front, hood, plinth, ...knobs],
    changes: () => flop.changes,
    pickables: [front, surround, glass, hood, plinth, plate, rocker, ...knobs, bezel, eject, ...floppy.children],
    resolve,
    frame,
    probe,
    controls: [
      { target: powerTarget_, at: probe.power },
      { target: knobTargets[0], at: () => probe.knob(0) },
      { target: knobTargets[1], at: () => probe.knob(1) },
      { target: ejectTarget, at: probe.eject },
    ],
    dispose,
  };

  // ── drawing ──
  /** The badge: brushed metal, his mark and the model printed in dark ink. */
  function plateCanvas(markImage: HTMLImageElement) {
    const cv = document.createElement('canvas');
    cv.width = 720;
    cv.height = 190;
    const g = cv.getContext('2d', { willReadFrequently: true })!;
    const spaced = g as CanvasRenderingContext2D & { letterSpacing: string };
    // brushed: fine horizontal streaks
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, cv.width, cv.height);
    let seed = 5;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let y = 0; y < cv.height; y++) {
      g.fillStyle = `rgba(120, 116, 108, ${(rnd() * 0.16).toFixed(3)})`;
      g.fillRect(0, y, cv.width, 1);
    }
    // his mark, white on black in the file, printed in dark ink
    const size = 128;
    const m = document.createElement('canvas');
    m.width = m.height = size;
    const mg = m.getContext('2d', { willReadFrequently: true })!;
    mg.drawImage(markImage, 0, 0, size, size);
    const d = mg.getImageData(0, 0, size, size);
    for (let i = 0; i < d.data.length; i += 4) {
      const l = (d.data[i] + d.data[i + 1] + d.data[i + 2]) / 3;
      d.data[i] = 0x2c; d.data[i + 1] = 0x27; d.data[i + 2] = 0x21;
      d.data[i + 3] = Math.min(255, l * 1.4);
    }
    mg.putImageData(d, 0, 0);
    g.drawImage(m, 26, 31);
    g.fillStyle = '#2c2721';
    g.textBaseline = 'alphabetic';
    g.font = `700 70px ${SANS}`;
    spaced.letterSpacing = '4px';
    g.fillText('VT-26', 176, 106);
    g.font = `600 25px ${SANS}`;
    spaced.letterSpacing = '7px';
    g.fillText('MICROCOMPUTER', 179, 150);
    spaced.letterSpacing = '0px';
    return cv;
  }

  /**
   * The floppy's label: cream paper with three stripes in the site's colours, the penguin printed
   * on the left, and its name and what is on it, typed.
   */
  function labelCanvas(image: HTMLImageElement) {
    const cv = document.createElement('canvas');
    cv.width = 740;
    cv.height = 560;
    const g = cv.getContext('2d')!;
    const spaced = g as CanvasRenderingContext2D & { letterSpacing: string };
    g.fillStyle = '#f2eee3';
    g.fillRect(0, 0, cv.width, cv.height);
    ['#62dfd2', '#9c8cff', '#f0b45b'].forEach((c, i) => {
      g.fillStyle = c;
      g.fillRect(0, 30 + i * 17, cv.width, 11);
    });
    // the print, its off-white paper made white so it disappears into the label's (multiply), drawn
    // a few times a little apart so its lines are thick enough to read at the label's size
    const h = 440;
    const w = Math.round(h * (image.width / image.height));
    const ink = document.createElement('canvas');
    ink.width = w;
    ink.height = h;
    const ig = ink.getContext('2d', { willReadFrequently: true })!;
    ig.drawImage(image, 0, 0, w, h);
    const px = ig.getImageData(0, 0, w, h);
    for (let i = 0; i < px.data.length; i++) if (i % 4 !== 3) px.data[i] = Math.min(255, px.data[i] * 1.035);
    ig.putImageData(px, 0, 0);
    g.globalCompositeOperation = 'multiply';
    for (const [dx, dy] of [[0, 0], [2.2, 0], [0, 2.2], [2.2, 2.2], [1.1, 1.1]]) g.drawImage(ink, 26 + dx, 100 + dy);
    g.globalCompositeOperation = 'source-over';
    // near-black and heavier than the page's type: on screen the label is small, and thin grey letters
    // blur into the paper (the title's outline thickens the lightest weight that loads)
    g.fillStyle = g.strokeStyle = '#15120e';
    g.lineJoin = 'round';
    g.textBaseline = 'alphabetic';
    g.font = `italic 500 76px ${SERIF}`;
    g.lineWidth = 2.6;
    g.fillText(copy.disk.label[0], 318, 206);
    g.strokeText(copy.disk.label[0], 318, 206);
    g.fillRect(322, 234, 386, 6);
    g.font = `600 52px ${MONO}`;
    g.fillText(copy.disk.label[1], 320, 318);
    g.fillStyle = '#2e2923';
    g.font = `600 42px ${MONO}`;
    spaced.letterSpacing = '1px';
    g.fillText(copy.disk.label[2], 320, 384);
    spaced.letterSpacing = '0px';
    return cv;
  }

  /** The floppy's body: a slab with rounded corners and one cut, lying flat (y up), centred. */
  function floppyShell() {
    const w = DISK.w - 0.1;
    const d = DISK.d - 0.1;
    const r = 0.25;
    const cut = 0.55;
    // drawn in x and -z: the cut corner is the far right one, by the shutter
    const s = new Shape();
    s.moveTo(-w / 2 + r, -d / 2);
    s.lineTo(w / 2 - r, -d / 2);
    s.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + r);
    s.lineTo(w / 2, d / 2 - cut);
    s.lineTo(w / 2 - cut, d / 2);
    s.lineTo(-w / 2 + r, d / 2);
    s.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - r);
    s.lineTo(-w / 2, -d / 2 + r);
    s.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + r, -d / 2);
    const core = DISK.t - 0.1;
    const geo = new ExtrudeGeometry(s, { depth: core, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2, curveSegments: 6 });
    geo.translate(0, 0, -core / 2);
    geo.rotateX(-Math.PI / 2);
    return geo;
  }

  /** What is printed on the band under the screen: the lamps', the switch's and the knobs' legends. */
  function chinCanvas() {
    const S = 50; // pixels a centimetre
    const cv = document.createElement('canvas');
    cv.width = 28 * S;
    cv.height = 4.4 * S;
    const g = cv.getContext('2d')!;
    const spaced = g as CanvasRenderingContext2D & { letterSpacing: string };
    // x from the band's middle, y up from the controls' line (CHIN)
    const at = (x: number, y: number) => [(x + 14) * S, (2.2 - y) * S] as const;
    g.fillStyle = 'rgba(74, 63, 54, 0.86)';
    g.strokeStyle = 'rgba(74, 63, 54, 0.86)';
    g.font = `600 ${Math.round(0.27 * S)}px ${SANS}`;
    spaced.letterSpacing = '1.5px';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const [label, x, y] of [['ON LINE', AT.online, -0.45], ['LOCAL', AT.local, -0.45], ['POWER', AT.rocker, -0.95]] as const) {
      g.fillText(label, ...at(x, y));
    }
    // brightness: a sun; the theme: a circle half dark
    g.lineWidth = 0.05 * S;
    const [sx, sy] = at(AT.knobs[0], -1.35);
    g.beginPath();
    g.arc(sx, sy, 0.13 * S, 0, Math.PI * 2);
    g.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      g.beginPath();
      g.moveTo(sx + Math.cos(a) * 0.21 * S, sy + Math.sin(a) * 0.21 * S);
      g.lineTo(sx + Math.cos(a) * 0.32 * S, sy + Math.sin(a) * 0.32 * S);
      g.stroke();
    }
    const [cx, cy] = at(AT.knobs[1], -1.35);
    g.beginPath();
    g.arc(cx, cy, 0.27 * S, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(cx, cy, 0.27 * S, Math.PI / 2, (Math.PI * 3) / 2);
    g.closePath();
    g.fill();
    return cv;
  }

  function barrel(u: number, v: number) {
    const cx = u * 2 - 1;
    const cy = v * 2 - 1;
    const f = 1 + GLASS.barrel * (cx * cx + cy * cy);
    return { u: (cx * f) * 0.5 + 0.5, v: (cy * f) * 0.5 + 0.5 };
  }
}

/**
 * The tube's picture. The canvas says how bright each pixel is; this makes it P1 green phosphor:
 * scan lines (one per row of the font's pixels, faded out where the screen is too small to show
 * them), a glow from the texture's blurrier mipmaps, a whiter core where it is brightest, a raster
 * with rounded corners, a slow rolling band and the power-off fold, and the glass on top (a dark
 * tint, a soft window reflection, a rim of fresnel).
 */
function crtMaterial(map: Texture, raster: { top: number; line: number }) {
  return new ShaderMaterial({
    uniforms: {
      map: { value: map },
      time: { value: 0 },
      bright: { value: 1 },
      power: { value: 1 },
      glare: { value: 1 },
      motion: { value: 1 },
      top: { value: raster.top },
      line: { value: raster.line },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vN = normalize(mat3(modelMatrix) * normal);
        vV = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      uniform float time, bright, power, glare, motion, top, line;
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vV;
      vec2 barrel(vec2 uv) {
        vec2 c = uv * 2.0 - 1.0;
        c *= 1.0 + ${GLASS.barrel.toFixed(3)} * dot(c, c);
        return c * 0.5 + 0.5;
      }
      float box(vec2 p, vec2 b, float r) {
        vec2 d = abs(p) - b + r;
        return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
      }
      void main() {
        vec2 uv = barrel(vUv);
        // power: the picture folds into a bright line, then a dot, then goes dark
        float sy = mix(0.006, 1.0, smoothstep(0.42, 1.0, power));
        float sx = mix(0.012, 1.0, smoothstep(0.12, 0.42, power));
        float fade = smoothstep(0.0, 0.12, power);
        vec2 q = (uv - 0.5) / vec2(sx, sy) + 0.5;
        vec3 col = vec3(0.0);
        // the raster, its corners rounded like a tube's
        float inside = 1.0 - smoothstep(-0.018, 0.0, box(q - 0.5, vec2(0.492, 0.488), 0.07));
        if (inside > 0.0) {
          float ink = texture2D(map, q).r;
          float glow = texture2D(map, q, 2.0).r * 0.6 + texture2D(map, q, 4.2).r * 0.5;
          // the beam draws a line per row of the font's pixels; past ~2 screen pixels a line
          // they would shimmer, so they fade into their average
          float y = ((1.0 - q.y) - top) / line;
          float aa = 1.0 - smoothstep(0.36, 0.6, fwidth(y));
          float beam = 0.5 + 0.5 * cos(6.28318 * (fract(y) - 0.5));
          float scan = mix(1.0, (0.3 + 0.7 * beam) / 0.65, aa);
          float roll = fract(q.y * 0.6 - time * 0.07);
          float band = 1.0 + motion * 0.03 * smoothstep(0.0, 0.12, roll) * smoothstep(0.32, 0.12, roll);
          float flick = 1.0 + motion * 0.01 * sin(time * 47.0);
          float gain = bright * fade * band * flick * (1.0 + (1.0 - sy) * 2.5);
          float e = ink * scan * gain;
          vec3 phosphor = vec3(0.09, 1.0, 0.24);
          col = phosphor * (e * 0.8 + glow * gain * 0.45);
          col += vec3(0.5, 0.3, 0.45) * pow(max(e - 0.75, 0.0), 1.6) * 0.5;
          // a lit raster is never quite black
          col += vec3(0.004, 0.011, 0.006) * gain;
          col *= inside;
        }
        // the glass: a dark tint, a soft window reflection up left, a fresnel rim
        col += vec3(0.010, 0.013, 0.012);
        float facing = clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0);
        float fres = pow(1.0 - facing, 3.0);
        vec2 w = (vUv - vec2(0.3, 0.8)) * vec2(0.8, 2.4);
        float spot = smoothstep(0.32, 0.0, length(w));
        col += vec3(0.92, 0.96, 1.0) * (spot * 0.036 + fres * 0.2) * glare;
        vec2 d = vUv - 0.5;
        col *= 1.0 - dot(d, d) * 0.55;
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
    toneMapped: false,
  });
}
