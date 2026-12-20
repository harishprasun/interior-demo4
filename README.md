# Nivaas Design Studio — multi-customer interior design website

A static, mobile-first interior design website for a Tamil Nadu interior business. It is built for demos: one copy of the site serves many customers. Each customer has a row in an Excel file and their own link, and they can edit their own demo from a browser dashboard.

- Plain **HTML5, CSS3 and vanilla JavaScript**. There is no build step, framework or CDN.
- Runs on **GitHub Pages**, including from a repository sub-folder (`https://USER.github.io/REPO/`).
- **66 public pages** plus **3 admin pages**. Every page has real content, and the link checker reports 0 broken internal links.
- "Nivaas Design Studio" is a **dummy company name**. Every contact detail is a clearly marked placeholder.

---

## 1. What is inside

| Area | Pages |
|---|---|
| Core | Home, About Us, Process, Pricing, FAQ, Testimonials, Service Areas, Contact |
| Home Interior | Hub page plus 14 service pages: Modular Kitchen, Pooja Shelves, Wardrobe, Bedroom Interior, Living Room, TV Unit, False Ceiling, Wallpaper Design, and more |
| Office Interior | Hub page plus 13 service pages: Workstations, Cabins, Partitions, HVAC Works, and more |
| Commercial Interior | Hub page plus 13 service pages |
| Work | Projects, Gallery (filterable lightbox), Portfolio plus 3 category portfolios |
| Legal | Privacy Policy, Terms & Conditions, Cookie Policy, Disclaimer, Refund & Return Policy, Sitemap page, Image Credits |
| Other | `404.html`, `sitemap.xml`, `robots.txt`, `.nojekyll`, `assets/images/favicon.svg` |
| Admin | `admin/` (customer dashboard), `admin/editor.html` (visual page editor), `admin/owner.html` (your owner panel) |

The homepage sections run in this order:

1. Hero (one call to action)
2. Trust strip
3. Portfolio preview: Modular Kitchen, Pooja Shelves and Wardrobe, with 12 photos
4. Services
5. Process
6. Why us
7. Showreel
8. Testimonials
9. Pricing
10. FAQ
11. Service areas
12. Instagram-style grid
13. Enquiry form (sends to WhatsApp)
14. Google Map
15. Footer

On mobile, the menu stays sticky at the top, and WhatsApp and Call buttons stay fixed at the bottom.

---

## 2. Put it on GitHub Pages

1. Create a GitHub repository, for example `interior-demo`, and upload **the contents of this folder** to the repository root.
2. Find and replace these two placeholders **in every file**. VS Code's "Replace in Files" does this in one step.
   - `harishprasun` → your GitHub username
   - `interior-demo4` → the repository name

   This updates:
   - `assets/js/site-config.js`: `siteUrl`, `allowedHosts` and `github`
   - canonical and Open Graph URLs on every page
   - `sitemap.xml` and `robots.txt`
   - the base path in `404.html`
3. Go to **Settings → Pages → Deploy from a branch → `main` / root**.
4. Open `https://harishprasun.github.io/interior-demo4/`.

> **Important:** the site only shows its design on the hosts listed in `allowedHosts` (see section 9). If you use a custom domain, add it to that list.

### Preview on your computer

```bash
cd this-folder
npx http-server -p 8080        # or: python -m http.server 8080
# open http://localhost:8080/
```

Opening `index.html` by double-clicking (`file://`) shows the "Protected design" notice on purpose. For offline testing only, set `allowLocalFilePreview: true` in `site-config.js`, and set it back to `false` before you upload.

---

## 3. Default business details

`assets/js/site-config.js` holds the default name, phone, WhatsApp number, email, address, map query, social links, theme colours and fonts. Replace every value marked `[PLACEHOLDER]`.

Customer rows in Excel override these defaults.

---

## 4. Customers and their unique links (Excel)

`data/tenants.xlsx` has one row per customer. The "How to use" sheet inside the workbook explains every column. The main columns are:

| Column | Meaning |
|---|---|
| `tenant_id` | The customer's unique id: lowercase letters, numbers and hyphens. It becomes the link `…/?c=tenant_id` |
| `active` | `yes` or `no`. When it is `no`, the link shows "This preview has ended" |
| `business_name`, `tagline`, `designer_name`, `phone`, `whatsapp`, `email`, `address`, `city`, `state`, `pincode`, `hours` | Business details |
| `areas_served` | Comma-separated list of areas |
| `google_maps_url`, `map_query` | Google Map link and the search text used for the embedded map |
| `facebook`, `instagram`, `youtube`, `pinterest` | Social links. Leave a cell blank to hide that icon |
| `showreel_url` | YouTube or Vimeo link for the showreel section (optional) |
| `stats` | Optional real numbers only, such as `120+\|Projects delivered`. Left blank, the strip stays hidden |
| `site_url` | The customer's own domain, if they have one |
| `color_bg`, `color_surface`, `color_text`, `color_muted`, `color_accent`, `color_accent_text`, `color_dark`, `font_heading`, `font_body` | Theme |
| `menu_pages`, `menu_strict` | Which pages appear in this customer's menu (see section 5) |
| `plan_images`, `plan_videos`, `plan_storage_mb` | Plan limits. The defaults are 200 images, 30 videos and 1024 MB |
| `admin_password_hash` | The customer's dashboard password, stored as a hash. Create it in the owner panel |

