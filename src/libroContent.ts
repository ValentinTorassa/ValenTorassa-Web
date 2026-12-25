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
 * Where the visitor is, as far as the e-book goes: `ar` is Argentina and
 * `intl` everyone else. The build renders /libro once per market and Vercel
 * serves the one for the visitor's country (vercel.json rewrites, see
 * docs/book-by-country.md). Every other page is the same for everyone.
 */
export type Market = 'ar' | 'intl';
export const markets: Market[] = ['intl', 'ar'];

/**
 * Where the e-book is on sale. Argentina is not, for now: Pluma does not offer
 * it there either (BOOK_EBOOK_PRICE and BOOK_EBOOK_PAYMENT_URL are out of its
 * Production env). The Argentine e-book waitlist is independent of the
 * Rosario print pre-order.
 */
export const ebookOnSale: Record<Market, boolean> = { ar: false, intl: true };
export type SaleState = 'onSale' | 'waitlist';
export const saleState = (market: Market): SaleState => (ebookOnSale[market] ? 'onSale' : 'waitlist');

/**
 * The e-book is sold on vtsecurity.com.ar/libro (#comprar): PayPal in dollars
 * from outside Argentina (and Mercado Pago in pesos from Argentina, once it is
 * on sale there). The payment links live only in that project's Vercel
 * environment, never in this public repo, so every buy button here points to
 * that section. The waitlist form is on the same page (#book-wait-h); Pluma
 * shows it where the e-book is not on sale. An incoming campaign ref travels
 * along to each section, including #preventa and #impreso for the print edition
 * and #segunda-tirada, the waitlist for the second print run in Pluma's
 * sold-out notice (its own list, apart from the e-book's).
 */
export const plumaBookHref = (
  section: 'comprar' | 'preventa' | 'impreso' | 'segunda-tirada' | 'book-wait-h',
  ref: string | null,
) =>
  `https://vtsecurity.com.ar/libro?ref=${encodeURIComponent(ref || 'web-libro')}#${section}`;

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
const formatUsd = (locale: string, amount: number) =>
  new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', currencyDisplay: 'code' }).format(amount);
export const ebookPriceLabel: Record<Language, { ars: string; usd: string }> = {
  es: { ars: formatArs('es-AR'), usd: formatUsd('es-AR', ebookPrice.usd) },
  en: { ars: formatArs('es-AR'), usd: formatUsd('en-US', ebookPrice.usd) },
};

export const samplePdfUrl = '/libro/muestra-capitulo-1.pdf';

const printPresalePriceArs = 30_000;
const printPriceArs = 35_000;

/**
 * The Rosario print pre-order closed on 15 December 2026, in the afternoon, a
 * few hours before its planned end at midnight: the same day Pluma stopped
 * offering it. This is the first day it is over. From then on Argentina gets
 * the print at the cover price (`printSale`), sold on
 * vtsecurity.com.ar/libro#impreso.
 */
export const presaleEndsOn = '2026-12-15';
/** `today` is a date in Argentina, as `useToday` gives it (YYYY-MM-DD). */
export const presaleOpen = (today: string) => today < presaleEndsOn;

/**
 * The print's Mercado Libre listing, with shipping across Argentina, live
 * since 15 December 2026. With it, the sale after the pre-order offers only
 * Mercado Libre (`printSaleNationwide`): the Rosario sale through VT Security
 * closed on 19 December 2026, when the print run sold out. Emptied, the print
 * is sold only in Rosario (`printSale`). Neither shows once the first run is
 * sold out (`firstRunSoldOut`).
 */
export const printMercadoLibreUrl =
  'https://articulo.mercadolibre.com.ar/MLA-2391886029-no-podes-defender-lo-que-no-entendes-linux-ciberseguridad-_JM';

