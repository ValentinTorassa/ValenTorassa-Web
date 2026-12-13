import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUp, ChevronRight, Menu, Moon, Sun, X } from 'lucide-react';
import vtMarkAvif96 from './assets/vt-mark-96.avif';
import vtMarkAvif160 from './assets/vt-mark-160.avif';
import vtMarkWebp96 from './assets/vt-mark-96.webp';
import vtMarkWebp160 from './assets/vt-mark-160.webp';
import vtMarkFallback from './assets/vt-mark-160.png';
import { bookBarByLanguage, book } from './libroContent';
import { localePath, useToday } from './site';
import { headerSocialLinks, isExternalLink, linkTargetProps, linksPageLink, siteChromeByLanguage, socialLinks, type HeaderLabels, type Language, type NavItem, type SocialLink } from './siteContent';
import { SpaceBand } from './SpaceBand';
import { currentTheme, setTheme, useTheme } from './theme';

/**
 * Profiles left out of the phone menu: its icons fit one row at 390 px, and
 * that row is in the screenshots of the redesign. The home contact section and
 * the speaker kit list them.
 */
const phoneMenuHidden = new Set(['Bluesky', 'Threads', 'Facebook', 'DEV']);

/** The blog appears with the other profiles below the phone menu. */
const panelSocialLinks = [
  ...headerSocialLinks.filter(isExternalLink),
  ...socialLinks.filter((link) => link.name !== 'Email' && !phoneMenuHidden.has(link.name) && !headerSocialLinks.some((primary) => primary.name === link.name)),
];

/** Site links (like /libro) in the page's language; profiles stay as they are. */
const localeLink = (link: SocialLink, language: Language): SocialLink =>
  isExternalLink(link) ? link : { ...link, href: localePath(language, link.href) };

const vtMarkAvifSrcSet = `${vtMarkAvif96} 96w, ${vtMarkAvif160} 160w`;
const vtMarkWebpSrcSet = `${vtMarkWebp96} 96w, ${vtMarkWebp160} 160w`;

type MarkImageProps = {
  className?: string;
  width: number;
  height: number;
  sizes: string;
  loading?: 'eager' | 'lazy';
};

export function MarkImage({ className, width, height, sizes, loading = 'lazy' }: MarkImageProps) {
  return (
    <picture>
      <source type="image/avif" srcSet={vtMarkAvifSrcSet} sizes={sizes} />
      <source type="image/webp" srcSet={vtMarkWebpSrcSet} sizes={sizes} />
      <img
        className={className}
        src={vtMarkFallback}
        alt=""
        aria-hidden="true"
        width={width}
        height={height}
        loading={loading}
        decoding="async"
      />
    </picture>
  );
}

export function SocialIcon({ link }: { link: SocialLink }) {
  const Icon = link.icon;
  return <Icon aria-hidden="true" />;
}

type SiteHeaderProps = {
  language: Language;
  /** The same page in the other language: the ES/EN toggle is a link to it. */
  languageHref: string;
  labels: HeaderLabels;
  navItems: NavItem[];
  /** Where the brand mark points: `#top` on the home page, `/` elsewhere. */
  brandHref: string;
  /** Id of the section in view; only `#hash` nav items can be active. */
  activeSection?: string;
  /** 0-1 page scroll, drawn under the bar when set. */
  scrollProgress?: number;
  meta: { location: string; tagline: string };
  /** `inline` sits in the page flow (the /charlas hub) instead of floating over it. */
  variant?: 'fixed' | 'inline';
  /** The book strip above the bar; off on /libro, which sells it, and on the one-screen /charlas hub. */
  showBookBar?: boolean;
};

