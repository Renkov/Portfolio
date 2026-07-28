# Portfolio — Mikhail Renkov

Static portfolio site (HTML + Bootstrap 5) with two Cloudflare Pages Functions that
handle contact without exposing a phone number or an email endpoint to scrapers.

Live: https://renkov.github.io/Portfolio/

## Contact endpoints

| Route | What it does |
| --- | --- |
| `POST /wa` | Verifies a Cloudflare Turnstile token, then `302` to `https://wa.me/<WHATSAPP_NUMBER>`. The number is an environment variable, so it never appears in the HTML or in this repository. |
| `POST /contact` | Verifies Turnstile and a honeypot field, then forwards the message to Web3Forms, which delivers it by email. |

Both redirect to `contact-thanks.html` or `contact-error.html?reason=…` so the flow works
without JavaScript.

The old `forms/contact.php` was removed: PHP does not run on static hosting, so the form
had been silently failing (`405` on every submit).

## Deploying on Cloudflare Pages

The Functions only run on Cloudflare Pages. GitHub Pages serves the static files fine but
returns `405` for `/wa` and `/contact`.

1. **Turnstile widget** — Cloudflare dashboard → Turnstile → *Add widget*. Mode *Managed*,
   hostnames: your Pages domain (and `localhost` for local testing). Copy both keys.
2. Replace the placeholder `data-sitekey="1x00000000000000000000AA"` in `index.html` with
   the real **site key**. The placeholder is Cloudflare's always-passes test key: until it is
   replaced, the endpoints accept every request.
3. **Create the project** — Cloudflare dashboard → Workers & Pages → *Create* → *Pages* →
   *Connect to Git* → this repository. Framework preset: *None*. Build command: empty.
   Build output directory: `/`.
4. **Environment variables** (Settings → Variables and Secrets), for both Production and Preview:

   | Name | Type | Value |
   | --- | --- | --- |
   | `TURNSTILE_SECRET_KEY` | Secret | Turnstile secret key |
   | `WHATSAPP_NUMBER` | Secret | digits only with country code, e.g. `34600000000` |
   | `WEB3FORMS_ACCESS_KEY` | Secret | access key from https://web3forms.com |

5. Redeploy after adding the variables, then update `<link rel="canonical">`, the `og:url`
   meta tag, `robots.txt` and `sitemap.xml` to the final domain.
6. Once the Cloudflare deployment is the live site, delete
   `.github/workflows/pages.yml` so the GitHub Pages copy (where the contact endpoints
   return `405`) stops being published.

## Running locally

```bash
npm install --global wrangler
wrangler pages dev .
```

Put the variables in a `.dev.vars` file (git-ignored) to exercise the Functions locally:

```
TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA
WHATSAPP_NUMBER=34600000000
WEB3FORMS_ACCESS_KEY=...
```

`1x0000000000000000000000000000000AA` is Cloudflare's test secret key, which pairs with the
test site key and always passes.

## Layout

```
index.html              single page site
ntt|bbva|retail|…​.html  project case studies
contact-thanks.html     success page for /wa and /contact
contact-error.html      failure page, explains ?reason=
functions/              Cloudflare Pages Functions
lib/turnstile.js        shared Turnstile verification helper
assets/                 css, js, images, vendor libraries
_headers                security and cache headers (Cloudflare Pages)
```

Based on the [Personal](https://bootstrapmade.com/personal-free-resume-bootstrap-template/)
template by BootstrapMade.
