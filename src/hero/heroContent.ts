import { talks } from '../events';
import { ARGENTINA_TIME_ZONE, splitTalks } from '../eventSchedule';
import { localePath } from '../site';
import { socialLinks, type Language } from '../siteContent';

/**
 * What the hero's computer says and where it leads, in each language. Its menu is the site's menu
 * (click an option or type its number) and its little shell answers a few commands.
 * Everything comes from the site's content files; this only shapes it for the 3D.
 */

export type MenuItem = {
  /** The number that opens it: 1…9, then 0. */
  key: string;
  label: string;
  href: string;
};

export type TtyCopy = {
  host: string;
  tty: string;
  prompt: string;
  /** Status line while nobody is typing, with a mouse and with a finger. */
  idle: string;
  idleTouch: string;
  /** A phone's hint, after the prompt (it has no status line): at most 14 characters. */
  tapToType: string;
  /** Status line while the computer takes the keyboard. */
  typing: string;
  /** Output when an option opens. */
  opening: (label: string) => string;
  help: string[];
  whoami: string[];
  next: string[];
  /** The longer answers again for a phone's screen, whose lines take 27 characters. */
  phone: { help: string[]; whoami: string[]; next: string[] };
  sudo: string[];
  nice: string;
  bye: string;
  hello: string;
  notFound: (cmd: string) => string;
  date: () => string;
  /** Words that open a menu item (both languages), to its index. */
  aliases: Record<string, number>;
};

export type HeroCopy = {
  menu: MenuItem[];
  tty: TtyCopy;
  knobs: { brightness: string; dark: string; light: string };
  power: { off: string; on: string };
  /**
   * The floppy: the eject button's and the disk's tips, what the shell says, its label's lines, and
   * what the screen says beside the picture read from it (lines of at most 15 characters, for the
   * phone's screen) and under it.
   */
  disk: { eject: string; insert: string; ejected: string; already: string; label: string[]; screen: string[]; status: string };
};

const social = (name: string) => socialLinks.find((link) => link.name === name)!.href;

const short = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
/** Words in lines of at most `cols` characters, and at most `max` lines (the last one shortened). */
function wrap(text: string, cols: number, max: number) {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    if (line && `${line} ${word}`.length > cols) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  lines.push(line);
  return lines.length > max ? [...lines.slice(0, max - 1), short(lines.slice(max - 1).join(' '), cols)] : lines;
}

const LABELS: Record<Language, string[]> = {
  es: ['experiencia', 'proyectos', 'charlas', 'agenda', 'libro', 'vt security', 'youtube', 'github', 'linkedin', 'mail'],
  en: ['experience', 'projects', 'talks', 'events', 'book', 'vt security', 'youtube', 'github', 'linkedin', 'mail'],
};
const EXTRA_ALIASES: Record<string, number> = {
  exp: 0, proy: 1, proj: 1, eventos: 3, vt: 5, vtsecurity: 5, 'vt-security': 5, yt: 6, gh: 7, in: 8,
  email: 9, contacto: 9, contact: 9,
};

