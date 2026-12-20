# Security checklist and test report

Tested on 20 December 2026 with headless Google Chrome (Playwright) against a local copy of the site.
GitHub Pages is static hosting: there is **no database, no server code and no SQL**. That removes whole classes
of attack (SQL injection, server takeover, database theft). The remaining risks live in the browser, and those
are the ones tested below.

## 1. What was tested and the result

| # | Check | How it was tested | Result |
|---|-------|-------------------|--------|
| 1 | SQL injection | No database or server code exists. All data is static files. | Not applicable – nothing to inject into |
| 2 | Stored XSS through the Excel sheet or a published customer JSON | A hostile customer file with `<script>`, `<img onerror>`, `javascript:` and `data:` links, CSS injection in colours/fonts, `__proto__` keys and path-traversal media paths was published locally and every page loaded. | **Pass** – no script ran, no dialogs, no event-handler attributes, no `javascript:`/`data:` links; values shown as plain text; bad colours/fonts/media rejected |
| 3 | Reflected XSS / URL poisoning (`?c=<script>…`, `?c=../../etc/passwd`, quotes, `#<img onerror>` in the hash) | Loaded crafted URLs | **Pass** – IDs must match `^[a-z0-9-]{2,40}$`; anything else is ignored |
| 4 | URL manipulation to reach the editor (`?edit=1&preview=1`) | Loaded with no login | **Pass** – edit mode needs a signed-in session *and* a same-origin parent frame; preview needs a signed-in browser |
| 5 | Content Security Policy | Every page has a CSP meta tag: scripts only from the site itself, no inline scripts, no `eval`, no plugins, iframes only from Google Maps / YouTube / Vimeo (admin: same origin), API calls only to GitHub (admin) and Formspree (form) | **Pass** – 0 CSP violations in 910 page loads |
| 6 | Clickjacking (site placed inside someone else's frame) | Frame-busting in `core.js` (GitHub Pages cannot send `X-Frame-Options`) | **Pass** – foreign frames are broken out of; only our own editor may frame the site |
| 7 | Mirrored / downloaded copy of the website | Opened the site from disk (`file://`) and from an unlisted host name | **Pass** – both show "Protected design" and remove all styling |
| 8 | Admin login brute force | Wrong passwords | Locks for 5 minutes after 5 failures (per browser). Passwords stored only as PBKDF2-SHA256 (150,000 rounds) hashes |
| 9 | Publishing without permission | Publish without a GitHub token | **Pass** – nothing can reach the live site without a GitHub token that has write access to the repository |
| 10 | Changing content in Chrome DevTools | Edited text in DevTools | Changes exist only in that person's own browser tab and disappear on reload. Nobody else sees them. This is true for every website. |
| 11 | Uploaded media | Wrong file types, oversized files, wrong dimensions | Only JPG/PNG/WebP (≤5 MB) and MP4/WebM (≤25 MB) accepted; images re-encoded to WebP through a canvas (strips hidden data/metadata); dimensions checked |
| 12 | Plan limits (200 images / 30 videos / 1 GB) | Exceeded limits in the dashboard | Upload blocked with a "billed extra" message |
| 13 | Secrets in the code | Searched the project | No API keys or passwords in the code. The GitHub token is typed in by the user and kept only in the browser tab's session storage |
| 14 | Third-party code | Searched the project | No external JavaScript libraries, no CDNs, fonts self-hosted |
| 15 | AI crawlers / site copiers | `robots.txt` | GPTBot, CCBot, ClaudeBot, Google-Extended, PerplexityBot, Bytespider, HTTrack, wget and others disallowed; `noai, noimageai` meta on every page |
| 16 | Console errors | 65 pages × 14 screen widths | **Pass** – 0 errors |

## 2. Honest limits (please read)

These are true for **every** website on the internet, including big brands:

* **Anything a browser can display can be saved by a determined person** (screenshots, screen recording, the browser's network panel).
  The site uses strong *deterrents*: right-click and drag blocked, Save/View-source/Print shortcuts blocked, a transparent shield over photos,
  a business-name watermark, print disabled for images, a host lock that breaks mirrored copies, and AI-crawler blocks.
  They stop casual copying and most tools, not a skilled person.
* **The admin login runs in the browser.** It keeps visitors out of the editor, but someone technical could bypass it *in their own browser*.
  That does not let them change the live site – publishing needs the GitHub token. **The GitHub token is the real key. Protect it.**
* **One GitHub token can write the whole repository.** For the multi-customer *demo* repository, only you (the owner) should hold a token.
  When a customer buys and wants to publish their own changes, give them their **own repository** (copy of this project) and a
  fine-grained token limited to that one repository. For true server-side accounts and quotas, the Supabase upgrade is the next step.
* Plan limits are counted by the dashboard. They are reliable for normal use but are not a server-side enforcement.

## 3. Before going live – checklist

- [ ] Replace `harishprasun` and `interior-demo4` everywhere (see README step 2)
- [ ] `allowedHosts` in `assets/js/site-config.js` contains your exact GitHub Pages host (and custom domain if any)
- [ ] `allowLocalFilePreview` is `false`
- [ ] Owner password changed (Owner panel › Password hash generator → `ownerHash`)
- [ ] Every customer row in `data/tenants.xlsx` has its own strong password hash
- [ ] GitHub token: fine-grained, **only this repository**, permission **Contents: Read and write**, expiry 30–90 days
- [ ] Repository → Settings → Pages → **Enforce HTTPS** ticked
- [ ] Placeholder phone, email, address, prices and testimonials replaced with real ones
