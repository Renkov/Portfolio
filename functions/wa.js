/**
 * Cloudflare Pages Function: POST /wa
 *
 * Verifies a Cloudflare Turnstile token server-side and only then redirects the
 * visitor to WhatsApp. The phone number lives in the WHATSAPP_NUMBER environment
 * variable, so it never appears in the repository or in the served HTML and
 * cannot be harvested by scrapers.
 *
 * Required environment variables (Cloudflare Pages > Settings > Variables):
 *   TURNSTILE_SECRET_KEY  secret, from the Turnstile dashboard
 *   WHATSAPP_NUMBER       digits only, with country code, e.g. 34600000000
 */

import { redirect, verifyTurnstile } from '../lib/turnstile.js';

const DEFAULT_MESSAGE = 'Hola Mikhail, te escribo desde tu portfolio.';
const MAX_MESSAGE_LENGTH = 500;

export async function onRequestPost({ request, env }) {
  const { TURNSTILE_SECRET_KEY, WHATSAPP_NUMBER } = env;

  if (!TURNSTILE_SECRET_KEY || !WHATSAPP_NUMBER) {
    return redirect('/contact-error.html?reason=config');
  }

  const form = await request.formData();
  const verified = await verifyTurnstile(
    form.get('cf-turnstile-response'),
    TURNSTILE_SECRET_KEY,
    request.headers.get('CF-Connecting-IP')
  );

  if (!verified) {
    return redirect('/contact-error.html?reason=challenge');
  }

  const rawMessage = form.get('text');
  const message = typeof rawMessage === 'string' && rawMessage.trim() !== ''
    ? rawMessage.trim().slice(0, MAX_MESSAGE_LENGTH)
    : DEFAULT_MESSAGE;

  const number = WHATSAPP_NUMBER.replace(/\D/g, '');

  return redirect(`https://wa.me/${number}?text=${encodeURIComponent(message)}`);
}

export function onRequestGet() {
  // The endpoint is only meaningful as the target of the challenge form.
  return redirect('/#contact');
}
