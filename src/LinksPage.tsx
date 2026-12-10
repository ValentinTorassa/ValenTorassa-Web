import { useEffect, useState, type ReactNode } from 'react';
import coverFallback from './assets/libro-cover-540.jpg';
import coverWebp360 from './assets/libro-cover-360.webp';
import coverWebp540 from './assets/libro-cover-540.webp';
import podcastCover from './assets/whoami-cover-360.jpg';
import podcastCoverWebp from './assets/whoami-cover-360.webp';
import { ARGENTINA_TIME_ZONE, formatShortDay, splitTalks } from './eventSchedule';
import { talks, type Talk } from './events';
import {
  apuntesUrl,
  audience,
  blogUrl,
  comandleStatsApi,
  comandleUrl,
  discordUrl,
  labsUrl,
  linksByLanguage,
  linksPageUrl,
  outboundRef,
  podcastUrl,
  profiles,
  secretShareUrl,
  youtubeUrl,
} from './linksContent';
import { absoluteUrl, useToday } from './site';
import type { Language } from './siteContent';

type ComandleStats = {
  since: string;
  total: number;
  today: { date: string; played: number };
  yesterday: { date: string; played: number };
};

const isCount = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
const isDay = (d: unknown): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);

/** A broken or partial answer is shown as "did not load", never as zero games. */
function validStats(data: unknown): ComandleStats | null {
  const d = data as Partial<ComandleStats> | null;
  if (!d || !isCount(d.total) || !isDay(d.since)) return null;
  if (!d.today || !isCount(d.today.played) || !isDay(d.today.date)) return null;
  if (!d.yesterday || !isCount(d.yesterday.played) || !isDay(d.yesterday.date)) return null;
  return d as ComandleStats;
}

/** Live comandle counts: undefined while loading, null if they did not load. */
function useComandleStats() {
  const [stats, setStats] = useState<ComandleStats | null | undefined>(undefined);
  useEffect(() => {
    const controller = new AbortController();
    fetch(comandleStatsApi, { signal: controller.signal, credentials: 'omit' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => setStats(validStats(data)))
      .catch(() => {
        if (!controller.signal.aborted) setStats(null);
      });
    return () => controller.abort();
  }, []);
  return stats;
}

/** The bio's tag, carried on to the destinations that count it. Stable on the server render. */
function useOutboundRef() {
  const [ref, setRef] = useState('links');
  useEffect(() => setRef(outboundRef(window.location.search)), []);
  return ref;
}

const withRef = (url: string, ref: string) => `${url}${url.includes('?') ? '&' : '?'}ref=${encodeURIComponent(ref)}`;

const locale = (language: Language) => (language === 'es' ? 'es-AR' : 'en-US');

const formatDay = (day: string, language: Language) => formatShortDay(day, language, true);

/** "mié, 16 dic · 16:00". Phones and tablets drop the weekday, so the date fits one line of a small window. */
function TalkDay({ talk, language }: { talk: Talk; language: Language }) {
  const full = formatShortDay(talk.date, language);
  const comma = full.indexOf(', ');
  const afterWeekday = comma < 0 ? 0 : comma + 2;
  return (
    <span className="pixel-text talk-when">
      <span className="t-long">{full.slice(0, afterWeekday)}</span>
      {full.slice(afterWeekday)}
      {talk.time ? ` · ${talk.time}` : ''}
    </span>
  );
}

/** Next public talk; a closed one only when nothing else is coming. */
function nextTalk(today: string) {
  const { upcoming } = splitTalks(talks, today);
  return upcoming.find((talk) => talk.status !== 'closed') ?? upcoming[0];
}

function Window({
  title,
  href,
  external = true,
  className = '',
  children,
}: {
  title: string;
  href?: string;
  external?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const body = (
    <>
      <span className="win-bar" aria-hidden="true">
        <span>{title}</span>
        <span className="win-bar-dots">▪▪▪</span>
      </span>
      <span className="win-body">{children}</span>
    </>
  );
  if (!href) return <div className={`win ${className}`}>{body}</div>;
  return (
    <a className={`win win-link ${className}`} href={href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
      {body}
    </a>
  );
}

function Corners() {
  return (
    <span className="corners" aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}

/** Rosario's clock. The server renders the day only, so hydration matches. */
function Clock({ language, title, place }: { language: Language; title: string; place: string }) {
  const today = useToday();
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const time = now
    ? new Intl.DateTimeFormat(locale(language), {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
        timeZone: ARGENTINA_TIME_ZONE,
      }).format(now)
    : '--:--:--';
  return (
    <Window title={title} className="win-clock">
      <span className="pixel-text">{formatDay(today, language)}</span>
      <span className="pixel-text clock-time">{time}</span>
      <span className="pixel-text clock-place">{place}</span>
    </Window>
  );
}

const SIZE = 6;
const gliderStart = [1, 8, 12, 13, 14];

function lifeStep(cells: Set<number>) {
  const next = new Set<number>();
  for (let i = 0; i < SIZE * SIZE; i += 1) {
    const x = i % SIZE;
    const y = Math.floor(i / SIZE);
    let around = 0;
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (dx || dy) around += cells.has(((y + dy + SIZE) % SIZE) * SIZE + ((x + dx + SIZE) % SIZE)) ? 1 : 0;
      }
    }
    if (around === 3 || (around === 2 && cells.has(i))) next.add(i);
  }
  return next;
}

/** A glider on a small torus. Still when the visitor prefers reduced motion. */
function Glider({ title, caption }: { title: string; caption: string }) {
  const [cells, setCells] = useState(() => new Set(gliderStart));
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => setCells((current) => lifeStep(current)), 650);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <Window title={title} className="win-glider">
      <span className="life" aria-hidden="true">
        {Array.from({ length: SIZE * SIZE }, (_, i) => (
          <span key={i} className={cells.has(i) ? 'alive' : undefined} />
        ))}
      </span>
      <span className="pixel-text">{caption}</span>
    </Window>
  );
}

