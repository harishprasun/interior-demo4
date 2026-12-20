/* admin.js – customer dashboard (login, overview, business details, theme, pages & sections, media, publish) */
(function () {
  'use strict';
  const CFG = window.NV_CONFIG;
  const { el, toast } = window.NVA;
  const A = window.NVA;
  let T = null;      // tenant info from loadTenant
  let D = null;      // draft
  let PAGES = [];
  const $ = (s) => document.querySelector(s);

  const PRESETS = [
    { name: 'Brass & Ivory', t: { bg: '#F6F1E9', surface: '#FFFFFF', ink: '#1C1B18', muted: '#5F5950', accent: '#B08043', accentInk: '#835A26', deep: '#20352F' } },
    { name: 'Terracotta', t: { bg: '#F7EFE8', surface: '#FFFFFF', ink: '#2A1D17', muted: '#6B5A50', accent: '#C0643F', accentInk: '#9A4527', deep: '#3A2A22' } },
    { name: 'Sage & Stone', t: { bg: '#F1F2EC', surface: '#FFFFFF', ink: '#1E2420', muted: '#5D655E', accent: '#7C8F6A', accentInk: '#4F6140', deep: '#2E3B33' } },
    { name: 'Midnight Gold', t: { bg: '#F4F1EA', surface: '#FFFFFF', ink: '#14161C', muted: '#5A5D66', accent: '#C9A14A', accentInk: '#86691F', deep: '#161B2B' } },
    { name: 'Teal Jaali', t: { bg: '#EFF4F3', surface: '#FFFFFF', ink: '#122321', muted: '#55625F', accent: '#2C8C84', accentInk: '#1D655F', deep: '#123B37' } }
  ];
  const BIZ_FIELDS = [
    ['name', 'Business name'], ['tagline', 'Tagline'], ['designer', 'Lead designer / photographer'], ['phone', 'Phone number'],
    ['whatsapp', 'WhatsApp number (digits with country code, e.g. 919876543210)'], ['email', 'Email address'], ['address', 'Full address'],
    ['city', 'City'], ['state', 'State'], ['pincode', 'PIN code'], ['hours', 'Working hours'], ['areas', 'Areas served (comma separated)'],
    ['mapsUrl', 'Google Maps link (share link of your business)'], ['mapQuery', 'Map search text (business name + area) for the embedded map'],
    ['facebook', 'Facebook page URL'], ['instagram', 'Instagram URL'], ['youtube', 'YouTube URL'], ['pinterest', 'Pinterest URL'],
    ['showreelUrl', 'Showreel video (YouTube / Vimeo link)'], ['stats', 'Stat counters (optional) e.g. 120+|Projects delivered;8|Years – only if true']
  ];

  function merged() {
    const NV = window.NV;
    return NV.clean(NV.merge(T.baseExcel, T.published, D));
  }
  function liveUrl() {
    const base = CFG.business.siteUrl && !/YOUR-/.test(CFG.business.siteUrl) ? CFG.business.siteUrl : new URL('../', location.href).href;
    return T.id === 'demo' ? base : base + '?' + CFG.tenantParam + '=' + encodeURIComponent(T.id);
  }
  function editorUrl(pagePath) {
    return 'editor.html?page=' + encodeURIComponent(pagePath || '');
  }

  /* ---------------------------------------------------------------- views */
  const VIEWS = {
    overview() {
      const u = A.usage(D), p = T.plan;
      const bar = (label, used, max, fmt) => el('div', {}, el('div', {}, el('span', { text: label }), el('span', { text: (fmt ? fmt(used) : used) + ' of ' + (fmt ? fmt(max) : max) })),
        el('div', { class: 'a-bar', role: 'progressbar', 'aria-label': label, 'aria-valuemin': '0', 'aria-valuemax': String(max), 'aria-valuenow': String(used) },
          (() => { const s = el('span'); s.style.width = Math.min(100, (used / max) * 100) + '%'; return s; })()));
      const changed = JSON.stringify(D) !== JSON.stringify(Object.assign({}, T.published, { savedAt: D.savedAt, library: D.library, publishedAt: D.publishedAt }));
      return [
        el('div', { class: 'a-card' }, el('h1', { text: merged().business.name }),
          el('p', { text: 'Your website link (share this with your clients):' }), el('code', { class: 'a-url', text: liveUrl() }),
          el('div', { class: 'a-row' },
            el('a', { class: 'a-btn a-btn--primary', href: editorUrl('') , text: 'Open visual editor' }),
            el('a', { class: 'a-btn', href: '../?preview=1' + (T.id === 'demo' ? '' : '&' + CFG.tenantParam + '=' + T.id), target: '_blank', rel: 'noopener', text: 'Preview draft' }),
            el('a', { class: 'a-btn', href: liveUrl(), target: '_blank', rel: 'noopener', text: 'View live site' }))),
        el('div', { class: 'a-card' }, el('h2', { text: 'Draft status' }),
          el('p', { text: D.savedAt ? 'Last saved in this browser: ' + new Date(D.savedAt).toLocaleString() : 'No unsaved changes yet.' }),
          el('p', { text: D.publishedAt ? 'Last published: ' + new Date(D.publishedAt).toLocaleString() : 'Not published from this browser yet.' }),
          changed ? el('p', { class: 'a-msg warn', text: 'You have changes that are not live yet. Go to Publish to make them live.' }) : null),
        el('div', { class: 'a-card' }, el('h2', { text: 'Plan usage' }),
          el('div', { class: 'a-usage' }, bar('Images', u.images, p.images), bar('Videos', u.videos, p.videos), bar('Storage', u.bytes, p.storageMB * 1048576, A.fmtBytes)),
          el('p', { class: 'a-field' }, el('small', { text: 'Uploads beyond your plan are billed extra. Contact your website provider to upgrade.' })))
      ];
    },

    business() {
      const m = merged().business;
      const form = el('form', { class: 'a-card', novalidate: true });
      form.append(el('h2', { text: 'Business details' }), el('p', { class: 'a-field' }, el('small', { text: 'These details appear in the header, footer, contact page, map, WhatsApp and call buttons, and search-engine data on every page.' })));
      const grid = el('div', { class: 'a-grid2' });
      BIZ_FIELDS.forEach(([k, label]) => {
        const id = 'b-' + k;
        const input = el(k === 'areas' || k === 'address' ? 'textarea' : 'input', { id, name: k, maxlength: '600', value: m[k] || '' });
        if (input.tagName === 'TEXTAREA') input.value = m[k] || '';
        if (/Url$|facebook|instagram|youtube|pinterest/.test(k)) input.type = 'url';
        if (k === 'email') input.type = 'email';
        if (k === 'phone') input.type = 'tel';
        grid.append(el('div', { class: 'a-field' }, el('label', { for: id, text: label }), input));
      });
      form.append(grid, histRow('global:business', () => render('business')),
        el('div', { class: 'a-row' }, el('button', { class: 'a-btn a-btn--primary', type: 'submit', text: 'Save draft' })));
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const next = Object.assign({}, D.business || {});
        BIZ_FIELDS.forEach(([k]) => { next[k] = form.elements[k].value.trim(); });
        // validate risky fields through the same sanitiser the website uses
        const test = window.NV.clean({ business: next });
        const bad = ['mapsUrl', 'facebook', 'instagram', 'youtube', 'pinterest'].filter((k) => next[k] && !test.business[k]);
        if (bad.length) { toast('Please check these links (must start with https://): ' + bad.join(', '), 'error'); return; }
        if (next.email && !test.business.email) { toast('Please enter a valid email address.', 'error'); return; }
        if (A.commit(T.id, D, 'global:business', ['business'], next, 'Business details')) toast('Draft saved. Publish to make it live.', 'ok');
        render('business');
      });
      return [form];
    },

    theme() {
      const t = Object.assign({}, CFG.theme, merged().theme);
      const card = el('div', { class: 'a-card' }, el('h2', { text: 'Colours and fonts' }));
      const presets = el('div', { class: 'a-row' });
      PRESETS.forEach((p) => presets.append(el('button', { type: 'button', class: 'a-btn a-btn--sm a-preset', onclick: () => save(Object.assign({}, t, p.t), 'Preset: ' + p.name) },
        ...['bg', 'accent', 'deep', 'ink'].map((k) => { const i = el('i'); i.style.background = p.t[k]; return i; }), p.name)));
      card.append(el('h3', { text: 'Ready-made palettes' }), presets, el('h3', { text: 'Custom colours' }));
      const labels = { bg: 'Page background', surface: 'Cards', ink: 'Text & dark areas', muted: 'Secondary text', accent: 'Accent (lines, icons)', accentInk: 'Accent text (must be readable)', deep: 'Dark sections' };
      const sw = el('div', { class: 'a-swatches' });
      Object.keys(labels).forEach((k) => {
        const id = 'c-' + k;
        sw.append(el('label', { class: 'a-color', for: id }, el('input', { type: 'color', id, value: t[k], 'data-k': k }), el('span', { text: labels[k] })));
      });
      const fonts = CFG.fonts.map((f) => el('option', { value: f, text: f }));
      const hf = el('select', { id: 'f-head' }, ...fonts.map((o) => o.cloneNode(true))); hf.value = t.headFont;
      const bf = el('select', { id: 'f-body' }, ...fonts.map((o) => o.cloneNode(true))); bf.value = t.bodyFont;
      const rad = el('select', { id: 'f-rad' }, ...['0px', '2px', '6px', '12px'].map((v) => el('option', { value: v, text: v === '0px' ? 'Sharp' : v === '2px' ? 'Subtle' : v === '6px' ? 'Soft' : 'Rounded' }))); rad.value = t.radius || '2px';
      card.append(sw, el('div', { class: 'a-grid2' },
        el('div', { class: 'a-field' }, el('label', { for: 'f-head', text: 'Heading font' }), hf),
        el('div', { class: 'a-field' }, el('label', { for: 'f-body', text: 'Body font' }), bf),
        el('div', { class: 'a-field' }, el('label', { for: 'f-rad', text: 'Button corners' }), rad)),
        el('p', { class: 'a-note', text: 'Tip: keep strong contrast between "Text" and "Page background" so everyone can read your site comfortably.' }),
        histRow('global:theme', () => render('theme')),
        el('div', { class: 'a-row' }, el('button', { class: 'a-btn a-btn--primary', type: 'button', text: 'Save theme', onclick: () => {
          const next = { headFont: hf.value, bodyFont: bf.value, radius: rad.value };
          sw.querySelectorAll('input[type=color]').forEach((i) => { next[i.getAttribute('data-k')] = i.value.toUpperCase(); });
          save(next, 'Theme');
        } }), el('button', { class: 'a-btn', type: 'button', text: 'Reset to default', onclick: () => save({}, 'Reset theme') })));
      function save(next, label) {
        if (A.commit(T.id, D, 'global:theme', ['theme'], next, label)) toast('Theme saved to draft.', 'ok');
        render('theme');
      }
      return [card];
    },

    pages() {
      const hidden = D.hidden || {};
      const card = el('div', { class: 'a-card' }, el('h2', { text: 'Pages and sections' }),
        el('p', { text: 'Switch sections on or off for your visitors. Hidden sections stay saved, so you can bring them back at any time. Use "Edit page" to change text, images and links visually.' }));
      const search = el('input', { type: 'search', placeholder: 'Search pages…', 'aria-label': 'Search pages', class: 'a-field' });
      const list = el('div');
      function draw() {
        list.replaceChildren();
        const q = search.value.toLowerCase();
        PAGES.filter((p) => !q || p.label.toLowerCase().includes(q)).forEach((p) => {
          const det = el('details', { class: 'a-card' });
          const off = new Set(hidden[p.id] || []);
          det.append(el('summary', {}, el('strong', { text: p.label }), ' ', el('small', { text: '(' + (p.sections.length - off.size) + '/' + p.sections.length + ' sections visible)' })));
          const ul = el('ul', { class: 'a-list' });
          p.sections.forEach((s) => {
            const id = 'sw-' + p.id + '-' + s.id;
            const input = el('input', { type: 'checkbox', id, checked: !off.has(s.id) });
            input.addEventListener('change', () => {
              const cur = new Set((D.hidden && D.hidden[p.id]) || []);
              if (input.checked) cur.delete(s.id); else cur.add(s.id);
              A.commit(T.id, D, p.id + ':' + s.id, ['hidden', p.id], Array.from(cur), (input.checked ? 'Show ' : 'Hide ') + s.label);
              toast((input.checked ? 'Shown: ' : 'Hidden: ') + s.label + ' (draft)');
              draw();
            });
            const c = A.counts(T.id, p.id + ':' + s.id);
            ul.append(el('li', {}, el('label', { for: id, text: s.label }), el('div', { class: 'a-row' },
              el('button', { class: 'a-btn a-btn--sm', type: 'button', disabled: !c.undo, title: 'Undo last change in this section', text: '↶ Undo (' + c.undo + ')', onclick: () => { A.undo(T.id, D, p.id + ':' + s.id); draw(); } }),
              el('button', { class: 'a-btn a-btn--sm', type: 'button', disabled: !c.redo, title: 'Redo', text: '↷ Redo (' + c.redo + ')', onclick: () => { A.redo(T.id, D, p.id + ':' + s.id); draw(); } }),
              el('span', { class: 'a-switch' }, input, el('span')))));
          });
          det.append(ul, el('a', { class: 'a-btn a-btn--primary a-btn--sm', href: editorUrl(p.path), text: 'Edit page visually' }));
          list.append(det);
        });
      }
      search.addEventListener('input', draw);
      draw();
      return [card, search, list];
    },

    media() {
      const u = A.usage(D), p = T.plan;
      const card = el('div', { class: 'a-card' }, el('h2', { text: 'Media library' }),
        el('p', { text: 'Images used: ' + u.images + ' / ' + p.images + ' · Videos: ' + u.videos + ' / ' + p.videos + ' · Storage: ' + A.fmtBytes(u.bytes) + ' / ' + (p.storageMB / 1024).toFixed(p.storageMB % 1024 ? 1 : 0) + ' GB' }),
        el('p', { class: 'a-note', text: 'Upload images from the visual editor: click any photo on a page and the editor shows the exact sizes needed for mobile, tablet and laptop, checks your file and can crop it for you.' }));
      const grid = el('div', { class: 'a-media-grid' });
      (D.library || []).slice().reverse().forEach((m) => {
        const media = m.type === 'video' ? el('video', { src: '../' + m.path, muted: true, preload: 'metadata' }) : el('img', { src: '../' + m.path, alt: '', loading: 'eager' });
        const used = JSON.stringify(D.media || {}).includes(m.path) || JSON.stringify(D.business || {}).includes(m.path);
        grid.append(el('figure', {}, media, el('figcaption', {}, el('span', { text: m.slot || m.path }), el('small', { text: A.fmtBytes(m.bytes || 0) + (used ? ' · in use' : ' · not used') }),
          el('button', { class: 'a-btn a-btn--sm a-btn--danger', type: 'button', disabled: used, text: 'Delete', onclick: async () => {
            if (!confirm('Delete this file from your website storage?')) return;
            try { await A.deleteFile(m.path, 'Delete media ' + m.path); } catch (e) { toast(e.message, 'error'); return; }
            D.library = D.library.filter((x) => x.path !== m.path); A.saveDraft(T.id, D); render('media'); toast('Deleted.', 'ok');
          } }))));
      });
      if (!grid.children.length) grid.append(el('p', { class: 'ed-empty', text: 'No uploads yet.' }));
      return [card, grid];
    },

    publish() {
      const card = el('div', { class: 'a-card' }, el('h2', { text: 'Publish to your live website' }));
      const tokenIn = el('input', { type: 'password', id: 'gh-token', autocomplete: 'off', placeholder: A.token() ? '•••••• connected' : 'github_pat_…' });
      card.append(
        el('p', { text: 'Your changes are saved as a draft in this browser. Publishing sends them to your website on GitHub. The live site updates about one minute later.' }),
        el('div', { class: 'a-field' }, el('label', { for: 'gh-token', text: 'GitHub access token' }), tokenIn,
          el('small', { text: 'Ask your website provider for a token. It is kept only until you close this tab and is sent only to api.github.com. Never share it.' })),
        el('div', { class: 'a-row' },
          el('button', { class: 'a-btn', type: 'button', text: 'Connect', onclick: () => { A.setToken(tokenIn.value); tokenIn.value = ''; render('publish'); toast(A.token() ? 'GitHub connected for this session.' : 'Token removed.'); } }),
          el('button', { class: 'a-btn a-btn--ok', type: 'button', text: 'Publish now', disabled: !A.token(), onclick: async (e) => {
            e.target.disabled = true; e.target.textContent = 'Publishing…';
            try { await A.publish(T.id, D); toast('Published! Your site updates in about a minute.', 'ok'); T.published = A.clone(D); }
            catch (err) { toast(err.message, 'error'); }
            render('publish');
          } })),
        el('p', { class: 'a-field' }, el('small', { text: 'Repository: ' + CFG.github.owner + '/' + CFG.github.repo + ' (' + CFG.github.branch + ')' })));
      const tools = el('div', { class: 'a-card' }, el('h2', { text: 'Backup and restore' }),
        el('p', { text: 'No GitHub token? Download your draft and send it to your website provider to publish for you.' }),
        el('div', { class: 'a-row' },
          el('button', { class: 'a-btn', type: 'button', text: 'Download draft (.json)', onclick: () => {
            const blob = new Blob([JSON.stringify(D, null, 1)], { type: 'application/json' });
            const a = el('a', { href: URL.createObjectURL(blob), download: T.id + '.json' }); document.body.append(a); a.click(); a.remove();
          } }),
          (() => {
            const f = el('input', { type: 'file', accept: 'application/json', id: 'imp', class: 'sr-only' });
            f.addEventListener('change', async () => {
              try {
                const j = JSON.parse(await f.files[0].text());
                if (!j || typeof j !== 'object') throw new Error('bad');
                const c = window.NV.clean(j); // sanitise before accepting
                D = Object.assign(A.getDraft(T.id, {}), { business: c.business, theme: c.theme, content: c.content, links: c.links, media: c.media, hidden: c.hidden, library: Array.isArray(j.library) ? j.library : [] });
                A.saveDraft(T.id, D); toast('Draft imported.', 'ok'); render('overview');
              } catch (e) { toast('This file is not a valid website draft.', 'error'); }
            });
            return el('label', { class: 'a-btn', for: 'imp' }, 'Import draft', f);
          })(),
          el('button', { class: 'a-btn a-btn--danger', type: 'button', text: 'Discard draft', onclick: () => {
            if (!confirm('Discard all unpublished changes in this browser?')) return;
            A.discardDraft(T.id); D = A.getDraft(T.id, T.published); toast('Draft discarded.'); render('overview');
          } })));
      return [card, tools];
    }
  };

  function histRow(section, after) {
    const c = A.counts(T.id, section);
    return el('div', { class: 'a-row a-field' }, el('small', { text: 'Undo/redo (last ' + A.MAX_STEPS + ' changes): ' }),
      el('button', { class: 'a-btn a-btn--sm', type: 'button', disabled: !c.undo, text: '↶ Undo (' + c.undo + ')', onclick: () => { A.undo(T.id, D, section); after(); } }),
      el('button', { class: 'a-btn a-btn--sm', type: 'button', disabled: !c.redo, text: '↷ Redo (' + c.redo + ')', onclick: () => { A.redo(T.id, D, section); after(); } }));
  }

  function render(view) {
    document.querySelectorAll('.a-tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.view === view)));
    const main = $('#a-main');
    main.replaceChildren(...VIEWS[view]());
    main.focus({ preventScroll: true });
    sessionStorage.setItem('nv_admin_view', view);
  }

  async function startApp() {
    const s = A.session();
    T = await A.loadTenant(s.tenant);
    if (!T) { A.logout(); location.reload(); return; }
    D = A.getDraft(T.id, T.published);
    try { PAGES = await (await fetch('../data/pages.json', { cache: 'no-cache' })).json(); } catch (e) { PAGES = []; }
    $('#a-login').hidden = true; $('#a-app').hidden = false;
    $('#a-who').textContent = merged().business.name + ' · ' + T.id;
    document.querySelectorAll('.a-tab').forEach((t) => t.addEventListener('click', () => render(t.dataset.view)));
    $('#a-logout').addEventListener('click', () => { A.logout(); location.reload(); });
    render(sessionStorage.getItem('nv_admin_view') || 'overview');
  }

  window.NV.ready.then(() => {
    const qs = new URLSearchParams(location.search);
    const idIn = $('#l-id');
    idIn.value = window.NV.S.id(qs.get(CFG.tenantParam)) || sessionStorage.getItem('nv_tenant') || '';
    $('#a-login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const msg = $('#l-msg'); msg.textContent = 'Checking…'; msg.className = 'a-msg';
      try {
        await A.login(idIn.value.trim().toLowerCase() || 'demo', $('#l-pw').value);
        $('#l-pw').value = '';
        startApp();
      } catch (err) { msg.textContent = err.message; msg.className = 'a-msg error'; }
    });
    if (A.session()) startApp();
  });
})();
