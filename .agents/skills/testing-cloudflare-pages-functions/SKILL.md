---
name: testing-cloudflare-pages-functions
description: How to run and browser-test this Cloudflare Pages site (static HTML + /functions) locally, including the workaround for wrangler crashing on Windows and how to exercise Turnstile / Web3Forms / honeypot paths without real credentials.
---

# Testing the Portfolio site + Pages Functions locally

The site is static HTML/CSS/JS (BootstrapMade template, no build step) plus Cloudflare Pages Functions in
`functions/` (`/wa`, `/contact`) sharing `lib/turnstile.js`.

## Fast, non-browser checks

```
npm test                       # node:test suite for both Functions
node scripts/check-links.mjs   # fails on any local asset ref that doesn't resolve case-sensitively
```

## Running it in a browser

Intended command:

```
npx wrangler pages dev . --port 8788 --compatibility-date=2025-01-01
```

**On the Windows box this may crash with `X [ERROR] write EOF` from workerd** (seen on wrangler 4.86/4.114).
Newer wrangler (>=4.119) requires Node >= 22 and will refuse to start on a Node 20 host. If that happens, the
reliable workaround is Docker Desktop with the Linux engine:

```
docker run -d --name pfdev -p 8788:8788 -w /app node:22 sleep infinity
docker cp <repo>/. pfdev:/app
docker exec pfdev sh -c "rm -rf /app/node_modules /app/.wrangler"   # host artifacts confuse wrangler
docker exec -d pfdev sh -c "cd /app && npx -y wrangler@4.119.0 pages dev . --ip 0.0.0.0 --port 8788 --compatibility-date=2025-01-01 > /tmp/w.log 2>&1"
docker exec pfdev tail -5 /tmp/w.log        # expect "Ready on http://0.0.0.0:8788"
```

`--ip 0.0.0.0` is required or the host cannot reach the port. Then browse `http://localhost:8788` from the
host Chrome. A bonus: the container is Linux, so the filesystem is **case-sensitive** - this is the only way
to reproduce case-mismatch asset 404s (e.g. `Foo.JPG` referenced as `Foo.jpg`) that never show up on Windows.

Caveats seen in this environment:
- Docker Desktop's engine can break after the box suspends (`500 Internal Server Error ... dockerDesktopLinuxEngine`).
  Fix: `Stop-Process -Name "Docker Desktop" -Force`, relaunch `C:\Program Files\Docker\Docker\Docker Desktop.exe`,
  wait ~60s, then `docker start pfdev` and relaunch wrangler.
- PowerShell here rejects `&&`; chain with `;`.
- Restarting wrangler inside the container: `docker exec pfdev pkill -f "pages dev"`. Do **not** `pkill -f wrangler`
  from the shell that is also launching it - the pattern matches the launching shell and the restart silently no-ops.
- Resizing the Chrome window by dragging its border does not work over this VNC. Resize it with Win32
  `MoveWindow` via PowerShell + `Add-Type` instead (works, and the narrow window is visible in recordings).
- Long recordings are risky (the box suspended twice); prefer several short focused recordings.

## Exercising the Functions without real credentials

`.dev.vars` (git-ignored) holds Cloudflare's Turnstile **test** credentials and a dummy Web3Forms key, and
`index.html` uses the always-passes test site key `1x00000000000000000000AA`, so the widget auto-passes.

Expected observable outcomes:
- `/wa` with passing secret -> 302 to `wa.me/<WHATSAPP_NUMBER>?text=...`. The number must come only from env;
  verify with `view-source:` + Ctrl+F for the number and for `wa.me` (both must be 0/0), and search
  `cf-turnstile` as a positive control that the find bar works.
- **Server-side verification negative control:** replace the secret with Cloudflare's always-fails test secret
  `2x0000000000000000000000000000000AA` in `.dev.vars` and restart. The widget still shows client-side
  "Success!", but submitting must land on `/contact-error?reason=challenge`. Without this step you have only
  proven the widget renders, not that the Function verifies. Restore the passing secret afterwards.
- `/contact` with a dummy Web3Forms key -> `/contact-error?reason=delivery` (proves the API was really called).
  A real `contact-thanks` from a delivered email needs a real key - escalate rather than hunting for one.
- Honeypot: the `website` input is CSS-hidden (`position:absolute; left:-9999px; opacity:0`), so a human
  cannot type in it. Simulate a bot with one line of JS setting `form.website.value` and submit - it must land
  on `/contact-thanks`, visibly different from the delivery error.
- `assets/js/contact-status.js` injects the human-readable sentence from `?reason=`; assert on that text, not
  just the URL.

## Devin Secrets Needed

None for local testing (test/dummy credentials live in `.dev.vars`). Real `WEB3FORMS_ACCESS_KEY` and real
Turnstile site/secret keys are only needed to prove actual email delivery, and must come from the user.
