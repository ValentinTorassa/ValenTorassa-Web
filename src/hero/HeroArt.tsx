import { useEffect, useRef } from 'react';
import { todayInArgentina } from '../eventSchedule';
import type { Language } from '../siteContent';
import { canDraw3D } from './gl';
import './hero.css';

type HeroArtProps = { language: Language };

/** Past this width the picture stands beside the text (home.css), not above it. */
const SIDE_BY_SIDE = '(min-width: 900px)';

/** How far right the text beside the picture reaches: its longest line, its widest button. */
function textRight(copy: Element) {
  let right = 0;
  const range = document.createRange();
  const walk = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    if (!node.textContent?.trim()) continue;
    range.selectNodeContents(node);
    for (const rect of range.getClientRects()) right = Math.max(right, rect.right);
  }
  for (const el of copy.querySelectorAll('a, button')) right = Math.max(right, el.getBoundingClientRect().right);
  return right;
}

/**
 * Beside the text, the picture's box starts just past where the text ends (the name wraps
 * differently with the window's size), and ends before the window's edge. hero.css has the box
 * for the common case; this only moves it.
 */
function besideText(stage: HTMLElement) {
  const art = stage.parentElement;
  const copy = stage.closest('.hero')?.querySelector('.hero-copy');
  if (!art || !copy) return () => undefined;
  const wide = window.matchMedia(SIDE_BY_SIDE);
  const place = () => {
    if (!wide.matches) {
      stage.style.left = stage.style.right = '';
      return;
    }
    const a = art.getBoundingClientRect();
    const left = textRight(copy) + 16 - a.left;
    const right = Math.max(-0.14 * a.width, a.right - (document.documentElement.clientWidth - 8));
    stage.style.left = `${Math.round(left)}px`;
    stage.style.right = `${Math.round(right)}px`;
  };
  place();
  const resize = new ResizeObserver(place);
  resize.observe(copy);
  resize.observe(art);
  // the text's own font arrives late (its stylesheet loads after the page) and can change how far
  // its lines run without changing the box's size
  document.fonts?.addEventListener('loadingdone', place);
  void document.fonts?.ready.then(place);
  return () => {
    resize.disconnect();
    document.fonts?.removeEventListener('loadingdone', place);
  };
}

/**
 * The hero's 3D picture. The static page carries the box with a still picture of the scene (a
 * poster per language and theme, hero.css); three.js and the models load right after hydration
 * and the canvas fades in over it. Without WebGL, with WebGL drawn in software, or if anything
 * fails, the poster stays (`is-static`): every link in the
 * computer's menu is also in the page.
 */
export function HeroArt({ language }: HeroArtProps) {
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => (stageRef.current ? besideText(stageRef.current) : undefined), []);

  useEffect(() => {
    const box = stageRef.current;
    if (!box) return;
    let gone = false;
    let hero: { dispose: () => void } | null = null;
    if (!canDraw3D()) {
      box.closest('.hero-art')?.classList.add('is-static');
      return undefined;
    }
    import('./scene')
      .then(({ mountHero }) => (gone ? null : mountHero(box, language, todayInArgentina())))
      .then((mounted) => {
        if (!mounted) return;
        if (gone) {
          mounted.dispose();
          return;
        }
        hero = mounted;
        (window as Window & { __vtHero?: typeof mounted }).__vtHero = mounted;
      })
      .catch((error: unknown) => {
        box.closest('.hero-art')?.classList.add('is-static');
        if (import.meta.env.DEV) console.warn('hero:', error);
      });
    return () => {
      gone = true;
      hero?.dispose();
    };
  }, [language]);

  return (
    <div className="hero-art">
      <div ref={stageRef} className="stage3d" aria-hidden="true" />
    </div>
  );
}