/**
 * The print outside Argentina (`printAmazon`): the KDP paperback on Amazon.com,
 * on sale since 24 December 2026. Amazon prints each copy when it is ordered,
 * so there is no run to sell out. Like the Mercado Libre listing, it is a
 * public page and not a payment link. The price must match the one set in KDP
 * and Pluma's BOOK_PRINT_AMAZON_PRICE_USD. Argentina does not get it: the
 * shipping there costs more than the book. Emptied, `intl` offers no print.
 */
export const printAmazonUrl = 'https://www.amazon.com/dp/6310192884';
const printAmazonPriceUsd = 24.99;

/**
 * The first print run, 200 copies, sold out on 19 December 2026: that
 * afternoon the Mercado Libre listing sold its last copy. From that day on,
 * Argentina gets a notice where the sale was (`printSoldOut`), with no price
 * and no button. The second run comes before February (Valen, 19 December):
 * when it is on sale, its offer replaces the notice.
 */
export const firstRunSoldOutOn = '2026-12-19';
/** `today` as in `presaleOpen`. */
export const firstRunSoldOut = (today: string) => today >= firstRunSoldOutOn;

/**
 * The first day the bookstores show: the day the copies reach them. It is a
 * day after the pre-order closed, since that closed early.
 */
export const bookstoresFrom = '2026-12-16';

/**
 * The bookstores in Rosario that carry the print, shown from `bookstoresFrom`
 * to visitors from Argentina. Each opens the map at its address. The order is
 * Valen's: Homo Sapiens first and Paradoxa in the middle. Pluma's /libro shows
 * the same list in the same order (`src/tenants/vt/lib/bookstores.ts`).
 */
export type BookstoreId = 'buchin' | 'fantasia' | 'homo-sapiens' | 'libreria-municipal' | 'paradoxa';
export const bookstores: { id: BookstoreId; name: string; address: string }[] = [
  { id: 'homo-sapiens', name: 'Homo Sapiens', address: 'Sarmiento 829' },
  { id: 'buchin', name: 'Buchín Libros', address: 'Entre Ríos 735' },
  { id: 'paradoxa', name: 'Paradoxa Libros', address: 'Mendoza 923' },
  { id: 'fantasia', name: 'Fantasía Libros', address: 'Mendoza 1127' },
  { id: 'libreria-municipal', name: 'Librería Municipal', address: 'Pte. Roca 731' },
];
export const bookstoreMapHref = ({ name, address }: { name: string; address: string }) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name}, ${address}, Rosario`)}`;

export const book = {
  title: 'No podés defender lo que no entendés',
  subtitle: 'Linux, las abstracciones que fallan y el camino a la ciberseguridad',
  isbn: '978-631-01-9288-8',
  pages: 224,
};

/**
 * Where the book stands, in the /libro eyebrow: out where the e-book is on
 * sale, in progress where it is not yet (the words Pluma uses too). Change it
 * here, and only when the owner announces the next step (see the copy rules
 * above).
 */
export const bookStatus: Record<Language, Record<SaleState, string>> = {
  es: { onSale: 'ya salió', waitlist: 'en preparación' },
  en: { onSale: 'out now', waitlist: 'in progress' },
};

export const youtubeChannelUrl = 'https://www.youtube.com/@vtcibersecurity';
export const sourceTalkHref = '/charlas/debconf26';

type Chapter = { number?: number; title: string };
type BookPart = { label: string; chapters: Chapter[] };
/** The print edition: in Argentina the pre-order and the sale after it, and Amazon everywhere else. */
type PrintOffer = {
  eyebrow: string;
  title: string;
  price: string;
  area: string;
  delivery: { when: string; how: string }[];
  /** The button to VT Security, where the offer has one. */
  cta?: string;
  /** The button to the store that sells it, Mercado Libre or Amazon, where the offer has one. */
  storeCta?: string;
};
/**
 * Where the print offer was, once a run is sold out: what is out, when the next
 * one comes, and the button to the waitlist for it on VT Security.
 */
type PrintSoldOut = { eyebrow: string; label: string; title: string; text: string; cta: string };

