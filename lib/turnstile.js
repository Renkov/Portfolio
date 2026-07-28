/**
 * Shared Cloudflare Turnstile helpers for the Pages Functions in /functions.
 * Contains no credentials: the secret key is read from the environment by the
 * caller and only passed in here.
 */

const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export function redirect(location) {
  return new Response(null, {
    status: 302,
    headers: {
      Location: location,
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
    },
  });
}

export async function verifyTurnstile(token, secret, ip) {
  if (typeof token !== 'string' || token === '') return false;

  const body = new FormData();
  body.append('secret', secret);
  body.append('response', token);
  if (ip) body.append('remoteip', ip);

  const response = await fetch(TURNSTILE_VERIFY_URL, { method: 'POST', body });
  if (!response.ok) return false;

  const outcome = await response.json();
  return outcome.success === true;
}
