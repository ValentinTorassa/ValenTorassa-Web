import { charlasPageByLanguage } from './charlasContent';
import { formatTalkPlace, formatTalkTime, isPastTalk, slidesAvailable, slidesReleased } from './eventSchedule';
import { talks, type Talk } from './events';
import { eventsPageByLanguage, talkLabelsByLanguage } from './eventsContent';
import { contentByLanguage, podmanContribution, type ProjectTopic } from './homeContent';
import { book, libroByLanguage } from './libroContent';
import { paperOfTalk, papers, type Paper } from './research';
import { pageHead, routes, routeUrl, type PageKey, type Route } from './seo';
import { absoluteUrl, SITE_ORIGIN } from './site';
import { contactEmail, mastodonUrl, socialLinks, type Language } from './siteContent';
import { speakerKitByLanguage } from './speakerKitContent';
import { talkMedia } from './talkMedia';
import { talkPageMeta, talkPages } from './talkSeo';

/**
 * The last day a talk's page changed on its own: slides released, the talk day
 * and its last day, whichever already happened.
 */
function talkDates(talk: Talk, today: string) {
  return [talk.slidesReleaseDate, talk.date, talk.endDate].filter((date): date is string => Boolean(date) && date! <= today);
}

const latest = (dates: Array<string | undefined>) =>
  dates.filter((date): date is string => Boolean(date)).sort().at(-1);

/** Content date of a page: talks move from upcoming to past on their own, so pages listing them change with them. */
function contentDate(route: Route, today: string): string | undefined {
  if (route.page === 'libro') return undefined;
  if (route.page === 'talk') {
    const talk = talks.find((item) => item.id === route.talkId);
    if (talk) return latest(talkDates(talk, today));
    const paper = papers.find((item) => item.id === route.talkId);
    return paper && paper.date <= today ? paper.date : undefined;
  }
  return latest(talks.flatMap((talk) => talkDates(talk, today)));
}

/**
 * sitemap.xml: every page in both languages with its hreflang alternates,
 * except the links page, which lives on its own host (linksContent.ts). lastmod
 * is the later of the page's content date and the last commit to its sources
 * (when the build has git history); a page with neither has no lastmod.
 * `committedOn` is keyed by page (`home`, `libro`...) and `talk:<id>`.
 */
