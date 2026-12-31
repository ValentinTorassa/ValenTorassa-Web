/**
 * POST /api/contact: the home page's contact form (src/ContactForm.tsx). It checks the message
 * with the form's own rules (src/contactValidation.ts) and emails it to Valen through Amazon SES,
 * the v2 HTTP API signed here with SigV4 (no SDK), with the visitor as Reply-To.
 *
 * Vercel runs the method exports at the end (GET, POST…, all one function). `vite` and
 * `vite preview` serve the same path through serveContact() (vite.config.ts) and send nothing
 * unless CONTACT_LIVE=1: they check the message like production and answer `dryRun: true`,
 * which is what the e2e tests post to.
 *
 * Environment:
 *   CONTACT_AWS_ACCESS_KEY_ID, CONTACT_AWS_SECRET_ACCESS_KEY  an IAM key allowed only ses:SendEmail
 *                                                            from the From address; without it the
 *                                                            function answers 503 not_configured
 *   CONTACT_SES_REGION  default sa-east-1
 *   CONTACT_FROM        default "Formulario web <contacto@news.valentorassa.com>" (the verified domain)
 *   CONTACT_TO          default the site's public address (src/contactAddress.ts)
 *   CONTACT_LIVE=1      local servers only: really send (with the key above)
 */
import { createHash, createHmac } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { contactEmail } from '../src/contactAddress.js';
import { CONTACT_LIMITS, CONTACT_TOPIC_LABELS, checkContact, type ContactMessage } from '../src/contactValidation.js';

const DEFAULT_FROM = 'Formulario web <contacto@news.valentorassa.com>';
const DEFAULT_REGION = 'sa-east-1';
/** Over twice what the longest valid message takes in UTF-8, with the other fields. */
const MAX_BODY_BYTES = 32 * 1024;
const SES_TIMEOUT_MS = 8000;

type Env = Record<string, string | undefined>;

export type ContactOptions = {
  env: Env;
  /** The local dev and preview servers: a dry run unless CONTACT_LIVE=1. */
  local: boolean;
  /** Whether this address may send now (on Vercel: a few per address and window, per instance). */
  allow?: (address: string) => boolean;
  fetch?: typeof fetch;
  now?: () => Date;
  log?: (line: string) => void;
};

export type SesConfig = {
  region: string;
  from: string;
  to: string;
  accessKeyId: string;
  secretAccessKey: string;
  sessionToken?: string;
};

function reply(status: number, payload: Record<string, unknown>, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });
}

/** A browser posting from another site is refused; clients that send no Origin are not browsers. */
function sameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/**
 * The visitor's address. The site goes through Cloudflare (docs/book-by-country.md), so the
 * address Vercel sees is a Cloudflare machine's and the visitor's comes in CF-Connecting-IP.
 * The cap on all sends together (below) holds whatever these headers say.
 */
function clientAddress(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0];
  return (request.headers.get('cf-connecting-ip') ?? request.headers.get('x-real-ip') ?? forwarded ?? '').trim() || 'unknown';
}

/** A line for the log: never the text, the name or the whole address. */
function summary(message: ContactMessage): string {
  return `${message.topic}, ${message.language}, ${message.message.length} chars, reply-to @${message.email.split('@').pop()}`;
}

export function sesConfig(env: Env): SesConfig | undefined {
  const accessKeyId = env.CONTACT_AWS_ACCESS_KEY_ID?.trim();
  const secretAccessKey = env.CONTACT_AWS_SECRET_ACCESS_KEY?.trim();
  if (!accessKeyId || !secretAccessKey) return undefined;
  return {
    region: env.CONTACT_SES_REGION?.trim() || DEFAULT_REGION,
    from: env.CONTACT_FROM?.trim() || DEFAULT_FROM,
    to: env.CONTACT_TO?.trim() || contactEmail,
    accessKeyId,
    secretAccessKey,
    sessionToken: env.CONTACT_AWS_SESSION_TOKEN?.trim() || undefined,
  };
}

