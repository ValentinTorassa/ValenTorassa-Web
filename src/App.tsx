import { useEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode, type Ref } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpenText,
  Boxes,
  Calendar,
  Check,
  ChevronDown,
  ClipboardCheck,
  Clock3,
  Cloud,
  Copy,
  FileText,
  FolderGit2,
  Github,
  GitPullRequest,
  Link2,
  Lock,
  Mail,
  MapPin,
  MessagesSquare,
  MonitorPlay,
  Network,
  Newspaper,
  PenLine,
  Podcast,
  Server,
  Terminal,
} from 'lucide-react';
import { FaAws } from 'react-icons/fa';
import { contentByLanguage, type FeaturedRepo, type PrivateProject, type ProjectTopic, type SiteProject, type StackTag } from './homeContent';
import { talkLabelsByLanguage } from './eventsContent';
import { blogUrl, contactEmail, headerSocialLinks, isExternalLink, linksPageLink, socialLinks, type Language } from './siteContent';
import { talks, type Talk } from './events';
import { ARGENTINA_TIME_ZONE, formatTalkTime, splitTalks, talkDateParts } from './eventSchedule';
import { localePath, useToday } from './site';
import { SiteFooter, SiteHeader, SocialIcon } from './siteChrome';
import { ContactForm } from './ContactForm';
import { TalkChips } from './talkComponents';
import { talkMedia } from './talkMedia';
import { Shelf } from './Shelf';
import { apuntesUrl, audience, discordUrl, linksByLanguage, podcastUrl, profiles, thousandsDown, youtubeUrl } from './linksContent';
import { HeroArt } from './hero/HeroArt';
import headshotAvif from './assets/headshot-384.avif';
import headshotWebp from './assets/headshot-384.webp';
import teramotMark from './assets/companies/teramot.png';
import consultingMark from './assets/companies/consulting-it-mark.png';
import uaiShield from './assets/companies/uai-shield.png';
import ibmContributorBadge from './assets/certs/ibm-contributor-2026.webp';
import './home.css';

const contactSocialLinks = socialLinks.filter((link) => link.name !== 'Email');
const GITHUB_PROFILE = 'https://github.com/ValentinTorassa';
const PODMAN_PR = 'https://github.com/podman-container-tools/podman/pull/28637';

/** The small marks beside each employer on the experience rail (the symbol part of each logo). */
const COMPANY_MARKS: Record<string, string> = {
  Teramot: teramotMark,
  'Consulting IT': consultingMark,
  'Universidad Abierta Interamericana': uaiShield,
};

/** Brand colours for the certification tiles, by the tone homeContent gives each one (dark-page variant second). */
const CERT_COLORS: Record<string, [string, string]> = {
  security: ['#c8202f', '#ff6b75'],
  aws: ['#e88a00', '#ffad33'],
  linux: ['#003778', '#6ea2ff'],
  huawei: ['#c7000b', '#ff5a62'],
};

const SKILL_ICONS: Record<string, typeof Cloud> = { cloud: Cloud, compliance: ClipboardCheck, backend: Server, systems: Network };
/** The marks on the shelf cards that have no screenshot. */
const MORE_WORK_ICONS: Record<string, typeof Cloud> = { Dotfiles: Terminal, Homelab: Server };