/** Strip above the header: the book and its free chapter, linking to /libro (no price: see bookBarByLanguage). */
export function BookBar({ language }: { language: Language }) {
  const bar = bookBarByLanguage[language];
  return (
    <aside className="book-bar" aria-label={bar.label}>
      <a href={localePath(language, '/libro')}>
        <span className="book-bar-tag">{bar.tag}</span>
        <span className="book-bar-lead">{bar.lead}</span>
        <span className="book-bar-title" lang="es">{book.title}</span>
        <span className="book-bar-cta">
          {bar.cta}
          <ArrowRight aria-hidden="true" />
        </span>
      </a>
    </aside>
  );
}

export function SiteHeader({
  language,
  languageHref,
  labels,
  navItems,
  brandHref,
  activeSection = '',
  scrollProgress,
  meta,
  variant = 'fixed',
  showBookBar = variant === 'fixed',
}: SiteHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const theme = useTheme();
  const headerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    // The bar gets its bottom rule once the page moves under it.
    const update = () => setScrolled(window.scrollY > 4);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  const isSection = (item: NavItem) => {
    const section = item.section ?? (item.href.startsWith('#') ? item.href.slice(1) : '');
    return section !== '' && activeSection === section;
  };
  const isActive = (item: NavItem) => Boolean(item.current) || isSection(item);
  const current = (item: NavItem) => (item.current ? 'page' : isSection(item) ? 'location' : undefined);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileMenuOpen(false);
    };
    const closeOutside = (event: PointerEvent) => {
      if (!headerRef.current?.contains(event.target as Node)) setMobileMenuOpen(false);
    };
    const closeOnDesktop = () => {
      if (window.matchMedia('(min-width: 900px)').matches) setMobileMenuOpen(false);
    };

    document.addEventListener('keydown', closeOnEscape);
    document.addEventListener('pointerdown', closeOutside);
    window.addEventListener('resize', closeOnDesktop);

    return () => {
      document.removeEventListener('keydown', closeOnEscape);
      document.removeEventListener('pointerdown', closeOutside);
      window.removeEventListener('resize', closeOnDesktop);
    };
  }, [mobileMenuOpen]);

  return (
    <>
    {showBookBar ? <BookBar language={language} /> : null}
    <header className={['topbar', variant === 'inline' ? 'is-inline' : '', scrolled ? 'is-scrolled' : ''].filter(Boolean).join(' ')} ref={headerRef}>
      <a className="brand" href={brandHref} aria-label={`valentorassa - ${labels.homeLabel}`}>
        <MarkImage width={34} height={34} sizes="34px" loading="eager" />
        <span>valentorassa</span>
      </a>

      <nav className="nav-links" aria-label={labels.navLabel}>
        {navItems.map((item) => (
          <a
            key={item.href}
            href={item.href}
            className={isActive(item) ? 'is-active' : undefined}
            aria-current={current(item)}
          >
            {item.label}
          </a>
        ))}
      </nav>

      <div className="header-actions">
        <div className="social-actions">
          {headerSocialLinks.map((link) => (
            <a
              key={link.name}
              href={localeLink(link, language).href}
              {...linkTargetProps(link)}
              aria-label={link.name}
              title={link.name}
            >
              <SocialIcon link={link} />
            </a>
          ))}
        </div>

        <button
          type="button"
          className="theme-toggle"
          aria-label={labels.themeLabel}
          aria-pressed={theme === 'dark'}
          title={labels.themeLabel}
          onClick={() => setTheme(currentTheme() === 'dark' ? 'light' : 'dark')}
        >
          <Moon className="icon-moon" aria-hidden="true" />
          <Sun className="icon-sun" aria-hidden="true" />
        </button>

        <a
          className="language-toggle"
          href={languageHref}
          hrefLang={language === 'es' ? 'en' : 'es'}
          onClick={(event) => {
            // The choice is remembered, but nothing redirects on it: the URL decides the language.
            try {
              window.localStorage.setItem('vt-language', language === 'es' ? 'en' : 'es');
            } catch {
              // Storage can be off (private mode); the link works the same.
            }
            // Keep the section in view, e.g. /#contact -> /en/#contact.
            if (window.location.hash && !languageHref.includes('#')) {
              event.currentTarget.href = `${languageHref}${window.location.hash}`;
            }
          }}
          aria-label={`${labels.languageLabel}: ${
            language === 'es' ? labels.englishLabel : labels.spanishLabel
          }`}
          title={language === 'es' ? labels.englishLabel : labels.spanishLabel}
        >
          <span className={language === 'es' ? 'is-on' : undefined}>ES</span>
          <span className={language === 'en' ? 'is-on' : undefined}>EN</span>
        </a>

        <button
          type="button"
          className="mobile-menu-toggle"
          onClick={() => setMobileMenuOpen((current) => !current)}
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-navigation"
          aria-label={mobileMenuOpen ? labels.closeMenuLabel : labels.menuLabel}
        >
          {mobileMenuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
      </div>

      {mobileMenuOpen ? (
        <div className="mobile-nav-panel" id="mobile-navigation">
          <nav aria-label={labels.navLabel}>
            {navItems.map((item, index) => (
              <a
                key={item.href}
                href={item.href}
                className={isActive(item) ? 'is-active' : undefined}
                aria-current={current(item)}
                onClick={() => setMobileMenuOpen(false)}
              >
                <span>{String(index + 1).padStart(2, '0')}</span>
                <strong>{item.label}</strong>
                <ChevronRight aria-hidden="true" />
              </a>
            ))}
          </nav>
          <div className="mobile-nav-social">
            {panelSocialLinks.map((link) => (
              <a key={link.name} href={link.href} {...linkTargetProps(link)} aria-label={link.name} title={link.name}>
                <SocialIcon link={link} />
              </a>
            ))}
          </div>
          <div className="mobile-nav-meta">
            <span><i aria-hidden="true" />{meta.location}</span>
            <span>{meta.tagline}</span>
          </div>
        </div>
      ) : null}

      {scrollProgress === undefined ? null : (
        <span className="scroll-progress" aria-hidden="true">
          <span style={{ transform: `scaleX(${scrollProgress})` }} />
        </span>
      )}
    </header>
    </>
  );
}