export async function handleContact(request: Request, options: ContactOptions): Promise<Response> {
  const log = options.log ?? ((line: string) => console.info(line));
  if (request.method !== 'POST') return reply(405, { error: 'method_not_allowed' }, { allow: 'POST' });
  if (!/^application\/json\s*(?:;|$)/i.test(request.headers.get('content-type') ?? '')) {
    return reply(415, { error: 'unsupported_media_type' });
  }
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) return reply(413, { error: 'too_large' });
  if (!sameOrigin(request)) return reply(403, { error: 'forbidden' });

  let input: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw) > MAX_BODY_BYTES) return reply(413, { error: 'too_large' });
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return reply(400, { error: 'bad_request' });
    input = parsed as Record<string, unknown>;
  } catch {
    return reply(400, { error: 'bad_request' });
  }

  // The honeypot, a field people never see: whatever fills it gets the usual answer, and nothing goes out.
  if (typeof input.website === 'string' && input.website.trim() !== '') {
    log('[contact] dropped: the hidden field came filled');
    return reply(200, options.local ? { ok: true, dryRun: true, dropped: 'honeypot' } : { ok: true });
  }
  // How long the form was open, as the browser measured it (its clock, so no skew with ours).
  const elapsed = Number(input.elapsed);
  if (!Number.isFinite(elapsed) || elapsed < CONTACT_LIMITS.minFillMs) return reply(400, { error: 'too_fast' });

  const { value, errors } = checkContact(input);
  if (!value) return reply(400, { error: 'invalid', fields: errors });

  if (options.local && options.env.CONTACT_LIVE !== '1') {
    log(`[contact] dry run, nothing sent: ${summary(value)}`);
    return reply(200, { ok: true, dryRun: true });
  }
  const config = sesConfig(options.env);
  if (!config) return reply(503, { error: 'not_configured' });
  if (options.allow && !options.allow(clientAddress(request))) return reply(429, { error: 'rate_limited' });

  try {
    await sendWithSes(value, config, options.fetch ?? fetch, options.now?.() ?? new Date());
  } catch (error) {
    log(`[contact] SES refused it: ${error instanceof Error ? error.message : 'unknown error'}`);
    return reply(502, { error: 'send_failed' });
  }
  log(`[contact] sent: ${summary(value)}`);
  return reply(200, { ok: true });
}

export function emailSubject(message: ContactMessage): string {
  return `[web] ${CONTACT_TOPIC_LABELS.es[message.topic]} — ${message.name}`;
}

export function emailText(message: ContactMessage): string {
  return [
    `Tema: ${CONTACT_TOPIC_LABELS.es[message.topic]}`,
    `De: ${message.name} <${message.email}>`,
    `Desde la página en ${message.language === 'en' ? 'inglés' : 'español'}`,
    '',
    message.message,
    '',
    '—',
    'Llegó por el formulario de valentorassa.com. Si respondés este mail, le llega a quien lo escribió.',
  ].join('\n');
}

/** Sends through the SES v2 API (SendEmail): plain text, Reply-To the visitor. Throws when SES refuses. */
export async function sendWithSes(message: ContactMessage, config: SesConfig, fetchImpl: typeof fetch, date: Date): Promise<void> {
  const host = `email.${config.region}.amazonaws.com`;
  const path = '/v2/email/outbound-emails';
  const body = JSON.stringify({
    FromEmailAddress: config.from,
    Destination: { ToAddresses: [config.to] },
    ReplyToAddresses: [message.email],
    Content: {
      Simple: {
        Subject: { Data: emailSubject(message), Charset: 'UTF-8' },
        Body: { Text: { Data: emailText(message), Charset: 'UTF-8' } },
      },
    },
  });
  const headers = signV4({
    method: 'POST',
    host,
    path,
    headers: { 'content-type': 'application/json' },
    body,
    region: config.region,
    service: 'ses',
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    sessionToken: config.sessionToken,
    date,
  });
  const response = await fetchImpl(`https://${host}${path}`, { method: 'POST', headers, body, signal: AbortSignal.timeout(SES_TIMEOUT_MS) });
  // the error type is enough for the log; SES's message can name the addresses
  if (!response.ok) throw new Error(`${response.status} ${response.headers.get('x-amzn-errortype') ?? ''}`.trim());
}

export type SignInput = {
  method: string;
  host: string;
  path: string;
  query?: string;
  headers?: Record<string, string>;
  body: string;
  region: string;
  service: string;
  accessKeyId: string;
  secretAccessKey: string;
  sessionToken?: string;
  date: Date;
};

const sha256 = (text: string) => createHash('sha256').update(text, 'utf8').digest('hex');
const hmac = (key: string | Buffer, text: string) => createHmac('sha256', key).update(text, 'utf8').digest();

/**
 * AWS Signature Version 4 for one request: the headers to send with it (host is signed, and
 * fetch sets it from the URL). `path` and `query` go in already encoded and sorted.
 */
