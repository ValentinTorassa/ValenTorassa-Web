import type { Intersection, Object3D, Vector3 } from 'three';

/**
 * Something you can point at in the hero: a key, a knob, a menu item on the screen. The hero's pointer
 * controller (scene.ts) finds it under the cursor, shows its tip and routes clicks and drags to it.
 */
export type Target = {
  /** Stable id, so hovering the same thing twice is not a change. */
  id: string;
  cursor: 'pointer' | 'grab';
  tip?: () => string | null;
  anchor?: () => Vector3 | null;
  /** Pressed look while the button is down. */
  setDown?: (down: boolean) => void;
  /** A press and release on it; the release's event says whether a finger did it. */
  click?: (e?: PointerEvent) => void;
  /** Called while dragging past the threshold, with the move in pixels. */
  drag?: (dx: number, dy: number) => void;
  /** End of a drag, with the last horizontal speed in px/frame. */
  release?: (vx: number) => void;
  /** Dragging this moves that instead (a key or the strip moves the whole deck). */
  grab?: Target;
};

/** One object of the hero. */
export type Part = {
  root: Object3D;
  pickables: Object3D[];
  resolve: (hit: Intersection) => Target | null;
  frame: (t: number, dt: number, hover: Target | null, dragging: Target | null) => void;
  dispose?: () => void;
};

/** Where links from the hero go: in-page anchors scroll, site pages open here, profiles in a new tab. */
export function follow(href: string, reduceMotion: boolean) {
  if (href.startsWith('#')) {
    document.querySelector(href)?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
    history.replaceState(history.state, '', href);
  } else if (href.startsWith('/')) {
    window.location.assign(href);
  } else {
    window.open(href, '_blank', 'noopener');
  }
}