/** Words of this page that are not in homeContent: the next talk's countdown and the VT Security section. */
const pageLabels = {
  es: {
    daysLeft: (days: number) => (days <= 0 ? 'es hoy' : days === 1 ? 'es mañana' : `faltan ${days} días`),
    vtEyebrow: 'comunidad',
    vtIntro: 'El canal, el podcast, el blog, el newsletter y la comunidad en Discord.',
    vtLinks: 'Todos los links',
    reachTitle: 'Seguidores por red',
    thousands: (value: string) => `${value} mil`,
    reachNote: (videos: string, date: string) => `${videos} videos en el canal. Cifras al ${date}.`,
  },
  en: {
    daysLeft: (days: number) => (days <= 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`),
    vtEyebrow: 'community',
    vtIntro: 'The channel, the podcast, the blog, the newsletter and the Discord community.',
    vtLinks: 'All links',
    reachTitle: 'Followers by network',
    thousands: (value: string) => `${value}K`,
    reachNote: (videos: string, date: string) => `${videos} videos on the channel. Figures as of ${date}.`,
  },
} satisfies Record<Language, unknown>;

const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

function App({ language }: { language: Language }) {
  const [activeSection, setActiveSection] = useState('');
  const [scrollProgress, setScrollProgress] = useState(0);
  const [emailCopied, setEmailCopied] = useState(false);
  const copyResetTimer = useRef<ReturnType<typeof globalThis.setTimeout> | undefined>(undefined);
  const content = contentByLanguage[language];
  const labels = pageLabels[language];
  const links = linksByLanguage[language];
  const projectLabels: ProjectLabels = {
    openRepository: content.research.openRepoLabel,
    privateCode: content.research.privateCodeLabel,
  };

  useEffect(() => () => {
    if (copyResetTimer.current !== undefined) globalThis.clearTimeout(copyResetTimer.current);
  }, []);

  useEffect(() => {
    // On phones the earlier roles and the stack scroll sideways (home.css): while they do, the
    // keyboard can reach them to scroll them; wider, they are plain lists again.
    const rows = [...document.querySelectorAll<HTMLElement>('.phone-row')];
    const update = () => rows.forEach((row) => {
      if (row.scrollWidth > row.clientWidth + 1) row.tabIndex = 0;
      else row.removeAttribute('tabindex');
    });
    update();
    const observer = new ResizeObserver(update);
    rows.forEach((row) => observer.observe(row));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    // Every section counts, not only the ones in the menu: otherwise, past Experiencia the
    // menu kept Experiencia lit through Educación, Stack and Charlas.
    // #stack is part of #education but keeps its own number, which the section index marks.
    const sectionIds = [...document.querySelectorAll<HTMLElement>('main > section[id], #stack')].map((section) => section.id);
    let animationFrame: number | undefined;

    const update = () => {
      animationFrame = undefined;
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      const marker = window.scrollY + window.innerHeight * 0.34;
      let current = '';
      sectionIds.forEach((id) => {
        const section = document.getElementById(id);
        if (section && section.offsetTop <= marker) current = id;
      });
      if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4) current = sectionIds.at(-1) ?? current;

      setScrollProgress(scrollable > 0 ? Math.min(Math.max(window.scrollY / scrollable, 0), 1) : 0);
      setActiveSection((previous) => (previous === current ? previous : current));
    };
    const schedule = () => {
      if (animationFrame === undefined) animationFrame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    const resizeObserver = new ResizeObserver(schedule);
    resizeObserver.observe(document.body);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      resizeObserver.disconnect();
      if (animationFrame !== undefined) window.cancelAnimationFrame(animationFrame);
    };
  }, [content.navItems]);

  const copyEmail = async () => {
    let copied = false;
    try {
      await navigator.clipboard.writeText(contactEmail);
      copied = true;
    } catch {
      const target = document.createElement('textarea');
      target.value = contactEmail;
      target.setAttribute('readonly', '');
      target.style.position = 'fixed';
      target.style.opacity = '0';
      document.body.appendChild(target);
      target.select();
      copied = document.execCommand('copy');
      target.remove();
    }
    if (!copied) return;
    setEmailCopied(true);
    if (copyResetTimer.current !== undefined) globalThis.clearTimeout(copyResetTimer.current);
    copyResetTimer.current = globalThis.setTimeout(() => setEmailCopied(false), 2200);
  };

  // Talks come from src/events.ts: the next one open to the public as a ticket, the two after it and
  // the past talks flagged as highlights on a shelf. /eventos lists all of them.
  const talkLabels = talkLabelsByLanguage[language];
  const today = useToday();
  const href = (path: string) => localePath(language, path);
  const currentYear = today.slice(0, 4);
  const { upcoming: upcomingTalks, past: pastTalks } = splitTalks(talks, today);
  const [featuredTalk, ...moreUpcomingTalks] = upcomingTalks.filter((talk) => talk.status !== 'closed').slice(0, 3);
  const highlightedPastTalks = pastTalks.filter((talk) => talk.highlight);
  const daysToTalk = featuredTalk ? daysBetween(today, featuredTalk.date) : 0;
  const research = content.research;
  // The ticket says where and when in one line; the date sits on its stub. A city the event's name
  // already says is not repeated ("Tecnoteca Rosario · LAB 2", not "…, Rosario").
  const ticketWhere = (talk: Talk) => {
    const place = talk.place?.[language];
    const venue = [
      place && place !== talk.event ? place : '',
      talk.city && !talk.event.includes(talk.city) && !(place ?? '').includes(talk.city) ? talk.city : '',
    ].filter(Boolean).join(', ');
    return [talk.event, venue, formatTalkTime(talk), talk.mode === 'virtual' ? talkLabels.mode.virtual : ''].filter(Boolean).join(' · ');
  };
  // A card's day: "6 nov" / "Nov 6"; the year only when it is not this one and the event's name does not say it.
  const dayFormat = new Intl.DateTimeFormat(language === 'es' ? 'es-AR' : 'en-US', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const monthFormat = new Intl.DateTimeFormat(language === 'es' ? 'es-AR' : 'en-US', { month: 'short', timeZone: 'UTC' });
  const cardDate = (talk: Talk) => {
    const year = talk.date.slice(0, 4);
    const withYear = year !== currentYear && !talk.event.includes(year) ? year : '';
    if (talk.datePrecision === 'year') return withYear;
    const format = talk.datePrecision === 'month' ? monthFormat : dayFormat;
    return [format.format(new Date(`${talk.date}T12:00:00Z`)).replace(/\./g, ''), withYear].filter(Boolean).join(' ');
  };
  // Recognition: every talk with one, newest first, each to its page.
  const awards: AwardRow[] = talks
    .flatMap((talk) => (talk.recognition ? [{ talk, name: talk.recognition[language] }] : []))
    .sort((a, b) => b.talk.date.localeCompare(a.talk.date))
    .map(({ talk, name }) => ({
      name,
      at: talk.event.replace(/\s*\d{4}$/, ''),
      year: talk.date.slice(0, 4),
      href: href(`/charlas/${talk.id}`),
    }));

  // Experience: the current role in full, the earlier ones as cards side by side.
  const [currentRole, ...earlierRoles] = content.experience.items;

  // Projects: one shelf, every card at the same level, which a topic filters; then the full index
  // under it, in the same order, with each whole description. Cyber Monsters, whose code is
  // private, sits right after the first repository.
  const mainProjects: MainProject[] = [...research.repos.slice(0, 1), ...research.siteProjects, ...research.repos.slice(1)];
  const legiosLabel = research.legios.label;
  const legiosRepos = research.legios.projects.map((app): FeaturedRepo => ({
    name: app.name,
    href: app.repo,
    siteHref: app.href,
    description: app.text,
    language: app.language,
    languageColor: app.languageColor,
    tags: [],
    tone: 'legios',
    topics: app.topics,
    previewImage: app.image,
    previewAlt: app.alt,
    previewAddress: new URL(app.href).host,
  }));
  const legiosBadge = <span className="badge badge-legios">{legiosLabel}</span>;
  const shelfEntries: ShelfEntry[] = [
    ...mainProjects.map((project) => ({
      key: project.name,
      topics: project.topics,
      node: <ProjectCard repo={project} labels={projectLabels} badge={project.topics.includes('legios') ? legiosBadge : null} />,
    })),
    {
      key: legiosLabel,
      topics: ['legios'],
      node: (
        <NoteCard icon={Boxes} tone="violet" caption={new URL(research.legios.links[0].href).host} kind={research.legios.kind} name={legiosLabel}>
          <p>{research.legios.intro}</p>
          <OutLinks links={research.legios.links} />
        </NoteCard>
      ),
    },
    ...legiosRepos.map((repo) => ({ key: repo.name, topics: repo.topics, node: <ProjectCard repo={repo} labels={projectLabels} badge={legiosBadge} /> })),
    ...research.privateProjects.map((project) => ({ key: project.name, topics: project.topics, node: <ProjectCard repo={project} labels={projectLabels} /> })),
    {
      key: 'podman',
      topics: ['linux'],
      node: (
        <NoteCard icon={GitPullRequest} tone="blue" caption={PODMAN_REF} kind={research.contributionKind} name={research.contributionLabel}>
          <p><a className="link" href={PODMAN_PR} target="_blank" rel="noopener noreferrer">{research.contributionProof}</a></p>
        </NoteCard>
      ),
    },
    ...research.moreWork.map((item) => ({
      key: item.label,
      topics: item.topics,
      node: (
        <NoteCard icon={MORE_WORK_ICONS[item.label] ?? FolderGit2} tone="teal" caption={repoName(item.links[0].href)} kind={item.kind} name={item.label}>
          <p>{item.text}</p>
          <OutLinks links={item.links} />
        </NoteCard>
      ),
    })),
  ];
  const topicNames = (topics: ProjectTopic[]) => topics.filter((topic) => topic !== 'legios').map((topic) => research.topicLabels[topic]);
  const projectLinks = (project: MainProject): IndexLink[] => [
    ...(project.siteHref ? [{ label: new URL(project.siteHref).host, href: project.siteHref }] : []),
    ...('href' in project ? [{ label: research.openRepoLabel, href: project.href, ariaLabel: `${research.openRepoLabel}: ${project.name}` }] : []),
  ];
  const indexRows: IndexRow[] = [
    ...mainProjects.map((project) => ({
      name: project.name,
      kind: [project.language, ...topicNames(project.topics), ...(project.topics.includes('legios') ? [legiosLabel] : [])],
      text: project.description,
      links: projectLinks(project),
    })),
    { name: legiosLabel, kind: [research.legios.kind], text: research.legios.intro, links: research.legios.links },
    ...legiosRepos.map((repo) => ({ name: repo.name, kind: [repo.language, ...topicNames(repo.topics), legiosLabel], text: repo.description, links: projectLinks(repo) })),
    ...research.privateProjects.map((project) => ({ name: project.name, kind: [project.language, research.privateCodeLabel], text: project.description, links: [] })),
    { name: research.contributionLabel, kind: [research.contributionKind], text: research.contributionProof, links: [{ label: PODMAN_REF, href: PODMAN_PR }] },
    ...research.moreWork.map((item) => ({ name: item.label, kind: [item.kind], text: item.text, links: item.links })),
  ];

  // The index at the left edge of wide windows: the numbered parts of the page.
  const sectionIndex = [
    { id: 'experience', num: '01', label: content.experience.eyebrow },
    { id: 'education', num: '02', label: content.education.eyebrow },
    { id: 'stack', num: '03', label: content.stack.eyebrow },
    { id: 'talks', num: '04', label: research.talksEyebrow },
    { id: 'research', num: '05', label: research.eyebrow },
    { id: 'vt-security', num: '06', label: labels.vtEyebrow },
    { id: 'about', num: '07', label: content.about.eyebrow },
    { id: 'contact', num: '08', label: content.contact.eyebrow },
  ];
  const asOf = new Intl.DateTimeFormat(language === 'es' ? 'es-AR' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${audience.asOf}T12:00:00Z`));
  const numbers = new Intl.NumberFormat(language === 'es' ? 'es-AR' : 'en-US');
  // Followers per network, biggest first: each bar is its share of the biggest, and each figure is
  // in thousands with one decimal, rounded down, so it never says more than the capture.
  const reachCounts = [
    { name: 'YouTube', count: audience.youtube },
    { name: 'Instagram', count: audience.instagram },
    { name: 'TikTok', count: audience.tiktok },
    { name: 'Facebook', count: audience.facebook },
    { name: 'X', count: audience.x },
    { name: 'LinkedIn', count: audience.linkedin },
    { name: 'Discord', count: audience.discord },
  ].sort((a, b) => b.count - a.count);
  const reach = reachCounts.map(({ name, count }) => ({
    name,
    href: profiles.find((profile) => profile.name === name)?.href ?? youtubeUrl,
    share: count / reachCounts[0].count,
    value: labels.thousands(numbers.format(thousandsDown(count))),
  }));

  const vtFiles = [
    { icon: MonitorPlay, title: links.youtube.title, name: links.youtube.name, body: links.youtube.body, cta: links.youtube.cta, href: youtubeUrl },
    { icon: Podcast, title: links.podcast.title, name: links.podcast.name, body: links.podcast.body, cta: links.podcast.cta, href: podcastUrl },
    { icon: PenLine, title: links.blog.title, name: links.blog.name, body: links.blog.body, cta: links.blog.cta, href: blogUrl },
    { icon: Newspaper, title: links.apuntes.title, name: links.apuntes.name, body: links.apuntes.body, cta: links.apuntes.cta, href: `${apuntesUrl}?ref=portfolio` },
    { icon: MessagesSquare, title: links.discord.title, name: links.discord.name, body: links.discord.body(numbers.format(audience.discord)), cta: links.discord.cta, href: discordUrl },
  ];

  return (
    <div className="site-shell">
      <SiteHeader
        language={language}
        languageHref={language === 'es' ? '/en/' : '/'}
        labels={content.header}
        navItems={content.navItems}
        brandHref="#top"
        activeSection={activeSection}
        scrollProgress={scrollProgress}
        meta={content.footer}
      />
      <SectionIndex items={sectionIndex} active={activeSection} />

      <main>
        <section className="hero" id="top" aria-labelledby="hero-title">
          <div className="wrap hero-grid">
            <div className="hero-copy">
              <a className="hero-announce" href={href('/libro')}>
                <span className="hero-announce-tag">{content.heroBookTag}</span>
                <span>{content.heroBookLabel}</span>
                <ArrowRight aria-hidden="true" />
              </a>
              <p className="eyebrow">{content.heroEyebrow}</p>
              <h1 className="hero-name" id="hero-title">Valentín Torassa Colombero</h1>
              <p className="hero-statement">{content.heroStatement}</p>
              <div className="hero-ctas">
                <a className="btn btn-primary" href="#research">
                  <ArrowRight aria-hidden="true" />
                  {content.heroProjectsLabel}
                </a>
                <a className="btn btn-secondary" href={blogUrl} target="_blank" rel="noopener noreferrer">
                  <BookOpenText aria-hidden="true" />
                  {content.heroBlogLabel}
                </a>
                <a className="btn btn-secondary" href="#contact">
                  <Mail aria-hidden="true" />
                  {content.heroContactLabel}
                </a>
              </div>
              <div className="hero-socials" aria-label={content.heroSocialLabel}>
                {[...headerSocialLinks.filter(isExternalLink), linksPageLink(language)].map((link) => (
                  <a className="icon-btn" key={link.name} href={link.href} target="_blank" rel="noopener noreferrer" aria-label={link.name} title={link.name}>
                    <SocialIcon link={link} />
                  </a>
                ))}
              </div>
            </div>
            <HeroArt language={language} />
          </div>
        </section>

        <section className="sec" id="experience" aria-labelledby="experience-title">
          <div className="wrap">
            <SectionHead num="01" eyebrow={content.experience.eyebrow} title={content.experience.title} id="experience-title" />
            <Reveal as="article" className="card xp-now">
              <div className="xp-now-main">
                <p className="xp-org">
                  <span className="xp-logo"><img src={COMPANY_MARKS[currentRole.company] ?? currentRole.logo} alt="" width="28" height="28" loading="lazy" decoding="async" /></span>
                  <span className="xp-company">{currentRole.company}</span>
                  <span className="xp-when is-now"><i className="pulse" aria-hidden="true" />{currentRole.period}</span>
                </p>
                <h3>{currentRole.role}</h3>
                <p className="xp-text">{currentRole.description}</p>
                {currentRole.tags.length > 0 ? <TagList tags={currentRole.tags} /> : null}
              </div>
              {currentRole.writing ? (
                <div className="xp-writing">
                  <p><FileText aria-hidden="true" />{currentRole.writing.label}</p>
                  <ul>
                    {currentRole.writing.links.map((link) => (
                      <li key={link.href}>
                        <a className="link" href={link.href} target="_blank" rel="noopener noreferrer">{link.label}</a>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </Reveal>
            <h3 className="sub-h xp-sub" id="earlier-title">{content.experience.earlierLabel}</h3>
            <ol className="xp-earlier phone-row" aria-labelledby="earlier-title">
              {earlierRoles.map((role) => (
                <Reveal as="li" className="xp-card" key={`${role.company}-${role.role}`}>
                  <p className="xp-org">
                    <span className="xp-logo"><img src={COMPANY_MARKS[role.company] ?? role.logo} alt="" width="22" height="22" loading="lazy" decoding="async" /></span>
                    <span className="xp-company">{role.company}</span>
                  </p>
                  <h4>{role.role}</h4>
                  <p className="xp-when"><Calendar aria-hidden="true" />{role.period}</p>
                  <p className="xp-text">{role.description}</p>
                  {role.tags.length > 0 ? <TagList tags={role.tags} /> : null}
                </Reveal>
              ))}
            </ol>
          </div>
        </section>

        <section className="sec" id="education" aria-labelledby="education-title">
          <div className="wrap">
            <SectionHead num="02" eyebrow={content.education.eyebrow} title={content.education.title} id="education-title" />
            <div className="edu-grid">
              <Reveal>
                <h3 className="sub-h">{content.education.academicTitle}</h3>
                <div className="card edu-card">
                  <p className="edu-org">
                    <img src={uaiShield} alt="" width="30" height="38" loading="lazy" decoding="async" />
                    {content.education.items[0].place}
                  </p>
                  {content.education.items.map((item) => (
                    <div className="edu-item" key={item.title}>
                      <h4>{item.title}</h4>
                      {item.place !== content.education.items[0].place ? <p className="place">{item.place}</p> : null}
                      <p>{item.period} · <span className="st">{item.status}</span></p>
                    </div>
                  ))}
                </div>
              </Reveal>
              <Reveal>
                <h3 className="sub-h">{content.education.certificationsTitle}</h3>
                <ul className="cert-grid">
                  {content.education.certifications.map((cert) => {
                    const CertIcon = cert.icon;
                    const [light, dark] = CERT_COLORS[cert.tone] ?? ['var(--teal-text)', 'var(--teal)'];
                    const [first, ...rest] = cert.detail.split(' · ');
                    return (
                      <li className="card cert" key={cert.name}>
                        <span className={`tile tile-${cert.tone}`} style={{ '--b': light, '--bd': dark } as CSSProperties}>
                          <CertIcon aria-hidden="true" />
                        </span>
                        <div>
                          <h4>{cert.name}</h4>
                          <p><span>{first}</span>{rest.length ? <span>{rest.join(' · ')}</span> : null}</p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                {/* AWS with its mark; IBM with the badge itself, as IBM issued it on Credly */}
                {content.education.communities.map((community) => (
                  <div className="community" key={community.name}>
                    {community.kind === 'ibm' ? (
                      <img className="community-badge" src={ibmContributorBadge} alt="" width={48} height={48} loading="lazy" decoding="async" />
                    ) : (
                      <span className="tile" style={{ '--b': CERT_COLORS.aws[0], '--bd': CERT_COLORS.aws[1] } as CSSProperties}>
                        <FaAws aria-hidden="true" />
                      </span>
                    )}
                    <p>
                      <small>{community.label}</small>
                      <a className="link" href={community.href} target="_blank" rel="noopener noreferrer">
                        {community.name}
                      </a>
                      <span>{community.text}</span>
                    </p>
                  </div>
                ))}
              </Reveal>
            </div>

            <section className="stack-block" id="stack" aria-labelledby="stack-title">
              <header className="stack-head">
                <p className="eyebrow"><span className="num">03</span>{content.stack.eyebrow}</p>
                <h3 className="stack-title" id="stack-title">{content.stack.title}</h3>
              </header>
              <ul className="stack-grid phone-row" aria-labelledby="stack-title">
                {content.stack.groups.map((group) => {
                  const Icon = SKILL_ICONS[group.tone] ?? Terminal;
                  return (
                    <Reveal as="li" className="card stack-card" key={group.title}>
                      <h4><span className="stack-icon" aria-hidden="true"><Icon /></span>{group.title}</h4>
                      <TagList tags={group.tags} />
                    </Reveal>
                  );
                })}
              </ul>
            </section>
          </div>
        </section>

        <section className="sec" id="talks" aria-labelledby="talks-title">
          <div className="wrap">
            <SectionHead
              num="04"
              eyebrow={research.talksEyebrow}
              title={research.talksTitle}
              id="talks-title"
              intro={research.talksIntro}
              actions={(
                <ul className="talk-links">
                  <li><a className="out talks-page-link" href={href('/charlas')}>{research.hubLabel}<ArrowRight aria-hidden="true" /></a></li>
                  <li><a className="out talks-page-link" href={href('/eventos')}>{research.allTalksLabel}<ArrowRight aria-hidden="true" /></a></li>
                  <li><a className="out talks-page-link" href={href('/speaker-kit')}>{research.speakerKitLabel}<ArrowRight aria-hidden="true" /></a></li>
                </ul>
              )}
            />

            <div className={featuredTalk ? 'talks-top' : 'talks-top is-solo'}>
              {featuredTalk ? (
                <Reveal className="talks-next">
                  <h3 className="sub-h">{research.nextTalkLabel}</h3>
                  {/* a ticket: the day on its stub, what and where on the rest, and the talk's Tux */}
                  <article className={talkMedia[featuredTalk.id]?.thumb ? 'card talk-ticket has-pic' : 'card talk-ticket'}>
                    <TalkStub talk={featuredTalk} language={language} currentYear={currentYear} />
                    <div className="talk-ticket-body">
                      <p className="talk-ticket-k">
                        <span>{labels.daysLeft(daysToTalk)}</span>
                        {featuredTalk.status === 'confirmed' ? null : <span>{talkLabels.status[featuredTalk.status]}</span>}
                      </p>
                      <h4><a href={href(`/charlas/${featuredTalk.id}`)}>{featuredTalk.title[language]}</a></h4>
                      <p className="talk-ticket-where">{ticketWhere(featuredTalk)}</p>
                    </div>
                    {featuredTalk.registrationUrl ?? featuredTalk.url ? (
                      <a className="btn btn-primary btn-sm talk-ticket-cta" href={featuredTalk.registrationUrl ?? featuredTalk.url} target="_blank" rel="noopener noreferrer">
                        {featuredTalk.registrationUrl ? links.talk.signUp : research.openTalkLabel}
                        <ArrowUpRight aria-hidden="true" />
                      </a>
                    ) : null}
                    {talkMedia[featuredTalk.id]?.thumb ? (
                      <a className="talk-ticket-pic" href={href(`/charlas/${featuredTalk.id}`)} tabIndex={-1} aria-hidden="true">
                        <img src={talkMedia[featuredTalk.id]?.thumb} alt="" width={480} height={270} loading="lazy" decoding="async" />
                      </a>
                    ) : null}
                  </article>
                </Reveal>
              ) : null}
              <Reveal className="talks-awards">
                <h3 className="sub-h" id="awards-title">{research.recognitionTitle}</h3>
                <ol className="award-list" aria-labelledby="awards-title">
                  {awards.map((award) => (
                    <li key={`${award.year}-${award.name}`}>
                      <a href={award.href}>
                        <span className="award-year">{award.year}</span>
                        <span className="award-name">{award.name}</span>
                        <span className="award-at">{award.at}</span>
                        <ArrowRight aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                </ol>
              </Reveal>
            </div>

            <Reveal className="talks-more">
              <Shelf
                className="talk-shelf"
                label={research.moreTalksLabel}
                previousLabel={research.shelfPrevious}
                nextLabel={research.shelfNext}
                head={<h3 className="sub-h">{research.moreTalksLabel}</h3>}
              >
                {moreUpcomingTalks.map((talk) => (
                  <TalkCard key={talk.id} talk={talk} href={href(`/charlas/${talk.id}`)} when={cardDate(talk)} where={talk.city ?? ''} language={language}>
                    <TalkChips talk={talk} labels={talkLabels} showStatus />
                  </TalkCard>
                ))}
                {highlightedPastTalks.map((talk) => (
                  <TalkCard
                    key={talk.id}
                    talk={talk}
                    href={href(`/charlas/${talk.id}`)}
                    when={cardDate(talk)}
                    where={talk.city ?? (talk.mode === 'virtual' ? talkLabels.mode.virtual : '')}
                    language={language}
                  />
                ))}
              </Shelf>
            </Reveal>
          </div>
        </section>

        <section className="sec" id="research" aria-labelledby="research-title">
          <div className="wrap">
            <SectionHead
              num="05"
              eyebrow={research.eyebrow}
              title={research.title}
              id="research-title"
              actions={(
                <a className="btn btn-secondary btn-sm" href={GITHUB_PROFILE} target="_blank" rel="noopener noreferrer">
                  <Github aria-hidden="true" />
                  {research.githubProfileLabel}
                </a>
              )}
            />
            <ProjectShelf research={research} entries={shelfEntries} />
            <ProjectIndex research={research} rows={indexRows} />
          </div>
        </section>

        <section className="sec" id="vt-security" aria-labelledby="vt-title">
          <div className="wrap vt-grid">
            <div className="vt-side">
              <p className="eyebrow"><span className="num">06</span>{labels.vtEyebrow}</p>
              <h2 className="sec-title" id="vt-title">VT Security</h2>
              <p className="sec-intro">{labels.vtIntro}</p>
              <section className="vt-reach" aria-labelledby="vt-reach-title">
                <h3 className="vt-reach-title" id="vt-reach-title">{labels.reachTitle}</h3>
                <ol className="reach-list">
                  {reach.map((network) => (
                    <li key={network.name}>
                      <a className="reach-row" href={network.href} target="_blank" rel="noopener noreferrer">
                        <span className="reach-name">{network.name}</span>
                        <span className="reach-bar" aria-hidden="true"><i style={{ '--w': `${(network.share * 100).toFixed(1)}%` } as CSSProperties} /></span>
                        <span className="reach-value">{network.value}</span>
                      </a>
                    </li>
                  ))}
                </ol>
              </section>
              <p className="vt-asof">{labels.reachNote(numbers.format(audience.youtubeVideos), asOf)}</p>
              <a className="btn btn-secondary btn-sm" href={linksPageLink(language).href} target="_blank" rel="noopener noreferrer">
                <Link2 aria-hidden="true" />
                {labels.vtLinks}
              </a>
            </div>
            <ul className="vt-files">
              {vtFiles.map((file) => {
                const Icon = file.icon;
                return (
                  <li key={file.title}>
                    <a className="vt-file" href={file.href} target="_blank" rel="noopener noreferrer">
                      <span className="vt-ico" aria-hidden="true"><Icon /></span>
                      <span className="vt-name">
                        <span className="fn">{file.title}</span>
                        <span className="nm">{file.name}</span>
                      </span>
                      <p>{file.body}</p>
                      <span className="go">{file.cta}<ArrowRight aria-hidden="true" /></span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        <section className="sec" id="about" aria-label={content.about.eyebrow}>
          <div className="wrap about">
            <figure className="about-figure">
              <picture>
                <source type="image/avif" srcSet={headshotAvif} />
                <img className="about-photo" src={headshotWebp} alt={content.about.photoAlt} width="384" height="384" loading="lazy" decoding="async" />
              </picture>
            </figure>
            <div className="about-copy">
              <p className="eyebrow"><span className="num">07</span>{content.about.eyebrow}</p>
              {content.about.text.map((line) => <p key={line}>{line}</p>)}
            </div>
          </div>
        </section>

        <section className="sec" id="contact" aria-labelledby="contact-title">
          <div className="wrap">
            <Reveal className="card contact-card">
              <div className="contact-copy">
                <p className="eyebrow"><span className="num">08</span>{content.contact.eyebrow}</p>
                <h2 id="contact-title">{content.contact.title}<i aria-hidden="true" /></h2>
                <p className="contact-note">{content.contact.text}</p>
                <div className="contact-ctas">
                  <a className="btn btn-secondary" href={`mailto:${contactEmail}`}>
                    <Mail aria-hidden="true" />
                    {content.contact.emailLabel}
                  </a>
                  <button className="btn btn-secondary copy-email" type="button" onClick={copyEmail}>
                    {emailCopied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                    <span aria-live="polite">{emailCopied ? content.contact.copiedEmailLabel : content.contact.copyEmailLabel}</span>
                  </button>
                </div>
                <p className="contact-clock"><Clock3 aria-hidden="true" /><b><RosarioClock /></b> · {content.contact.timezone}</p>
                {/* every profile with its name on it */}
                <nav className="contact-network-links" aria-label={content.contact.socialLabel}>
                  {[...contactSocialLinks, linksPageLink(language)].map((link) => (
                    <a key={link.name} href={link.href} target="_blank" rel="noopener noreferrer" data-network={link.name.toLowerCase()}>
                      <SocialIcon link={link} />
                      <span>{link.name}</span>
                    </a>
                  ))}
                </nav>
              </div>
              <div className="contact-side">
                <ContactForm language={language} />
              </div>
            </Reveal>
          </div>
        </section>
      </main>

      <SiteFooter language={language} backToTopLabel={content.footer.backToTopLabel} navItems={content.navItems} />
    </div>
  );
}

function SectionHead({ num, eyebrow, title, id, intro, actions }: { num: string; eyebrow: string; title: string; id: string; intro?: string; actions?: ReactNode }) {
  return (
    <header className="sec-head">
      <p className="eyebrow"><span className="num">{num}</span>{eyebrow}</p>
      <h2 className="sec-title" id={id}>{title}</h2>
      {intro ? <p className="sec-intro">{intro}</p> : null}
      {actions ? <div className="sec-actions">{actions}</div> : null}
    </header>
  );
}

/** The time in Rosario, ticking. Empty in the static page, so the first render matches it. */
function RosarioClock({ seconds = false }: { seconds?: boolean }) {
  const [time, setTime] = useState('');
  useEffect(() => {
    const format = new Intl.DateTimeFormat('es-AR', {
      hour: '2-digit', minute: '2-digit', ...(seconds ? { second: '2-digit' } : {}), hourCycle: 'h23', timeZone: ARGENTINA_TIME_ZONE,
    });
    const tick = () => setTime(format.format(new Date()));
    tick();
    const timer = window.setInterval(tick, seconds ? 1000 : 15_000);
    return () => window.clearInterval(timer);
  }, [seconds]);
  return <time className="clock">{time || (seconds ? '--:--:--' : '--:--')}</time>;
}

/** The ticket's stub: weekday, day and month of the next talk. */
function TalkStub({ talk, language, currentYear }: { talk: Talk; language: Language; currentYear: string }) {
  const parts = talkDateParts(talk, language, currentYear);
  return (
    <time className="talk-stub" dateTime={talk.date}>
      {parts.top ? <span>{parts.top}</span> : null}
      <b>{parts.main}</b>
      {parts.bottom ? <small>{parts.bottom}</small> : null}
    </time>
  );
}

/** A talk on the shelf: its Tux, the event and its day, the title, then the recognition it got or where it was. The whole card opens its page. */
function TalkCard({ talk, href, when, where, language, children }: { talk: Talk; href: string; when: string; where: string; language: Language; children?: ReactNode }) {
  const WhereIcon = talk.city ? MapPin : MonitorPlay;
  const thumb = talkMedia[talk.id]?.thumb;
  return (
    <li>
      <article className="card lift talk">
        {thumb ? <img className="talk-pic" src={thumb} alt="" width={480} height={270} loading="lazy" decoding="async" /> : null}
        <p className="talk-meta">
          <span>{talk.event}</span>
          {when ? <time dateTime={talk.date}>{when}</time> : null}
        </p>
        <h4><a href={href}>{talk.title[language]}</a></h4>
        <div className="talk-foot">
          {children}
          {talk.recognition ? <p className="award"><Award aria-hidden="true" />{talk.recognition[language]}</p> : null}
          {!talk.recognition && where ? <p className="talk-where"><WhereIcon aria-hidden="true" />{where}</p> : null}
        </div>
      </article>
    </li>
  );
}

type AwardRow = { name: string; at: string; year: string; href: string };
/** The projects that open the shelf: the repositories and the public sites whose code is private. */
type MainProject = FeaturedRepo | SiteProject;
type ShelfProject = MainProject | PrivateProject;
type ProjectLabels = { openRepository: string; privateCode: string };
type ResearchContent = (typeof contentByLanguage)[Language]['research'];
type ShelfEntry = { key: string; topics: ProjectTopic[]; node: ReactNode };
type IndexLink = { label: string; href: string; ariaLabel?: string };
type IndexRow = { name: string; kind: string[]; text: string; links: IndexLink[] };
type ProjectFilter = 'all' | ProjectTopic;

const PROJECT_FILTERS: ProjectFilter[] = ['all', 'security', 'ai', 'linux', 'web', 'legios'];
const PODMAN_REF = 'podman#28637';

/** The first sentence of a description: a card shows it, the full index keeps the rest. */
const firstSentence = (text: string) => /^.+?[.!?](?=\s+[A-ZÁÉÍÓÚÑ¿¡]|$)/u.exec(text)?.[0] ?? text;
/** The repository in a GitHub link: github.com/<owner>/<repository>/... */
const repoName = (href: string) => new URL(href).pathname.split('/').filter(Boolean)[1] ?? new URL(href).host;
const isHost = (address: string) => /^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(address);

/** A quiet browser bar over a screenshot: three dots and the address. */
function BrowserBar({ address }: { address: string }) {
  return (
    <span className="chrome" aria-hidden="true">
      <i /><i /><i />
      <span>{isHost(address) ? <Lock /> : null}<b>{address}</b></span>
    </span>
  );
}

function ProjectShot({ repo }: { repo: ShelfProject }) {
  if (!repo.previewImage) return null;
  const width = repo.previewSize?.width ?? (repo.previewKind === 'photo' ? 720 : 1280);
  const height = repo.previewSize?.height ?? (repo.previewKind === 'photo' ? 1280 : 800);
  const stage = ['shot-stage', repo.previewKind === 'photo' ? 'is-photo' : '', repo.previewCrop === 'bottom' ? 'crop-bottom' : '', repo.previewSize ? 'is-wide' : '']
    .filter(Boolean).join(' ');
  return (
    <>
      <BrowserBar address={repo.previewAddress ?? repo.name} />
      <span className={stage}>
        <img src={repo.previewImage} alt={repo.previewAlt ?? ''} width={width} height={height} loading="lazy" decoding="async" />
      </span>
    </>
  );
}

function Kicker({ repo }: { repo: ShelfProject }) {
  return (
    <span className="k-dot" style={{ '--c': repo.languageColor } as CSSProperties}>
      <i />
      {repo.language}
    </span>
  );
}

/** The project shelf with the topic chips over it. Every card shows until a chip is pressed, and always without scripts. */
function ProjectShelf({ research, entries }: { research: ResearchContent; entries: ShelfEntry[] }) {
  const [filter, setFilter] = useState<ProjectFilter>('all');
  const [announcement, setAnnouncement] = useState('');
  const matches = (entry: ShelfEntry, value: ProjectFilter) => value === 'all' || entry.topics.includes(value);
  const count = (value: ProjectFilter) => entries.filter((entry) => matches(entry, value)).length;
  const choose = (value: ProjectFilter) => {
    setFilter(value);
    setAnnouncement(`${research.topicLabels[value]} · ${count(value)} ${research.shelfLabel.toLowerCase()}`);
  };
  return (
    <Reveal className="proj-shelf">
      <Shelf
        label={research.shelfLabel}
        previousLabel={research.shelfPrevious}
        nextLabel={research.shelfNext}
        resetKey={filter}
        head={(
          <div className="proj-filters" role="group" aria-label={research.filtersLabel}>
            {PROJECT_FILTERS.map((value) => (
              <button className={value === 'legios' ? 'chip chip-legios' : 'chip'} key={value} type="button" aria-pressed={filter === value} onClick={() => choose(value)}>
                {value === 'legios' ? <Boxes aria-hidden="true" /> : null}
                {research.topicLabels[value]} <span className="chip-n">{count(value)}</span>
              </button>
            ))}
          </div>
        )}
      >
        {entries.map((entry) => <li key={entry.key} hidden={!matches(entry, filter)}>{entry.node}</li>)}
      </Shelf>
      <p className="sr-only" aria-live="polite">{announcement}</p>
    </Reveal>
  );
}

/** Every project in one list, closed until opened: the whole description and every link. */
function ProjectIndex({ research, rows }: { research: ResearchContent; rows: IndexRow[] }) {
  return (
    <details className="proj-index">
      <summary>
        <span className="proj-index-t">{research.indexLabel}</span>
        <span className="proj-index-hint">{research.indexHint}</span>
        <span className="proj-index-n">{rows.length}</span>
        <ChevronDown className="proj-index-chev" aria-hidden="true" />
      </summary>
      <ol className="proj-index-list">
        {rows.map((row, index) => (
          <li key={row.name}>
            <span className="n" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
            <p className="nm">{row.name}<small>{row.kind.join(' · ')}</small></p>
            <p className="tx">{row.text}</p>
            {row.links.length > 0 ? (
              <div className="outs">
                {row.links.map((link) => (
                  <a className="out" key={link.href} href={link.href} target="_blank" rel="noopener noreferrer" aria-label={link.ariaLabel}>
                    {link.label}
                    <ArrowUpRight aria-hidden="true" />
                  </a>
                ))}
              </div>
            ) : null}
          </li>
        ))}
      </ol>
    </details>
  );
}

function OutLinks({ links }: { links: Array<{ label: string; href: string }> }) {
  return (
    <div className="outs">
      {links.map((link) => (
        <a className="out" key={link.href} href={link.href} target="_blank" rel="noopener noreferrer">
          {link.label}
          <ArrowUpRight aria-hidden="true" />
        </a>
      ))}
    </div>
  );
}

/** A card's links: the live site when there is one, then the repository when it is public. */
function ProjectLinks({ name, site, repo, labels }: { name: string; site?: string; repo?: string; labels: ProjectLabels }) {
  return (
    <div className="outs">
      {site ? (
        <a className="out" href={site} target="_blank" rel="noopener noreferrer">
          {new URL(site).host}
          <ArrowUpRight aria-hidden="true" />
        </a>
      ) : null}
      {repo ? (
        <a className="out" href={repo} target="_blank" rel="noopener noreferrer" aria-label={`${labels.openRepository}: ${name}`}>
          <Github aria-hidden="true" />
          {labels.openRepository}
        </a>
      ) : null}
    </div>
  );
}

/** A shelf card: the screenshot, the first sentence, up to three tags and the links. Work with neither a public site nor public code says so where the rest links. */
function ProjectCard({ repo, labels, badge }: { repo: ShelfProject; labels: ProjectLabels; badge?: ReactNode }) {
  const repoHref = 'href' in repo ? repo.href : undefined;
  const siteHref = 'siteHref' in repo ? repo.siteHref : undefined;
  const isPrivate = !repoHref && !siteHref;
  return (
    <article className={`card lift proj-card repo-card${isPrivate ? ' is-private' : ''}${repo.topics.includes('legios') ? ' is-legios' : ''}`}>
      {repo.previewImage ? <div className="proj-media repo-card-media"><ProjectShot repo={repo} /></div> : null}
      <div className="proj-body">
        <div className="proj-head">
          <h4>{repo.name}</h4>
          {badge}
          {isPrivate ? (
            <span className="repo-private-badge">
              <Lock aria-hidden="true" />
              {labels.privateCode}
            </span>
          ) : null}
          <Kicker repo={repo} />
        </div>
        <p>{firstSentence(repo.description)}</p>
        {repo.tags.length > 0 ? <TagList tags={repo.tags.slice(0, 3)} /> : null}
        {isPrivate ? null : <ProjectLinks name={repo.name} site={siteHref} repo={repoHref} labels={labels} />}
      </div>
    </article>
  );
}

/** A shelf card for work without a screenshot (Legios, the Podman contribution, the setup repositories): a window with its mark. */
function NoteCard({ icon: Icon, tone, caption, kind, name, children }: { icon: typeof Cloud; tone: 'violet' | 'blue' | 'teal'; caption: string; kind: string; name: string; children: ReactNode }) {
  return (
    <article className={`card lift proj-card note-card note-${tone}`}>
      <div className="proj-media" aria-hidden="true">
        <BrowserBar address={caption} />
        <span className="shot-stage note-stage"><Icon /></span>
      </div>
      <div className="proj-body">
        <div className="proj-head">
          <h4>{name}</h4>
          <span className="k-dot"><i />{kind}</span>
        </div>
        {children}
      </div>
    </article>
  );
}

/** The numbered parts of the page at the left edge of wide windows, the current one marked. The header's menu is the way in for keyboards and screen readers, so this one stays out of both. */
function SectionIndex({ items, active }: { items: Array<{ id: string; num: string; label: string }>; active: string }) {
  return (
    <div className={`sec-index${active && active !== 'top' ? ' is-on' : ''}`} aria-hidden="true">
      <ol>
        {items.map((item) => (
          <li key={item.id}>
            <a href={`#${item.id}`} tabIndex={-1} className={item.id === active ? 'is-active' : undefined}>
              <span className="n">{item.num}</span>
              <span className="l">{item.label}</span>
            </a>
          </li>
        ))}
      </ol>
    </div>
  );
}

type RevealProps = HTMLAttributes<HTMLElement> & {
  as?: 'div' | 'article' | 'li';
  children: ReactNode;
};

/** Fades its content up the first time it scrolls into view (always shown without scripts). */
function Reveal({ as = 'div', className, children, ...props }: RevealProps) {
  const ref = useRef<HTMLElement | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const revealClassName = ['reveal-item', isVisible ? 'is-visible' : '', className].filter(Boolean).join(' ');

  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    if (!('IntersectionObserver' in window)) {
      setIsVisible(true);
      return undefined;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setIsVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: '0px 0px 60px 0px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const Tag = as;
  return (
    <Tag ref={ref as Ref<never>} className={revealClassName} {...props}>
      {children}
    </Tag>
  );
}

function TagList({ tags }: { tags: StackTag[] }) {
  return (
    <ul className="tag-list">
      {tags.map((tag, index) => {
        const item = typeof tag === 'string' ? { label: tag } : tag;
        const previous = index > 0 ? tags[index - 1] : undefined;
        // A mark shows once per run of the same mark, so AWS does not repeat down the list.
        const repeats = typeof previous === 'object' && previous.icon === item.icon;
        const Icon = repeats ? undefined : item.icon;
        return (
          <li key={item.label}>
            {Icon ? <Icon className="tag-logo" aria-hidden="true" /> : null}
            {item.label}
          </li>
        );
      })}
    </ul>
  );
}

export default App;