Sample rows (password **`Demo@12345`** for both active customers):

- `?c=sri-interiors`: terracotta theme
- `?c=kovai-homes`: sage theme with an 8-page menu
- `?c=expired-demo`: inactive

Once a customer opens their link, every internal link they click keeps their `?c=` id.

**Data order.** Each layer overrides the one before it:

1. `site-config.js` defaults
2. The customer's Excel row
3. The customer's published edits in `data/tenants/<id>.json`
4. The customer's unpublished draft, which only they see while logged in and previewing

---

## 5. Choosing which pages each demo shows (owner)

Open `admin/owner.html` and log in with the owner password. It is **`ChangeMe@123`**, and **you must change it before going live** (see below).

The owner panel lists each customer with:

- their status, unique link, plan usage and current menu
- **Menu builder:** tick the pages that customer should see, or choose the "Typical 8-page demo" preset. Copy the generated `menu_pages` text into their Excel row.
- `menu_strict = yes`: if the customer types the address of a hidden page, they are sent back to the homepage.
- **Password hash generator:** creates the `admin_password_hash` for a customer. Tick "owner" to create a new owner hash, then paste it into `ownerHash` in `site-config.js`.

---

## 6. Customer dashboard (`admin/`)

Customers log in with their id and password. The dashboard has these tabs:

- **Overview:** their live link, draft status, and plan usage bars for images, videos and storage.
- **Business:** edit name, phone, WhatsApp, address, map, hours and social links. Every value is validated.
- **Theme:** 5 presets, colour pickers, a font choice from the self-hosted list, and corner style.
- **Pages:** show or hide each section on each page, or open the **visual editor**.
- **Visual editor:**
  - Click any heading or paragraph to type in it, the way Elementor works.
  - Click a photo to replace it.
  - Click a button to change its link.
  - Switch between mobile, tablet and desktop views.
  - Each section has **3 steps of undo and redo**.
- **Media:** a library of uploaded files. A file can be deleted when no page uses it.
- **Publish:**
  - Connect GitHub, then press **Publish now**.
  - Download or import the draft as a backup file.
  - Discard the draft.

Edits are saved as a draft in the customer's browser until they press Publish.

### Publishing (GitHub only, free)

Publishing writes `data/tenants/<id>.json` and uploaded media to `assets/uploads/<id>/` through the GitHub API. GitHub Pages then updates in about one minute.

To create the token:

1. GitHub → Settings → Developer settings → **Fine-grained personal access token**.
2. Set **Repository access** to *only this repository*.
3. Set **Permissions → Contents** to *Read and write*. Nothing else is needed.
4. Set an expiry date.
5. Paste the token in the Publish tab. It is kept only for the browser tab session and never stored in the site.

**Limit you should know:** anyone with a token for this repository can change any file in it, including other customers' files. Use one of these approaches:

- Publish on your customers' behalf with your own token. This is the safest option.
- Give a customer a token only for a **separate repository** that holds only their site.

Real per-customer permissions need a server, which this free design deliberately avoids.

### Media sizes (checked on upload)

| Slot | Desktop | Tablet | Mobile |
|---|---|---|---|
| Hero | 1920 × 1080 | 1536 × 1152 | 900 × 1350 |
| Wide, landscape and card photos | 1600 × 900 (16:9) | 1200 × 900 (4:3) | 800 × 1000 (4:5) |
| Hero or showreel video | 1920 × 1080 MP4/WebM | — | 1080 × 1920 MP4/WebM |

The upload checker works like this:

- A file with the wrong shape is rejected, with clear steps to fix it in free tools such as Squoosh, Photopea, Canva, CapCut or HandBrake.
- The **"Crop & resize for me"** button can fix it in the browser.
- Files smaller than the slot get a warning.
- Maximum file size is 5 MB per image and 25 MB per video. Images are converted to WebP.
- When a plan limit is reached, the customer is told that extra usage is billed.

---

## 7. Enquiry form

GitHub Pages cannot send email. By default, the form checks the fields and then **opens WhatsApp** with the message already filled in. The page says this clearly, so the form never pretends to "send".

