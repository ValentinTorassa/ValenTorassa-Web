import { useEffect, useRef } from 'react';
import type { BandLook, SpaceBand as Band } from './space/band';
import { currentTheme, useTheme, type Theme } from './theme';

/**
 * Tux in a space helmet, floating among dots under the footer: pixel art drawn on a canvas by
 * src/space (the same engine as the wallpapers). The engine is its own chunk, loaded only when the
 * footer is close, and the band only animates while it shows. It takes the page background of each
 * theme, so it has no visible edge.
 */
const LOOKS: Record<Theme, BandLook> = {
  light: { name: 'papel', bg: '#ffffff' },
  dark: { name: 'noche', bg: '#0b0c0e' },
};

export function SpaceBand() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const band = useRef<Band | null>(null);
  const theme = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        void import('./space/band.js').then(({ mountSpaceBand }) => {
          if (!cancelled) band.current = mountSpaceBand(canvas, LOOKS[currentTheme()]);
        });
      },
      { rootMargin: '600px 0px' },
    );
    io.observe(canvas);
    return () => {
      cancelled = true;
      io.disconnect();
      band.current?.destroy();
      band.current = null;
    };
  }, []);

  useEffect(() => {
    band.current?.setPalette(LOOKS[theme]);
  }, [theme]);

  return (
    <div className="space-band" aria-hidden="true">
      <canvas ref={canvasRef} />
    </div>
  );
}
