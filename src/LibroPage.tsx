import { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, BookOpenText, Mail, ShoppingBag } from 'lucide-react';
import coverFallback from './assets/libro-cover-540.jpg';
import coverAvif360 from './assets/libro-cover-360.avif';
import coverAvif540 from './assets/libro-cover-540.avif';
import coverAvif720 from './assets/libro-cover-720.avif';
import coverWebp360 from './assets/libro-cover-360.webp';
import coverWebp540 from './assets/libro-cover-540.webp';
import coverWebp720 from './assets/libro-cover-720.webp';
// Same photo as the speaker kit headshot, cropped tighter to the face.
import portraitFallback from './assets/author-264.jpg';
import portraitAvif176 from './assets/author-176.avif';
import portraitAvif264 from './assets/author-264.avif';
import portraitWebp176 from './assets/author-176.webp';
import portraitWebp264 from './assets/author-264.webp';
// The bookstores' logos, from their own sites. Paradoxa's is in black ink (theirs is white, for a dark header);
// the Librería Municipal's is the Editorial Municipal de Rosario's, which runs it.
import buchinLogo from './assets/librerias/buchin.svg';
import fantasiaLogo from './assets/librerias/fantasia.png';
import homoSapiensLogo from './assets/librerias/homo-sapiens.png';
import libreriaMunicipalLogo from './assets/librerias/libreria-municipal.png';
import paradoxaLogo from './assets/librerias/paradoxa.png';
import {
  book,
  bookstoreMapHref,
  bookstores,
  bookstoresFrom,
  ebookPriceLabel,
  firstRunSoldOut,
  libroByLanguage,
  plumaBookHref,
  presaleOpen,
  printAmazonUrl,
  printMercadoLibreUrl,
  saleState,
  samplePdfUrl,
  sourceTalkHref,
  youtubeChannelUrl,
  type BookstoreId,
  type Market,
} from './libroContent';
import { counterpartPath, localePath, useToday } from './site';
import { siteChromeByLanguage, type Language } from './siteContent';
import { SiteFooter, SiteHeader } from './siteChrome';
import { countBookClick } from './bookMetrics';

const coverAvif = `${coverAvif360} 360w, ${coverAvif540} 540w, ${coverAvif720} 720w`;
const coverWebp = `${coverWebp360} 360w, ${coverWebp540} 540w, ${coverWebp720} 720w`;
const coverSizes = '(min-width: 900px) 380px, 260px';
/** A bookstore without a logo here shows its name in the tile. */
const bookstoreLogos: Partial<Record<BookstoreId, string>> = {
  buchin: buchinLogo,
  fantasia: fantasiaLogo,
  'homo-sapiens': homoSapiensLogo,
  'libreria-municipal': libreriaMunicipalLogo,
  paradoxa: paradoxaLogo,
};

/**
 * /libro for one market (see `Market`): the build renders it for each, and the
 * client hydrates with the one in <html data-market>. Where the e-book is on
 * sale, visitors see its purchase section. Argentina also has the Rosario
 * print: the pre-order until the night before the launch, with availability
 * checked on VT Security, and then the sale at the cover price (`presaleOpen`),
 * on Mercado Libre too once its listing is set, with the bookstores that
 * carry it. Once the first run is sold out (`firstRunSoldOut`), a notice takes
 * the sale's place, with no price, and its one button leads to the waitlist
 * for the second run on VT Security. Everywhere else the print is the paperback
 * on Amazon.com, after the e-book. The date comes from `useToday`: the
 * build's date in the HTML, then the visitor's once the page is live.
 */
