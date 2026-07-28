import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';

import { onRequestPost as wa, onRequestGet as waGet } from '../functions/wa.js';
import { onRequestPost as contact } from '../functions/contact.js';

const env = {
  TURNSTILE_SECRET_KEY: 'test-secret',
  WHATSAPP_NUMBER: '+34 600 000 000',
  WEB3FORMS_ACCESS_KEY: 'test-access-key',
};

const GOOD_TOKEN = 'good-token';
const realFetch = globalThis.fetch;
let calls = [];

beforeEach(() => {
  calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    if (String(url).includes('siteverify')) {
      const success = init.body.get('response') === GOOD_TOKEN;
      return new Response(JSON.stringify({ success }), { status: 200 });
    }
    return new Response('{}', { status: 200 });
  };
});

after(() => {
  globalThis.fetch = realFetch;
});

function post(fields) {
  const body = new FormData();
  for (const [name, value] of Object.entries(fields)) body.append(name, value);
  return new Request('https://example.com/', {
    method: 'POST',
    body,
    headers: { 'CF-Connecting-IP': '203.0.113.5' },
  });
}

const location = (response) => response.headers.get('Location');

test('/wa redirects to the number held in the environment', async () => {
  const response = await wa({ request: post({ 'cf-turnstile-response': GOOD_TOKEN }), env });

  assert.equal(response.status, 302);
  assert.equal(
    location(response),
    'https://wa.me/34600000000?text=Hola%20Mikhail%2C%20te%20escribo%20desde%20tu%20portfolio.'
  );
});

test('/wa uses the prefilled message from the form', async () => {
  const response = await wa({
    request: post({ 'cf-turnstile-response': GOOD_TOKEN, text: '  Hola  ' }),
    env,
  });

  assert.equal(location(response), 'https://wa.me/34600000000?text=Hola');
});

test('/wa rejects an invalid or missing Turnstile token', async () => {
  const invalid = await wa({ request: post({ 'cf-turnstile-response': 'bad' }), env });
  const missing = await wa({ request: post({}), env });

  assert.equal(location(invalid), '/contact-error.html?reason=challenge');
  assert.equal(location(missing), '/contact-error.html?reason=challenge');
});

test('/wa never leaks the number when the environment is not configured', async () => {
  const response = await wa({ request: post({ 'cf-turnstile-response': GOOD_TOKEN }), env: {} });

  assert.equal(location(response), '/contact-error.html?reason=config');
});

test('GET /wa sends visitors back to the contact section', () => {
  assert.equal(location(waGet()), '/#contact');
});

test('/contact forwards a verified message to Web3Forms', async () => {
  const response = await contact({
    request: post({
      'cf-turnstile-response': GOOD_TOKEN,
      name: 'Ana',
      email: 'ana@example.com',
      message: 'Hola',
    }),
    env,
  });

  assert.equal(location(response), '/contact-thanks.html');

  const forwarded = JSON.parse(calls.at(-1).init.body);
  assert.equal(forwarded.access_key, 'test-access-key');
  assert.equal(forwarded.subject, 'Nuevo mensaje del portfolio de Ana');
  assert.equal(forwarded.message, 'Hola');
});

test('/contact drops honeypot submissions without calling Web3Forms', async () => {
  const response = await contact({
    request: post({
      'cf-turnstile-response': GOOD_TOKEN,
      name: 'Ana',
      email: 'ana@example.com',
      message: 'Hola',
      website: 'http://spam.example',
    }),
    env,
  });

  assert.equal(location(response), '/contact-thanks.html');
  assert.deepEqual(calls, []);
});

test('/contact requires name, email and message', async () => {
  const response = await contact({
    request: post({
      'cf-turnstile-response': GOOD_TOKEN,
      name: '',
      email: 'ana@example.com',
      message: 'Hola',
    }),
    env,
  });

  assert.equal(location(response), '/contact-error.html?reason=fields');
});

test('/contact rejects an invalid Turnstile token', async () => {
  const response = await contact({
    request: post({
      'cf-turnstile-response': 'bad',
      name: 'Ana',
      email: 'ana@example.com',
      message: 'Hola',
    }),
    env,
  });

  assert.equal(location(response), '/contact-error.html?reason=challenge');
});

test('/contact reports a delivery failure', async () => {
  globalThis.fetch = async (url, init) => {
    if (String(url).includes('siteverify')) {
      return new Response(JSON.stringify({ success: true }), { status: 200 });
    }
    return new Response('nope', { status: 500 });
  };

  const response = await contact({
    request: post({
      'cf-turnstile-response': GOOD_TOKEN,
      name: 'Ana',
      email: 'ana@example.com',
      message: 'Hola',
    }),
    env,
  });

  assert.equal(location(response), '/contact-error.html?reason=delivery');
});
