import { useEffect, useState } from 'react';

/**
 * The page is dark unless the visitor picked the white one with the sun in the header. Each HTML
 * template ships with <html data-theme="dark">; the choice is kept here, and the inline script in
 * each template applies a white choice before the first paint, so a white page never flashes dark:
 *
 *   try{if(localStorage.getItem('vt-theme')==='light')delete document.documentElement.dataset.theme}catch(e){}
 *
 * That exact text is hashed in vercel.json's script-src. Change it in every template and in the
 * policy at once (the e2e test prints the hash to use).
 */
export const THEME_KEY = 'vt-theme';
export type Theme = 'light' | 'dark';

const THEME_COLORS: Record<Theme, string> = { light: '#ffffff', dark: '#0b0c0e' };

export function currentTheme(): Theme {
  return typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

export function setTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === 'dark') root.dataset.theme = 'dark';
  else delete root.dataset.theme;
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage can be off (private mode): the page still switches, it just will not remember.
  }
  syncThemeColor(theme);
  window.dispatchEvent(new CustomEvent<Theme>('themechange', { detail: theme }));
}

function syncThemeColor(theme: Theme) {
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme]);
}

/** The theme in use. Starts as `dark` (what the static HTML is rendered with) and catches up after hydration. */
export function useTheme(): Theme {
  const [theme, setThemeState] = useState<Theme>('dark');
  useEffect(() => {
    const sync = () => setThemeState(currentTheme());
    sync();
    syncThemeColor(currentTheme());
    window.addEventListener('themechange', sync);
    return () => window.removeEventListener('themechange', sync);
  }, []);
  return theme;
}
