import { expect, test, type Locator, type Page } from '@playwright/test';
import { DELETE, GET, HEAD, OPTIONS, PATCH, POST, PUT, createLimiter, handleContact, signV4, type ContactOptions } from '../../api/contact';
import { contactEmail } from '../../src/contactAddress';
import { CONTACT_LIMITS, checkContact, countLinks } from '../../src/contactValidation';

// The contact form and its function (api/contact.ts). The function tests call the handler with
// fetch Requests; the endpoint tests post to the local server, which checks like production and
// sends nothing (a dry run); the UI tests use the page that shows the form: the home page, or
// CONTACT_FORM_PATH while the form is mounted somewhere else.
const formPath = process.env.CONTACT_FORM_PATH ?? '/';
const once = () => test.skip(test.info().project.name !== 'desktop', 'no layout involved; run once');

const valid = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  topic: 'talk',
  message: 'Hola, ¿das una charla en marzo en Rosario?',
  language: 'es',
  website: '',
  elapsed: 5200,
};

const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('https://valentorassa.com/api/contact', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

const local = (env: Record<string, string> = {}): ContactOptions => ({ env, local: true, log: () => {} });
const key = { CONTACT_AWS_ACCESS_KEY_ID: 'AKIDTEST', CONTACT_AWS_SECRET_ACCESS_KEY: 'secret-test-key' };

test.describe('the contact function', () => {
  test.beforeEach(once);

  test('signs requests like the examples AWS publishes for SigV4', () => {
    const credentials = { accessKeyId: 'AKIDEXAMPLE', secretAccessKey: 'wJalrXUtnFEMI/K7MDENG+bPxRfiCYEXAMPLEKEY' };
    const date = new Date('2015-08-30T12:36:00Z');
    const vanilla = signV4({ method: 'GET', host: 'example.amazonaws.com', path: '/', body: '', region: 'us-east-1', service: 'service', ...credentials, date });
    expect(vanilla.authorization).toBe(
      'AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE/20150830/us-east-1/service/aws4_request, SignedHeaders=host;x-amz-date, ' +
        'Signature=5fa00fa31553b73ebf1942676e86291e8372ff2a2260956d9b8aae1d763fbf31',
    );
    expect(vanilla['x-amz-date']).toBe('20150830T123600Z');
    expect(vanilla).not.toHaveProperty('host');
    const iam = signV4({
      method: 'GET',
      host: 'iam.amazonaws.com',
      path: '/',
      query: 'Action=ListUsers&Version=2010-05-08',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=utf-8' },
      body: '',
      region: 'us-east-1',
      service: 'iam',
      ...credentials,
      date,
    });
    expect(iam.authorization).toContain('Signature=5d672d79c15b13162d9279b0855cfba6789a8edb4c82c400e06b5924a6f2b5d7');
  });

  test('checks the fields with the same rules as the form', () => {
    expect(checkContact(valid)).toEqual({
      value: { name: 'Ada Lovelace', email: 'ada@example.com', topic: 'talk', message: valid.message, language: 'es' },
      errors: {},
    });
    expect(checkContact({}).errors).toEqual({ name: 'required', email: 'required', topic: 'required', message: 'required' });
    expect(checkContact({ ...valid, name: 'x'.repeat(CONTACT_LIMITS.name + 1) }).errors).toEqual({ name: 'too_long' });
    // the last two: SES takes ASCII addresses only
    for (const email of ['ada', 'ada@example', 'ada@example.c', 'a da@example.com', 'ada@@example.com', 'josé@example.com', 'ada@ejemplo.españa']) {
      expect(checkContact({ ...valid, email }).errors, email).toEqual({ email: 'invalid' });
    }
    expect(checkContact({ ...valid, email: 'ada.lovelace+web@sub.example.com.ar' }).errors).toEqual({});
    expect(checkContact({ ...valid, topic: 'pizza' }).errors).toEqual({ topic: 'invalid' });
    expect(checkContact({ ...valid, message: 'corto' }).errors).toEqual({ message: 'too_short' });
    expect(checkContact({ ...valid, message: 'x'.repeat(CONTACT_LIMITS.messageMax + 1) }).errors).toEqual({ message: 'too_long' });
    const links = 'mirá http://a.example https://b.example www.c.example y https://www.d.example';
    expect(countLinks(links)).toBe(4);
    expect(checkContact({ ...valid, message: links }).errors).toEqual({ message: 'links' });
    // tidied: spaces in the name, CRLF and stray control characters in the message
    const tidy = checkContact({ ...valid, name: '  Ada \n  Lovelace ', message: 'Hola\r\nqué tal\u0007, una consulta', language: 'en' });
    expect(tidy.value).toMatchObject({ name: 'Ada Lovelace', message: 'Hola\nqué tal, una consulta', language: 'en' });
  });

  test('answers only JSON posts from this site', async () => {
    const get = await handleContact(new Request('https://valentorassa.com/api/contact'), local());
    expect(get.status).toBe(405);
    expect(get.headers.get('allow')).toBe('POST');
    expect((await handleContact(post('hola', { 'content-type': 'text/plain' }), local())).status).toBe(415);
    expect((await handleContact(post(valid, { 'content-length': String(64 * 1024) }), local())).status).toBe(413);
    expect((await handleContact(post({ ...valid, message: 'x'.repeat(40_000) }), local())).status).toBe(413);
    expect((await handleContact(post(valid, { origin: 'https://evil.example', 'x-forwarded-host': 'valentorassa.com' }), local())).status).toBe(403);
    expect((await handleContact(post(valid, { origin: 'https://valentorassa.com', 'x-forwarded-host': 'valentorassa.com' }), local())).status).toBe(200);
    expect((await handleContact(post('{nope'), local())).status).toBe(400);
    expect((await handleContact(post([valid]), local())).status).toBe(400);
    const sent = await handleContact(post(valid), local());
    expect(sent.headers.get('cache-control')).toBe('no-store');
    expect(await sent.json()).toEqual({ ok: true, dryRun: true });
  });

  test('drops what fills the hidden field and refuses posts made too fast', async () => {
    const trap = await handleContact(post({ ...valid, website: 'https://spam.example' }), local());
    expect(await trap.json()).toEqual({ ok: true, dryRun: true, dropped: 'honeypot' });
    // in production the trap looks like any other success
    const sends: string[] = [];
    const production: ContactOptions = { env: key, local: false, log: () => {}, fetch: async (url) => (sends.push(String(url)), new Response('{}')) };
    expect(await (await handleContact(post({ ...valid, website: 'x' }), production)).json()).toEqual({ ok: true });
    expect(sends).toEqual([]);
    for (const elapsed of [0, CONTACT_LIMITS.minFillMs - 1, 'soon', undefined]) {
      const response = await handleContact(post({ ...valid, elapsed }), local());
      expect(response.status, String(elapsed)).toBe(400);
      expect(await response.json()).toEqual({ error: 'too_fast' });
    }
  });

  test('says why each field was refused', async () => {
    const response = await handleContact(post({ ...valid, name: '', email: 'nope', topic: 'pizza', message: 'corto' }), local());
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'invalid', fields: { name: 'required', email: 'invalid', topic: 'invalid', message: 'too_short' } });
  });

  test('sends one plain-text mail through SES v2, Reply-To the visitor', async () => {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    const logs: string[] = [];
    const response = await handleContact(post(valid), {
      env: { ...key, CONTACT_SES_REGION: 'sa-east-1' },
      local: false,
      now: () => new Date('2026-12-08T15:04:05Z'),
      log: (line) => logs.push(line),
      fetch: async (url, init) => {
        calls.push({ url: String(url), init: init ?? {} });
        return new Response('{"MessageId":"0101-test"}', { status: 200 });
      },
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(calls).toHaveLength(1);
    const [{ url, init }] = calls;
    expect(url).toBe('https://email.sa-east-1.amazonaws.com/v2/email/outbound-emails');
    expect(init.method).toBe('POST');
    const headers = init.headers as Record<string, string>;
    expect(headers['content-type']).toBe('application/json');
    expect(headers['x-amz-date']).toBe('20261208T150405Z');
    expect(headers.authorization).toMatch(
      /^AWS4-HMAC-SHA256 Credential=AKIDTEST\/20261208\/sa-east-1\/ses\/aws4_request, SignedHeaders=content-type;host;x-amz-date, Signature=[0-9a-f]{64}$/,
    );
    const mail = JSON.parse(String(init.body));
    expect(mail).toMatchObject({
      FromEmailAddress: 'Formulario web <contacto@news.valentorassa.com>',
      Destination: { ToAddresses: [contactEmail] },
      ReplyToAddresses: ['ada@example.com'],
      Content: { Simple: { Subject: { Data: '[web] Charla o evento — Ada Lovelace', Charset: 'UTF-8' } } },
    });
    const text: string = mail.Content.Simple.Body.Text.Data;
    expect(text).toContain('Tema: Charla o evento');
    expect(text).toContain('De: Ada Lovelace <ada@example.com>');
    expect(text).toContain(valid.message);
    // the log says what came in, never who or what it says
    expect(logs).toEqual(['[contact] sent: talk, es, 42 chars, reply-to @example.com']);
  });

  test('without the key: 503 on Vercel, a dry run on the local servers unless CONTACT_LIVE=1', async () => {
    const production = await handleContact(post(valid), { env: {}, local: false, log: () => {} });
    expect(production.status).toBe(503);
    expect(await production.json()).toEqual({ error: 'not_configured' });
    expect(await (await handleContact(post(valid), local(key))).json()).toEqual({ ok: true, dryRun: true });
    const live = await handleContact(post(valid), local({ CONTACT_LIVE: '1' }));
    expect(live.status).toBe(503);
  });

  test('when SES refuses: 502, and the log names no one', async () => {
    const logs: string[] = [];
    const response = await handleContact(post(valid), {
      env: key,
      local: false,
      log: (line) => logs.push(line),
      fetch: async () =>
        new Response('{"message":"Email address is not verified: ada@example.com"}', { status: 400, headers: { 'x-amzn-errortype': 'MessageRejected' } }),
    });
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: 'send_failed' });
    expect(logs).toEqual(['[contact] SES refused it: 400 MessageRejected']);
  });

  test('limits how many sends one address gets', async () => {
    let now = 0;
    const allow = createLimiter(2, 60_000, () => now);
    expect([allow('a'), allow('a'), allow('a'), allow('b')]).toEqual([true, true, false, true]);
    now = 60_001;
    expect(allow('a')).toBe(true);

    const limited: ContactOptions = { env: key, local: false, log: () => {}, allow: createLimiter(1, 60_000), fetch: async () => new Response('{}') };
    const from = { 'x-real-ip': '203.0.113.7' };
    expect((await handleContact(post(valid, from), limited)).status).toBe(200);
    const second = await handleContact(post(valid, from), limited);
    expect(second.status).toBe(429);
    expect(await second.json()).toEqual({ error: 'rate_limited' });
    expect((await handleContact(post(valid, { 'x-real-ip': '203.0.113.8' }), limited)).status).toBe(200);
  });

  test('on Vercel, counts the visitor behind Cloudflare and caps all sends together', async () => {
    const before = { fetch: globalThis.fetch, info: console.info, env: { ...process.env } };
    let sends = 0;
    globalThis.fetch = async () => (sends++, new Response('{}'));
    console.info = () => {};
    Object.assign(process.env, key);
    try {
      const from = async (visitor: string, machine: string) =>
        (await POST(post(valid, { 'cf-connecting-ip': visitor, 'x-real-ip': machine }))).status;
      // one visitor through a different Cloudflare machine each time
      const same: number[] = [];
      for (let i = 0; i < 6; i++) same.push(await from('203.0.113.9', `172.70.0.${i}`));
      expect(same).toEqual([200, 200, 200, 200, 200, 429]);
      // other visitors through one machine do not share a count, up to the cap
      const others: number[] = [];
      for (let i = 0; i < 40; i++) others.push(await from(`198.51.100.${i}`, '172.70.0.1'));
      expect(others.slice(0, 25).every((status) => status === 200)).toBe(true);
      expect(others.slice(25).every((status) => status === 429)).toBe(true);
      expect(sends).toBe(30);
    } finally {
      globalThis.fetch = before.fetch;
      console.info = before.info;
      process.env = before.env;
    }
  });

  test('Vercel gets one web handler for every method', async () => {
    expect(new Set([GET, HEAD, OPTIONS, POST, PUT, DELETE, PATCH]).size).toBe(1);
    expect(typeof POST).toBe('function');
    const get = await GET(new Request('https://valentorassa.com/api/contact'));
    expect(get.status).toBe(405);
    expect(get.headers.get('allow')).toBe('POST');
    // only refused messages here: they never get near SES, whatever this environment holds
    const refused = await POST(post({ ...valid, email: 'nope' }));
    expect(await refused.json()).toEqual({ error: 'invalid', fields: { email: 'invalid' } });
  });
});