function LibroPage({ language, market }: { language: Language; market: Market }) {
  const page = libroByLanguage[language];
  const siteContent = siteChromeByLanguage[language];
  const { contents, sample, purchase, waitlist, author } = page;
  const state = saleState(market);
  const onSale = state === 'onSale';
  const today = useToday();
  const presale = presaleOpen(today);
  // Sold out, Argentina gets the notice and nothing to buy for the print.
  const soldOut = market === 'ar' && !presale && firstRunSoldOut(today) ? page.printSoldOut : null;
  const mercadoLibreUrl = market === 'ar' && !presale && !soldOut ? printMercadoLibreUrl : '';
  const argentinePrint = presale
    ? { ...page.printPresale, section: 'preventa' as const }
    : { ...(mercadoLibreUrl ? page.printSaleNationwide : page.printSale), section: 'impreso' as const };
  const amazonPrint = printAmazonUrl ? { ...page.printAmazon, section: 'impreso' as const } : null;
  const print = market !== 'ar' ? amazonPrint : soldOut ? null : argentinePrint;
  const storeUrl = market === 'ar' ? mercadoLibreUrl : printAmazonUrl;
  // Outside Argentina the e-book comes first and the print from Amazon follows it.
  const ebookFirst = market !== 'ar';
  const showBookstores = market === 'ar' && today >= bookstoresFrom;
  const option = purchase.options[market];
  const price = ebookPriceLabel[language][option.price];
  // Keep the server render stable, then carry the campaign tag to vtsecurity.com.ar.
  const [referral, setReferral] = useState<string | null>(null);
  useEffect(() => {
    const ref = new URLSearchParams(window.location.search).get('ref');
    if (ref && /^[a-zA-Z0-9_-]{1,80}$/.test(ref)) setReferral(ref);
  }, []);
  const buyUrl = plumaBookHref('comprar', referral);
  const waitlistUrl = plumaBookHref('book-wait-h', referral);
  const languagePath = counterpartPath(localePath(language, '/libro'));
  const languageHref = referral ? `${languagePath}?ref=${encodeURIComponent(referral)}` : languagePath;
  const recordClick = (event: 'pdf' | 'lista') => {
    countBookClick(event, referral ?? 'web-libro');
  };

  const printAction = print && (
    <a className={ebookFirst ? 'btn btn-secondary' : 'btn btn-primary'} href={`#${print.section}`}>
      <ShoppingBag aria-hidden="true" />
      <span className="book-presale-label">
        {print.title}
        <strong className="book-presale-area">{print.area}</strong>
      </span>
      <span className="book-hero-price">{print.price}</span>
    </a>
  );
  const printCard = print && (
    <section className="book-section" id={print.section} aria-labelledby={`${print.section}-title`}>
      <div className="book-card book-buy">
        <div className="book-buy-text">
          <h2 id={`${print.section}-title`}>{print.title}</h2>
          <dl className="book-presale-delivery" id={`${print.section}-entrega`}>
            {print.delivery.map(({ when, how }) => (
              <div key={when}>
                <dt>{when}</dt>
                <dd>{how}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="book-buy-action">
          <div className="book-presale-terms">
            <strong className="book-buy-price">{print.price}</strong>
            <strong className="book-presale-area" id={`${print.section}-area`}>{print.area}</strong>
          </div>
          <div className="book-buy-buttons">
            {storeUrl && print.storeCta ? (
              <a className="btn btn-primary" href={storeUrl} aria-describedby={`${print.section}-area ${print.section}-entrega`} target="_blank" rel="noopener noreferrer">
                {print.storeCta}
                <ArrowUpRight aria-hidden="true" />
              </a>
            ) : null}
            {print.cta ? (
              <a
                className={storeUrl ? 'btn btn-secondary' : 'btn btn-primary'}
                href={plumaBookHref(print.section, referral)}
                aria-describedby={`${print.section}-area ${print.section}-entrega`}
                target="_blank"
                rel="noopener noreferrer"
              >
                {print.cta}
                <ArrowUpRight aria-hidden="true" />
              </a>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );

  return (
    <div className="site-shell">
      <SiteHeader
        language={language}
        languageHref={languageHref}
        labels={siteContent.header}
        navItems={page.navItems}
        brandHref={localePath(language, '/')}
        meta={siteContent.footer}
        showBookBar={false}
      />

      <main className="book-page">
        <header className="book-hero" id="top">
          <div className="book-hero-text">
            <span className="eyebrow">{print?.eyebrow ?? soldOut?.eyebrow ?? page.eyebrow[state]}</span>
            <h1 lang="es">{book.title}</h1>
            <p className="book-subtitle" lang="es">{book.subtitle}</p>
            {page.languageNote ? <p className="book-language-note">{page.languageNote}</p> : null}
            <div className="book-lead">
              {page.lead.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            </div>
            <div className="book-hero-actions">
              {!ebookFirst && printAction}
              {onSale ? (
                <a className="btn btn-primary" href="#comprar">
                  <ShoppingBag aria-hidden="true" />
                  {page.buyCta}
                  <span className="book-hero-price">{price}</span>
                </a>
              ) : null}
              {ebookFirst && printAction}
              <a className={onSale || print ? 'btn btn-secondary' : 'btn btn-primary'} href={samplePdfUrl} target="_blank" rel="noopener noreferrer" onClick={() => recordClick('pdf')}>
                <BookOpenText aria-hidden="true" />
                {sample.cta}
              </a>
              {/* Not under the sold-out notice: the waitlist is the e-book's, not the next run's. */}
              {!onSale && !print && !soldOut && (
                <a className="btn btn-secondary" href="#lista">
                  <Mail aria-hidden="true" />
                  {page.waitlistCta}
                </a>
              )}
              <a className="btn btn-secondary" href="#indice">
                <BookOpenText aria-hidden="true" />
                {page.contentsCta}
              </a>
            </div>
            <p className="book-sample-meta">{sample.meta}</p>
          </div>

          {/* The printed book as an object on the page: the cover, the block of pages and the back cover behind it. */}
          <figure className="book-cover">
            <div className="book-object">
              <span className="book-back" aria-hidden="true" />
              <span className="book-pages" aria-hidden="true" />
              <picture>
                <source type="image/avif" srcSet={coverAvif} sizes={coverSizes} />
                <source type="image/webp" srcSet={coverWebp} sizes={coverSizes} />
                <img src={coverFallback} alt={page.coverAlt} width={540} height={714} decoding="async" fetchPriority="high" />
              </picture>
            </div>
          </figure>
        </header>

        {!ebookFirst && printCard}

        {soldOut && (
          <section className="book-section" id="impreso" aria-labelledby="impreso-title">
            <div className="book-card book-buy book-buy-notice">
              <div className="book-buy-text">
                <span className="eyebrow">{soldOut.label}</span>
                <h2 id="impreso-title">{soldOut.title}</h2>
                <p>{soldOut.text}</p>
                {/* The second run's waitlist, apart from the e-book's: the form is on vtsecurity.com.ar */}
                <a className="btn btn-primary" href={plumaBookHref('segunda-tirada', referral)} target="_blank" rel="noopener noreferrer">
                  <Mail aria-hidden="true" />
                  {soldOut.cta}
                  <ArrowUpRight aria-hidden="true" />
                </a>
              </div>
            </div>
          </section>
        )}

        {showBookstores && (
          <section className="book-section" id="librerias" aria-labelledby="librerias-title">
            <h2 id="librerias-title">{page.bookstores.title}</h2>
            <ul className="book-stores">
              {bookstores.map((store) => {
                const logo = bookstoreLogos[store.id];
                return (
                  <li key={store.id}>
                    <a href={bookstoreMapHref(store)} target="_blank" rel="noopener noreferrer">
                      <span className="book-store-logo" aria-hidden="true">
                        {logo ? <img src={logo} alt="" aria-hidden="true" loading="lazy" decoding="async" /> : <span className="book-store-wordmark">{store.name}</span>}
                      </span>
                      <span className="book-store-name">{store.name}</span>
                      <span className="book-store-address">
                        {store.address}
                        <ArrowUpRight aria-hidden="true" />
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {onSale ? (
          <section className="book-section" id="comprar" aria-labelledby="comprar-title">
            <div className="book-card book-buy">
              <div className="book-buy-text">
                <span className="eyebrow">{page.eyebrow[state]}</span>
                <h2 id="comprar-title">{purchase.title}</h2>
                <p>{purchase.text}</p>
              </div>
              <div className="book-buy-action">
                <div className="book-buy-options">
                  <a className="book-buy-option" href={buyUrl} target="_blank" rel="noopener noreferrer">
                    <span className="book-buy-label">{option.label}</span>
                    <strong className="book-buy-price">{price}</strong>
                    <span className="book-buy-provider">
                      {option.provider}
                      <ArrowUpRight aria-hidden="true" />
                    </span>
                  </a>
                </div>
                {/* The payment links themselves live in Pluma's Vercel env, not in this public repo. */}
                <a className="btn btn-primary" href={buyUrl} target="_blank" rel="noopener noreferrer">
                  <ShoppingBag aria-hidden="true" />
                  {purchase.cta}
                  <ArrowUpRight aria-hidden="true" />
                </a>
                <p className="book-buy-note">{purchase.note}</p>
              </div>
            </div>
          </section>
        ) : (
          <section className="book-section" id="lista" aria-labelledby="lista-title">
            {/* The purchase card, holding the waitlist. The form itself is on vtsecurity.com.ar, with its anti-bot check and per-ref counts. */}
            <div className="book-card book-buy">
              <div className="book-buy-text">
                <h2 id="lista-title">{waitlist.title}</h2>
                <p>{waitlist.text}</p>
              </div>
              <div className="book-buy-action">
                <a className="btn btn-primary" href={waitlistUrl} target="_blank" rel="noopener noreferrer" onClick={() => recordClick('lista')}>
                  <Mail aria-hidden="true" />
                  {waitlist.cta}
                  <ArrowUpRight aria-hidden="true" />
                </a>
                <p className="book-buy-note">{waitlist.privacy}</p>
              </div>
            </div>
          </section>
        )}

        {ebookFirst && printCard}

        <section className="book-section" id="muestra" aria-labelledby="muestra-title">
          <div className="book-card book-sample">
            <a className="book-sample-preview" href={samplePdfUrl} target="_blank" rel="noopener noreferrer" onClick={() => recordClick('pdf')} aria-label={sample.previewAlt}>
              <img src="/libro/muestra/page-02.png" alt={sample.previewAlt} width={1440} height={2032} loading="lazy" decoding="async" />
            </a>
            <div className="book-sample-text">
              <span className="eyebrow">{sample.eyebrow}</span>
              <h2 id="muestra-title">{sample.title}</h2>
              <p>{sample.text}</p>
              <a className="btn btn-primary" href={samplePdfUrl} target="_blank" rel="noopener noreferrer" onClick={() => recordClick('pdf')}>
                <BookOpenText aria-hidden="true" />
                {sample.cta}
                <ArrowUpRight aria-hidden="true" />
              </a>
              <p className="book-sample-meta">{sample.meta}</p>
              <p className="book-sample-optional">{sample.optional[state]}</p>
            </div>
          </div>
        </section>

        <section className="book-section" id="contenido" aria-labelledby="contenido-title">
          <h2 id="contenido-title">{page.features.title}</h2>
          <ol className="book-features">
            {page.features.items.map((item, index) => (
              <li key={item} className="book-card">
                <span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                <p>{item}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="book-section" id="indice" aria-labelledby="indice-title">
          <div className="book-section-head">
            <h2 id="indice-title">{contents.title}</h2>
            <span className="book-badge">{contents.badge}</span>
          </div>
          {contents.note ? <p className="book-section-note">{contents.note}</p> : null}
          <div className="book-card book-toc">
            <p className="book-toc-edge">
              <span>{contents.prologue.label}</span>
              {contents.prologue.title}
            </p>
            <div className="book-toc-parts">
              {contents.parts.map((part) => (
                <div key={part.label} className="book-toc-part">
                  <h3>{part.label}</h3>
                  <ol>
                    {part.chapters.map((chapter) => (
                      <li key={chapter.number} value={chapter.number}>
                        <span aria-hidden="true">{chapter.number}</span>
                        {chapter.title}
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
            </div>
            <p className="book-toc-edge">
              <span>{contents.epilogue.label}</span>
              {contents.epilogue.title}
            </p>
          </div>
        </section>

        <div className="book-pair">
          <section className="book-section book-audience" id="para-quien" aria-labelledby="para-quien-title">
            <h2 id="para-quien-title">{page.audience.title}</h2>
            <p>{page.audience.text}</p>
          </section>

          <section className="book-section" id="ficha" aria-labelledby="ficha-title">
            <h2 id="ficha-title">{page.details.title}</h2>
            <dl className="book-card book-details">
              {page.details.items.map((item) => (
                <div key={item.label}>
                  <dt>{item.label}</dt>
                  <dd>{item.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        <section className="book-section" id="autor" aria-labelledby="autor-title">
          <div className="book-card book-author">
            <picture>
              <source type="image/avif" srcSet={`${portraitAvif176} 2x, ${portraitAvif264} 3x`} />
              <source type="image/webp" srcSet={`${portraitWebp176} 2x, ${portraitWebp264} 3x`} />
              <img src={portraitFallback} alt="Valentín Torassa Colombero" width={88} height={88} loading="lazy" decoding="async" />
            </picture>
            <h2 id="autor-title">{author.title}</h2>
            <div className="book-author-body">
              <p>{author.text}</p>
              <div className="book-author-links">
                <a href={localePath(language, sourceTalkHref)}>
                  {author.talkLink}
                  <ArrowRight aria-hidden="true" />
                </a>
                <a href={youtubeChannelUrl} target="_blank" rel="noopener noreferrer">
                  {author.channelLink}
                  <ArrowUpRight aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter language={language} backToTopLabel={siteContent.footer.backToTopLabel} navItems={page.navItems} />
    </div>
  );
}

export default LibroPage;
