import { fileURLToPath, pathToFileURL } from 'node:url'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, statSync } from 'node:fs'
import type { IncomingHttpHeaders, IncomingMessage, ServerResponse } from 'node:http'
import { access, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { build, defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { serveContact } from './api/contact.ts'

const root = fileURLToPath(new URL('.', import.meta.url))
const dist = path.join(root, 'dist')
const ssrOut = path.join(root, 'dist-ssr')

/** Files whose last commit dates a page's lastmod in the sitemap, next to its content date. */
const pageSources: Record<string, string[]> = {
  home: ['src/homeContent.ts', 'src/App.tsx', 'src/siteContent.ts'],
  charlas: ['src/charlasContent.ts', 'src/CharlasPage.tsx', 'src/events.ts', 'src/research.ts', 'src/talkMedia.ts'],
  eventos: ['src/eventsContent.ts', 'src/EventosPage.tsx', 'src/events.ts'],
  libro: ['src/libroContent.ts', 'src/LibroPage.tsx', 'public/og-libro-2026-12.jpg'],
  'speaker-kit': ['src/speakerKitContent.ts', 'src/SpeakerKitPage.tsx'],
  links: ['src/linksContent.ts', 'src/LinksPage.tsx', 'src/links.css'],
}

const git = (args: string[]) => execFileSync('git', args, { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()

/**
 * Whether the build can date files by their commits. A shallow clone (CI, and
 * Vercel when it has a .git at all) would date every file at its oldest commit,
 * so only a full history counts.
 */
function hasFullHistory() {
  try {
    return git(['rev-parse', '--is-shallow-repository']) === 'false'
  } catch {
    return false
  }
}

/** Day of the last commit touching `files`. */
function committedOn(files: string[]) {
  try {
    return git(['log', '-1', '--format=%cs', '--', ...files]) || undefined
  } catch {
    return undefined
  }
}

/**
 * A vercel.json `source` as Vercel matches it (path-to-regexp, case-sensitive,
 * whole path, no optional trailing slash). Only literal text and unnamed
 * `(regex)` groups are supported; anything else throws, so the preview never
 * quietly applies a rule differently from Vercel.
 */
function sourceToRegExp(source: string) {
  let pattern = ''
  for (let i = 0; i < source.length; i++) {
    const char = source[i]
    if (char === '(') {
      let depth = 0
      let j = i
      for (; j < source.length; j++) {
        if (source[j] === '\\') j++
        else if (source[j] === '(') depth++
        else if (source[j] === ')' && --depth === 0) break
      }
      if (depth !== 0) throw new Error(`vercel.json: unbalanced group in "${source}"`)
      pattern += source.slice(i, j + 1)
      i = j
    } else if (/[:*+?{}\\]/.test(char)) {
      throw new Error(`vercel.json: the preview server cannot match "${source}"`)
    } else {
      pattern += char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    }
  }
  return new RegExp(`^${pattern}$`)
}

/** vercel.json `headers`, compiled for the preview server. */
function vercelHeaderRules() {
  const config = JSON.parse(readFileSync(path.join(root, 'vercel.json'), 'utf8')) as {
    headers?: Array<{ source: string; headers: Array<{ key: string; value: string }> }>
  }
  return (config.headers ?? []).map((rule) => ({ test: sourceToRegExp(rule.source), headers: rule.headers }))
}

type Condition = { type: string; key?: string; value?: string }

/**
 * vercel.json `rewrites` to a path of this site (the others go to other
 * projects), compiled for the preview server, with their `has` and `missing`
 * header conditions: /libro goes to geo/<market>/ by the visitor's country.
 */
function vercelRewriteRules() {
  const config = JSON.parse(readFileSync(path.join(root, 'vercel.json'), 'utf8')) as {
    rewrites?: Array<{ source: string; destination: string; has?: Condition[]; missing?: Condition[] }>
  }
  const holds = (headers: IncomingHttpHeaders, condition: Condition) => {
    if (condition.type !== 'header' || !condition.key) {
      throw new Error(`vercel.json: the preview server only checks header conditions, not ${JSON.stringify(condition)}`)
    }
    const value = headers[condition.key.toLowerCase()]
    if (typeof value !== 'string') return false
    return condition.value === undefined || new RegExp(`^(?:${condition.value})$`).test(value)
  }
  return (config.rewrites ?? [])
    .filter((rule) => rule.destination.startsWith('/'))
    .map((rule) => ({
      test: sourceToRegExp(rule.source),
      destination: rule.destination,
      applies: (headers: IncomingHttpHeaders) =>
        (rule.has ?? []).every((condition) => holds(headers, condition)) &&
        !(rule.missing ?? []).some((condition) => holds(headers, condition)),
    }))
}

/** What src/entry-server.tsx exports, as the build uses it. */
type Route = { page: string; language: string; path: string; talkId?: string }
type EntryServer = {
  todayInArgentina(): string
  talkPages: Array<{ id: string }>
  socialImages: { talk(id: string): string }
  routes: Route[]
  pageMarkets(route: Route): Array<string | undefined>
  renderRoute(route: Route, today: string, market?: string): { file: string; template: string; lang: string; market?: string; head: string; html: string }
  renderNotFound(): string
  sitemapXml(today: string, committedOn: Record<string, string | undefined>): string
  llmsTxt(today: string): string
  llmsFullTxt(today: string): string
}

/**
 * Static pages: after the client build, renders every page in both languages
 * to HTML (Spanish at /, English under /en/), each with its own head, and
 * writes the 404 page, sitemap.xml, llms.txt and llms-full.txt. The client then hydrates.
 */
function staticPagesPlugin(): Plugin {
  let isBuild = false
  return {
    name: 'static-pages',
    configResolved(config) {
      isBuild = config.command === 'build' && !config.build.ssr
    },
    // `vite preview` like Vercel: /en serves en/index.html and a path with no
    // page gets 404.html with status 404, instead of the home page.
    configurePreviewServer(server) {
      const out = path.resolve(server.config.root, server.config.build.outDir)
      const isFile = (file: string) => existsSync(file) && statSync(file).isFile()
      // The response headers from vercel.json (security headers included), on
      // every path like on Vercel, so the e2e tests check what production sends.
      // The rules are written so no two set the same header on one path; if two
      // do, the preview answers 500 instead of picking one.
      const headerRules = vercelHeaderRules()
      server.middlewares.use((req, res, next) => {
        const { pathname } = new URL(req.url ?? '/', 'http://preview')
        const set = new Set<string>()
        for (const rule of headerRules) {
          if (!rule.test.test(pathname)) continue
          for (const { key, value } of rule.headers) {
            if (set.has(key.toLowerCase())) {
              res.statusCode = 500
              res.end(`vercel.json: more than one rule sets ${key} on ${pathname}`)
              return
            }
            set.add(key.toLowerCase())
            res.setHeader(key, value)
          }
        }
        next()
      })
      // Then the rewrites, like Vercel: only for a path with no file, the first rule that applies.
      const rewriteRules = vercelRewriteRules()
      const hasFile = (pathname: string) => {
        const file = path.join(out, pathname)
        return file.startsWith(out) && (isFile(file) || isFile(`${file}.html`) || isFile(path.join(file, 'index.html')))
      }
      server.middlewares.use((req, _res, next) => {
        const url = new URL(req.url ?? '/', 'http://preview')
        if (hasFile(url.pathname)) return next()
        const rule = rewriteRules.find((rule) => rule.test.test(url.pathname) && rule.applies(req.headers))
        if (rule) req.url = `${rule.destination}${url.search}`
        next()
      })
      server.middlewares.use((req, res, next) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') return next()
        const url = new URL(req.url ?? '/', 'http://preview')
        let pathname: string
        try {
          pathname = decodeURIComponent(url.pathname)
        } catch {
          return next()
        }
        const file = path.join(out, pathname)
        if (!file.startsWith(out)) return next()
        if (isFile(file) || isFile(`${file}.html`)) return next()
        if (isFile(path.join(file, 'index.html'))) {
          if (!pathname.endsWith('/')) req.url = `${url.pathname}/index.html${url.search}`
          return next()
        }
        const notFound = path.join(out, '404.html')
        if (!isFile(notFound)) return next()
        res.statusCode = 404
        res.setHeader('Content-Type', 'text/html; charset=utf-8')
        res.end(req.method === 'HEAD' ? undefined : readFileSync(notFound))
      })
    },
    async closeBundle() {
      if (!isBuild) return

      // The same source, built for Node: renders the pages with the client's asset URLs.
      await build({
        configFile: false,
        root,
        logLevel: 'warn',
        plugins: [react()],
        build: {
          ssr: 'src/entry-server.tsx',
          outDir: ssrOut,
          emptyOutDir: true,
          rollupOptions: { output: { entryFileNames: 'entry-server.js' } },
        },
      })
      const server: EntryServer = await import(`${pathToFileURL(path.join(ssrOut, 'entry-server.js')).href}?t=${Date.now()}`)
      const today = server.todayInArgentina()

      for (const page of server.talkPages) {
        try {
          await access(path.join(root, 'public', server.socialImages.talk(page.id)))
        } catch {
          throw new Error(`Missing social image for ${page.id}. Run npm run build:talks to draw it.`)
        }
      }
      await writeFile(path.join(dist, 'talk-seo.json'), JSON.stringify(server.talkPages, null, 2))

      // Read every template before writing: index.html and charlas.html are also pages.
      const pages = server.routes.flatMap((route) => server.pageMarkets(route).map((market) => server.renderRoute(route, today, market)))
      const templates = new Map<string, string>()
      for (const { template } of pages) {
        if (!templates.has(template)) templates.set(template, await readFile(path.join(dist, template), 'utf8'))
      }

      for (const page of pages) {
        let html = templates.get(page.template)!
        const replace = (pattern: RegExp, value: string) => {
          if (!pattern.test(html)) throw new Error(`${page.template}: no match for ${pattern}`)
          html = html.replace(pattern, () => value)
        }
        const market = page.market ? ` data-market="${page.market}"` : ''
        replace(/<html lang="es"/, `<html lang="${page.lang}" data-rendered-on="${today}"${market}`)
        replace(/<!-- The build replaces this title[^>]*-->\s*<title>[^<]*<\/title>/, page.head)
        replace(/<div id="root"><\/div>/, `<div id="root">${page.html}</div>`)
        const file = path.join(dist, page.file)
        await mkdir(path.dirname(file), { recursive: true })
        await writeFile(file, html)
      }

      // A template no page was written to (libro.html: /libro is rendered per market, under geo/) would be
      // served at its path as a page with nothing in it, and Vercel serves a file before any rewrite: remove it.
      const written = new Set(pages.map((page) => page.file))
      for (const template of templates.keys()) {
        if (!written.has(template)) await rm(path.join(dist, template))
      }

      const notFound = await readFile(path.join(dist, '404.html'), 'utf8')
      if (!notFound.includes('<div id="root"></div>')) throw new Error('404.html: no root to render into')
      await writeFile(path.join(dist, '404.html'), notFound.replace('<div id="root"></div>', () => `<div id="root">${server.renderNotFound()}</div>`))

      // CreatorStack pages exist for Google's OAuth review: reachable, but noindex and left out of the sitemap.
      const commits: Record<string, string | undefined> = {}
      if (hasFullHistory()) {
        for (const [page, files] of Object.entries(pageSources)) commits[page] = committedOn(files)
        for (const page of server.talkPages) {
          commits[`talk:${page.id}`] = committedOn([`public/charlas/${page.id}`, `public/og-charlas/${page.id}.png`])
        }
      }
      await writeFile(path.join(dist, 'sitemap.xml'), server.sitemapXml(today, commits))
      await writeFile(path.join(dist, 'llms.txt'), server.llmsTxt(today))
      await writeFile(path.join(dist, 'llms-full.txt'), server.llmsFullTxt(today))
    },
  }
}

/**
 * POST /api/contact on `vite` and `vite preview`, through the handler Vercel runs (api/contact.ts).
 * It checks the message like production and, unless CONTACT_LIVE=1 is set with the CONTACT_AWS_*
 * key, sends nothing and answers `dryRun: true`: the e2e tests post to it, and an exported key in
 * someone's shell must not turn every test run into mail.
 */
function contactApiPlugin(): Plugin {
  const handle = (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (new URL(req.url ?? '/', 'http://local').pathname !== '/api/contact') return next()
    void serveContact(req, res, { env: process.env, local: true })
  }
  return {
    name: 'contact-api',
    configureServer(server) {
      server.middlewares.use(handle)
    },
    configurePreviewServer(server) {
      server.middlewares.use(handle)
    },
  }
}

// https://vite.dev/config/
// Multi-page build: each HTML entry becomes its own page in dist/. With
// vercel.json `cleanUrls`, dist/eventos.html is served at /eventos (and
// /eventos.html redirects there), like public/privacy.html at /privacy.
export default defineConfig({
  // contact-api before static-pages, whose preview middleware answers any other GET with the 404 page
  plugins: [react(), contactApiPlugin(), staticPagesPlugin()],
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        eventos: fileURLToPath(new URL('./eventos.html', import.meta.url)),
        charlas: fileURLToPath(new URL('./charlas.html', import.meta.url)),
        'speaker-kit': fileURLToPath(new URL('./speaker-kit.html', import.meta.url)),
        libro: fileURLToPath(new URL('./libro.html', import.meta.url)),
        links: fileURLToPath(new URL('./links.html', import.meta.url)),
        pinguino: fileURLToPath(new URL('./pinguino.html', import.meta.url)),
        'not-found': fileURLToPath(new URL('./404.html', import.meta.url)),
      },
    },
  },
})
