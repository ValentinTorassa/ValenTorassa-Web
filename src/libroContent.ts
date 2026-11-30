import { siteNav, type Language, type NavItem } from './siteContent';

/**
 * Copy for /libro, the page for the book and its e-book purchase.
 *
 * The book is in Spanish, so its title, subtitle and chapter titles are the
 * Spanish originals; the English page translates the chapters for reference.
 * Public copy rules: plain hyphens at most (no em or en dashes), no hype, no
 * exclamation marks, and nothing about price, release dates or presale until
 * the owner announces them. The ISBN, page count, format and edition were
 * announced on 2026-11-01 and appear in the details card; the e-book and its
 * prices on 2026-11-30. The approved sample PDF is 15 pages; that is not the
 * page count of the book.
 */

/**
 * The e-book is sold on vtsecurity.com.ar/libro (#comprar): Mercado Pago in
 * pesos from Argentina, PayPal in dollars from the rest of Latin America. The
 * payment links live only in that project's Vercel environment, never in this
 * public repo, so every buy button here points to that section. An incoming
 * campaign ref travels along, like it used to for the waitlist.
 */
export const purchaseUrl = 'https://vtsecurity.com.ar/libro?ref=web-libro#comprar';
export const purchaseHref = (ref: string | null) =>
  ref ? `https://vtsecurity.com.ar/libro?ref=${encodeURIComponent(ref)}#comprar` : purchaseUrl;

/**
 * Prices shown here. They must match BOOK_EBOOK_PRICE and BOOK_EBOOK_PRICE_USD
 * in Pluma's Vercel project (VT): the charge itself happens there.
 */