type LibroContent = {
  documentTitle: string;
  seo: { description: string; locale: 'es_AR' | 'en_US' };
  navItems: NavItem[];
  eyebrow: Record<SaleState, string>;
  /** Shown under the subtitle on the English page only. */
  languageNote?: string;
  lead: string[];
  coverAlt: string;
  buyCta: string;
  /** Until `presaleEndsOn`. */
  printPresale: PrintOffer;
  /** From `presaleEndsOn` on, while the print is sold only in Rosario. */
  printSale: PrintOffer;
  /** From `presaleEndsOn` on, once it is on Mercado Libre too (`printMercadoLibreUrl`). */
  printSaleNationwide: PrintOffer;
  /** Outside Argentina (`printAmazonUrl`). */
  printAmazon: PrintOffer;
  /** From `firstRunSoldOutOn` on, in place of the sale. */
  printSoldOut: PrintSoldOut;
  bookstores: { title: string };
  waitlistCta: string;
  contentsCta: string;
  sample: {
    eyebrow: string;
    title: string;
    text: string;
    cta: string;
    meta: string;
    /** Under the sample: reading it needs no purchase, or no signup to the waitlist. */
    optional: Record<SaleState, string>;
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
  /** Where the e-book is on sale: one way to pay per market. */
  purchase: {
    title: string;
    text: string;
    options: Record<Market, { label: string; price: 'ars' | 'usd'; provider: string }>;
    /** Label of the button that opens the purchase on vtsecurity.com.ar. */
    cta: string;
    note: string;
  };
  /** Where it is not on sale yet. */
  waitlist: {
    title: string;
    text: string;
    /** Label of the button that opens the form on vtsecurity.com.ar. */
    cta: string;
    privacy: string;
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
    eyebrow: { onSale: `Libro · ${bookStatus.es.onSale}`, waitlist: `Libro · ${bookStatus.es.waitlist}` },
    lead: [
      'El tablero está en verde. El servicio responde. El host figura como sano. Y aun así, el sistema no funciona. Pasa cuando una abstracción filtra. Algo que no se ve desde la capa en la que trabajás está fallando más abajo.',
      'Este libro recorre esas capas desde Linux, con comandos probados en Debian, diagramas y ejercicios cuyo resultado podés mostrar. No hace falta memorizar el kernel. Hace falta un mapa de lo que esconde cada abstracción.',
    ],
    coverAlt: `Tapa de ${book.title}: un iceberg con capas, cada una con un objeto`,
    buyCta: 'Comprar el e-book',
    printPresale: {
      eyebrow: 'Preventa · primer retiro el 16 de diciembre en la Tecnoteca',
      title: 'Preventa del impreso',
      price: `$\u00a0${printPresalePriceArs.toLocaleString('es-AR')}`,
      area: 'Solo en Rosario',
      delivery: [
        { when: 'El 16 de diciembre', how: 'Retirá tu ejemplar en la presentación del libro en la Tecnoteca.' },
        { when: 'Después del 16 de diciembre', how: 'Coordiná un punto de retiro o pedí envío a domicilio dentro de Rosario.' },
      ],
      cta: 'Ver disponibilidad en VT Security',
    },
    printSale: {
      eyebrow: `Libro · ${bookStatus.es.onSale}`,
      title: 'El libro impreso',
      price: `$\u00a0${printPriceArs.toLocaleString('es-AR')}`,
      area: 'Solo en Rosario',
      delivery: [
        { when: 'Entrega', how: 'Coordiná un punto de retiro o pedí envío a domicilio dentro de Rosario.' },
        { when: 'Después del pago', how: 'Te escribo al mail de tu cuenta de Mercado Pago para coordinar la entrega.' },
      ],
      cta: 'Comprar en VT Security',
    },
    printSaleNationwide: {
      eyebrow: `Libro · ${bookStatus.es.onSale}`,
      title: 'El libro impreso',
      price: `$\u00a0${printPriceArs.toLocaleString('es-AR')}`,
      area: 'Envío a todo el país',
      delivery: [
        { when: 'En todo el país', how: 'Por Mercado Libre, con envío a domicilio.' },
      ],
      storeCta: 'Comprar en Mercado Libre',
    },
    printAmazon: {
      eyebrow: `Libro · ${bookStatus.es.onSale}`,
      title: 'El libro impreso',
      price: formatUsd('es-AR', printAmazonPriceUsd),
      area: 'En Amazon.com',
      delivery: [
        { when: 'Envío', how: 'Amazon lo imprime y te lo manda. Antes de pagar ves si llega a tu dirección y cuánto cuesta.' },
      ],
      storeCta: 'Comprar en Amazon.com',
    },
    printSoldOut: {
      eyebrow: 'Libro · primera tirada agotada',
      label: 'El libro impreso',
      title: 'Primera tirada agotada',
      text: 'La segunda tirada llega antes de febrero.',
      cta: 'Anotarme en la lista de espera',
    },
    bookstores: { title: 'En librerías de Rosario' },
    waitlistCta: 'Anotarme en la lista de espera',
    contentsCta: 'Ver el índice',
    sample: {
      eyebrow: 'Capítulo de muestra',
      title: 'Leé el capítulo 1 completo',
      text: '«Toda abstracción filtra»: un tablero en verde, un proceso que muere y una prueba para entender qué se estaba mirando mal. Con el texto, los dibujos y los ejemplos tal como están en el libro.',
      cta: 'Leer el capítulo gratis',
      meta: 'PDF · 15 páginas · sin registro',
      optional: {
        onSale: 'La muestra es libre: no hace falta registrarte ni comprar nada.',
        waitlist: 'La lista del libro es opcional. Podés leer la muestra sin anotarte.',
      },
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
      options: {
        ar: { label: 'Desde Argentina', price: 'ars', provider: 'Mercado Pago' },
        intl: { label: 'Resto de Latinoamérica', price: 'usd', provider: 'PayPal' },
      },
      cta: 'Comprar en VT Security',
      note: 'Si el mail no te llega, escribime.',
    },
    waitlist: {
      title: 'Anotate en la lista de espera',
      text: 'Te aviso cuando puedas comprar el e-book en Argentina. Para anotarte, dejá tu mail en VT Security, mi blog. Vas a recibir un mail para confirmar.',
      cta: 'Anotarme en VT Security',
      privacy: 'La lista es mía, en un servidor propio. Te podés dar de baja con un clic desde cualquier mail.',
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
    eyebrow: { onSale: `Book · ${bookStatus.en.onSale}`, waitlist: `Book · ${bookStatus.en.waitlist}` },
    languageNote: 'The book is in Spanish. In English, the title means “You can’t defend what you don’t understand.”',
    lead: [
      'The dashboard is green. The service responds. The host shows as healthy. And still, the system does not work. That happens when an abstraction leaks. Something you cannot see from the layer you work in is failing further down.',
      'This book walks through those layers from Linux, with commands tested on Debian, diagrams, and exercises whose results you can show. You do not need to memorize the kernel. You need a map of what each abstraction hides.',
    ],
    coverAlt: `Cover of ${book.title}: an iceberg in layers, each one holding an object`,
    buyCta: 'Buy the e-book',
    printPresale: {
      eyebrow: 'Pre-order · first pickup on December 16 at the Tecnoteca',
      title: 'Print pre-order',
      price: `ARS\u00a0${printPresalePriceArs.toLocaleString('en-US')}`,
      area: 'Rosario only',
      delivery: [
        { when: 'December 16', how: 'Pick up your copy at the book launch at the Tecnoteca.' },
        { when: 'After December 16', how: 'Arrange a pickup location or have your copy delivered to your home in Rosario.' },
      ],
      cta: 'Check availability on VT Security',
    },
    printSale: {
      eyebrow: `Book · ${bookStatus.en.onSale}`,
      title: 'The printed book',
      price: `ARS\u00a0${printPriceArs.toLocaleString('en-US')}`,
      area: 'Rosario only',
      delivery: [
        { when: 'Delivery', how: 'Arrange a pickup location or have your copy delivered to your home in Rosario.' },
        { when: 'After you pay', how: 'I email you at your Mercado Pago account address to arrange the delivery.' },
      ],
      cta: 'Buy on VT Security',
    },
    printSaleNationwide: {
      eyebrow: `Book · ${bookStatus.en.onSale}`,
      title: 'The printed book',
      price: `ARS\u00a0${printPriceArs.toLocaleString('en-US')}`,
      area: 'Ships across Argentina',
      delivery: [
        { when: 'Across Argentina', how: 'On Mercado Libre, delivered to your home.' },
      ],
      storeCta: 'Buy on Mercado Libre',
    },
    printAmazon: {
      eyebrow: `Book · ${bookStatus.en.onSale}`,
      title: 'The printed book',
      price: formatUsd('en-US', printAmazonPriceUsd),
      area: 'On Amazon.com',
      delivery: [
        { when: 'Shipping', how: 'Amazon prints it and ships it to you. Before you pay, you see whether it ships to your address and what it costs.' },
      ],
      storeCta: 'Buy on Amazon.com',
    },
    printSoldOut: {
      eyebrow: 'Book · first print run sold out',
      label: 'The printed book',
      title: 'First print run sold out',
      text: 'The second run arrives before February.',
      cta: 'Join the waitlist',
    },
    bookstores: { title: 'In bookstores in Rosario' },
    waitlistCta: 'Join the waitlist',
    contentsCta: 'See the contents',
    sample: {
      eyebrow: 'Sample chapter · in Spanish',
      title: 'Read the complete first chapter',
      text: '“Toda abstracción filtra”: a green dashboard, a process that dies, and a test to understand what was being overlooked. The text, illustrations and examples are exactly as they appear in the book.',
      cta: 'Read the free chapter',
      meta: 'PDF · 15 pages · no signup',
      optional: {
        onSale: 'The sample is free: no signup or purchase needed.',
        waitlist: 'The book waitlist is optional. You can read the sample without joining.',
      },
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
      options: {
        ar: { label: 'From Argentina', price: 'ars', provider: 'Mercado Pago' },
        intl: { label: 'Rest of Latin America', price: 'usd', provider: 'PayPal' },
      },
      cta: 'Buy on VT Security',
      note: 'The payment page is in Spanish. If the email does not arrive, write to me.',
    },
    waitlist: {
      title: 'Join the waitlist',
      text: 'I will email you when the e-book goes on sale in Argentina. Sign up on VT Security, my blog (in Spanish), and confirm through the email you receive.',
      cta: 'Join on VT Security',
      privacy: 'The list is mine, on my own server. You can unsubscribe with one click from any email.',
    },
    author: {
      title: 'About the author',
      text: 'Valentín Torassa Colombero is a cybersecurity engineer and software architect in Rosario, Argentina. He makes VT Security, a channel about Linux and security with more than 40,000 subscribers, and speaks at events such as Ekoparty, DebConf, and CACIC. The book grew out of his talk “Abstraction Leaks” at DebConf26.',
      talkLink: 'The talk and its slides',
      channelLink: 'YouTube channel',
    },
  },
};

/**
 * The strip above the header on every page but /libro (`BookBar` in
 * siteChrome.tsx). Those pages are the same for every country, so the strip
 * names no price and asks for no purchase: it leads to /libro, which shows
 * what applies where the visitor is.
 */
export const bookBarByLanguage: Record<Language, { label: string; tag: string; lead: string; cta: string }> = {
  es: { label: 'Anuncio del libro', tag: 'Nuevo', lead: 'Mi libro', cta: 'Leé el capítulo 1 gratis' },
  en: { label: 'Book announcement', tag: 'New', lead: 'My book', cta: 'Read chapter 1 for free' },
};
