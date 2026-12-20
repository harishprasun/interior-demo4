/* owner.js – website provider panel: customer list, unique demo URLs, menu builder, password hashes */
(function () {
  'use strict';
  const CFG = window.NV_CONFIG;
  const A = window.NVA;
  const { el, toast } = A;
  const $ = (s) => document.querySelector(s);
  let PAGES = [], ROWS = [];

  function siteBase() {
    return CFG.business.siteUrl && !/YOUR-/.test(CFG.business.siteUrl) ? CFG.business.siteUrl : new URL('../', location.href).href;
  }
  function copy(text) {
    navigator.clipboard.writeText(text).then(() => toast('Copied.', 'ok'), () => toast('Copy failed – select and copy manually.', 'error'));
  }

  async function tenantsCard() {
    const card = el('div', { class: 'a-card' }, el('h2', { text: 'Customers (from data/tenants.xlsx)' }),
      el('p', { text: 'Add one row per customer in the Excel file and upload it to the repository. Each customer gets a unique link below.' }));
    const table = el('table', { class: 'a-table' }, el('thead', {}, el('tr', {}, ...['Website ID', 'Business', 'Status', 'Menu', 'Usage', 'Unique link'].map((h) => el('th', { text: h })))));
    const tb = el('tbody'); table.append(tb);
    for (const r of ROWS) {
      const id = window.NV.S.id(r.tenant_id); if (!id) continue;
      const t = window.NV.fromRow(r);
      const url = siteBase() + '?' + CFG.tenantParam + '=' + id;
      let usage = '–';
      try {
        const j = await window.NV.loadOverride(id);
        const u = A.usage(j); usage = u.images + '/' + t.plan.images + ' img · ' + u.videos + '/' + t.plan.videos + ' vid · ' + A.fmtBytes(u.bytes);
      } catch (e) {}
      tb.append(el('tr', {},
        el('td', { text: id }), el('td', { text: r.business_name || '' }), el('td', { text: t.active ? 'Active' : 'Inactive' }),
        el('td', { text: t.menu ? t.menu.length + ' pages' + (t.menuStrict ? ' (strict)' : '') : 'All pages' }), el('td', { text: usage }),
        el('td', {}, el('code', { class: 'a-url', text: url }), el('div', { class: 'a-row' },
          el('button', { class: 'a-btn a-btn--sm', type: 'button', text: 'Copy link', onclick: () => copy(url) }),
          el('a', { class: 'a-btn a-btn--sm', href: url, target: '_blank', rel: 'noopener', text: 'Open' }),
          el('button', { class: 'a-btn a-btn--sm', type: 'button', text: 'Menu', onclick: () => fillMenu(t.menu) })))));
    }
    if (!tb.children.length) tb.append(el('tr', {}, el('td', { colspan: '6', text: 'No customers found. Check that data/tenants.xlsx exists.' })));
    card.append(el('div', { class: 'a-scroll' }, table), el('a', { class: 'a-btn', href: '../data/tenants.xlsx', download: '', text: 'Download current Excel' }));
    return card;
  }

  let menuChecks = null, menuOut = null;
  function fillMenu(list) {
    const set = new Set(list || []);
    menuChecks.querySelectorAll('input').forEach((i) => { i.checked = !list || set.has(i.value); });
    update(); $('#menu-card').scrollIntoView({ behavior: 'smooth' });
  }
  function update() {
    const ids = Array.from(menuChecks.querySelectorAll('input:checked')).map((i) => i.value);
    menuOut.value = ids.join(',');
    $('#menu-count').textContent = ids.length + ' pages selected';
  }
  function menuCard() {
    const card = el('div', { class: 'a-card', id: 'menu-card' }, el('h2', { text: 'Demo menu builder' }),
      el('p', { text: 'Choose which pages appear in the menus and footer for a demo. Tick a group (for example "Home Interior") to show all its services, or tick single services. Copy the result into the "menu_pages" column of that customer\'s row. Put "yes" in "menu_strict" to also block direct visits to hidden pages.' }));
    menuChecks = el('div', { class: 'a-checks' });
    PAGES.filter((p) => !/^(404)$/.test(p.id)).forEach((p) => {
      const id = 'm-' + p.id;
      const i = el('input', { type: 'checkbox', id, value: p.id, checked: true });
      i.addEventListener('change', update);
      menuChecks.append(el('label', { for: id }, i, p.label + (p.group ? '' : '')));
    });
    menuOut = el('textarea', { id: 'menu-out', readonly: true });
    card.append(el('div', { class: 'a-row' },
      el('button', { class: 'a-btn a-btn--sm', type: 'button', text: 'Select all', onclick: () => fillMenu(null) }),
      el('button', { class: 'a-btn a-btn--sm', type: 'button', text: 'Clear', onclick: () => fillMenu([]) }),
      el('button', { class: 'a-btn a-btn--sm', type: 'button', text: 'Typical 8-page demo', onclick: () => fillMenu(['home', 'about', 'home-interior', 'projects', 'gallery', 'contact', 'privacy-policy', 'terms-and-conditions']) }),
      el('span', { id: 'menu-count' })), menuChecks,
      el('div', { class: 'a-field' }, el('label', { for: 'menu-out', text: 'Paste into Excel column "menu_pages" (leave the cell empty to show every page)' }), menuOut),
      el('button', { class: 'a-btn a-btn--primary a-btn--sm', type: 'button', text: 'Copy', onclick: () => copy(menuOut.value) }));
    setTimeout(update);
    return card;
  }

  function hashCard() {
    const id = el('input', { id: 'h-id', placeholder: 'e.g. sri-interiors' });
    const pw = el('input', { id: 'h-pw', type: 'password', autocomplete: 'new-password' });
    const out = el('input', { id: 'h-out', readonly: true });
    return el('div', { class: 'a-card' }, el('h2', { text: 'Password hash generator' }),
      el('p', { text: 'Create a login for a customer. Paste the hash into the "admin_password_hash" column. Passwords are never stored in the Excel file – only this one-way hash. Use at least 10 characters.' }),
      el('div', { class: 'a-grid2' }, el('div', { class: 'a-field' }, el('label', { for: 'h-id', text: 'Website ID (or "owner" for your own login)' }), id),
        el('div', { class: 'a-field' }, el('label', { for: 'h-pw', text: 'New password' }), pw)),
      el('button', { class: 'a-btn a-btn--primary', type: 'button', text: 'Generate hash', onclick: async () => {
        if (pw.value.length < 10) { toast('Use at least 10 characters.', 'error'); return; }
        const tid = id.value.trim().toLowerCase();
        if (tid !== 'owner' && !window.NV.S.id(tid)) { toast('Website ID: lowercase letters, numbers and hyphens only.', 'error'); return; }
        out.value = await A.pbkdf2(pw.value, tid === 'owner' ? 'nv-owner' : 'nv-tenant:' + tid);
        pw.value = '';
      } }),
      el('div', { class: 'a-field' }, el('label', { for: 'h-out', text: 'Hash' }), out),
      el('button', { class: 'a-btn a-btn--sm', type: 'button', text: 'Copy hash', onclick: () => copy(out.value) }),
      el('p', { class: 'a-field' }, el('small', { text: 'For your own owner login, put the "owner" hash into ownerHash in assets/js/site-config.js.' })));
  }

  async function start() {
    $('#o-login').hidden = true; $('#o-app').hidden = false;
    try { PAGES = await (await fetch('../data/pages.json', { cache: 'no-cache' })).json(); } catch (e) { PAGES = []; }
    try { sessionStorage.removeItem('nv_wb_cache'); ROWS = await window.NV.loadWorkbookRows(); } catch (e) { ROWS = []; }
    $('#o-main').replaceChildren(await tenantsCard(), menuCard(), hashCard());
  }
  window.NV.ready.then(() => {
    $('#o-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const msg = $('#o-msg');
      try {
        const st = JSON.parse(localStorage.getItem('nv_lock_owner') || '{"until":0}');
        if (st.until > Date.now()) throw new Error('Too many attempts. Try again in a few minutes.');
        const h = await A.pbkdf2($('#o-pw').value, 'nv-owner');
        $('#o-pw').value = '';
        if (h !== CFG.ownerHash) {
          const s = JSON.parse(localStorage.getItem('nv_lock_owner') || '{"n":0,"until":0}'); s.n = (s.n || 0) + 1;
          if (s.n >= 5) { s.until = Date.now() + 300000; s.n = 0; }
          localStorage.setItem('nv_lock_owner', JSON.stringify(s));
          throw new Error('Incorrect password.');
        }
        localStorage.removeItem('nv_lock_owner');
        sessionStorage.setItem('nv_owner', String(Date.now() + 7200000));
        start();
      } catch (err) { msg.textContent = err.message; msg.className = 'a-msg error'; }
    });
    if (+(sessionStorage.getItem('nv_owner') || 0) > Date.now()) start();
    $('#o-logout').addEventListener('click', () => { sessionStorage.removeItem('nv_owner'); location.reload(); });
  });
})();