test.describe('POST /api/contact on the local server', () => {
  test.beforeEach(once);

  test('checks like production and sends nothing', async ({ request }) => {
    const ok = await request.post('/api/contact', { data: valid });
    expect(ok.status()).toBe(200);
    expect(await ok.json()).toEqual({ ok: true, dryRun: true });
    expect((await request.get('/api/contact')).status()).toBe(405);
    expect(await (await request.post('/api/contact', { data: { ...valid, website: 'x' } })).json()).toMatchObject({ dropped: 'honeypot' });
    expect(await (await request.post('/api/contact', { data: { ...valid, elapsed: 100 } })).json()).toEqual({ error: 'too_fast' });
    const invalid = await request.post('/api/contact', { data: { ...valid, email: 'nope' } });
    expect(invalid.status()).toBe(400);
    expect(await invalid.json()).toEqual({ error: 'invalid', fields: { email: 'invalid' } });
    const text = await request.post('/api/contact', { data: 'hola', headers: { 'content-type': 'text/plain' } });
    expect(text.status()).toBe(415);
  });
});

test.describe('the contact form', () => {
  async function openForm(page: Page): Promise<Locator> {
    await page.goto(formPath);
    const form = page.locator('form.contact-form');
    if ((await form.count()) === 0) test.skip(true, 'this page does not show the contact form yet');
    await form.scrollIntoViewIfNeeded();
    await expect(form.getByRole('button', { name: 'Enviar mensaje' })).toBeEnabled();
    return form;
  }

  async function fill(form: Locator) {
    await form.getByLabel('Nombre', { exact: true }).fill(valid.name);
    await form.getByLabel('Email', { exact: true }).fill(valid.email);
    await form.getByRole('radio', { name: 'Charla o evento' }).check();
    await form.getByLabel('Mensaje', { exact: true }).fill(valid.message);
  }

  test('says what to fix, and each message goes once it is fixed', async ({ page }) => {
    const form = await openForm(page);
    await form.getByRole('button', { name: 'Enviar mensaje' }).click();
    await expect(form.locator('.cf-err')).toHaveText(['Poné tu nombre.', 'Poné tu email, así te puedo responder.', 'Elegí un tema.', 'Escribí tu mensaje.']);
    await expect(form.getByLabel('Nombre', { exact: true })).toBeFocused();
    await expect(form.getByLabel('Nombre', { exact: true })).toHaveAttribute('aria-invalid', 'true');

    await form.getByLabel('Nombre', { exact: true }).fill('Ada');
    await form.getByLabel('Email', { exact: true }).fill('ada@');
    await expect(form.locator('.cf-err')).toHaveText(['Ese email no parece válido.', 'Elegí un tema.', 'Escribí tu mensaje.']);
    await form.getByLabel('Email', { exact: true }).fill('ada@example.com');
    await form.getByRole('radio', { name: 'Consulta' }).check();
    await form.getByLabel('Mensaje', { exact: true }).fill('corto');
    await expect(form.locator('.cf-err')).toHaveText(['Escribí al menos 10 caracteres.']);
    await expect(form.locator('.cf-count')).toHaveText('5 / 4.000');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });

  test('sends (a quick sender just waits a moment), then offers to write another', async ({ page }) => {
    const form = await openForm(page);
    await fill(form);
    const request = page.waitForRequest('**/api/contact');
    const response = page.waitForResponse('**/api/contact');
    await form.getByRole('button', { name: 'Enviar mensaje' }).click();
    await expect(form.getByRole('button', { name: 'Enviando…' })).toBeDisabled();
    const sent = (await request).postDataJSON();
    expect(sent).toMatchObject({ name: valid.name, email: valid.email, topic: 'talk', message: valid.message, language: 'es', website: '' });
    expect(sent.elapsed).toBeGreaterThanOrEqual(CONTACT_LIMITS.minFillMs);
    expect((await response).status()).toBe(200);

    await expect(form.locator('.cf-done-title')).toHaveText('Listo, ya me llegó.');
    await expect(form.locator('.cf-done-title')).toBeFocused();
    await expect(form.locator('.cf-done-text')).toHaveText(`Te contesto a ${valid.email}.`);

    await form.getByRole('button', { name: 'Escribir otro' }).click();
    await expect(form.getByLabel('Mensaje', { exact: true })).toBeFocused();
    await expect(form.getByLabel('Mensaje', { exact: true })).toHaveValue('');
    await expect(form.getByLabel('Nombre', { exact: true })).toHaveValue(valid.name);
    await expect(form.getByLabel('Email', { exact: true })).toHaveValue(valid.email);
  });

  test('what fills the hidden field is dropped, and looks sent', async ({ page }) => {
    const form = await openForm(page);
    await fill(form);
    await form.locator('input[name="website"]').fill('https://spam.example', { force: true });
    const response = page.waitForResponse('**/api/contact');
    await form.getByRole('button', { name: 'Enviar mensaje' }).click();
    expect(await (await response).json()).toEqual({ ok: true, dryRun: true, dropped: 'honeypot' });
    await expect(form.locator('.cf-done-title')).toBeVisible();
  });

  test('if it cannot be sent, the text is ready for the visitor’s own email', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.route('**/api/contact', (route) => route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"not_configured"}' }));
    const form = await openForm(page);
    await fill(form);
    await form.getByRole('button', { name: 'Enviar mensaje' }).click();
    await expect(form.locator('.cf-fail')).toContainText('No se pudo enviar.');
    // the message stays in the form
    await expect(form.getByLabel('Mensaje', { exact: true })).toHaveValue(valid.message);
    const mailto = await form.getByRole('link', { name: 'Abrir en tu correo' }).getAttribute('href');
    expect(mailto).toBe(
      `mailto:${contactEmail}?subject=${encodeURIComponent('Charla o evento — Ada Lovelace')}&body=${encodeURIComponent(valid.message)}`,
    );
    await form.getByRole('button', { name: 'Copiar email' }).click();
    await expect(form.getByRole('button', { name: 'Copiado' })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(contactEmail);
  });

  test('too many messages in a row: says so, and offers the email', async ({ page }) => {
    await page.route('**/api/contact', (route) => route.fulfill({ status: 429, contentType: 'application/json', body: '{"error":"rate_limited"}' }));
    const form = await openForm(page);
    await fill(form);
    await form.getByRole('button', { name: 'Enviar mensaje' }).click();
    await expect(form.locator('.cf-fail')).toContainText('Salieron varios mensajes seguidos');
    await expect(form.getByRole('link', { name: 'Abrir en tu correo' })).toBeVisible();
  });
});