export function signV4(input: SignInput): Record<string, string> {
  const amzDate = input.date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const day = amzDate.slice(0, 8);
  const signed: Record<string, string> = { host: input.host, 'x-amz-date': amzDate };
  for (const [key, value] of Object.entries(input.headers ?? {})) signed[key.toLowerCase()] = value;
  if (input.sessionToken) signed['x-amz-security-token'] = input.sessionToken;
  const names = Object.keys(signed).sort();
  const canonicalRequest = [
    input.method,
    input.path,
    input.query ?? '',
    names.map((name) => `${name}:${signed[name].trim().replace(/\s+/g, ' ')}\n`).join(''),
    names.join(';'),
    sha256(input.body),
  ].join('\n');
  const scope = `${day}/${input.region}/${input.service}/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256(canonicalRequest)].join('\n');
  let key = hmac(`AWS4${input.secretAccessKey}`, day);
  for (const part of [input.region, input.service, 'aws4_request']) key = hmac(key, part);
  const signature = hmac(key, stringToSign).toString('hex');

  const headers: Record<string, string> = {};
  for (const name of names) if (name !== 'host') headers[name] = signed[name];
  headers.authorization = `AWS4-HMAC-SHA256 Credential=${input.accessKeyId}/${scope}, SignedHeaders=${names.join(';')}, Signature=${signature}`;
  return headers;
}

/** At most `max` sends per address in `windowMs`, counted in memory (so per function instance). */
export function createLimiter(max: number, windowMs: number, now: () => number = Date.now): (address: string) => boolean {
  const seen = new Map<string, number[]>();
  return (address) => {
    const at = now();
    const recent = (seen.get(address) ?? []).filter((time) => at - time < windowMs);
    const allowed = recent.length < max;
    if (allowed) recent.push(at);
    seen.set(address, recent);
    if (seen.size > 500) {
      for (const [key, times] of seen) if (!times.some((time) => at - time < windowMs)) seen.delete(key);
    }
    return allowed;
  };
}

const HOP_BY_HOP = new Set(['connection', 'keep-alive', 'transfer-encoding', 'upgrade']);

class TooLarge extends Error {}

/** A Node request as a fetch Request, reading at most MAX_BODY_BYTES of body. */
async function toRequest(req: IncomingMessage): Promise<Request> {
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (HOP_BY_HOP.has(key) || value === undefined) continue;
    headers.set(key, Array.isArray(value) ? value.join(', ') : value);
  }
  const method = req.method ?? 'GET';
  let body: Buffer | undefined;
  if (method !== 'GET' && method !== 'HEAD') {
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of req) {
      const part = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as string);
      size += part.length;
      if (size > MAX_BODY_BYTES) throw new TooLarge();
      chunks.push(part);
    }
    body = Buffer.concat(chunks);
  }
  return new Request(new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`), { method, headers, body });
}

/** handleContact() for a Node server: the Vite dev and preview servers (vite.config.ts). */
export async function serveContact(req: IncomingMessage, res: ServerResponse, options: ContactOptions): Promise<void> {
  let response: Response;
  try {
    response = await handleContact(await toRequest(req), options);
  } catch (error) {
    if (error instanceof TooLarge) {
      response = reply(413, { error: 'too_large' });
    } else {
      (options.log ?? console.error)(`[contact] failed: ${error instanceof Error ? error.message : 'unknown error'}`);
      response = reply(500, { error: 'server_error' });
    }
  }
  res.statusCode = response.status;
  response.headers.forEach((value, key) => res.setHeader(key, value));
  res.end(await response.text());
}

// Vercel: a few sends per address every ten minutes and a cap on all of them together, on top of the checks above.
const WINDOW_MS = 10 * 60 * 1000;
const perAddress = createLimiter(5, WINDOW_MS);
const together = createLimiter(30, WINDOW_MS);
const allow = (address: string) => perAddress(address) && together('all');

/**
 * Vercel's entry, as web handlers: the runtime hands them a fetch Request with the body as it
 * came. (A Node-style default export gets a request whose body Vercel's helpers have already
 * read.) Every method goes to the same function, so anything but POST gets the JSON 405.
 */
function contact(request: Request): Promise<Response> {
  return handleContact(request, { env: process.env, local: false, allow });
}
export { contact as GET, contact as HEAD, contact as OPTIONS, contact as POST, contact as PUT, contact as DELETE, contact as PATCH };
