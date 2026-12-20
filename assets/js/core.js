/* ==========================================================================
   core.js – host lock, tenant resolution, data merge, safe rendering.
   Every value that comes from Excel / JSON / admin drafts is treated as
   untrusted: only textContent is used, URLs are allow-listed, colours and
   fonts are validated. No innerHTML with external data anywhere.
   ========================================================================== */
(function () {
  'use strict';
  const CFG = window.NV_CONFIG;
  const root = document.documentElement;
  root.classList.add('js');
  const ROOT = root.getAttribute('data-root') || './';
  const PAGE = (document.body && document.body.getAttribute('data-page')) || 'page';
  const qs = new URLSearchParams(location.search);

  /* ------------------------------------------------------------------ host lock */
  function hostAllowed() {
    if (location.protocol === 'file:') return !!CFG.allowLocalFilePreview;
    const h = location.hostname.toLowerCase();
    return CFG.allowedHosts.some((a) => {
      a = String(a).toLowerCase();
      return a.startsWith('*.') ? h.endsWith(a.slice(1)) : h === a;
    });
  }
  function block() {
    document.querySelectorAll('link[rel="stylesheet"],style').forEach((n) => n.remove());
    const box = document.createElement('div');
    box.className = 'nv-blocked';
    const h = document.createElement('h1'); h.textContent = 'Protected design';
    const p = document.createElement('p');
    p.textContent = 'This website design is licensed for its original address only. Copies or mirrors of it do not render.';
    box.append(h, p);
    document.body.replaceChildren(box);
    root.classList.add('nv-ok');
    throw new Error('NV: host not licensed');
  }
  if (!hostAllowed()) block();

  // Frame busting (allow only our own admin editor, which is same-origin)
  if (window.top !== window.self) {
    let sameOrigin = false;
    try { sameOrigin = window.top.location.origin === location.origin; } catch (e) { sameOrigin = false; }
    if (!sameOrigin) { try { window.top.location = location.href; } catch (e) { block(); } }
  }

  /* ------------------------------------------------------------------ sanitizers */
  const S = {
    str(v, max = 600) { return v == null ? '' : String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max); },
    id(v) { v = S.str(v, 40).toLowerCase(); return /^[a-z0-9][a-z0-9-]{1,39}$/.test(v) ? v : ''; },
    color(v) { v = S.str(v, 7); return /^#[0-9a-fA-F]{6}$/.test(v) ? v : ''; },
    font(v) { v = S.str(v, 40); return CFG.fonts.includes(v) ? v : ''; },
    digits(v) { return S.str(v, 20).replace(/[^0-9]/g, ''); },
    url(v) {
      v = S.str(v, 800);
      if (!v) return '';
      try {
        const u = new URL(v, location.href);
        if (['https:', 'http:', 'mailto:', 'tel:'].includes(u.protocol)) return u.href;
      } catch (e) { /* invalid */ }
      return '';
    },
    media(v) {
      v = S.str(v, 300);
      if (/^assets\/(images|uploads)\/[A-Za-z0-9/_.-]+\.(webp|jpe?g|png|avif|mp4|webm)$/.test(v) && !v.includes('..')) return v;
      return '';
    },
    video(v) {
      v = S.str(v, 300);
      if (!v) return '';
      let m = v.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,15})/);
      if (m) return { kind: 'youtube', id: m[1] };
      m = v.match(/vimeo\.com\/(?:video\/)?(\d{5,12})/);
      if (m) return { kind: 'vimeo', id: m[1] };
      const f = S.media(v);
      if (f && /\.(mp4|webm)$/.test(f)) return { kind: 'file', src: f };
      return '';
    }
  };

  /* ------------------------------------------------------------------ tenant id */
  function resolveTenant() {
    const fromUrl = S.id(qs.get(CFG.tenantParam));
    if (fromUrl) { try { sessionStorage.setItem('nv_tenant', fromUrl); } catch (e) {} return fromUrl; }
    try { return S.id(sessionStorage.getItem('nv_tenant')); } catch (e) { return ''; }
  }
  const TENANT = resolveTenant();

  /* ------------------------------------------------------------------ loaders */
  async function loadWorkbookRows() {
    const key = 'nv_wb_cache';
    try {
      const c = JSON.parse(sessionStorage.getItem(key) || 'null');
      if (c && Date.now() - c.t < 120000) return c.rows;
    } catch (e) {}
    if (location.protocol === 'file:' || !('DecompressionStream' in window)) return [];
    const res = await fetch(ROOT + CFG.tenantsWorkbook, { cache: 'no-cache' });
    if (!res.ok) return [];
    const rows = await window.NVXlsx.read(await res.arrayBuffer());
    try { sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), rows })); } catch (e) {}
    return rows;
  }
  let publishedIndex = null;
  async function loadOverride(id) {
    if (!id || location.protocol === 'file:') return {};
    try {
      if (!publishedIndex) {
        const r = await fetch(ROOT + CFG.tenantOverridesDir + 'index.json', { cache: 'no-cache' });
        publishedIndex = r.ok ? await r.json() : { published: [] };
      }
      if (!Array.isArray(publishedIndex.published) || !publishedIndex.published.includes(id)) return {};
      const res = await fetch(ROOT + CFG.tenantOverridesDir + id + '.json', { cache: 'no-cache' });
      if (!res.ok) return {};
      const j = await res.json();
      return j && typeof j === 'object' ? j : {};
    } catch (e) { return {}; }
  }
  function adminSession() {
    try {
      const s = JSON.parse(sessionStorage.getItem('nv_session') || 'null');
      if (s && s.tenant && s.exp > Date.now()) return s;
    } catch (e) {}
    return null;
  }

  /* Excel row → tenant base object */
  function fromRow(r) {
    const map = {
      name: 'business_name', tagline: 'tagline', designer: 'designer_name', phone: 'phone', whatsapp: 'whatsapp',
      email: 'email', address: 'address', city: 'city', state: 'state', pincode: 'pincode', areas: 'areas_served',
      hours: 'hours', mapsUrl: 'google_maps_url', mapQuery: 'map_query', facebook: 'facebook', instagram: 'instagram',
      youtube: 'youtube', pinterest: 'pinterest', showreelUrl: 'showreel_url', stats: 'stats', siteUrl: 'site_url'
    };
    const business = {};
    Object.keys(map).forEach((k) => { if (r[map[k]]) business[k] = r[map[k]]; });
    const tmap = { bg: 'color_bg', surface: 'color_surface', ink: 'color_text', muted: 'color_muted', accent: 'color_accent', accentInk: 'color_accent_text', deep: 'color_dark', headFont: 'font_heading', bodyFont: 'font_body' };
    const theme = {};
    Object.keys(tmap).forEach((k) => { if (r[tmap[k]]) theme[k] = r[tmap[k]]; });
    const menu = r.menu_pages ? r.menu_pages.split(/[,;\n]/).map((x) => S.id(x)).filter(Boolean) : null;
    return {
      active: !/^(no|false|0|inactive)$/i.test(r.active || 'yes'),
      business, theme, menu,
      menuStrict: /^(yes|true|1)$/i.test(r.menu_strict || ''),
      plan: {
        images: parseInt(r.plan_images, 10) || CFG.plan.images,
        videos: parseInt(r.plan_videos, 10) || CFG.plan.videos,
        storageMB: parseInt(r.plan_storage_mb, 10) || CFG.plan.storageMB
      },
      adminHash: S.str(r.admin_password_hash, 128)
    };
  }

  /* Deep-sanitise the merged data model */
  function clean(d) {
    const b = d.business || {}, t = d.theme || {};
    const out = {
      id: d.id || '',
      active: d.active !== false,
      business: {
        name: S.str(b.name, 80), tagline: S.str(b.tagline, 120), designer: S.str(b.designer, 80),
        phone: S.str(b.phone, 24).replace(/[^0-9+ ()-]/g, ''), whatsapp: S.digits(b.whatsapp),
        email: /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(S.str(b.email, 120)) ? S.str(b.email, 120) : '',
        address: S.str(b.address, 240), city: S.str(b.city, 60), state: S.str(b.state, 60), pincode: S.digits(b.pincode).slice(0, 6),
        areas: S.str(b.areas, 600), hours: S.str(b.hours, 120), mapsUrl: S.url(b.mapsUrl), mapQuery: S.str(b.mapQuery, 200),
        facebook: S.url(b.facebook), instagram: S.url(b.instagram), youtube: S.url(b.youtube), pinterest: S.url(b.pinterest),
        showreelUrl: S.str(b.showreelUrl, 300), stats: S.str(b.stats, 300), siteUrl: S.url(b.siteUrl),
        heroVideoD: /\.(mp4|webm)$/.test(S.media(b.heroVideoD)) ? S.media(b.heroVideoD) : '',
        heroVideoM: /\.(mp4|webm)$/.test(S.media(b.heroVideoM)) ? S.media(b.heroVideoM) : ''
      },
      theme: {},
      menu: Array.isArray(d.menu) ? d.menu.map(S.id).filter(Boolean).slice(0, 80) : null,
      menuStrict: !!d.menuStrict,
      plan: d.plan || CFG.plan,
      content: {}, links: {}, media: {}, hidden: {}
    };
    ['bg', 'surface', 'ink', 'muted', 'accent', 'accentInk', 'deep'].forEach((k) => { const c = S.color(t[k]); if (c) out.theme[k] = c; });
    ['headFont', 'bodyFont'].forEach((k) => { const f = S.font(t[k]); if (f) out.theme[k] = f; });
    if (/^\d{1,2}px$/.test(t.radius || '')) out.theme.radius = t.radius;
    const keyOk = (k) => /^[a-z0-9_.:-]{1,80}$/i.test(k);
    Object.entries(d.content || {}).forEach(([k, v]) => { if (keyOk(k)) out.content[k] = S.str(v, 2000); });
    Object.entries(d.links || {}).forEach(([k, v]) => {
      if (keyOk(k) && v && typeof v === 'object') out.links[k] = { href: S.url(v.href), text: S.str(v.text, 120) };
    });
    Object.entries(d.media || {}).forEach(([k, v]) => {
      if (!keyOk(k) || !v || typeof v !== 'object') return;
      const m = { d: S.media(v.d), t: S.media(v.t), m: S.media(v.m), alt: S.str(v.alt, 200) };
      if (m.d || m.t || m.m) out.media[k] = m;
    });
    Object.entries(d.hidden || {}).forEach(([k, v]) => {
      if (keyOk(k) && Array.isArray(v)) out.hidden[k] = v.map((x) => S.str(x, 60)).filter(keyOk).slice(0, 60);
    });
    return out;
  }

  function merge(base, ...layers) {
    const out = JSON.parse(JSON.stringify(base));
    layers.forEach((l) => {
      if (!l || typeof l !== 'object') return;
      ['business', 'theme', 'content', 'links', 'media', 'hidden', 'plan'].forEach((k) => {
        if (l[k] && typeof l[k] === 'object') out[k] = Object.assign({}, out[k] || {}, l[k]);
      });
      if (Array.isArray(l.menu)) out.menu = l.menu;
      if ('menuStrict' in l) out.menuStrict = l.menuStrict;
      if ('active' in l) out.active = l.active;
      if (l.adminHash) out.adminHash = l.adminHash;
    });
    return out;
  }

  /* ------------------------------------------------------------------ rendering */
  const DEFAULT_NAME = CFG.business.name;
  function setText(el, v) { if (v !== undefined && v !== null && el.textContent !== v) el.textContent = v; }

  function applyTheme(t) {
    const map = { bg: '--c-bg', surface: '--c-surface', ink: '--c-ink', muted: '--c-muted', accent: '--c-accent', accentInk: '--c-accent-ink', deep: '--c-deep', radius: '--radius' };
    Object.keys(map).forEach((k) => { if (t[k]) root.style.setProperty(map[k], t[k]); });
    if (t.headFont) root.style.setProperty('--f-head', `'${t.headFont}', system-ui, sans-serif`);
    if (t.bodyFont) root.style.setProperty('--f-body', `'${t.bodyFont}', system-ui, sans-serif`);
    if (t.bg) root.style.setProperty('--c-on-dark', t.bg);
  }

  function hrefFor(kind, b) {
    switch (kind) {
      case 'phone': return b.phone ? 'tel:' + b.phone.replace(/[^0-9+]/g, '') : '';
      case 'whatsapp': return b.whatsapp ? 'https://wa.me/' + b.whatsapp + '?text=' + encodeURIComponent('Hello ' + b.name + ', I would like to discuss an interior project.') : '';
      case 'email': return b.email ? 'mailto:' + b.email : '';
      case 'maps': return b.mapsUrl || (b.mapQuery ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(b.mapQuery) : '');
      default: return b[kind] || '';
    }
  }

  function applyMedia(el, m) {
    if (!m) return;
    const img = el.tagName === 'IMG' ? el : el.querySelector('img');
    el.querySelectorAll('source').forEach((s) => {
      const mq = s.getAttribute('media') || '';
      const v = /max-width:\s*6/.test(mq) ? m.m : m.t;
      if (v) s.setAttribute('srcset', ROOT + v);
    });
    if (img) {
      if (m.d) img.setAttribute('src', ROOT + m.d);
      if (m.alt) img.setAttribute('alt', m.alt);
    }
  }

  function render(D) {
    const b = D.business;
    applyTheme(D.theme);
    root.classList.toggle('nv-wm', !!CFG.watermark);

    document.querySelectorAll('[data-b]').forEach((el) => setText(el, b[el.getAttribute('data-b')] || ''));
    document.querySelectorAll('[data-wm]').forEach((el) => el.setAttribute('data-wm', '© ' + b.name));
    document.querySelectorAll('[data-href]').forEach((el) => {
      const h = hrefFor(el.getAttribute('data-href'), b);
      if (h) { el.setAttribute('href', h); el.hidden = false; } else if (el.hasAttribute('data-optional')) el.hidden = true;
    });
    document.querySelectorAll('iframe[data-map]').forEach((f) => {
      const q = b.mapQuery || [b.address, b.city, b.state].filter(Boolean).join(', ');
      const src = 'https://www.google.com/maps?q=' + encodeURIComponent(q) + '&output=embed';
      if (f.getAttribute('src') !== src) f.setAttribute('src', src);
      f.setAttribute('title', 'Map showing ' + b.name);
    });
    document.querySelectorAll('[data-areas]').forEach((ul) => {
      ul.replaceChildren();
      b.areas.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 40).forEach((a) => {
        const li = document.createElement('li'); li.textContent = a; ul.appendChild(li);
      });
    });
    document.querySelectorAll('[data-stats]').forEach((box) => {
      const items = (b.stats || '').split(';').map((x) => x.split('|')).filter((x) => x.length === 2 && x[0].trim());
      box.replaceChildren();
      items.slice(0, 4).forEach(([n, l]) => {
        const d = document.createElement('div'); d.className = 'stat';
        const a = document.createElement('div'); a.className = 'stat__n'; a.textContent = n.trim();
        const c = document.createElement('div'); c.className = 'stat__l'; c.textContent = l.trim();
        d.append(a, c); box.appendChild(d);
      });
      box.hidden = !items.length;
    });
    document.querySelectorAll('[data-year]').forEach((el) => setText(el, String(new Date().getFullYear())));

    // Free-form content overrides (editor)
    document.querySelectorAll('[data-e]').forEach((el) => {
      const k = el.getAttribute('data-e');
      if (!el.hasAttribute('data-orig')) el.setAttribute('data-orig', el.textContent);
      setText(el, k in D.content ? D.content[k] : el.getAttribute('data-orig'));
    });
    document.querySelectorAll('[data-l]').forEach((el) => {
      const k = el.getAttribute('data-l'), v = D.links[k];
      if (!el.hasAttribute('data-orig-href')) el.setAttribute('data-orig-href', el.getAttribute('href') || '');
      if (v && v.href) el.setAttribute('href', v.href); else el.setAttribute('href', el.getAttribute('data-orig-href'));
      if (v && v.text) { const t = el.querySelector('[data-lt]') || el; setText(t, v.text); }
    });
    document.querySelectorAll('[data-m]').forEach((el) => applyMedia(el, D.media[el.getAttribute('data-m')]));

    // Section visibility
    const hidden = new Set(D.hidden[PAGE] || []);
    document.querySelectorAll('[data-s]').forEach((s) => {
      const off = hidden.has(s.getAttribute('data-s'));
      s.classList.toggle('nv-hidden', off && !root.classList.contains('nv-editing'));
      s.classList.toggle('nv-sec-hidden', off);
    });

    // Menu visibility (owner decides which pages appear in the demo)
    if (D.menu && D.menu.length) {
      const allow = new Set(D.menu.concat(['home']));
      document.querySelectorAll('[data-nav]').forEach((el) => {
        const id = el.getAttribute('data-nav'), grp = el.getAttribute('data-group');
        const show = allow.has(id) || (grp && allow.has(grp));
        el.hidden = !show;
      });
      document.querySelectorAll('[data-nav-group]').forEach((g) => {
        const id = g.getAttribute('data-nav-group');
        const anyChild = g.querySelector('[data-nav]:not([hidden])');
        g.hidden = !(allow.has(id) || anyChild);
      });
      if (D.menuStrict && !allow.has(PAGE) && !allow.has(document.body.getAttribute('data-group') || '') && !/^(404|admin|legal)/.test(PAGE) && !root.classList.contains('nv-editing')) {
        location.replace(ROOT + withTenant('index.html'));
      }
    }

    // Business name in title / meta (pages ship with the default name)
    if (b.name && b.name !== DEFAULT_NAME) {
      document.title = document.title.split(DEFAULT_NAME).join(b.name);
      document.querySelectorAll('meta[name="description"],meta[property^="og:"],meta[name^="twitter:"]').forEach((m) => {
        const c = m.getAttribute('content'); if (c && c.includes(DEFAULT_NAME)) m.setAttribute('content', c.split(DEFAULT_NAME).join(b.name));
      });
    }
    // Structured data
    const ld = document.getElementById('ld-business');
    if (ld) {
      try {
        const j = JSON.parse(ld.textContent);
        j.name = b.name; j.telephone = b.phone; j.email = b.email || undefined;
        j.address = { '@type': 'PostalAddress', streetAddress: b.address, addressLocality: b.city, addressRegion: b.state, postalCode: b.pincode || undefined, addressCountry: 'IN' };
        j.areaServed = b.areas.split(',').map((x) => ({ '@type': 'City', name: x.trim() })).filter((x) => x.name);
        j.sameAs = [b.facebook, b.instagram, b.youtube, b.pinterest].filter(Boolean);
        if (b.siteUrl) j.url = b.siteUrl;
        ld.textContent = JSON.stringify(j);
      } catch (e) {}
    }
  }

  function withTenant(href) {
    if (!TENANT) return href;
    const [path, hash] = href.split('#');
    const sep = path.includes('?') ? '&' : '?';
    return path + sep + CFG.tenantParam + '=' + encodeURIComponent(TENANT) + (hash ? '#' + hash : '');
  }
  function rewriteLinks() {
    const isFile = location.protocol === 'file:';
    document.querySelectorAll('a[href]').forEach((a) => {
      let h = a.getAttribute('href');
      if (!h || /^(https?:|mailto:|tel:|#|javascript:|data:)/i.test(h) || a.hasAttribute('data-nolink')) return;
      if (isFile) { const [p, rest] = h.split(/(?=[?#])/); if (p.endsWith('/')) h = p + 'index.html' + (rest || ''); }
      if (!new RegExp('[?&]' + CFG.tenantParam + '=').test(h)) h = withTenant(h);
      a.setAttribute('href', h);
    });
  }

  function showInactive(name) {
    const main = document.querySelector('main');
    if (!main) return;
    const sec = document.createElement('section'); sec.className = 'section';
    const c = document.createElement('div'); c.className = 'container prose';
    const h = document.createElement('h1'); h.textContent = 'This preview has ended';
    const p = document.createElement('p'); p.textContent = 'The demo link for ' + (name || 'this business') + ' is no longer active. Please contact the website provider.';
    c.append(h, p); sec.append(c); main.replaceChildren(sec);
  }

  /* ------------------------------------------------------------------ boot */
  let resolveReady;
  const ready = new Promise((r) => { resolveReady = r; });
  const NV = {
    S, ROOT, PAGE, TENANT, ready, render, withTenant, adminSession, clean, merge, fromRow, loadWorkbookRows, loadOverride,
    data: null, base: null
  };
  window.NV = NV;

  async function boot() {
    const defaults = { id: TENANT || 'demo', business: CFG.business, theme: CFG.theme, plan: CFG.plan, menu: null };
    let row = null, rows = [];
    try { rows = await loadWorkbookRows(); } catch (e) { console.warn('NV: workbook not loaded', e); }
    if (TENANT) row = rows.find((r) => S.id(r.tenant_id) === TENANT) || null;
    const excel = row ? fromRow(row) : {};
    const published = TENANT ? await loadOverride(TENANT) : {};
    const base = merge(defaults, excel, published);
    let data = base;
    const sess = adminSession();
    const editing = qs.get('edit') === '1' && sess && sess.tenant === (TENANT || 'demo') && window.top !== window.self;
    if (editing) root.classList.add('nv-editing');
    let psess = sess;
    if (!psess && qs.get('preview') === '1') {
      try { const l = JSON.parse(localStorage.getItem('nv_preview') || 'null'); if (l && l.exp > Date.now()) psess = l; } catch (e) {}
    }
    if (psess && psess.tenant === (TENANT || 'demo') && (qs.get('preview') === '1' || editing)) {
      try {
        const draft = JSON.parse(localStorage.getItem('nv_draft_' + (TENANT || 'demo')) || 'null');
        if (draft) data = merge(base, draft);
      } catch (e) {}
    }
    NV.base = clean(base);
    NV.data = clean(Object.assign({}, data, { id: TENANT || 'demo' }));
    NV.data.adminHash = base.adminHash || '';
    NV.rows = rows;
    render(NV.data);
    rewriteLinks();
    if (TENANT && row && excel.active === false) showInactive(NV.data.business.name);
    root.classList.add('nv-ok');
    resolveReady(NV);
    document.dispatchEvent(new CustomEvent('nv:ready', { detail: NV }));
  }
  const failSafe = setTimeout(() => root.classList.add('nv-ok'), 3500);
  boot().catch((e) => { console.error(e); root.classList.add('nv-ok'); resolveReady(NV); }).finally(() => clearTimeout(failSafe));
})();
