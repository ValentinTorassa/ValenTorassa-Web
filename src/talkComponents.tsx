import { ArrowUpRight, Award, Clock3, MapPin, Presentation, Video } from 'lucide-react';
import type { TalkLabels } from './eventsContent';
import type { Language } from './siteContent';
import type { Talk } from './events';
import {
  formatTalkPlace,
  formatTalkTime,
  groupConsecutiveByEvent,
  talkDateParts,
} from './eventSchedule';
import { slidesHref, talkMedia } from './talkMedia';

type TalkChipsProps = {
  talk: Talk;
  labels: TalkLabels;
  /** Past talks only show how they were given, not their booking status. */
  showStatus: boolean;
};

export function TalkChips({ talk, labels, showStatus }: TalkChipsProps) {
  if (!showStatus && !talk.mode) return null;

  return (
    <div className="talk-chips">
      {showStatus ? (
        <span className={`talk-chip chip-${talk.status}`}>{labels.status[talk.status]}</span>
      ) : null}
      {talk.mode ? <span className={`talk-chip chip-${talk.mode}`}>{labels.mode[talk.mode]}</span> : null}
    </div>
  );
}

type TalkListProps = {
  talks: Talk[];
  language: Language;
  labels: TalkLabels;
  /** Today in Argentina, `YYYY-MM-DD`: decides the year shown and when slides appear. */
  today: string;
  isPast: boolean;
  /** Show the first talk as a ticket with its picture (when it is not part of a run of talks at one event). */
  featureFirst?: boolean;
};

/** Talks in order, with consecutive talks at the same event shown as one block. */
export function TalkList({ talks, language, labels, today, isPast, featureFirst = false }: TalkListProps) {
  const currentYear = today.slice(0, 4);
  return (
    <ol className="talk-list">
      {groupConsecutiveByEvent(talks).map((run, index) => {
        if (run.talks.length === 1) {
          const [talk] = run.talks;
          const featured = featureFirst && index === 0 && Boolean(talkMedia[talk.id]?.still ?? talkMedia[talk.id]?.thumb);

          return (
            <li key={talk.id} className={featured ? 'talk-feature' : undefined}>
              <TalkCard talk={talk} language={language} labels={labels} today={today} isPast={isPast} featured={featured} />
            </li>
          );
        }

        const first = run.talks[0];
        const cities = [...new Set(run.talks.map((talk) => talk.city).filter(Boolean))];
        const days = [...new Set(run.talks.flatMap((talk) => [talk.date, talk.endDate ?? talk.date]))].sort();
        const span: Talk = { ...first, date: days[0], endDate: days.at(-1), datePrecision: undefined };
        const dateParts = talkDateParts(span, language, currentYear);
        const count = run.talks.length;
        const groupId = `${first.id}-group`;

        return (
          <li key={groupId} className="talk-group">
            <div className="talk-group-head">
              <h3 id={groupId}>{run.event}</h3>
              <p>
                {[
                  [dateParts.main, dateParts.bottom].filter(Boolean).join(' '),
                  cities.length === 1 ? cities[0] : '',
                  `${count} ${count === 1 ? labels.talkCount.one : labels.talkCount.other}`,
                ].filter(Boolean).join(' · ')}
              </p>
            </div>
            <ol className="talk-list">
              {run.talks.map((talk) => (
                <li key={talk.id}>
                  <TalkCard
                    talk={talk}
                    language={language}
                    labels={labels}
                    today={today}
                    isPast={isPast}
                    inGroup
                  />
                </li>
              ))}
            </ol>
          </li>
        );
      })}
    </ol>
  );
}

type TalkCardProps = {
  talk: Talk;
  language: Language;
  labels: TalkLabels;
  today: string;
  isPast: boolean;
  inGroup?: boolean;
  featured?: boolean;
};

function TalkCard({ talk, language, labels, today, isPast, inGroup = false, featured = false }: TalkCardProps) {
  const dateParts = talkDateParts(talk, language, today.slice(0, 4));
  const time = formatTalkTime(talk);
  const place = formatTalkPlace(talk, language);
  const kicker = inGroup ? talk.track : [talk.event, talk.track].filter(Boolean).join(' · ');
  const Title = inGroup ? 'h4' : 'h3';
  const slidesUrl = slidesHref(talk, today, language);
  const slidesOutside = slidesUrl?.startsWith('http');
  const media = featured ? talkMedia[talk.id] : undefined;

  // A calendar page: weekday on the band, the day, the month (and the year when it is not this one).
  const date = (
    <time className={`talk-date${dateParts.main.length > 3 ? ' is-long' : ''}`} dateTime={talk.date}>
      <span className="talk-date-top">{dateParts.top ?? ''}</span>
      <strong>{dateParts.main}</strong>
      {dateParts.bottom ? <span className="talk-date-bottom">{dateParts.bottom}</span> : null}
    </time>
  );

  const body = (
    <div className="talk-body">
      {kicker ? <p className="talk-kicker">{kicker}</p> : null}
      <Title className="talk-title">{talk.title[language]}</Title>

      {time || place ? (
        <ul className="talk-meta">
          {time ? (
            <li>
              <Clock3 aria-hidden="true" />
              {time}
            </li>
          ) : null}
          {place ? (
            <li>
              <MapPin aria-hidden="true" />
              {place}
            </li>
          ) : null}
        </ul>
      ) : null}

      {talk.note ? <p className="talk-note">{talk.note[language]}</p> : null}

      {talk.recognition ? (
        <p className="talk-recognition">
          <Award aria-hidden="true" />
          {talk.recognition[language]}
        </p>
      ) : null}
    </div>
  );

  const footer = (
    <div className="talk-footer">
      <TalkChips talk={talk} labels={labels} showStatus={!isPast} />
      {talk.url || slidesUrl || talk.recordingUrl ? (
        <div className="talk-links">
          {talk.url ? (
            <a href={talk.url} target="_blank" rel="noopener noreferrer">
              {labels.officialLinkLabel}
              <ArrowUpRight aria-hidden="true" />
            </a>
          ) : null}
          {slidesUrl ? (
            <a href={slidesUrl} {...(slidesOutside ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
              <Presentation aria-hidden="true" />
              {labels.slidesLabel}
            </a>
          ) : null}
          {talk.recordingUrl ? (
            <a href={talk.recordingUrl} target="_blank" rel="noopener noreferrer">
              <Video aria-hidden="true" />
              {labels.recordingLabel}
            </a>
          ) : null}
        </div>
      ) : null}
    </div>
  );

  if (featured && media) {
    const sources = [media.thumb ? `${media.thumb} 480w` : '', media.still ? `${media.still} 1280w` : ''].filter(Boolean).join(', ');
    return (
      <article className={`talk-card is-featured status-${talk.status}`} id={talk.id}>
        <div className="talk-media">
          <img
            src={media.still ?? media.thumb}
            srcSet={sources}
            sizes="(min-width: 900px) 620px, 100vw"
            alt=""
            aria-hidden="true"
            width={1280}
            height={720}
            decoding="async"
          />
        </div>
        <div className="talk-ticket">
          {date}
          {body}
          {footer}
        </div>
      </article>
    );
  }

  return (
    <article className={`talk-card status-${talk.status}`} id={talk.id}>
      {date}
      {body}
      {footer}
    </article>
  );
}
