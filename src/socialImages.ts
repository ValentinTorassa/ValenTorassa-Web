/**
 * Share images (1200×630) in public/. A new design gets a new file name, so
 * networks that cache the old image by URL pick the new one up.
 */
export const socialImages = {
  /** Drawn by scripts/generate-site-og.mjs (the home is the page itself; the other two, scripts/site-og/card.html). */
  home: { es: '/og-valentin-torassa-2026-12.jpg', en: '/og-valentin-torassa-2026-12-en.jpg' },
  charlas: { es: '/og-charlas-2026-12.jpg', en: '/og-charlas-2026-12-en.jpg' },
  eventos: { es: '/og-eventos-2026-12.jpg', en: '/og-eventos-2026-12-en.jpg' },
  /** Drawn by scripts/generate-libro-og.mjs from scripts/libro-og/card.html. */
  libro: '/og-libro-2026-12.jpg',
  /** Drawn by scripts/generate-links-og.mjs from scripts/links-og/card.html. */
  links: '/og-links-2026-11.jpg',
  /** Drawn by scripts/generate-talk-og.py. The PNG twins stay for the public decks, which point at them. */
  talk: (id: string) => `/og-charlas/${id}.jpg`,
} as const;

export const SOCIAL_IMAGE_SIZE = { width: 1200, height: 630 } as const;