export const ebookPrice = {
  ars: 8500,
  usd: 5.61,
};
const formatArs = (locale: string) =>
  new Intl.NumberFormat(locale, { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(ebookPrice.ars);
const formatUsd = (locale: string) =>
  new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', currencyDisplay: 'code' }).format(ebookPrice.usd);
export const ebookPriceLabel: Record<Language, { ars: string; usd: string }> = {
  es: { ars: formatArs('es-AR'), usd: formatUsd('es-AR') },
  en: { ars: formatArs('es-AR'), usd: formatUsd('en-US') },
};

export const samplePdfUrl = '/libro/muestra-capitulo-1.pdf';

export const book = {
  title: 'No podés defender lo que no entendés',
  subtitle: 'Linux, las abstracciones que fallan y el camino a la ciberseguridad',
  isbn: '978-631-01-9288-8',
  pages: 224,
};

/**
 * Where the book stands, in the words every page uses: the eyebrow here and
 * the book line in the links page's terminal. Change it here, and only when
 * the owner announces the next step (see the copy rules above).
 */
export const bookStatus: Record<Language, string> = { es: 'ya salió', en: 'out now' };

export const youtubeChannelUrl = 'https://www.youtube.com/@vtcibersecurity';
export const sourceTalkHref = '/charlas/debconf26';

type Chapter = { number?: number; title: string };
type BookPart = { label: string; chapters: Chapter[] };

type LibroContent = {
  documentTitle: string;
  seo: { description: string; locale: 'es_AR' | 'en_US' };
  navItems: NavItem[];
  eyebrow: string;
  /** Shown under the subtitle on the English page only. */
  languageNote?: string;
  lead: string[];
  coverAlt: string;
  buyCta: string;
  contentsCta: string;
  sample: {
    eyebrow: string;
    title: string;
    text: string;
    cta: string;
    meta: string;
    optional: string;
    previewAlt: string;
  };
  features: { title: string; items: string[] };
  contents: {
    title: string;
    badge: string;
    note?: string;
    prologue: Chapter & { label: string };
    parts: BookPart[];
    epilogue: Chapter & { label: string };
  };
  audience: { title: string; text: string };
  details: { title: string; items: { label: string; value: string }[] };
  purchase: {
    title: string;
    text: string;
    options: { label: string; price: 'ars' | 'usd'; provider: string }[];
    /** Label of the button that opens the purchase on vtsecurity.com.ar. */
    cta: string;
    note: string;
  };
  author: { title: string; text: string; talkLink: string; channelLink: string };
};

export const libroByLanguage: Record<Language, LibroContent> = {
  es: {
    documentTitle: `${book.title} · Valentín Torassa`,
    seo: {
      description:
        'Un libro de Valentín Torassa Colombero sobre Linux, las abstracciones que fallan y el camino a la ciberseguridad. Leé el primer capítulo gratis, sin registro.',
      locale: 'es_AR',
    },
    navItems: siteNav('libro', 'es'),
    eyebrow: `Libro · ${bookStatus.es}`,
    lead: [
      'El tablero está en verde. El servicio responde. El host figura como sano. Y aun así, el sistema no funciona. Pasa cuando una abstracción filtra. Algo que no se ve desde la capa en la que trabajás está fallando más abajo.',
      'Este libro recorre esas capas desde Linux, con comandos probados en Debian, diagramas y ejercicios cuyo resultado podés mostrar. No hace falta memorizar el kernel. Hace falta un mapa de lo que esconde cada abstracción.',
    ],
    coverAlt: `Tapa de ${book.title}: un iceberg con capas, cada una con un objeto`,
    buyCta: 'Comprar el e-book',
    contentsCta: 'Ver el índice',
    sample: {
      eyebrow: 'Capítulo de muestra',
      title: 'Leé el capítulo 1 completo',
      text: '«Toda abstracción filtra»: un tablero en verde, un proceso que muere y una prueba para entender qué se estaba mirando mal. Con el texto, los dibujos y los ejemplos tal como están en el libro.',
      cta: 'Leer el capítulo gratis',
      meta: 'PDF · 15 páginas · sin registro',
      optional: 'La muestra es libre: no hace falta registrarte ni comprar nada.',
      previewAlt: 'Página de apertura del capítulo 1, Toda abstracción filtra. Abrir la muestra completa en PDF.',
    },
    features: {
      title: 'Qué vas a encontrar',
      items: [
        'Qué hace el kernel cuando escribís un comando',
        'Quién actúa en tu sistema y con qué permiso',
        'Por qué un contenedor no es una máquina virtual',
        'Cómo mostrar lo que sabés para entrar a la ciberseguridad',
      ],
    },
    contents: {
      title: 'Cómo está armado',
      badge: 'Índice provisorio',
      prologue: { label: 'Prólogo', title: 'Borré mi compu' },
      parts: [
        {
          label: 'Parte I. El mapa',
          chapters: [
            { number: 1, title: 'Toda abstracción filtra' },
            { number: 2, title: 'Del comando al kernel' },
            { number: 3, title: 'Programa, proceso, thread' },
            { number: 4, title: 'Quién actúa, y con qué permiso' },
            { number: 5, title: 'Todo es un archivo' },
            { number: 6, title: 'Arranque, servicios y logs' },
          ],
        },
        {
          label: 'Parte II. Las fugas',
          chapters: [
            { number: 7, title: 'Una request no es magia' },
            { number: 8, title: 'Un contenedor no es una VM' },
            { number: 9, title: 'La nube es la computadora de otro' },
            { number: 10, title: 'Agentes: el mismo problema con otra cara' },
          ],
        },
        {
          label: 'Parte III. La evidencia',
          chapters: [
            { number: 11, title: 'Debian, o el permiso para mirar' },
            { number: 12, title: 'La experiencia se demuestra' },
          ],
        },
      ],
      epilogue: { label: 'Epílogo', title: 'Diseñá para la fuga' },
    },
    audience: {
      title: 'Para quién',
      text: 'Para estudiantes y personas que empiezan en sistemas o ciberseguridad y quieren entender qué pasa debajo de las herramientas que usan. No hace falta experiencia previa con el kernel.',
    },
    details: {
      title: 'Ficha',
      items: [
        { label: 'ISBN', value: book.isbn },
        { label: 'Páginas', value: String(book.pages) },
        { label: 'Formato', value: 'Impreso, tapa blanda, 17 × 24 cm · E-book EPUB' },
        { label: 'Edición', value: 'Primera edición, 2026, edición de autor' },
        { label: 'Idioma', value: 'Español' },
      ],
    },
    purchase: {
      title: 'Comprá el e-book',
      text: 'EPUB sin DRM, para leer en el celular, la compu o cualquier lector de libros electrónicos. El pago se hace en VT Security, mi blog, y después te mando el EPUB por mail en menos de 24 horas.',
      options: [
        { label: 'Desde Argentina', price: 'ars', provider: 'Mercado Pago' },
        { label: 'Resto de Latinoamérica', price: 'usd', provider: 'PayPal' },
      ],
      cta: 'Comprar en VT Security',
      note: 'Los dos medios de pago están en la misma página. Si el mail no te llega, escribime.',
    },
    author: {
      title: 'Sobre el autor',
      text: 'Valentín Torassa Colombero es ingeniero en ciberseguridad y arquitecto de software en Rosario. Hace VT Security, un canal sobre Linux y seguridad con más de 40.000 suscriptores, y da charlas en eventos como Ekoparty, DebConf y CACIC. El libro nace de su charla «Abstraction Leaks» en DebConf26.',
      talkLink: 'La charla y sus slides',
      channelLink: 'Canal de YouTube',
    },
  },
  en: {
    documentTitle: `${book.title} · Valentín Torassa`,
    seo: {
      description:
        'A book in Spanish by Valentín Torassa Colombero about Linux, the abstractions that fail and the road into cybersecurity. Read the first chapter for free, with no signup.',
      locale: 'en_US',
    },
    navItems: siteNav('libro', 'en'),
    eyebrow: `Book · ${bookStatus.en}`,
    languageNote: 'The book is in Spanish. In English, the title means “You can’t defend what you don’t understand.”',
    lead: [
      'The dashboard is green. The service responds. The host shows as healthy. And still, the system does not work. That happens when an abstraction leaks. Something you cannot see from the layer you work in is failing further down.',
      'This book walks through those layers from Linux, with commands tested on Debian, diagrams, and exercises whose results you can show. You do not need to memorize the kernel. You need a map of what each abstraction hides.',
    ],
    coverAlt: `Cover of ${book.title}: an iceberg in layers, each one holding an object`,
    buyCta: 'Buy the e-book',
    contentsCta: 'See the contents',
    sample: {
      eyebrow: 'Sample chapter · in Spanish',
      title: 'Read the complete first chapter',
      text: '“Toda abstracción filtra”: a green dashboard, a process that dies, and a test to understand what was being overlooked. The text, illustrations and examples are exactly as they appear in the book.',
      cta: 'Read the free chapter',
      meta: 'PDF · 15 pages · no signup',
      optional: 'The sample is free: no signup or purchase needed.',
      previewAlt: 'Opening page of chapter 1, Toda abstracción filtra. Open the complete sample PDF in Spanish.',
    },
    features: {
      title: 'What you will find',
      items: [
        'What the kernel does when you type a command',
        'Who acts on your system, and with what permission',
        'Why a container is not a virtual machine',
        'How to show what you know to get into cybersecurity',
      ],
    },
    contents: {
      title: 'How it is organized',
      badge: 'Provisional contents',
      note: 'Chapter titles translated from the Spanish.',
      prologue: { label: 'Prologue', title: 'I wiped my computer' },
      parts: [
        {
          label: 'Part I. The map',
          chapters: [
            { number: 1, title: 'Every abstraction leaks' },
            { number: 2, title: 'From the command to the kernel' },
            { number: 3, title: 'Program, process, thread' },
            { number: 4, title: 'Who acts, and with what permission' },
            { number: 5, title: 'Everything is a file' },
            { number: 6, title: 'Boot, services and logs' },
          ],
        },
        {
          label: 'Part II. The leaks',
          chapters: [
            { number: 7, title: 'A request is not magic' },
            { number: 8, title: 'A container is not a VM' },
            { number: 9, title: 'The cloud is someone else’s computer' },
            { number: 10, title: 'Agents: the same problem with a different face' },
          ],
        },
        {
          label: 'Part III. The evidence',
          chapters: [
            { number: 11, title: 'Debian, or permission to look' },
            { number: 12, title: 'Experience is something you show' },
          ],
        },
      ],
      epilogue: { label: 'Epilogue', title: 'Design for the leak' },
    },
    audience: {
      title: 'Who it is for',
      text: 'For students and people starting out in systems or cybersecurity who want to understand what happens beneath the tools they use. No prior experience with the kernel is needed.',
    },
    details: {
      title: 'Details',
      items: [
        { label: 'ISBN', value: book.isbn },
        { label: 'Pages', value: String(book.pages) },
        { label: 'Format', value: 'Paperback, 17 × 24 cm · EPUB e-book' },
        { label: 'Edition', value: 'First edition, 2026, self-published' },
        { label: 'Language', value: 'Spanish' },
      ],
    },
    purchase: {
      title: 'Buy the e-book',
      text: 'The e-book is in Spanish: a DRM-free EPUB for your phone, computer or e-reader. You pay on VT Security, my blog, and I email you the EPUB within 24 hours.',
      options: [
        { label: 'From Argentina', price: 'ars', provider: 'Mercado Pago' },
        { label: 'Rest of Latin America', price: 'usd', provider: 'PayPal' },
      ],
      cta: 'Buy on VT Security',
      note: 'Both payment options are on the same page, in Spanish. If the email does not arrive, write to me.',
    },
    author: {
      title: 'About the author',
      text: 'Valentín Torassa Colombero is a cybersecurity engineer and software architect in Rosario, Argentina. He makes VT Security, a channel about Linux and security with more than 40,000 subscribers, and speaks at events such as Ekoparty, DebConf, and CACIC. The book grew out of his talk “Abstraction Leaks” at DebConf26.',
      talkLink: 'The talk and its slides',
      channelLink: 'YouTube channel',
    },
  },
};

/** The strip above the header on every page but /libro (`BookBar` in siteChrome.tsx). */
export const bookBarByLanguage: Record<Language, { label: string; tag: string; lead: string; cta: string }> = {
  es: { label: 'Anuncio del libro', tag: 'Nuevo', lead: 'Salió mi libro', cta: `Comprá el e-book · ${ebookPriceLabel.es.ars}` },
  en: { label: 'Book announcement', tag: 'New', lead: 'My book is out', cta: `Get the e-book · ${ebookPriceLabel.en.usd}` },
};
