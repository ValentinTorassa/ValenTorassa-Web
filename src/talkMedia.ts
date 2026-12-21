import type { Localized, Talk } from './events';
import { slidesReleased } from './eventSchedule';
import { localePath } from './site';
import type { Language } from './siteContent';

/**
 * What /charlas shows for each talk, keyed by the talk's id in events.ts.
 *
 * - still + thumb: 16:9 crops of the Tux of the talk's announcement (every
 *   talk has its own style), framed on the Tux: still fills the screen before
 *   the day, thumb is the "character" in the selector.
 * - reel + poster: a short muted loop of the deck (its animations, or a
 *   crossfade of a few slides for a static deck). Like the slides link, it is
 *   shown from slidesReleaseDate (or the talk day by default).
 * - cover: a still of the deck for past talks that have no Tux.
 * - page: the first page of the talk's paper (src/research.ts), shown on the
 *   screen of a past talk that has no deck.
 * - slides: how many slides the deck has, shown in the stats.
 * - code: the repository the talk is built on.
 * - checklist: a download the talk promised (checklist, handout), shown like
 *   the code link, from the talk's day on.
 * - icon: the lucide icon the background dots draw for the talk.
 * - deck: public/charlas/<id>/slides.html, the deck as presented, animations and
 *   all, with the speaker notes taken out. Enter on /charlas opens it, from the
 *   talk's day on; the PDF in Drive stays as the download.
 * - photos: pictures from the talk itself (the room, a gift), in a strip under
 *   the talk's links from the talk's day on. src is the photo a click opens,
 *   at most 1600px on its long side; thumb a small copy with the same
 *   proportions for the strip; width and height are src's, so the strip keeps
 *   its place while they load. alt describes the picture and the optional
 *   caption goes under it once open, both in the two languages. WebP without
 *   EXIF or GPS data.
 *
 * Files live in public/charlas/<id>/. A talk missing here still appears, with
 * an icon made from its event name.
 */
export type TalkIcon =
  | 'terminal' | 'lock' | 'shield' | 'pull-request' | 'key' | 'castle' | 'webhook' | 'flame'
  | 'branch' | 'chat' | 'workflow' | 'layers' | 'link' | 'users' | 'cap' | 'book';

export type TalkPhoto = {
  src: string;
  thumb: string;
  width: number;
  height: number;
  alt: Localized;
  caption?: Localized;
};

export type TalkMedia = {
  /** The shape the dots draw behind the screen. */
  icon?: TalkIcon;
  still?: string;
  thumb?: string;
  reel?: string;
  poster?: string;
  cover?: string;
  page?: string;
  slides?: number;
  code?: string;
  checklist?: string;
  /** The deck itself, hosted here with its animations and without speaker notes. */
  deck?: string;
  /** Pictures from the talk, in the order the strip shows them. */
  photos?: TalkPhoto[];
};

const base = (id: string) => `/charlas/${id}`;
const firewall = 'https://github.com/ValentinTorassa/VT-Agent-Firewall';

