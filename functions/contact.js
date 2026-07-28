/**
 * Cloudflare Pages Function: POST /contact
 *
 * Replaces the old PHP contact form (PHP cannot run on static hosting). Verifies
 * a Cloudflare Turnstile token server-side and forwards the message to Web3Forms,
 * which delivers it by email. The Web3Forms access key stays in the environment
 * instead of the HTML, so the endpoint cannot be abused directly.
 *
 * Required environment variables (Cloudflare Pages > Settings > Variables):
 *   TURNSTILE_SECRET_KEY   secret, from the Turnstile dashboard
 *   WEB3FORMS_ACCESS_KEY   secret, from https://web3forms.com
 */

import { redirect, verifyTurnstile } from '../lib/turnstile.js';

const WEB3FORMS_URL = 'https://api.web3forms.com/submit';
const MAX_FIELD_LENGTH = 5000;

function field(form, name) {
  const value = form.get(name);
  return typeof value === 'string' ? value.trim().slice(0, MAX_FIELD_LENGTH) : '';
}

export async function onRequestPost({ request, env }) {
  const { TURNSTILE_SECRET_KEY, WEB3FORMS_ACCESS_KEY } = env;

  if (!TURNSTILE_SECRET_KEY || !WEB3FORMS_ACCESS_KEY) {
    return redirect('/contact-error.html?reason=config');
  }

  const form = await request.formData();

  // Honeypot: hidden field that only bots fill in.
  if (field(form, 'website') !== '') {
    return redirect('/contact-thanks.html');
  }

  const verified = await verifyTurnstile(
    form.get('cf-turnstile-response'),
    TURNSTILE_SECRET_KEY,
    request.headers.get('CF-Connecting-IP')
  );

  if (!verified) {
    return redirect('/contact-error.html?reason=challenge');
  }

  const name = field(form, 'name');
  const email = field(form, 'email');
  const message = field(form, 'message');

  if (name === '' || email === '' || message === '') {
    return redirect('/contact-error.html?reason=fields');
  }

  const response = await fetch(WEB3FORMS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      access_key: WEB3FORMS_ACCESS_KEY,
      subject: field(form, 'subject') || `Nuevo mensaje del portfolio de ${name}`,
      from_name: 'Portfolio',
      name,
      email,
      message,
    }),
  });

  if (!response.ok) {
    return redirect('/contact-error.html?reason=delivery');
  }

  return redirect('/contact-thanks.html');
}

export function onRequestGet() {
  return redirect('/#contact');
}