/**
 * The page is served from its own host (linksPageUrl), so links into the site
 * are absolute.
 */
function LinksPage({ language }: { language: Language }) {
  const copy = linksByLanguage[language];
  const today = useToday();
  const stats = useComandleStats();
  const ref = useOutboundRef();
  const number = new Intl.NumberFormat(locale(language));
  const talk = nextTalk(today);
  const other: Language = language === 'es' ? 'en' : 'es';

  const comandleHref = withRef(comandleUrl, ref);
  const bookHref = withRef(absoluteUrl(language, '/libro'), ref);
  // While a talk takes registrations, its window goes straight to the sign-up page.
  const signUpHref = talk?.registrationUrl;
  const talkHref = signUpHref ?? absoluteUrl(language, talk ? `/charlas/${talk.id}` : '/eventos');
  const speakerKitHref = absoluteUrl(language, '/speaker-kit');
  const apuntesHref = withRef(apuntesUrl, ref);
  const homeHref = absoluteUrl(language, '/');
  const videos = number.format(audience.youtubeVideos);
  const subscribers = Math.floor(audience.youtube / 1000);
  const members = `+${number.format(audience.discord)}`;

  return (
    <div className="links-page">
      <header className="topbar">
        <a className="chip" href={homeHref}>
          {copy.topBar.home}
        </a>
        <nav className="topbar-right" aria-label={copy.profilesLabel}>
          <a className="chip" href={youtubeUrl} target="_blank" rel="noopener noreferrer">
            YouTube
          </a>
          <a className="chip chip-dark" href={linksPageUrl(other)} hrefLang={other} aria-label={copy.topBar.languageLabel}>
            {copy.topBar.language}
          </a>
        </nav>
      </header>

      <main>
        <h1 className="sr-only">{copy.heading}</h1>

        <section className="desk" aria-label={copy.desktopLabel}>
          <span className="desk-label pixel-text" aria-hidden="true">
            {copy.desktopLabel}
          </span>

          <div className="desk-grid">
            {/* The featured window: the one thing to open this week. */}
            <Window title={copy.book.title} href={bookHref} external={false} className="w-book w-featured">
              <picture className="book-cover">
                <source type="image/webp" srcSet={`${coverWebp360} 360w, ${coverWebp540} 540w`} sizes="(min-width: 1100px) clamp(150px, min(10.5vw, 20vh), 210px), 84px" />
                <img src={coverFallback} alt={copy.book.coverAlt} width={540} height={720} decoding="async" />
              </picture>
              <span className="book-copy">
                <span className="win-name">{copy.book.name}</span>
                <span className="win-text t-long">{copy.book.body}</span>
                <span className="tag">{copy.book.meta}</span>
                <span className="win-cta">{copy.book.cta} →</span>
              </span>
            </Window>

            <Window title={copy.podcast.title} href={podcastUrl} className="w-podcast">
              <picture className="pod-cover">
                <source type="image/webp" srcSet={podcastCoverWebp} />
                <img src={podcastCover} alt={copy.podcast.coverAlt} width={360} height={360} decoding="async" />
              </picture>
              <span className="book-copy">
                <span className="win-name">{copy.podcast.name}</span>
                <span className="win-text t-short">{copy.podcast.short}</span>
                <span className="win-text t-long">{copy.podcast.body}</span>
                <span className="win-cta t-long">{copy.podcast.cta} →</span>
              </span>
            </Window>

            {/* Small windows: on a phone or tablet a name and one line (t-short), on a computer the full text (t-long). */}
            <Window title={copy.youtube.title} href={youtubeUrl} className="w-youtube">
              <span className="win-name">{copy.youtube.name}</span>
              <span className="win-text t-short">{copy.youtube.short(subscribers, videos)}</span>
              <span className="tag t-long">{copy.youtube.stats(subscribers, videos)}</span>
              <span className="win-text t-long">{copy.youtube.body}</span>
              <span className="win-cta t-long">{copy.youtube.cta} →</span>
            </Window>

            <Window title={copy.comandle.title} href={comandleHref} className="w-comandle">
              <span className="tiles" aria-hidden="true">
                <span className="tile tile-hit">c</span>
                <span className="tile tile-near">h</span>
                <span className="tile">m</span>
                <span className="tile tile-hit">o</span>
                <span className="tile tile-hit">d</span>
              </span>
              {/* A count that did not load shows the invitation to play, never zero games. */}
              <span className="win-text t-short">
                {stats ? copy.comandle.played(number.format(stats.total)) : copy.comandle.cta}
              </span>
              <span className="win-text t-long">{copy.comandle.body}</span>
              {stats ? (
                <span className="counts t-long">
                  <span>
                    <b>{number.format(stats.today.played)}</b> {copy.comandle.today}
                  </span>
                  <span>
                    <b>{number.format(stats.yesterday.played)}</b> {copy.comandle.yesterday}
                  </span>
                  <span>
                    <b>{number.format(stats.total)}</b> {copy.comandle.total}
                  </span>
                </span>
              ) : stats === null ? (
                <span className="counts counts-off t-long">{copy.comandle.offline}</span>
              ) : (
                <span className="counts counts-wait t-long" aria-hidden="true">
                  ░░░ ░░░ ░░░
                </span>
              )}
              <span className="win-cta t-long">{copy.comandle.cta} →</span>
            </Window>

            {/* With no talk coming, the slot invites organizers instead of showing an empty date. */}
            {talk ? (
              <Window title={copy.talk.title} href={talkHref} external={Boolean(signUpHref)} className="w-talk">
                <TalkDay talk={talk} language={language} />
                <span className="win-text t-short">{talk.event}</span>
                <span className="win-name t-long">{talk.title[language]}</span>
                <span className="win-text t-long">
                  {copy.talk.at([talk.event, talk.city].filter(Boolean).join(', '))}
                  {talk.status === 'closed' ? ` ${copy.talk.closed}` : ''}
                </span>
                {/* Signing up is the one thing to do here, so a phone shows it too. */}
                {signUpHref ? (
                  <span className="win-cta">{copy.talk.signUp} →</span>
                ) : (
                  <span className="win-cta t-long">{copy.talk.cta} →</span>
                )}
              </Window>
            ) : (
              <Window title={copy.invite.title} href={speakerKitHref} external={false} className="w-talk w-invite">
                <span className="win-name">{copy.invite.name}</span>
                <span className="win-text t-short">{copy.invite.cta}</span>
                <span className="win-text t-long">{copy.invite.body}</span>
                <span className="win-cta t-long">{copy.invite.cta} →</span>
              </Window>
            )}

            <Window title={copy.labs.title} href={labsUrl} className="w-labs">
              <span className="win-name">{copy.labs.name}</span>
              <span className="win-text t-short">{copy.labs.short}</span>
              <span className="win-text t-long">{copy.labs.body}</span>
              <span className="win-cta t-long">{copy.labs.cta} →</span>
            </Window>

            <Window title={copy.blog.title} href={blogUrl} className="w-blog">
              <span className="win-name">{copy.blog.name}</span>
              <span className="win-text t-short">{copy.blog.short}</span>
              <span className="win-text t-long">{copy.blog.body}</span>
              <span className="win-cta t-long">{copy.blog.cta} →</span>
            </Window>

            <Window title={copy.apuntes.title} href={apuntesHref} className="w-apuntes">
              <span className="win-name">{copy.apuntes.name}</span>
              <span className="win-text t-short">{copy.apuntes.short}</span>
              <span className="win-text t-long">{copy.apuntes.body}</span>
              <span className="win-cta t-long">{copy.apuntes.cta} →</span>
            </Window>

            <Window title={copy.discord.title} href={discordUrl} className="w-discord">
              <span className="win-name">{copy.discord.name}</span>
              <span className="win-text t-short">{copy.discord.short(members)}</span>
              <span className="win-text t-long">{copy.discord.body(members)}</span>
              <span className="win-cta t-long">{copy.discord.cta} →</span>
            </Window>

            <Window title={copy.secretShare.title} href={secretShareUrl} className="w-secret">
              <span className="win-name">{copy.secretShare.name}</span>
              <span className="win-text t-short">{copy.secretShare.short}</span>
              <span className="win-text t-long">{copy.secretShare.body}</span>
              <span className="win-cta t-long">{copy.secretShare.cta} →</span>
            </Window>
          </div>
        </section>

        {/* Profiles right under the links, as chips: the handle shows where there is room. */}
        <section className="profiles">
          <div className="profiles-head">
            <span className="label">{copy.profilesLabel}</span>
            <h2>{copy.profilesTitle}</h2>
          </div>
          <ul className="profile-list">
            {profiles.map((profile) => (
              <li key={profile.name}>
                <a href={profile.href} target="_blank" rel="noopener noreferrer">
                  <span className="profile-name">{profile.name}</span>
                  <span className="profile-handle">{profile.handle}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section className="numbers">
          <div className="framed">
            <Corners />
            <p className="mega mega-number">{copy.numbers.subscribers(subscribers)}</p>
            <p className="mega mega-number">{copy.numbers.videos(videos)}</p>
            <p className="footnote">{copy.numbers.note(formatDay(audience.asOf, language))}</p>
          </div>

          <ul className="stat-row">
            {copy.stats.map((stat) => (
              <li key={stat.label}>
                <span className="stat-value">{stat.value(audience, number)}</span>
                <span className="stat-label">{stat.label}</span>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="links-footer">
        <div className="footer-wins">
          <Window title="VT Security">
            <span className="pixel-text">{copy.footer.version}</span>
            <span className="pixel-text">{copy.footer.rights}</span>
            <span className="pixel-text">{copy.footer.made}</span>
          </Window>
          <Clock language={language} title={copy.clock.title} place={copy.clock.place} />
          <Glider title={copy.glider.title} caption={copy.glider.caption} />
        </div>
        <a className="footer-site" href={homeHref}>
          {copy.footer.site}
        </a>
      </footer>
    </div>
  );
}

export default LinksPage;
