/* ==========================================================================
   CENTRAL CONFIGURATION
   --------------------------------------------------------------------------
   1. `business` + `theme` are the DEFAULT values (the "demo" tenant).
   2. Per-customer values come from  data/tenants.xlsx  (one row per customer)
      and are selected with the unique URL  ...?c=<tenant_id>
   3. Changes a customer publishes from the admin dashboard are stored in
      data/tenants/<tenant_id>.json and override the Excel row.
   Everything marked [PLACEHOLDER] must be replaced with real details.
   ========================================================================== */
window.NV_CONFIG = Object.freeze({
  version: '1.0.0',

  /* ---- Default business details (used when no tenant is selected) ---- */
  business: {
    name: 'Nivaas Design Studio',            // dummy demo name
    tagline: 'Interiors, thoughtfully made',
    designer: '[DESIGNER NAME]',              // lead designer / photographer
    phone: '+91 90000 00000',                // [PLACEHOLDER]
    whatsapp: '919000000000',                // [PLACEHOLDER] digits only, with country code
    email: 'hello@example.com',              // [PLACEHOLDER]
    address: '[FULL ADDRESS], Chennai',      // [PLACEHOLDER]
    city: 'Chennai',
    state: 'Tamil Nadu',
    pincode: '',
    areas: 'Chennai, Tambaram, Velachery, OMR, ECR, Porur, Anna Nagar, Chengalpattu, Kanchipuram, Coimbatore',
    hours: 'Mon–Sat, 10:00 am – 7:00 pm',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Chennai%2C+Tamil+Nadu',
    mapQuery: 'Chennai, Tamil Nadu',          // text used for the embedded Google map
    facebook: '',
    instagram: '',
    youtube: '',
    pinterest: '',
    showreelUrl: '',                          // YouTube / Vimeo / .mp4 – empty = image showreel
    siteUrl: 'https://harishprasun.github.io/interior-demo4/', // used for canonical/OG – [PLACEHOLDER]
    stats: ''                                 // e.g. "120+|Projects delivered;15|Years" – leave empty unless true
  },

  /* ---- Default theme (customers change this from Admin › Theme) ---- */
  theme: {
    bg: '#F6F1E9', surface: '#FFFFFF', ink: '#1C1B18', muted: '#5F5950',
    accent: '#B08043', accentInk: '#835A26', deep: '#20352F',
    headFont: 'Raleway', bodyFont: 'Open Sans', radius: '2px'
  },
  fonts: ['Raleway', 'Open Sans', 'Cormorant Garamond', 'Jost', 'Playfair Display', 'Poppins', 'Manrope'],

  /* ---- Multi-tenancy ---- */
  tenantParam: 'c',
  tenantsWorkbook: 'data/tenants.xlsx',
  tenantOverridesDir: 'data/tenants/',

  /* ---- Copy protection (deterrent) ----
     Add the exact host names where the site is allowed to render.
     On any other host (a mirrored copy, a re-upload) the page refuses to render. */
  allowedHosts: ['localhost', '127.0.0.1', 'harishprasun.github.io'],
  allowLocalFilePreview: false,     // true = allow opening index.html from disk (for testing only)
  watermark: true,                   // faint business-name watermark on gallery photos
  blockShortcuts: true,              // right-click, Ctrl+S / U / P, F12, drag of images

  /* ---- Contact form ----
     The site is static. By default the form opens WhatsApp with the enquiry
     pre-filled. To ALSO receive e-mails, create a free form at formspree.io and
     paste its endpoint, e.g. 'https://formspree.io/f/abcdwxyz'. */
  formEndpoint: '',

  /* ---- Admin publishing (GitHub only) ---- */
  github: { owner: 'harishprasun', repo: 'interior-demo4', branch: 'main' },

  /* ---- Default plan limits (Excel columns can override per customer) ---- */
  plan: { images: 200, videos: 30, storageMB: 1024 },

  /* ---- Owner (you) login for admin/owner.html: PBKDF2-SHA256 hash, salt "owner".
     Generate a new one from Owner panel › "Password hash generator".
     Default password: ChangeMe@123  — CHANGE IT before going live. */
  ownerHash: '2b33d0b7dbaaf69de331032c2145fd012a64a507b5d7421a59267e0637fa41c4'
});
