# ValenTorassa Web

Personal CV site for Valentin Torassa Colombero, focused on cybersecurity, compliance, cloud, Linux, networks, backend work, research and teaching.

The app is a Vite + React + TypeScript project located at the repository root.

## Stack

- React 19
- TypeScript
- Vite
- TailwindCSS
- Lucide React

## Development

```bash
npm install
npm run dev
```

## Checks

```bash
npm run lint
npm run build
```

## Production Build

```bash
npm run build
npm run preview
```

Every page is in Spanish at the root and in English under `/en/`, with the same slugs (`/charlas/debconf26`, `/en/charlas/debconf26`). The path alone decides the language: no `?lang`, saved choice or browser setting changes the content, and the ES/EN toggle is a link to the other version. Old `?lang=en` links get a 308 to `/en/...` and `www.valentorassa.com` one to the apex (`vercel.json`).

The build renders every page to HTML, so crawlers and AI fetchers read the content without running JavaScript; the browser then hydrates it. After the client build, `vite.config.ts` builds `src/entry-server.tsx` for Node and writes, for both languages, the home page, `/charlas`, one page per talk and standalone paper (`dist/charlas/<id>.html`, `dist/en/charlas/<id>.html`), `/eventos`, `/libro` and `/speaker-kit`, each with its own title, description, canonical, hreflang, Open Graph and JSON-LD (`src/seo.ts`), plus a `rel="me"` link to the Mastodon profile so Mastodon can verify the site. It also writes `dist/sitemap.xml` (both languages, hreflang alternates, `lastmod` from talk dates and, when the build has the full git history, the last commit to each page's sources), `dist/llms.txt`, `dist/llms-full.txt` (what llms.txt links, written out: the long bio, every talk with what it was about and every project) and `dist/404.html`. `public/4f7c1e9a2b6d48c3a51e0d7f93b8c2a6.txt` is the IndexNow key: a public file whose whole content is its own name, served at the root as plain text and left out of the sitemap. The ping to IndexNow is sent by hand after a deploy; no script or CI step sends it. Pages that depend on the date (upcoming and past talks) render with the build day and update in the browser right after loading, so a redeploy refreshes what crawlers see.

Each talk and paper has its own 1200×630 social card in `public/og-charlas/`: a JPEG for the pages and a PNG for the public decks. After adding a talk or changing its title, run `npm run build:talks` (requires Python Pillow). It writes the talk catalog, draws the cards from it, then builds the site once. Commit any changed cards with the event edit. A new share image for the home, /charlas or /eventos gets a new file name (`src/socialImages.ts`), so networks that cache images by URL pick it up.

`/speaker-kit` (`speaker-kit.html`, `src/SpeakerKitPage.tsx`) is the page for event organizers: bios, headshot, topics, talks, practical details and an invitation form that drafts a `mailto:` in the browser, with no backend. Its copy lives in `src/speakerKitContent.ts`; topics point at talk ids, and the talk lists come from `src/events.ts`, so a new talk shows up there without editing the kit.

`/libro` (`libro.html`, `src/LibroPage.tsx`) is the page for the book. Its copy lives in `src/libroContent.ts`. What it offers depends on the visitor's country ([book by country](docs/book-by-country.md)): outside Argentina it sells the e-book, with a buy button in the hero and a purchase section (`#comprar`) for USD 5,61 with PayPal, linking to `vtsecurity.com.ar/libro#comprar`; from Argentina, where the e-book is not on sale yet (`ebookOnSale` in `src/libroContent.ts`), it shows the book as in progress and the waitlist on `vtsecurity.com.ar/libro#book-wait-h`, with no price, as Pluma does. The payment links live only in Pluma's Vercel environment (`BOOK_EBOOK_*`), never in this public repo, and a test checks that no Mercado Pago or PayPal URL reaches the built HTML; the prices here (`ebookPrice`) must match Pluma's. An incoming `?ref=` campaign tag (letters, numbers, hyphens and underscores, up to 80 characters) travels to that link and through the language toggle, `web-libro` by default. A strip above the header on every page but `/libro` and the one-screen `/charlas` hub announces the book and its free chapter and links to `/libro`, with no price, since those pages are the same in every country (`BookBar` in `src/siteChrome.tsx`, copy in `bookBarByLanguage`). A details card lists the ISBN, page count, format, edition and language, which the page's Book JSON-LD also carries. The approved 15-page chapter sample is freely readable at `/libro/muestra-capitulo-1.pdf`, with an exact opening-page capture at `/libro/muestra/page-02.png`. Clicks on the sample go to the existing Pluma/Turso service at `https://vtsecurity.com.ar/api/book-click`, with only `event` (`pdf`, and `lista` from the waitlist link shown in Argentina) and a tag from the fixed 58-value ref set in `src/bookMetrics.ts`, the same list as Pluma's `BOOK_REFS` (sample, `links-*`, `comandle` and the launch `prensa-*` tags; unknowns become `otro`). The service aggregates by Argentina day, event and ref, with no IP, hash, user agent, cookies or visitor identifier stored. Requests omit credentials and do not block the destination. These count clicks, including repeats, not completed downloads or readers; purchase clicks are not counted. Vercel Hobby custom events are not used. The book QR at the end of the JCC 2026 public deck points there too, with `?ref=jcc-qr`. The cover ships as responsive AVIF/WebP in `src/assets/libro-cover-*`, and `public/og-libro-2026-12.jpg` is its 1200×630 social card, the cover opened wide, drawn by `scripts/generate-libro-og.mjs`. The page is linked from the home hero and from the main menu (Libro / Book), on every page.

The links page (`links.html`, `src/LinksPage.tsx`, copy in `src/linksContent.ts`) is where every social bio points. It is built here but served at `https://links.vtsecurity.com.ar/` (and `/en`) through a Vercel project routing rule, with its own canonical and outside this site's sitemap; `/links` on valentorassa.com redirects there. A bio's `?ref=<tag>` is carried on to comandle, the book and Apuntes as `ref=links-<tag>`. The talk window shows the next talk from `src/events.ts`; once none is coming it invites organizers to `/speaker-kit`. Setup, DNS and checks: `docs/links-domain.md`.

The decks (`public/charlas/<id>/slides.html`), the reels (`public/charlas/<id>/reel.mp4`) and the deck cards (`public/og-charlas/*.png`) are about 40 MB, and Vercel stores every deploy in full. So on Vercel the site build drops them (`scripts/strip-media.mjs`, run by the `buildCommand` in `vercel.json`) and `vercel.json` rewrites their URLs to the separate `valentorassa-media` project, which serves them from `media-site/` and only rebuilds when those files change. Their public URLs stay on valentorassa.com. Locally nothing changes: they are still in `public/`, so `npm run dev`, `vite preview` and the e2e tests serve them as before. The list of files lives in `scripts/media-files.mjs`.

Pages shared by link before they are public live under `/p/`: `vercel.json` proxies `/p/:path*` to the separate `valentorassa-preview` project and marks every response `noindex`. Their source is in `preview-site/` (see its README); slugs and media stay out of the repo.

Security headers (CSP, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, HSTS) are set in `vercel.json`, and `vite preview` applies the same rules, so the e2e tests (`tests/e2e/smoke.spec.ts`) check what Vercel sends. Site pages get a strict CSP: scripts only from this origin, plus the hash of the one inline event handler, the `onload` that turns the Google Fonts preload into a stylesheet (`'unsafe-hashes'` allows that exact string and nothing else). Change that handler or add an inline script and the e2e test prints the hash to add. Styles allow `'unsafe-inline'` because React renders `style` attributes; `img-src`, `font-src` and `connect-src` stay narrow, so injected CSS cannot send data out. The decks and `/experiencia` run their own inline scripts, so their CSP only blocks plugins, `<base>`, foreign form targets and framing. PDFs get `frame-ancestors` only, and `/p/` may be framed by this origin, because its page frames its own deck. No two rules set the same header on one path; the preview answers 500 if they do.

Public decks in `public/charlas/<id>/slides.html` carry a canonical URL and a link back to the talk. `VT-Knowledge-Engine-Brain/events/charlas-2026-decks/hub/public_decks.py` adds those when creating the public copies. Its `--decorate-existing <public/charlas>` mode updates already published copies. The decks are built outside this repo, so two tests in `tests/e2e/charlas.spec.ts` read every copy: none may carry speaker notes, and the `<meta name>` tags in its head must be on the list the test keeps (a build tool's own tag reached the book deck once).

Activation, migration and production verification: [book click operations](docs/book-clicks-operation.md). The counter is active; the record includes the initial zero baseline, two independently confirmed technical clicks, and their cleanup.

## Verificación de regresiones - 2026-09-14

```bash
npm ci
npm run lint
npm run build
```

GitHub Actions ejecuta los comandos existentes en cada PR y push a main/master. Los hechos públicos se revisan junto al perfil y sus fuentes en Brain; no actualizar cifras de memoria.

## License

The source code is licensed under the [Apache License 2.0](LICENSE).

The content is not: the CV text, photos, logos and other personal material in this
repository are © Valentín Torassa Colombero, all rights reserved.

### Book page consistency

Run `node scripts/check-book.mjs ../pluma` with both checkouts on the revisions
you want to compare. The check reads bookstore order, IDs, names, addresses and
referral tags. Run `node --test scripts/check-book.test.mjs` for the fixtures.