type SiteFooterProps = {
  language: Language;
  backToTopLabel: string;
  /** The page's menu, repeated at the bottom; left out where the page is one screen. */
  navItems?: NavItem[];
};

/** Every profile but email, then the links page, in the page's language. */
const footerSocialLinks = (language: Language) => [...socialLinks.filter((link) => link.name !== 'Email'), linksPageLink(language)];

export function SiteFooter({ language, backToTopLabel, navItems }: SiteFooterProps) {
  const year = useToday().slice(0, 4);
  const chrome = siteChromeByLanguage[language];
  return (
    <footer className="site-footer">
      <div className="footer-shell">
        <div className="footer-top">
          <div className="footer-sign">
            <a className="brand" href={localePath(language, '/')}>
              <MarkImage width={30} height={30} sizes="30px" />
              <span>valentorassa</span>
            </a>
            <p>{chrome.footer.tagline} · {chrome.footer.location}</p>
          </div>
          {navItems ? (
            <nav className="footer-nav" aria-label={chrome.header.navLabel}>
              {navItems.map((item) => (
                <a key={item.href} href={item.href}>{item.label}</a>
              ))}
            </nav>
          ) : null}
        </div>
        <div className="footer-bottom">
          <span>© {year} Valentín Torassa Colombero</span>
          <div className="footer-socials">
            {footerSocialLinks(language).map((link) => (
              <a key={link.name} href={link.href} {...linkTargetProps(link)} aria-label={link.name} title={link.name}>
                <SocialIcon link={link} />
              </a>
            ))}
          </div>
          <a href="#top">
            {backToTopLabel}
            <ArrowUp aria-hidden="true" />
          </a>
        </div>
      </div>
      <SpaceBand />
    </footer>
  );
}
