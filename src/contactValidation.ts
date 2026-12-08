/**
 * The contact form's rules, shared by the form (src/ContactForm.tsx) and the function that sends
 * it (api/contact.ts), so both refuse the same things the same way. No DOM and no Node in here:
 * the browser bundle and the function both load it.
 */

export const CONTACT_LIMITS = {
  name: 80,
  email: 254,
  messageMin: 10,
  messageMax: 4000,
  /** More links than this in one message reads as spam. */
  links: 3,
  /** Nobody fills the form faster than this; the function refuses quicker posts. */
  minFillMs: 3000,
} as const;

export const CONTACT_TOPICS = ['talk', 'work', 'question', 'other'] as const;
export type ContactTopic = (typeof CONTACT_TOPICS)[number];

export const CONTACT_TOPIC_LABELS: Record<'es' | 'en', Record<ContactTopic, string>> = {
  es: { talk: 'Charla o evento', work: 'Trabajo', question: 'Consulta', other: 'Otro' },
  en: { talk: 'Talk or event', work: 'Work', question: 'Question', other: 'Other' },
};

export type ContactField = 'name' | 'email' | 'topic' | 'message';
/** Why a field was refused: the form words it, the function returns it in `fields`. */
export type ContactFieldError = 'required' | 'too_long' | 'too_short' | 'invalid' | 'links';
export type ContactErrors = Partial<Record<ContactField, ContactFieldError>>;

/** A message that passed every rule, tidied. */
export type ContactMessage = { name: string; email: string; topic: ContactTopic; message: string; language: 'es' | 'en' };

// A practical check, not RFC 5322: one @, no spaces or brackets, and a domain with a dot and a
// suffix of two characters or more. Plain ASCII only: SES refuses anything else in an address
// (an accented name before the @, a domain not in Punycode), and the send would fail later.
const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:".]{2,}$/;
const ASCII = /^[\x21-\x7e]+$/;
const LINK = /\b(?:https?:\/\/|www\.)\S+/gi;

const isControl = (char: string) => {
  const code = char.charCodeAt(0);
  return code < 32 || code === 127;
};

/** Links in a text: http(s) addresses and bare www. ones. */
export function countLinks(text: string): number {
  return text.match(LINK)?.length ?? 0;
}

const isTopic = (value: string): value is ContactTopic => (CONTACT_TOPICS as readonly string[]).includes(value);

/** Checks and tidies what the form sends: the message, or why each field was refused. */
export function checkContact(input: Record<string, unknown>): { value?: ContactMessage; errors: ContactErrors } {
  const text = (value: unknown) => (typeof value === 'string' ? value : '');
  const name = text(input.name).trim().replace(/\s+/g, ' ');
  const email = text(input.email).trim();
  const topic = text(input.topic);
  // line breaks and tabs stay; other control characters go
  const message = [...text(input.message).replace(/\r\n?/g, '\n')]
    .filter((char) => char === '\n' || char === '\t' || !isControl(char))
    .join('')
    .trim();
  const language = input.language === 'en' ? 'en' : 'es';

  const errors: ContactErrors = {};
  if (!name) errors.name = 'required';
  else if (name.length > CONTACT_LIMITS.name) errors.name = 'too_long';
  else if ([...name].some(isControl)) errors.name = 'invalid';

  if (!email) errors.email = 'required';
  else if (email.length > CONTACT_LIMITS.email || !EMAIL.test(email) || !ASCII.test(email)) errors.email = 'invalid';

  if (!topic) errors.topic = 'required';
  else if (!isTopic(topic)) errors.topic = 'invalid';

  if (!message) errors.message = 'required';
  else if (message.length < CONTACT_LIMITS.messageMin) errors.message = 'too_short';
  else if (message.length > CONTACT_LIMITS.messageMax) errors.message = 'too_long';
  else if (countLinks(message) > CONTACT_LIMITS.links) errors.message = 'links';

  if (Object.keys(errors).length > 0 || !isTopic(topic)) return { errors };
  return { value: { name, email, topic, message, language }, errors };
}
