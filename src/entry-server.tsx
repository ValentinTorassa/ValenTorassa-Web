import { StrictMode, type ReactElement } from 'react';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import App from './App';
import CharlasPage from './CharlasPage';
import EventosPage from './EventosPage';
import LibroPage from './LibroPage';
import LinksPage from './LinksPage';
import NotFoundPage from './NotFoundPage';
import SpeakerKitPage from './SpeakerKitPage';
import { todayInArgentina } from './eventSchedule';
import { markets, type Market } from './libroContent';
import { headHtml, pageHead, routes, routeUrl, type PageKey, type Route } from './seo';
import { localePath, setServerRenderDate } from './site';
import { llmsFullTxt, llmsTxt, sitemapXml } from './siteFiles';
import { socialImages } from './socialImages';
import { talkPages } from './talkSeo';

/**
 * Build-time renderer (vite.config.ts runs it after the client build): the HTML
 * of every page in both languages, plus the 404 page, sitemap, llms.txt and llms-full.txt.
 */
export { llmsFullTxt, llmsTxt, routes, sitemapXml, socialImages, talkPages, todayInArgentina };
export type { Market, PageKey, Route };

/** The client build's HTML entry each page is rendered into. */
const templates: Record<PageKey, string> = {
  home: 'index.html',
  charlas: 'charlas.html',
  talk: 'charlas.html',
  eventos: 'eventos.html',
  libro: 'libro.html',
  links: 'links.html',
  'speaker-kit': 'speaker-kit.html',
};

function page(route: Route, market: Market = 'intl'): ReactElement {
  const { language } = route;
  switch (route.page) {
    case 'home':
      return <App language={language} />;
    case 'charlas':
    case 'talk':
      return <CharlasPage language={language} talkId={route.talkId} />;
    case 'eventos':
      return <EventosPage language={language} />;
    case 'libro':
      return <LibroPage language={language} market={market} />;
    case 'links':
      return <LinksPage language={language} />;
    case 'speaker-kit':
      return <SpeakerKitPage language={language} />;
  }
}

/**
 * The markets a page is rendered for: /libro (both languages) once per market,
 * since what it offers depends on the visitor's country; every other page once,
 * for everyone (`undefined`).
 */
export function pageMarkets(route: Route): Array<Market | undefined> {
  return route.page === 'libro' ? markets : [undefined];
}

/**
 * `/` -> index.html, `/en/` -> en/index.html, `/en/charlas` -> en/charlas.html (cleanUrls serves it at /en/charlas).
 * A page per market goes under geo/<market>/, where the vercel.json rewrites send its path by country:
 * `/en/libro` -> geo/intl/en/libro.html and geo/ar/en/libro.html.
 */
export function outputFile(route: Route, market?: Market) {
  const path = localePath(route.language, route.path).slice(1);
  const file = path === '' || path.endsWith('/') ? `${path}index.html` : `${path}.html`;
  return market ? `geo/${market}/${file}` : file;
}

export function renderRoute(route: Route, today: string, market?: Market) {
  setServerRenderDate(today);
  return {
    url: routeUrl(route),
    file: outputFile(route, market),
    template: templates[route.page],
    lang: route.language,
    market,
    head: headHtml(pageHead(route, today)),
    html: renderToString(<StrictMode>{page(route, market)}</StrictMode>),
  };
}

export function renderNotFound() {
  return renderToStaticMarkup(<NotFoundPage />);
}