export function sitemapXml(today: string, committedOn: Record<string, string | undefined>) {
  const entries = routes.filter((route) => route.page !== 'links').map((route) => {
    const alternates = {
      es: absoluteUrl('es', route.path),
      en: absoluteUrl('en', route.path),
    };
    const lastmod = latest([contentDate(route, today), committedOn[route.page === 'talk' ? `talk:${route.talkId}` : route.page]]);
    return [
      '  <url>',
      `    <loc>${routeUrl(route)}</loc>`,
      ...(lastmod ? [`    <lastmod>${lastmod}</lastmod>`] : []),
      `    <xhtml:link rel="alternate" hreflang="es" href="${alternates.es}"/>`,
      `    <xhtml:link rel="alternate" hreflang="en" href="${alternates.en}"/>`,
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${alternates.es}"/>`,
      '  </url>',
    ].join('\n');
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...entries,
    '</urlset>',
    '',
  ].join('\n');
}

const link = (label: string, url: string, note?: string) => `- [${label}](${url})${note ? `: ${note}` : ''}`;

/** `YYYY-MM-DD`, or `YYYY-MM` / `YYYY` when only that much of the date is on record. */
const shownDate = (date: string, precision?: Talk['datePrecision']) =>
  precision === 'year' ? date.slice(0, 4) : precision === 'month' ? date.slice(0, 7) : date;

function talkLines(language: Language, today: string) {
  const entries = talkPages
    .map((page) => {
      const talk = talks.find((item) => item.id === page.id);
      const paper = papers.find((item) => item.id === page.id);
      const date = shownDate(page.date, talk?.datePrecision ?? paper?.datePrecision);
      const meta = talkPageMeta(page.id, language)!;
      const upcoming = talk && !isPastTalk(talk, today);
      const when = [page.event, date, upcoming ? (language === 'es' ? 'próxima' : 'upcoming') : ''].filter(Boolean).join(', ');
      const note = talk?.note?.[language];
      return { date: page.date, line: link(page.title[language], meta.url, note ? `${when}. ${note}` : when) };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
  return entries.map((entry) => entry.line);
}

const LLMS_URL = `${SITE_ORIGIN}/llms.txt`;
const LLMS_FULL_URL = `${SITE_ORIGIN}/llms-full.txt`;

const home = { es: contentByLanguage.es, en: contentByLanguage.en };

/** The site's pages in one language, each with its meta description. */
function pageLines(language: Language, today: string) {
  const url = (path: string) => absoluteUrl(language, path);
  const head = (page: PageKey, path: string) => pageHead({ page, language, path }, today).description;
  return [
    link(home[language].documentTitle, url('/'), head('home', '/')),
    link(charlasPageByLanguage[language].title, url('/charlas'), head('charlas', '/charlas')),
    link(eventsPageByLanguage[language].title, url('/eventos'), head('eventos', '/eventos')),
    link(`${language === 'es' ? 'Libro' : 'Book'}: ${book.title}`, url('/libro'), libroByLanguage[language].seo.description),
    link(speakerKitByLanguage[language].title, url('/speaker-kit'), head('speaker-kit', '/speaker-kit')),
  ];
}

/** VT Security, Open Security Labs and Legios (in the home page's own words), described in one language. */
function otherSiteLines(language: Language) {
  const labs = home[language].research.repos.find((repo) => repo.siteHref?.includes('securitylabs'));
  const { legios } = home[language].research;
  return [
    link('VT Security', 'https://vtsecurity.com.ar/', language === 'es'
      ? 'blog y canal en español sobre ciberseguridad, Linux y sistemas'
      : 'Spanish-language blog and channel on cybersecurity, Linux, and systems'),
    ...(labs ? [link('Open Security Labs', 'https://securitylabs.valentorassa.com/', labs.description)] : []),
    link(legios.label, legios.links[0].href, legios.intro),
  ];
}

/** The profiles of the site's lists, plus Mastodon, which the pages only link with rel="me". */
function contactLines() {
  const profiles = socialLinks.filter((profile) => !['Email', 'Blog'].includes(profile.name));
  return [
    link('Email', `mailto:${contactEmail}`),
    ...profiles.map((profile) => link(profile.name, profile.href)),
    link('Mastodon', mastodonUrl),
  ];
}

/** /llms.txt (llmstxt.org): who Valentín is and where things are, Spanish first. */
export function llmsTxt(today: string) {
  return [
    '# Valentín Torassa Colombero',
    '',
    `> ${home.es.seo.description}`,
    '',
    speakerKitByLanguage.es.bio.short,
    '',
    'El sitio está en español en https://valentorassa.com/ y en inglés bajo https://valentorassa.com/en/, con las mismas rutas.',
    '',
    `El texto completo, con cada charla y cada proyecto, está en [llms-full.txt](${LLMS_FULL_URL}).`,
    '',
    '## Páginas',
    '',
    ...pageLines('es', today),
    '',
    '## Charlas y papers',
    '',
    ...talkLines('es', today),
    '',
    '## Otros sitios',
    '',
    ...otherSiteLines('es'),
    link('GitHub', 'https://github.com/ValentinTorassa', 'repositorios públicos'),
    '',
    '## Contacto',
    '',
    ...contactLines(),
    '',
    '## English',
    '',
    `> ${home.en.seo.description}`,
    '',
    speakerKitByLanguage.en.bio.short,
    '',
    `The full text, with every talk and every project, is in [llms-full.txt](${LLMS_FULL_URL}).`,
    '',
    ...pageLines('en', today),
    ...otherSiteLines('en'),
    '',
    '## Talks and papers (English pages)',
    '',
    ...talkLines('en', today),
    '',
  ].join('\n');
}

/** A site path (a hosted deck) as a full URL; a link to another site as it is. */
const fullUrl = (href: string) => (href.startsWith('/') ? `${SITE_ORIGIN}${href}` : href);

/** A paper with a card of its own in /charlas, in the shape of a talk (as CharlasPage does). */
const paperAsTalk = (paper: Paper): Talk => ({
  id: paper.id,
  date: paper.date,
  datePrecision: paper.datePrecision,
  event: paper.venue,
  track: paper.track,
  city: paper.city,
  title: paper.title,
  status: 'confirmed',
});

/**
 * Every talk and paper as its page shows it: event, day, place, what it was about
 * and the links the page has that day (slides only from their release day).
 */
function talkSections(language: Language, today: string) {
  const copy = charlasPageByLanguage[language];
  const labels = talkLabelsByLanguage[language];
  const entries = talkPages
    .map((page) => {
      const ownTalk = talks.find((item) => item.id === page.id);
      const ownPaper = papers.find((item) => item.id === page.id);
      const talk = ownTalk ?? paperAsTalk(ownPaper!);
      const paper = ownTalk ? paperOfTalk(ownTalk.id) : ownPaper;
      const media = talkMedia[page.id] ?? {};
      const meta = talkPageMeta(page.id, language)!;
      const when = [shownDate(talk.date, talk.datePrecision), formatTalkTime(talk)].filter(Boolean).join(', ');
      const upcoming = Boolean(ownTalk) && !isPastTalk(talk, today);
      const coauthors = paper ? paper.authors.slice(1) : [];
      const released = slidesReleased(talk, today);
      const pdf = slidesAvailable(talk, today) ? talk.slidesUrl : undefined;
      const deck = released ? media.deck : undefined;
      const dayHasCome = talk.date <= today;
      const facts = [
        talk.event,
        talk.track ?? '',
        when,
        formatTalkPlace(talk, language) || (talk.city ?? ''),
        talk.mode ? labels.mode[talk.mode] : '',
        ownTalk ? '' : copy.kinds[ownPaper!.kind],
        upcoming ? copy.upcoming : '',
        upcoming && talk.status !== 'confirmed' ? labels.status[talk.status] : '',
      ].filter(Boolean).join(' · ');
      // A talk's note is its abstract; a paper of its own has the description of its page.
      const about = ownTalk ? talk.note?.[language] : page.description[language];
      const links = [
        ...(deck ? [link(labels.slidesLabel, fullUrl(deck))] : []),
        ...(pdf ? [link(deck ? 'PDF' : labels.slidesLabel, pdf)] : []),
        ...(paper?.url ? [link(copy.kinds[paper.kind], paper.url, coauthors.length ? copy.coauthors(coauthors) : undefined)] : []),
        ...(media.checklist && dayHasCome ? [link(copy.checklistLabel, media.checklist)] : []),
        ...(media.code && dayHasCome ? [link(copy.codeLabel, media.code)] : []),
        ...(talk.recordingUrl ? [link(labels.recordingLabel, talk.recordingUrl)] : []),
        ...(talk.url ? [link(labels.officialLinkLabel, talk.url)] : []),
      ];
      const lines = [
        `### [${page.title[language]}](${meta.url})`,
        '',
        facts,
        ...(about ? ['', about] : []),
        ...(talk.recognition ? ['', talk.recognition[language]] : []),
        ...(links.length ? ['', ...links] : []),
        '',
      ];
      return { date: page.date, lines };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
  return entries.flatMap((entry) => entry.lines);
}

/** Every project of the home page's index, with its whole description and its links. */
function projectSections(language: Language) {
  const research = home[language].research;
  const topicNames = (topics: ProjectTopic[]) => topics.filter((topic) => topic !== 'legios').map((topic) => research.topicLabels[topic]);
  const section = (name: string, kind: string[], text: string, links: string[]) => [
    `### ${name}`,
    '',
    kind.join(' · '),
    '',
    text,
    ...(links.length ? ['', ...links] : []),
    '',
  ];
  const siteLink = (href: string) => link(new URL(href).host, href);
  return [
    ...research.repos.flatMap((repo) => section(
      repo.name,
      [repo.language, ...topicNames(repo.topics), ...(repo.topics.includes('legios') ? [research.legios.label] : [])],
      repo.description,
      [...(repo.siteHref ? [siteLink(repo.siteHref)] : []), link(research.openRepoLabel, repo.href)],
    )),
    ...research.siteProjects.flatMap((project) => section(project.name, [project.language, ...topicNames(project.topics)], project.description, [siteLink(project.siteHref)])),
    ...section(research.legios.label, [research.legios.kind], research.legios.intro, research.legios.links.map((item) => link(item.label, item.href))),
    ...research.legios.projects.flatMap((app) => section(
      app.name,
      [app.language, ...topicNames(app.topics), research.legios.label],
      app.text,
      [siteLink(app.href), link(research.openRepoLabel, app.repo)],
    )),
    ...research.privateProjects.flatMap((project) => section(project.name, [project.language, research.privateCodeLabel], project.description, [])),
    ...section(research.contributionLabel, [research.contributionKind], research.contributionProof, [link(podmanContribution.ref, podmanContribution.href)]),
    ...research.moreWork.flatMap((item) => section(item.label, [item.kind], item.text, item.links.map((entry) => link(entry.label, entry.href)))),
  ];
}

/**
 * /llms-full.txt: what llms.txt links, written out. The long bio, every talk and
 * paper with what it was about, and every project with its whole description,
 * Spanish first and then English, like llms.txt.
 */
export function llmsFullTxt(today: string) {
  const part = (language: Language) => [
    `> ${home[language].seo.description}`,
    '',
    ...speakerKitByLanguage[language].bio.long.flatMap((paragraph) => [paragraph, '']),
  ];
  return [
    '# Valentín Torassa Colombero',
    '',
    ...part('es'),
    `El sitio está en español en https://valentorassa.com/ y en inglés bajo https://valentorassa.com/en/, con las mismas rutas. Esta es la versión completa de [llms.txt](${LLMS_URL}), con cada charla y cada proyecto.`,
    '',
    '## Páginas',
    '',
    ...pageLines('es', today),
    '',
    '## Charlas y papers',
    '',
    `${eventsPageByLanguage.es.timezoneNote}.`,
    '',
    ...talkSections('es', today),
    `## ${home.es.research.shelfLabel}`,
    '',
    ...projectSections('es'),
    '## Otros sitios',
    '',
    ...otherSiteLines('es'),
    link('GitHub', 'https://github.com/ValentinTorassa', 'repositorios públicos'),
    '',
    '## Contacto',
    '',
    ...contactLines(),
    '',
    '## English',
    '',
    ...part('en'),
    `This is the full version of [llms.txt](${LLMS_URL}), with every talk and every project.`,
    '',
    ...pageLines('en', today),
    ...otherSiteLines('en'),
    '',
    '## Talks and papers (English pages)',
    '',
    `${eventsPageByLanguage.en.timezoneNote}.`,
    '',
    ...talkSections('en', today),
    `## ${home.en.research.shelfLabel} (English)`,
    '',
    ...projectSections('en'),
  ].join('\n');
}