export function heroCopy(language: Language, today: string): HeroCopy {
  const es = language === 'es';
  const href = (path: string) => localePath(language, path);
  const { upcoming } = splitTalks(talks, today);
  const next = upcoming.find((talk) => talk.status !== 'closed');

  const targets = [
    '#experience', '#research', '#talks', href('/eventos'), href('/libro'), '#vt-security',
    social('YouTube'), social('GitHub'), social('LinkedIn'), '#contact',
  ];
  const menu: MenuItem[] = LABELS[language].map((label, i) => ({
    key: String((i + 1) % 10),
    label,
    href: targets[i],
  }));

  const aliases: Record<string, number> = { ...EXTRA_ALIASES };
  for (const list of Object.values(LABELS)) list.forEach((label, i) => { aliases[label] = i; });

  const dayFormat = new Intl.DateTimeFormat(es ? 'es-AR' : 'en-US', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  // the day and the place, then the title on up to two lines (a whole answer of three hides the echo)
  const nextLines = next
    ? [short(`${dayFormat.format(new Date(`${next.date}T12:00:00Z`)).replace(/\./g, '')} · ${next.event}`.toLowerCase(), 36), ...wrap(next.title[language], 36, 2)]
    : [es ? 'no hay charlas agendadas.' : 'no talks scheduled.'];

  // on a phone: the day, the place, and the title on up to three lines
  const nextPhone = next
    ? [dayFormat.format(new Date(`${next.date}T12:00:00Z`)).replace(/\./g, '').toLowerCase(), short(next.event.toLowerCase(), 27), ...wrap(next.title[language], 27, 3)]
    : [es ? 'no hay charlas agendadas.' : 'no talks scheduled.'];

  const clockFormat = new Intl.DateTimeFormat(es ? 'es-AR' : 'en-US', {
    weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: ARGENTINA_TIME_ZONE,
  });

  const tty: TtyCopy = {
    host: 'VALENTÍN TORASSA',
    tty: 'TTY1',
    prompt: 'valen@vt:~$',
    idle: es ? 'hacé clic y escribí · ayuda' : 'click and type · help',
    idleTouch: es ? 'tocá la pantalla y escribí · ayuda' : 'tap the screen and type · help',
    tapToType: es ? 'tocá y escribí' : 'tap and type',
    typing: es ? 'un número o un comando · esc sale' : 'a number or a command · esc leaves',
    opening: (label) => (es ? `abriendo ${label}…` : `opening ${label}…`),
    // every line fits the screen's 36 columns
    help: es
      ? ['1-0 o un nombre abre esa parte', 'ls · whoami · proxima · date', 'eject · clear · exit']
      : ['1-0 or a name opens that part', 'ls · whoami · next · date', 'eject · clear · exit'],
    whoami: es
      ? ['valentín torassa colombero · rosario', 'ciberseguridad · backend · linux']
      : ['valentín torassa colombero · rosario', 'cybersecurity · backend · linux'],
    next: nextLines,
    phone: {
      help: es
        ? ['1-0 o un nombre te lleva', 'ls · whoami · proxima', 'date · eject · clear · exit']
        : ['1-0 or a name takes you', 'ls · whoami · next · date', 'eject · clear · exit'],
      whoami: es
        ? ['valentín torassa colombero', 'rosario', 'ciberseguridad', 'backend · linux']
        : ['valentín torassa colombero', 'rosario', 'cybersecurity', 'backend · linux'],
      next: nextPhone,
    },
    sudo: es
      ? ['valen no está en sudoers.', 'este incidente será reportado.']
      : ['valen is not in the sudoers file.', 'this incident will be reported.'],
    nice: es ? 'buen intento.' : 'nice try.',
    bye: es ? 'chau.' : 'bye.',
    hello: es ? 'hola. probá ayuda.' : 'hi. try help.',
    notFound: (cmd) => (es ? `${short(cmd, 10)}: no existe · probá ayuda` : `${short(cmd, 10)}: not found · try help`),
    date: () => `${clockFormat.format(new Date()).replace(/\./g, '').toLowerCase()} · rosario`,
    aliases,
  };

  return {
    menu,
    tty,
    knobs: es
      ? { brightness: 'Girala: brillo', dark: 'Apretala: modo oscuro', light: 'Apretala: modo claro' }
      : { brightness: 'Turn it: brightness', dark: 'Press it: dark mode', light: 'Press it: light mode' },
    power: es ? { off: 'Apagar', on: 'Encender' } : { off: 'Turn off', on: 'Turn on' },
    disk: es
      ? {
          eject: 'Apretalo: sale el disquete',
          insert: 'Tocalo: vuelve a entrar',
          ejected: 'expulsando el disquete…',
          already: 'el disquete ya está afuera.',
          label: ['VT Security', 'pinguino.img', '1.44 MB'],
          screen: ['PINGUINO.IMG', '1 bit', '', 'el pingüino', 'de vt security'],
          status: 'una tecla o un clic vuelve al menú',
        }
      : {
          eject: 'Press it: eject the floppy',
          insert: 'Click it: put it back',
          ejected: 'ejecting the floppy…',
          already: 'the floppy is already out.',
          label: ['VT Security', 'penguin.img', '1.44 MB'],
          screen: ['PENGUIN.IMG', '1 bit', '', 'the vt security', 'penguin'],
          status: 'any key or click: back to the menu',
        },
  };
}