**Optional email delivery:** create a free [Formspree](https://formspree.io) form and put its address (`https://formspree.io/f/xxxx`) in `formEndpoint` in `site-config.js`. The form then posts there as well.

---

## 8. Decisions and assumptions

- **Reference design.** The reference demo's host was blocked here, so only its menu and section structure were used. The fonts are assumed to be **Raleway** (headings) and **Open Sans** (body). The layout, patterns and icons are original.
- **Image loading.** The brief asked for both fast loading and no lazy loading. All images load immediately, with fixed width and height so the layout doesn't jump, and in responsive WebP sizes. Only the Google Map frames load lazily, because they are third-party.
- **Photos** come from Pexels and are credited on `/image-credits/` and in `data/image-manifest.json`. Where no exact photo existed, the closest match is noted. Replace them with your own project photos when you have them.
- **Service names** were tidied: "HAVC" became **HVAC Works**, "Bed Room" became **Bedroom Interior**, and "WallPaper" became **Wallpaper Design**.
- **No invented facts.** There are no awards, years of experience, project counts or star ratings. The statistics strip stays hidden until real numbers are added. Testimonials are labelled **placeholders**. Prices are labelled **indicative**. The address is `[FULL ADDRESS]`.
- **Hero.** It shows an image slideshow until the customer uploads hero videos.
- **ZIP name.** It is about interior design, as requested.
- `data/services.json` and `data/image-manifest.json` describe every service and image, so the site can be maintained later.

---

## 9. Protection: what it does and what it cannot do

These measures stop casual copying and break mirrored copies:

- **Host lock.** On any host not in `allowedHosts`, or when opened from disk, the design removes itself and shows "Protected design". This happens on HTTrack mirrors, "Save page as", and re-hosted copies.
- **Frame-busting.** The site refuses to run inside another site's frame.
- **Strict Content-Security-Policy** on every page: no inline scripts and no third-party code.
- **Blocked actions:**
  - right-click, image dragging, Ctrl+S, Ctrl+U and Ctrl+P
  - F12 and the developer-tools shortcuts
  - copying long passages
- **Photo protection.**
  - Photos sit under an invisible shield and carry a watermark.
  - `robots.txt` and `noai` / `noimageai` meta tags tell AI crawlers and mirroring tools (GPTBot, CCBot, HTTrack, wget and others) to stay out.
- **Untrusted data is never treated as code.** Excel, JSON and URL values are shown as text only. Links must use allowed schemes, colours must be valid hex, fonts come from a whitelist, and media paths are checked.
- **Admin protection.** Passwords are hashed with PBKDF2 and 150,000 iterations. Login locks for a while after 5 wrong attempts. Admin pages are `noindex`.

**Honest limits.** Whatever a browser can show, a determined person can capture, for example with a screenshot or by reading the network traffic. No static website can stop that completely, and nothing here claims to. The measures above make copying harder and make cloned copies useless. They are not DRM.

There is **no database**, so SQL injection does not apply. Editing the page in Chrome's developer tools only changes that person's own screen. The published site is not affected.

`SECURITY.md` has the full checklist, the 16 security tests that were run and their results, and a go-live checklist.

---

## 10. Folder structure

```
index.html, 404.html, robots.txt, sitemap.xml, .nojekyll, README.md, SECURITY.md
about/ … services/<hub>/<service>/ … contact/ …   one folder per page (index.html)
admin/        dashboard, editor, owner panel
assets/css/   styles.css, responsive.css, fonts.css, admin.css
assets/js/    site-config.js (edit this), core.js, navigation.js, gallery.js, main.js,
              xlsx.js, admin-common.js, admin.js, editor.js, owner.js
assets/fonts/ self-hosted WOFF2
assets/images/<category>/<name>-{d,t,m}.webp   desktop, tablet and mobile versions
assets/uploads/<tenant>/                        created when customers upload
data/         tenants.xlsx, tenants/ (published edits), pages.json, services.json, image-manifest.json
```

## 11. Testing

The site was tested before delivery:

- **Responsive layout:** all 65 pages at 14 widths (320, 360, 375, 390, 393, 414, 430, 768, 820, 1024, 1280, 1366, 1440 and 1920 px). Checked for no sideways scroll, no broken images, one H1 per page, heading order and console errors.
- **Links:** over 12,000 local links checked, with 0 broken.
- **Keyboard and mobile:** the mega menu and the mobile drawer.
- **Admin flow:** the full journey, including undo and redo, upload checks, and publishing against a simulated GitHub.
- **Attacks and protection:** injection and URL-poisoning attacks, and the host lock.

## 12. Credits

Photos: [Pexels](https://www.pexels.com). Each photographer is listed on `/image-credits/`. Fonts: Google Fonts under the SIL Open Font License, self-hosted. Icons: original.
