import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Check, Copy, LoaderCircle, Mail, Send } from 'lucide-react';
import { contactEmail } from './contactAddress';
import {
  CONTACT_LIMITS,
  CONTACT_TOPICS,
  CONTACT_TOPIC_LABELS,
  checkContact,
  type ContactErrors,
  type ContactField,
  type ContactFieldError,
  type ContactTopic,
} from './contactValidation';
import type { Language } from './siteContent';
import './contactForm.css';

type Fields = { name: string; email: string; topic: ContactTopic | ''; message: string; website: string };
type Status = 'idle' | 'sending' | 'sent' | 'error';

const copy = {
  es: {
    title: 'Mandame un mensaje',
    name: 'Nombre',
    namePlaceholder: 'Cómo te llamás',
    email: 'Email',
    emailPlaceholder: 'tu@email.com',
    topic: 'Tema',
    message: 'Mensaje',
    placeholders: {
      talk: 'La fecha, el lugar y de qué te gustaría que hable.',
      work: 'El rol o el proyecto, y en qué te puedo ayudar.',
      question: 'Tu pregunta, con el contexto que haga falta.',
      other: 'Contame.',
      none: 'Contame en qué te puedo ayudar.',
    },
    send: 'Enviar mensaje',
    sending: 'Enviando…',
    note: 'Me llega directo al mail. No te suma a ninguna lista.',
    sentTitle: 'Listo, ya me llegó.',
    sentText: (email: ReactNode) => <>Te contesto a {email}.</>,
    another: 'Escribir otro',
    fail: 'No se pudo enviar. Mandalo desde tu correo: el texto ya queda escrito.',
    failRate: 'Salieron varios mensajes seguidos desde tu conexión. Esperá un rato o mandalo desde tu correo.',
    openMail: 'Abrir en tu correo',
    copyEmail: 'Copiar email',
    copied: 'Copiado',
    honeypot: 'Dejá este campo vacío',
    errors: {
      name: { required: 'Poné tu nombre.', too_long: `Hasta ${CONTACT_LIMITS.name} caracteres.`, invalid: 'Revisá el nombre.' },
      email: { required: 'Poné tu email, así te puedo responder.', invalid: 'Ese email no parece válido.' },
      topic: { required: 'Elegí un tema.', invalid: 'Elegí un tema.' },
      message: {
        required: 'Escribí tu mensaje.',
        too_short: `Escribí al menos ${CONTACT_LIMITS.messageMin} caracteres.`,
        too_long: 'Hasta 4.000 caracteres.',
        links: `Hasta ${CONTACT_LIMITS.links} links por mensaje.`,
      },
    },
  },
  en: {
    title: 'Send me a message',
    name: 'Name',
    namePlaceholder: 'Your name',
    email: 'Email',
    emailPlaceholder: 'you@email.com',
    topic: 'Topic',
    message: 'Message',
    placeholders: {
      talk: "The date, the place and what you'd like me to talk about.",
      work: 'The role or the project, and how I can help.',
      question: 'Your question, with whatever context it needs.',
      other: 'Tell me.',
      none: 'Tell me how I can help.',
    },
    send: 'Send message',
    sending: 'Sending…',
    note: "It goes straight to my inbox. It doesn't add you to any list.",
    sentTitle: "Thanks, it's in my inbox.",
    sentText: (email: ReactNode) => <>I'll reply to {email}.</>,
    another: 'Write another',
    fail: "It didn't go through. Send it from your own email instead: the text is already written.",
    failRate: 'Several messages left your connection in a row. Wait a while or send it from your own email.',
    openMail: 'Open in your email',
    copyEmail: 'Copy email',
    copied: 'Copied',
    honeypot: 'Leave this field empty',
    errors: {
      name: { required: 'Add your name.', too_long: `Up to ${CONTACT_LIMITS.name} characters.`, invalid: 'Check the name.' },
      email: { required: 'Add your email so I can reply.', invalid: "That email doesn't look right." },
      topic: { required: 'Pick a topic.', invalid: 'Pick a topic.' },
      message: {
        required: 'Write your message.',
        too_short: `Write at least ${CONTACT_LIMITS.messageMin} characters.`,
        too_long: 'Up to 4,000 characters.',
        links: `Up to ${CONTACT_LIMITS.links} links per message.`,
      },
    },
  },
} as const;