export const talkMedia: Record<string, TalkMedia> = {
  'uai-defensa-trabajo-final-2026': {
    deck: `${base('uai-defensa-trabajo-final-2026')}/slides`,
    code: 'https://github.com/ValentinTorassa/blackice',
    icon: 'cap',
    still: `${base('uai-defensa-trabajo-final-2026')}/still.webp`,
    thumb: `${base('uai-defensa-trabajo-final-2026')}/thumb.webp`,
    reel: `${base('uai-defensa-trabajo-final-2026')}/reel.mp4`,
    poster: `${base('uai-defensa-trabajo-final-2026')}/poster.webp`,
    slides: 16,
  },
  'libro-tecnoteca-2026': {
    deck: `${base('libro-tecnoteca-2026')}/slides`,
    icon: 'book',
    still: `${base('libro-tecnoteca-2026')}/still.webp`,
    thumb: `${base('libro-tecnoteca-2026')}/thumb.webp`,
    reel: `${base('libro-tecnoteca-2026')}/reel.mp4`,
    poster: `${base('libro-tecnoteca-2026')}/poster.webp`,
    slides: 15,
  },
  'uai-seguridad-final-2026': {
    deck: `${base('uai-seguridad-final-2026')}/slides`,
    icon: 'key',
    still: `${base('uai-seguridad-final-2026')}/still.webp`,
    thumb: `${base('uai-seguridad-final-2026')}/thumb.webp`,
    reel: `${base('uai-seguridad-final-2026')}/reel.mp4`,
    poster: `${base('uai-seguridad-final-2026')}/poster.webp`,
    slides: 25,
  },
  'convergente-2026': {
    deck: `${base('convergente-2026')}/slides`,
    icon: 'branch',
    still: `${base('convergente-2026')}/still.webp`,
    thumb: `${base('convergente-2026')}/thumb.webp`,
    slides: 16,
  },
  'rossec-2026': {
    deck: `${base('rossec-2026')}/slides`,
    icon: 'key',
    still: `${base('rossec-2026')}/still.webp`,
    thumb: `${base('rossec-2026')}/thumb.webp`,
    slides: 15,
    code: firewall,
  },
  'instituto-san-pablo-2026': {
    deck: `${base('instituto-san-pablo-2026')}/slides`,
    icon: 'layers',
    still: `${base('instituto-san-pablo-2026')}/still.webp`,
    thumb: `${base('instituto-san-pablo-2026')}/thumb.webp`,
    reel: `${base('instituto-san-pablo-2026')}/reel.mp4`,
    poster: `${base('instituto-san-pablo-2026')}/poster.webp`,
    slides: 15,
    photos: [
      {
        src: `${base('instituto-san-pablo-2026')}/photo-charla.webp`,
        thumb: `${base('instituto-san-pablo-2026')}/photo-charla-thumb.webp`,
        width: 1280,
        height: 720,
        alt: {
          es: 'Valentín dando la charla frente a la slide de la clave en el código',
          en: 'Valentín giving the talk in front of the slide about the key left in the code',
        },
        caption: { es: 'Riesgo 1, claves y contraseñas.', en: 'Risk 1, keys and passwords.' },
      },
      {
        src: `${base('instituto-san-pablo-2026')}/photo-mate-tux.webp`,
        thumb: `${base('instituto-san-pablo-2026')}/photo-mate-tux-thumb.webp`,
        width: 900,
        height: 1200,
        alt: {
          es: 'Mate de madera con Tux grabado, regalo del instituto',
          en: 'Wooden mate with Tux engraved on it, a gift from the institute',
        },
        caption: { es: 'El mate que me regaló el instituto.', en: 'The mate the institute gave me.' },
      },
      {
        src: `${base('instituto-san-pablo-2026')}/photo-mate-grabado.webp`,
        thumb: `${base('instituto-san-pablo-2026')}/photo-mate-grabado-thumb.webp`,
        width: 900,
        height: 1200,
        alt: {
          es: 'La virola del mate con el grabado Instituto Superior San Pablo N°9112',
          en: 'The rim of the mate, engraved Instituto Superior San Pablo N°9112',
        },
        caption: { es: 'Con el nombre del instituto en la virola.', en: 'With the name of the institute on the rim.' },
      },
    ],
  },
  'uai-auditoria-controles-2026': {
    deck: `${base('uai-auditoria-controles-2026')}/slides`,
    icon: 'shield',
    still: `${base('uai-auditoria-controles-2026')}/still.webp`,
    thumb: `${base('uai-auditoria-controles-2026')}/thumb.webp`,
    reel: `${base('uai-auditoria-controles-2026')}/reel.mp4`,
    poster: `${base('uai-auditoria-controles-2026')}/poster.webp`,
    slides: 12,
  },
  'uai-redes-vlans-2026': {
    deck: `${base('uai-redes-vlans-2026')}/slides`,
    icon: 'layers',
    still: `${base('uai-redes-vlans-2026')}/still.webp`,
    thumb: `${base('uai-redes-vlans-2026')}/thumb.webp`,
    reel: `${base('uai-redes-vlans-2026')}/reel.mp4`,
    poster: `${base('uai-redes-vlans-2026')}/poster.webp`,
    slides: 19,
  },
  'uai-clase-invitada-2026-09': {
    deck: `${base('uai-clase-invitada-2026-09')}/slides`,
    icon: 'terminal',
    still: `${base('uai-clase-invitada-2026-09')}/still.webp`,
    thumb: `${base('uai-clase-invitada-2026-09')}/thumb.webp`,
    reel: `${base('uai-clase-invitada-2026-09')}/reel.mp4`,
    poster: `${base('uai-clase-invitada-2026-09')}/poster.webp`,
    slides: 12,
  },
  'joven-argentina-fnga-2026': {
    icon: 'lock',
    still: `${base('joven-argentina-fnga-2026')}/still.webp`,
    thumb: `${base('joven-argentina-fnga-2026')}/thumb.webp`,
    reel: `${base('joven-argentina-fnga-2026')}/reel.mp4`,
    poster: `${base('joven-argentina-fnga-2026')}/poster.webp`,
    deck: `${base('joven-argentina-fnga-2026')}/slides`,
    slides: 7,
  },
  'hacking-day-2026': {
    deck: `${base('hacking-day-2026')}/slides`,
    icon: 'shield',
    still: `${base('hacking-day-2026')}/still.webp`,
    thumb: `${base('hacking-day-2026')}/thumb.webp`,
    reel: `${base('hacking-day-2026')}/reel.mp4`,
    poster: `${base('hacking-day-2026')}/poster.webp`,
    slides: 13,
    code: firewall,
  },
  'cacic-2026-podman': {
    deck: `${base('cacic-2026-podman')}/slides`,
    icon: 'pull-request',
    still: `${base('cacic-2026-podman')}/still.webp`,
    thumb: `${base('cacic-2026-podman')}/thumb.webp`,
    reel: `${base('cacic-2026-podman')}/reel.mp4`,
    poster: `${base('cacic-2026-podman')}/poster.webp`,
    slides: 12,
  },
  'cacic-2026-ubuntu': {
    deck: `${base('cacic-2026-ubuntu')}/slides`,
    icon: 'shield',
    still: `${base('cacic-2026-ubuntu')}/still.webp`,
    thumb: `${base('cacic-2026-ubuntu')}/thumb.webp`,
    reel: `${base('cacic-2026-ubuntu')}/reel.mp4`,
    poster: `${base('cacic-2026-ubuntu')}/poster.webp`,
    slides: 12,
  },
  'ekoparty-2026-owasp-village': {
    deck: `${base('ekoparty-2026-owasp-village')}/slides`,
    icon: 'key',
    still: `${base('ekoparty-2026-owasp-village')}/still.webp`,
    thumb: `${base('ekoparty-2026-owasp-village')}/thumb.webp`,
    reel: `${base('ekoparty-2026-owasp-village')}/reel.mp4`,
    poster: `${base('ekoparty-2026-owasp-village')}/poster.webp`,
    slides: 14,
    code: firewall,
  },
  'ekoparty-2026-ai-resilience-hub': {
    deck: `${base('ekoparty-2026-ai-resilience-hub')}/slides`,
    icon: 'castle',
    still: `${base('ekoparty-2026-ai-resilience-hub')}/still.webp`,
    thumb: `${base('ekoparty-2026-ai-resilience-hub')}/thumb.webp`,
    reel: `${base('ekoparty-2026-ai-resilience-hub')}/reel.mp4`,
    poster: `${base('ekoparty-2026-ai-resilience-hub')}/poster.webp`,
    slides: 16,
    code: firewall,
  },
  'ekoparty-2026-cyberfinance': {
    icon: 'webhook',
    still: `${base('ekoparty-2026-cyberfinance')}/still.webp`,
    thumb: `${base('ekoparty-2026-cyberfinance')}/thumb.webp`,
    reel: `${base('ekoparty-2026-cyberfinance')}/reel.mp4`,
    poster: `${base('ekoparty-2026-cyberfinance')}/poster.webp`,
    deck: `${base('ekoparty-2026-cyberfinance')}/slides`,
    slides: 14,
    checklist: 'https://drive.google.com/file/d/1bhxqc6VqCClaBxIeZ6TjghG2-m_rca4i/view',
  },
  'ekoparty-2026-bluespace': {
    deck: `${base('ekoparty-2026-bluespace')}/slides`,
    icon: 'flame',
    still: `${base('ekoparty-2026-bluespace')}/still.webp`,
    thumb: `${base('ekoparty-2026-bluespace')}/thumb.webp`,
    // ?v=: the reel and poster were rebuilt on 2026-10-09 with the new deck, and
    // public/ files are cached for 4 h, so browsers kept showing the old loop.
    reel: `${base('ekoparty-2026-bluespace')}/reel.mp4?v=2026-10-09b`,
    poster: `${base('ekoparty-2026-bluespace')}/poster.webp?v=2026-10-09b`,
    slides: 15,
  },
  'ekoparty-2026-devsecops-space': {
    deck: `${base('ekoparty-2026-devsecops-space')}/slides`,
    icon: 'branch',
    still: `${base('ekoparty-2026-devsecops-space')}/still.webp`,
    thumb: `${base('ekoparty-2026-devsecops-space')}/thumb.webp`,
    reel: `${base('ekoparty-2026-devsecops-space')}/reel.mp4`,
    poster: `${base('ekoparty-2026-devsecops-space')}/poster.webp`,
    slides: 14,
  },
  'jcc-2026': {
    deck: `${base('jcc-2026')}/slides`,
    icon: 'chat',
    still: `${base('jcc-2026')}/still.webp`,
    thumb: `${base('jcc-2026')}/thumb.webp`,
    reel: `${base('jcc-2026')}/reel.mp4`,
    poster: `${base('jcc-2026')}/poster.webp`,
    slides: 16,
  },
  'uai-webinar-2026-08': {
    deck: `${base('uai-webinar-2026-08')}/slides`,
    icon: 'workflow',
    still: `${base('uai-webinar-2026-08')}/still.webp`,
    thumb: `${base('uai-webinar-2026-08')}/thumb.webp`,
    cover: `${base('uai-webinar-2026-08')}/poster.webp`,
    slides: 27,
  },
  debconf26: {
    deck: `${base('debconf26')}/slides`,
    icon: 'layers',
    still: `${base('debconf26')}/still.webp`,
    thumb: `${base('debconf26')}/thumb.webp`,
    cover: `${base('debconf26')}/poster.webp`,
  },
  'vincular-inteligente-2026': {
    icon: 'link',
    still: `${base('vincular-inteligente-2026')}/still.webp`,
    thumb: `${base('vincular-inteligente-2026')}/thumb.webp`,
  },
  'cybersectuc-meetup-3': {
    icon: 'users',
    still: `${base('cybersectuc-meetup-3')}/still.webp`,
    thumb: `${base('cybersectuc-meetup-3')}/thumb.webp`,
  },
  'cacic-2024': {
    icon: 'cap',
    still: `${base('cacic-2024')}/still.webp`,
    thumb: `${base('cacic-2024')}/thumb.webp`,
    page: `${base('cacic-2024')}/paper.webp`,
  },
  'sacs-jaiio-2024': {
    icon: 'book',
    still: `${base('sacs-jaiio-2024')}/still.webp`,
    thumb: `${base('sacs-jaiio-2024')}/thumb.webp`,
    page: `${base('sacs-jaiio-2024')}/paper.webp`,
  },
};

/**
 * Where a talk's "Slides" link points from its release day: the talk in /charlas when
 * the deck is hosted there (with its animations), else the PDF in Drive.
 */
export function slidesHref(talk: Talk, today: string, language: Language = 'es'): string | undefined {
  if (!slidesReleased(talk, today)) return undefined;
  return talkMedia[talk.id]?.deck ? localePath(language, `/charlas/${talk.id}`) : talk.slidesUrl;
}
