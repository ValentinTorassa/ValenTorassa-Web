// Franja animada para el pie de una página: el pingüino flotando entre puntos, con el fondo
// del tema de la página para que no se note dónde empieza.
//
// - Pixeles enteros: cada pixel fino mide un número entero de pixeles del dispositivo, elegido
//   para que en el alto de la franja entren unos 210, así el pixel art no se ve borroso.
// - Se dibuja a 12 cuadros por segundo solo mientras se ve y la pestaña está al frente.
// - Con «reducir movimiento» queda un cuadro fijo.
// - El loop de 24 s arranca la primera vez que la franja asoma, así el saludo llega cuando uno
//   llega al pie, y no según cuánto tiempo lleva abierta la página.
//
// Uso: const band = mountSpaceBand(canvas, { name: 'papel', bg: '#ffffff' });
//      band.setPalette({ name: 'noche', bg: '#0b0c0e' });  band.destroy();
// El canvas va dentro de un contenedor con alto fijo y overflow: hidden.
import { createScene, PALETTES, FPS } from './scene.js';

const STILL_T = 7; // el cuadro fijo: ojos abiertos, sin estrella fugaz

export function mountSpaceBand(canvas, look) {
  const box = canvas.parentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let current = look;
  let scene = null;
  let ctx = null;
  let buf = null;
  let image = null;
  let visible = false;
  let raf = 0;
  let last = -1;
  let size = '';
  let start = -1; // performance.now() de la primera vez que la franja asoma; antes, el cuadro 0

  const palette = () => ({ ...PALETTES[current.name], bg: current.bg });

  function draw(t) {
    if (!scene) return;
    scene.render(t, buf);
    ctx.putImageData(image, 0, 0);
  }

  function build() {
    const cssW = box.clientWidth;
    const cssH = box.clientHeight;
    if (!cssW || !cssH) return;
    const dpr = window.devicePixelRatio || 1;
    // pixeles del dispositivo por pixel fino: que en el alto entren unos 210 (el pingüino mide ~100)
    const k = Math.max(1, Math.round((cssH * dpr) / 210));
    const w = Math.ceil((cssW * dpr) / k);
    const h = Math.ceil((cssH * dpr) / k);
    const key = `${w}x${h}x${k}x${dpr}`;
    if (key !== size) {
      size = key;
      canvas.width = w;
      canvas.height = h;
      canvas.style.width = `${(w * k) / dpr}px`;
      canvas.style.height = `${(h * k) / dpr}px`;
      ctx = canvas.getContext('2d', { alpha: false });
      buf = new Uint32Array(w * h);
      image = new ImageData(new Uint8ClampedArray(buf.buffer), w, h);
    }
    scene = createScene({ width: w, height: h, palette: palette(), layout: 'band' });
    last = -1;
    draw(reduced.matches ? STILL_T : frameAt(performance.now()) / FPS);
  }

  const frameAt = (ms) => (start < 0 ? 0 : Math.floor((Math.max(0, ms - start) / 1000) * FPS));

  function tick(ms) {
    raf = 0;
    if (!visible || document.hidden || reduced.matches) return;
    raf = requestAnimationFrame(tick);
    const f = frameAt(ms);
    if (f === last) return;
    last = f;
    draw(f / FPS);
  }

  function play() {
    if (!raf && visible && !document.hidden && !reduced.matches) raf = requestAnimationFrame(tick);
  }

  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  const io = new IntersectionObserver(
    (entries) => {
      visible = entries.some((e) => e.isIntersecting);
      if (visible && start < 0) start = performance.now();
      if (visible) play();
      else stop();
    },
    { rootMargin: '120px 0px' },
  );
  let pending = 0;
  const ro = new ResizeObserver(() => {
    if (pending) return;
    pending = requestAnimationFrame(() => {
      pending = 0;
      build();
    });
  });
  const onVisibility = () => (document.hidden ? stop() : play());
  const onMotion = () => {
    stop();
    draw(reduced.matches ? STILL_T : frameAt(performance.now()) / FPS);
    play();
  };

  build();
  io.observe(box);
  ro.observe(box);
  document.addEventListener('visibilitychange', onVisibility);
  reduced.addEventListener('change', onMotion);

  return {
    setPalette(next) {
      if (next.name === current.name && next.bg === current.bg) return;
      current = next;
      build();
    },
    destroy() {
      stop();
      if (pending) cancelAnimationFrame(pending);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      reduced.removeEventListener('change', onMotion);
      scene = null;
    },
  };
}