const EMPTY: Fields = { name: '', email: '', topic: '', message: '', website: '' };
const FIELDS: ContactField[] = ['name', 'email', 'topic', 'message'];
const ALL_TOUCHED: Record<ContactField, boolean> = { name: true, email: true, topic: true, message: true };

/**
 * The contact form (home page, #contact): name, email, a topic and the message, posted as JSON
 * to /api/contact, which emails it to Valen through SES (api/contact.ts). Both ends check it
 * with the same rules (contactValidation.ts). If it can't be sent, the message stays written and
 * the form offers the visitor's own mail app with the text in it, and the address to copy.
 * Hidden when the page runs without JavaScript (contactForm.css): the mailto button covers that.
 */
export function ContactForm({ language }: { language: Language }) {
  const t = copy[language];
  const id = useId();
  const [fields, setFields] = useState<Fields>(EMPTY);
  const [touched, setTouched] = useState<Partial<Record<ContactField, boolean>>>({});
  const [errors, setErrors] = useState<ContactErrors>({});
  const [status, setStatus] = useState<Status>('idle');
  const [failure, setFailure] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [copied, setCopied] = useState(false);
  const [ready, setReady] = useState(false);
  const openedAt = useRef(0);
  const copyTimer = useRef<number | undefined>(undefined);
  const doneRef = useRef<HTMLParagraphElement>(null);
  const inputs = useRef<Partial<Record<ContactField, HTMLInputElement | HTMLTextAreaElement | null>>>({});

  useEffect(() => {
    openedAt.current = Date.now();
    setReady(true);
    return () => window.clearTimeout(copyTimer.current);
  }, []);
  useEffect(() => {
    if (status === 'sent') doneRef.current?.focus();
  }, [status]);

  const check = (next: Fields) => checkContact({ ...next, language }).errors;
  const update = (field: keyof Fields, value: string) => {
    const next = { ...fields, [field]: value } as Fields;
    setFields(next);
    // once a field has been left (or the form sent), its message follows the typing
    if (Object.keys(touched).length > 0) setErrors(check(next));
  };
  const leave = (field: ContactField) => {
    setTouched((current) => ({ ...current, [field]: true }));
    setErrors(check(fields));
  };
  const errorFor = (field: ContactField): string | undefined => {
    const code = touched[field] ? errors[field] : undefined;
    if (!code) return undefined;
    const texts: Partial<Record<ContactFieldError, string>> = t.errors[field];
    return texts[code] ?? texts.invalid ?? texts.required;
  };

  const focusFirstError = (found: ContactErrors) => {
    const first = FIELDS.find((field) => found[field]);
    if (first) inputs.current[first]?.focus();
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === 'sending') return;
    const { value, errors: found } = checkContact({ ...fields, language });
    setTouched(ALL_TOUCHED);
    setErrors(found);
    if (!value) {
      focusFirstError(found);
      return;
    }
    setStatus('sending');
    setFailure('');
    // the function refuses posts quicker than a person; a fast one just waits a moment here
    const wait = CONTACT_LIMITS.minFillMs + 200 - (Date.now() - openedAt.current);
    if (wait > 0) await new Promise((resolve) => window.setTimeout(resolve, wait));
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...value, website: fields.website, elapsed: Date.now() - openedAt.current }),
      });
      const data = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string; fields?: ContactErrors };
      if (response.ok && data.ok) {
        setSentTo(value.email);
        setStatus('sent');
        return;
      }
      if (data.error === 'invalid' && data.fields) {
        setErrors(data.fields);
        setStatus('idle');
        focusFirstError(data.fields);
        return;
      }
      setFailure(data.error ?? `http_${response.status}`);
      setStatus('error');
    } catch {
      setFailure('network');
      setStatus('error');
    }
  }

  function another() {
    setFields({ ...EMPTY, name: fields.name, email: fields.email });
    setTouched({});
    setErrors({});
    setStatus('idle');
    openedAt.current = Date.now();
    // the panel gives way to the form again on this render; the message box is where to start
    window.setTimeout(() => inputs.current.message?.focus(), 0);
  }

  async function copyEmail() {
    let done = false;
    try {
      await navigator.clipboard.writeText(contactEmail);
      done = true;
    } catch {
      const target = document.createElement('textarea');
      target.value = contactEmail;
      target.setAttribute('readonly', '');
      target.style.position = 'fixed';
      target.style.opacity = '0';
      document.body.appendChild(target);
      target.select();
      done = document.execCommand('copy');
      target.remove();
    }
    if (!done) return;
    setCopied(true);
    window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopied(false), 2200);
  }

  const topicLabel = fields.topic ? CONTACT_TOPIC_LABELS[language][fields.topic] : '';
  const mailSubject = [topicLabel, fields.name.trim()].filter(Boolean).join(' — ');
  const mailto = `mailto:${contactEmail}?subject=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(fields.message.trim())}`;
  const failureText = failure === 'rate_limited' ? t.failRate : t.fail;
  const announcement =
    status === 'sending' ? t.sending : status === 'error' ? failureText : status === 'sent' ? t.sentTitle : '';
  const count = fields.message.length;
  const numbers = new Intl.NumberFormat(language === 'es' ? 'es-AR' : 'en-US');
  const ids = {
    title: `${id}-title`,
    name: `${id}-name`,
    email: `${id}-email`,
    topic: `${id}-topic`,
    message: `${id}-message`,
    count: `${id}-count`,
    honeypot: `${id}-website`,
  };
  const described = (field: ContactField, extra?: string) =>
    [errorFor(field) ? `${ids[field]}-error` : '', extra ?? ''].filter(Boolean).join(' ') || undefined;

  return (
    <form
      className="contact-form"
      method="post"
      action="/api/contact"
      noValidate
      onSubmit={submit}
      aria-labelledby={ids.title}
      aria-busy={status === 'sending'}
    >
      <h3 className="sub-h" id={ids.title}>{t.title}</h3>

      {status === 'sent' ? (
        <div className="cf-done">
          <span className="cf-done-mark" aria-hidden="true"><Check /></span>
          <p className="cf-done-title" tabIndex={-1} ref={doneRef}>{t.sentTitle}</p>
          <p className="cf-done-text">{t.sentText(<b>{sentTo}</b>)}</p>
          <button type="button" className="btn btn-secondary btn-sm" onClick={another}>{t.another}</button>
        </div>
      ) : (
        <>
          <div className="cf-row">
            <div className="cf-field">
              <label className="cf-label" htmlFor={ids.name}>{t.name}</label>
              <input
                ref={(node) => { inputs.current.name = node; }}
                className="cf-input"
                id={ids.name}
                name="name"
                type="text"
                autoComplete="name"
                maxLength={CONTACT_LIMITS.name + 20}
                placeholder={t.namePlaceholder}
                value={fields.name}
                onChange={(event) => update('name', event.target.value)}
                onBlur={() => leave('name')}
                aria-invalid={errorFor('name') ? true : undefined}
                aria-describedby={described('name')}
                required
              />
              {errorFor('name') && <p className="cf-err" id={`${ids.name}-error`}>{errorFor('name')}</p>}
            </div>
            <div className="cf-field">
              <label className="cf-label" htmlFor={ids.email}>{t.email}</label>
              <input
                ref={(node) => { inputs.current.email = node; }}
                className="cf-input"
                id={ids.email}
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                spellCheck={false}
                maxLength={CONTACT_LIMITS.email}
                placeholder={t.emailPlaceholder}
                value={fields.email}
                onChange={(event) => update('email', event.target.value)}
                onBlur={() => leave('email')}
                aria-invalid={errorFor('email') ? true : undefined}
                aria-describedby={described('email')}
                required
              />
              {errorFor('email') && <p className="cf-err" id={`${ids.email}-error`}>{errorFor('email')}</p>}
            </div>
          </div>

          <fieldset className="cf-topics" aria-describedby={described('topic')}>
            <legend className="cf-label">{t.topic}</legend>
            <div className="cf-chips">
              {CONTACT_TOPICS.map((topic, index) => (
                <label className="cf-chip" key={topic}>
                  <input
                    ref={index === 0 ? (node) => { inputs.current.topic = node; } : undefined}
                    type="radio"
                    name="topic"
                    value={topic}
                    checked={fields.topic === topic}
                    onChange={() => {
                      update('topic', topic);
                      setTouched((current) => ({ ...current, topic: true }));
                      setErrors(check({ ...fields, topic }));
                    }}
                    required
                  />
                  <span>{CONTACT_TOPIC_LABELS[language][topic]}</span>
                </label>
              ))}
            </div>
            {errorFor('topic') && <p className="cf-err" id={`${ids.topic}-error`}>{errorFor('topic')}</p>}
          </fieldset>

          <div className="cf-field">
            <label className="cf-label" htmlFor={ids.message}>{t.message}</label>
            <textarea
              ref={(node) => { inputs.current.message = node; }}
              className="cf-input"
              id={ids.message}
              name="message"
              rows={6}
              maxLength={CONTACT_LIMITS.messageMax}
              placeholder={t.placeholders[fields.topic || 'none']}
              value={fields.message}
              onChange={(event) => update('message', event.target.value)}
              onBlur={() => leave('message')}
              aria-invalid={errorFor('message') ? true : undefined}
              aria-describedby={described('message', ids.count)}
              required
            />
            <div className="cf-under">
              {errorFor('message') && <p className="cf-err" id={`${ids.message}-error`}>{errorFor('message')}</p>}
              <span className={`cf-count${count > CONTACT_LIMITS.messageMax * 0.9 ? ' is-near' : ''}`} id={ids.count}>
                {numbers.format(count)} / {numbers.format(CONTACT_LIMITS.messageMax)}
              </span>
            </div>
          </div>

          {/* the honeypot: out of sight and out of the tab order; people leave it empty */}
          <div className="cf-hp" aria-hidden="true">
            <label htmlFor={ids.honeypot}>{t.honeypot}</label>
            <input
              id={ids.honeypot}
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={fields.website}
              onChange={(event) => update('website', event.target.value)}
            />
          </div>

          <div className="cf-actions">
            <button type="submit" className="btn btn-primary" disabled={!ready || status === 'sending'}>
              {status === 'sending' ? <LoaderCircle className="cf-spin" aria-hidden="true" /> : <Send aria-hidden="true" />}
              {status === 'sending' ? t.sending : t.send}
            </button>
            <p className="cf-note">{t.note}</p>
          </div>

          {status === 'error' && (
            <div className="cf-fail">
              <p>{failureText}</p>
              <div className="cf-fail-actions">
                <a className="btn btn-secondary btn-sm" href={mailto}>
                  <Mail aria-hidden="true" />
                  {t.openMail}
                </a>
                <button type="button" className="btn btn-secondary btn-sm" onClick={copyEmail}>
                  {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                  <span aria-live="polite">{copied ? t.copied : t.copyEmail}</span>
                </button>
              </div>
            </div>
          )}
        </>
      )}

      <p className="sr-only" aria-live="polite">{announcement}</p>
    </form>
  );
}
