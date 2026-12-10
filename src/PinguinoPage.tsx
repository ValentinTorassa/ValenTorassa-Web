import { Moon, Sun } from 'lucide-react';
import { SpaceBand } from './SpaceBand';
import { currentTheme, setTheme, useTheme } from './theme';

/**
 * /pinguino: the band from under the footer on its own, to share by link. The same component and
 * theme switch as the rest of the site; here the band is taller and also fades out at its lower
 * edge, because the page goes on below it. Not in the sitemap, and noindex (pinguino.html).
 */
export default function PinguinoPage() {
  const theme = useTheme();
  return (
    <main className="pinguino">
      <button
        type="button"
        className="theme-toggle pinguino-theme"
        aria-label="Modo oscuro"
        aria-pressed={theme === 'dark'}
        title="Modo oscuro"
        onClick={() => setTheme(currentTheme() === 'dark' ? 'light' : 'dark')}
      >
        <Moon className="icon-moon" aria-hidden="true" />
        <Sun className="icon-sun" aria-hidden="true" />
      </button>
      <SpaceBand />
      <div className="pinguino-caption">
        <h1>Pingüino en el espacio</h1>
        <p>
          Vive al pie de <a href="/">valentorassa.com</a> y del blog de{' '}
          <a href="https://vtsecurity.com.ar/">VT&nbsp;Security</a>.
        </p>
      </div>
    </main>
  );
}
