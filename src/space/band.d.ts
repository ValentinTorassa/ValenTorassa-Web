export type BandLook = {
  /** Una paleta de scene.js: noche, tinta, papel, fosforo, ambar o vt. */
  name: string;
  /** El fondo de la página, para que la franja no tenga borde. */
  bg: string;
};

export type SpaceBand = {
  setPalette(look: BandLook): void;
  destroy(): void;
};

export function mountSpaceBand(canvas: HTMLCanvasElement, look: BandLook): SpaceBand;
