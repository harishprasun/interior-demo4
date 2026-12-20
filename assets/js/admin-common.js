/* admin-common.js – shared helpers for the admin dashboard, visual editor and owner panel.
   SECURITY MODEL (GitHub-only hosting):
   - Login is checked in the browser (PBKDF2 hash from Excel). It keeps casual visitors out of
     the editor, but it is NOT a server-side lock. Anyone could edit a draft in their own browser.
   - Nothing reaches the live site without a GitHub token with write access to the repository.
     That token is the real security boundary. It is kept in sessionStorage only. */
(function () {
  'use strict';
  const CFG = window.NV_CONFIG;
  const LS = window.localStorage, SS = window.sessionStorage;
  const enc = new TextEncoder();

  async function pbkdf2(password, salt) {
    const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 150000 }, key, 256);
    return Array.from(new Uint8Array(bits)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  function safeEqual(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
    let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return r === 0;
  }

  /* ---------- login throttling (deterrent) */
  function lockState(scope) {
    try { return JSON.parse(LS.getItem('nv_lock_' + scope) || '{"n":0,"until":0}'); } catch (e) { return { n: 0, until: 0 }; }
  }
  function noteFail(scope) {
    const s = lockState(scope); s.n += 1;
    if (s.n >= 5) { s.until = Date.now() + 5 * 60 * 1000; s.n = 0; }
    LS.setItem('nv_lock_' + scope, JSON.stringify(s));
  }
  function clearFail(scope) { LS.removeItem('nv_lock_' + scope); }

  /* ---------- tenant loading for admin (ignores the page's own tenant) */
  async function loadTenant(id) {
    const NV = window.NV;
    const rows = await NV.loadWorkbookRows();
    const row = id === 'demo' ? null : rows.find((r) => NV.S.id(r.tenant_id) === id);
    if (id !== 'demo' && !row) return null;
    const excel = row ? NV.fromRow(row) : {};
    const published = id === 'demo' ? {} : await NV.loadOverride(id);
    const defaults = { id, business: CFG.business, theme: CFG.theme, plan: CFG.plan, menu: null };
    const baseExcel = NV.merge(defaults, excel);
    return { id, row, excel, published, baseExcel, hash: id === 'demo' ? CFG.ownerHash : (excel.adminHash || ''), plan: Object.assign({}, CFG.plan, excel.plan || {}) };
  }

  async function login(id, password) {
    const NV = window.NV;
    id = NV.S.id(id) || (id === 'demo' ? 'demo' : '');
    if (!id) throw new Error('Please enter a valid website ID.');
    const lk = lockState(id);
    if (lk.until > Date.now()) throw new Error('Too many attempts. Try again in a few minutes.');
    const t = await loadTenant(id);
    if (!t || !t.hash) { noteFail(id); throw new Error('Website ID or password is incorrect.'); }
    const h = await pbkdf2(password, id === 'demo' ? 'nv-owner' : 'nv-tenant:' + id);
    if (!safeEqual(h, t.hash)) { noteFail(id); throw new Error('Website ID or password is incorrect.'); }
    clearFail(id);
    SS.setItem('nv_session', JSON.stringify({ tenant: id, exp: Date.now() + 2 * 3600 * 1000 }));
    SS.setItem('nv_tenant', id === 'demo' ? '' : id);
    LS.setItem('nv_preview', JSON.stringify({ tenant: id, exp: Date.now() + 2 * 3600 * 1000 })); // lets "Preview draft" open in a new tab
    return t;
  }
  function session() { return window.NV.adminSession(); }
  function logout() { SS.removeItem('nv_session'); SS.removeItem('nv_gh_token'); LS.removeItem('nv_preview'); }

  /* ---------- draft + per-section history */
  const clone = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
  function draftKey(id) { return 'nv_draft_' + id; }
  function getDraft(id, published) {
    try {
      const d = JSON.parse(LS.getItem(draftKey(id)) || 'null');
      if (d) return d;
    } catch (e) {}
    const d = clone(published || {});
    ['business', 'theme', 'content', 'links', 'media', 'hidden'].forEach((k) => { if (!d[k] || typeof d[k] !== 'object') d[k] = {}; });
    if (!Array.isArray(d.library)) d.library = [];
    return d;
  }
  function saveDraft(id, d) {
    d.savedAt = new Date().toISOString();
    LS.setItem(draftKey(id), JSON.stringify(d));
    document.dispatchEvent(new CustomEvent('nv:draft', { detail: d }));
  }
  function discardDraft(id) { LS.removeItem(draftKey(id)); LS.removeItem('nv_hist_' + id); }
  function getPath(o, path) { return path.reduce((a, k) => (a == null ? undefined : a[k]), o); }
  function setPath(o, path, v) {
    let a = o;
    for (let i = 0; i < path.length - 1; i++) { if (a[path[i]] == null || typeof a[path[i]] !== 'object') a[path[i]] = {}; a = a[path[i]]; }
    const last = path[path.length - 1];
    if (v === undefined) delete a[last]; else a[last] = clone(v);
  }
  function hist(id) { try { return JSON.parse(LS.getItem('nv_hist_' + id) || '{}'); } catch (e) { return {}; } }
  function saveHist(id, h) { LS.setItem('nv_hist_' + id, JSON.stringify(h)); }
  const MAX_STEPS = 3;
  function commit(id, d, section, path, after, label) {
    const before = clone(getPath(d, path));
    if (JSON.stringify(before) === JSON.stringify(after)) return false;
    setPath(d, path, after);
    const h = hist(id); const s = h[section] || (h[section] = { past: [], future: [] });
    s.past.push({ path, before, after, label: label || path.join('.'), at: Date.now() });
    while (s.past.length > MAX_STEPS) s.past.shift();
    s.future = [];
    saveHist(id, h); saveDraft(id, d);
    return true;
  }
  function undo(id, d, section) {
    const h = hist(id); const s = h[section]; if (!s || !s.past.length) return null;
    const p = s.past.pop(); setPath(d, p.path, p.before); s.future.push(p);
    while (s.future.length > MAX_STEPS) s.future.shift();
    saveHist(id, h); saveDraft(id, d); return p;
  }
  function redo(id, d, section) {
    const h = hist(id); const s = h[section]; if (!s || !s.future.length) return null;
    const p = s.future.pop(); setPath(d, p.path, p.after); s.past.push(p);
    while (s.past.length > MAX_STEPS) s.past.shift();
    saveHist(id, h); saveDraft(id, d); return p;
  }
  function counts(id, section) { const s = hist(id)[section]; return { undo: s ? s.past.length : 0, redo: s ? s.future.length : 0 }; }

  /* ---------- GitHub publishing */
  function token() { return SS.getItem('nv_gh_token') || ''; }
  function setToken(t) { t = String(t || '').trim(); if (t) SS.setItem('nv_gh_token', t); else SS.removeItem('nv_gh_token'); }
  function ghUrl(path) {
    const g = CFG.github;
    return 'https://api.github.com/repos/' + encodeURIComponent(g.owner) + '/' + encodeURIComponent(g.repo) + '/contents/' + path.split('/').map(encodeURIComponent).join('/');
  }
  async function gh(path, opts = {}) {
    if (!token()) throw new Error('Connect GitHub first (Publish tab).');
    const res = await fetch(ghUrl(path) + (opts.method ? '' : '?ref=' + encodeURIComponent(CFG.github.branch)), {
      method: opts.method || 'GET',
      headers: { Authorization: 'Bearer ' + token(), Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' },
      body: opts.body ? JSON.stringify(opts.body) : undefined
    });
    if (res.status === 404 && !opts.method) return null;
    if (!res.ok) {
      let msg = res.status + ' ' + res.statusText;
      try { const j = await res.json(); if (j.message) msg = j.message; } catch (e) {}
      throw new Error('GitHub: ' + msg);
    }
    return res.json();
  }
  function b64FromText(s) { const b = enc.encode(s); let bin = ''; b.forEach((x) => { bin += String.fromCharCode(x); }); return btoa(bin); }
  function b64FromBlob(blob) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(',')[1]);
      r.onerror = reject; r.readAsDataURL(blob);
    });
  }
  async function putFile(path, base64, message) {
    const existing = await gh(path);
    const body = { message, content: base64, branch: CFG.github.branch };
    if (existing && existing.sha) body.sha = existing.sha;
    return gh(path, { method: 'PUT', body });
  }
  async function deleteFile(path, message) {
    const existing = await gh(path);
    if (!existing) return null;
    return gh(path, { method: 'DELETE', body: { message, sha: existing.sha, branch: CFG.github.branch } });
  }
  async function publish(id, d) {
    if (id === 'demo') throw new Error('The default demo is edited in assets/js/site-config.js. Log in with a customer website ID to publish.');
    const out = clone(d);
    out.publishedAt = new Date().toISOString();
    delete out.savedAt;
    await putFile(CFG.tenantOverridesDir + id + '.json', b64FromText(JSON.stringify(out, null, 1)), 'Publish website changes for ' + id);
    // keep the list of published customers up to date (avoids 404 requests on the live site)
    const idxPath = CFG.tenantOverridesDir + 'index.json';
    const idx = await gh(idxPath);
    let list = [];
    if (idx && idx.content) { try { list = JSON.parse(decodeURIComponent(escape(atob(idx.content.replace(/\n/g, ''))))).published || []; } catch (e) { list = []; } }
    if (!list.includes(id)) { list.push(id); await putFile(idxPath, b64FromText(JSON.stringify({ published: list }, null, 1)), 'Register published customer ' + id); }
    d.publishedAt = out.publishedAt;
    saveDraft(id, d);
    try { sessionStorage.removeItem('nv_wb_cache'); } catch (e) {}
    return out.publishedAt;
  }

  /* ---------- media rules: required sizes per slot kind */
  const KINDS = {
    hero: { d: [1920, 1080, 'laptop / desktop (16:9)'], t: [1536, 1152, 'tablet (4:3)'], m: [900, 1350, 'mobile (2:3 portrait)'] },
    wide: { d: [1600, 900, 'laptop / desktop (16:9)'], t: [1200, 900, 'tablet (4:3)'], m: [800, 1000, 'mobile (4:5 portrait)'] },
    land: { t: [1200, 900, 'tablet and laptop (4:3)'], m: [800, 1000, 'mobile (4:5 portrait)'] },
    card: { m: [800, 1000, 'all screens (4:5 portrait)'] },
    videoD: { d: [1920, 1080, 'laptop / desktop video (16:9)'] },
    videoM: { m: [1080, 1920, 'mobile video (9:16 portrait)'] }
  };
  const IMG_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
  const VID_TYPES = ['video/mp4', 'video/webm'];
  const MAX_IMG = 5 * 1024 * 1024, MAX_VID = 25 * 1024 * 1024;
  function ratioLabel(w, h) {
    const g = (a, b) => (b ? g(b, a % b) : a); const d = g(w, h);
    return (w / d) + ':' + (h / d);
  }
  function readImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file); const img = new Image();
      img.onload = () => resolve({ img, url, w: img.naturalWidth, h: img.naturalHeight });
      img.onerror = () => reject(new Error('This file could not be read as an image.'));
      img.src = url;
    });
  }
  function readVideo(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file); const v = document.createElement('video');
      v.preload = 'metadata'; v.muted = true;
      v.onloadedmetadata = () => resolve({ url, w: v.videoWidth, h: v.videoHeight, duration: v.duration });
      v.onerror = () => reject(new Error('This file could not be read as a video.'));
      v.src = url;
    });
  }
  /** Returns {ok, level:'ok'|'warn'|'error', message, fix} */
  function checkSize(w, h, need, isVideo) {
    const [nw, nh, label] = need;
    const want = nw / nh, have = w / h;
    const diff = Math.abs(have - want) / want;
    const fix = isVideo
      ? 'Re-export the video at ' + nw + '×' + nh + ' px. Free options: CapCut or Clipchamp (choose "' + ratioLabel(nw, nh) + '" canvas), or HandBrake (Dimensions → set width ' + nw + ' and height ' + nh + ', crop to fill). Or upload it to YouTube and paste the link instead.'
      : 'Use "Crop & resize for me" below, or resize it yourself for free: open squoosh.app or photopea.com, crop to ' + ratioLabel(nw, nh) + ' and resize to ' + nw + '×' + nh + ' px, then upload again. In Canva: Resize → Custom size ' + nw + '×' + nh + '.';
    if (diff > 0.02) {
      return { ok: false, level: 'error', message: 'This ' + (isVideo ? 'video' : 'image') + ' is ' + w + '×' + h + ' px (' + ratioLabel(w, h) + '). This spot needs ' + nw + '×' + nh + ' px (' + ratioLabel(nw, nh) + ') for ' + label + '. It would be cropped or stretched.', fix };
    }
    if (w < nw * 0.9 || h < nh * 0.9) {
      return { ok: true, level: 'warn', message: 'The shape is right, but at ' + w + '×' + h + ' px it is smaller than the recommended ' + nw + '×' + nh + ' px and may look blurry on large screens.', fix };
    }
    return { ok: true, level: 'ok', message: 'Perfect fit: ' + w + '×' + h + ' px (' + ratioLabel(w, h) + ').' };
  }
  /** Centre-weighted crop + resize to exact size, returns WebP Blob */
  function cropResize(img, nw, nh, fx = 0.5, fy = 0.5, quality = 0.82) {
    const sw = img.naturalWidth, sh = img.naturalHeight;
    const scale = Math.max(nw / sw, nh / sh);
    const cw = nw / scale, ch = nh / scale;
    const sx = Math.max(0, Math.min(sw - cw, (sw - cw) * fx)), sy = Math.max(0, Math.min(sh - ch, (sh - ch) * fy));
    const c = document.createElement('canvas'); c.width = nw; c.height = nh;
    const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, cw, ch, 0, 0, nw, nh);
    return new Promise((r) => c.toBlob(r, 'image/webp', quality));
  }
  function usage(d) {
    const lib = Array.isArray(d.library) ? d.library : [];
    return {
      images: lib.filter((x) => x.type === 'image').length,
      videos: lib.filter((x) => x.type === 'video').length,
      bytes: lib.reduce((a, x) => a + (x.bytes || 0), 0)
    };
  }
  function quotaCheck(d, plan, type, bytes) {
    const u = usage(d);
    if (type === 'image' && u.images + 1 > plan.images) return 'Your plan includes ' + plan.images + ' images and all are used. Additional images are billed extra – please contact your website provider to upgrade, or delete unused images in the Media library.';
    if (type === 'video' && u.videos + 1 > plan.videos) return 'Your plan includes ' + plan.videos + ' videos and all are used. Additional videos are billed extra – please contact your website provider.';
    if (u.bytes + bytes > plan.storageMB * 1024 * 1024) return 'This upload would exceed your ' + (plan.storageMB >= 1024 ? (plan.storageMB / 1024) + ' GB' : plan.storageMB + ' MB') + ' storage. Extra storage is billed separately – please contact your website provider.';
    return '';
  }
  async function uploadMedia(id, d, plan, blob, type, slotLabel) {
    const msg = quotaCheck(d, plan, type, blob.size);
    if (msg) throw new Error(msg);
    const ext = type === 'video' ? (blob.type === 'video/webm' ? 'webm' : 'mp4') : 'webp';
    const name = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7) + '.' + ext;
    const path = 'assets/uploads/' + id + '/' + name;
    await putFile(path, await b64FromBlob(blob), 'Upload ' + type + ' for ' + id + ' (' + slotLabel + ')');
    d.library = d.library || [];
    d.library.push({ path, type, bytes: blob.size, slot: slotLabel, at: new Date().toISOString() });
    saveDraft(id, d);
    return path;
  }
  function fmtBytes(n) { return n >= 1073741824 ? (n / 1073741824).toFixed(1) + ' GB' : n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.round(n / 1024) + ' KB'; }

  function el(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (v === false || v == null) return;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    });
    kids.flat().forEach((k) => { if (k != null) e.append(k.nodeType ? k : document.createTextNode(String(k))); });
    return e;
  }
  function toast(msg, kind) {
    let box = document.querySelector('.a-toasts');
    if (!box) { box = el('div', { class: 'a-toasts', role: 'status', 'aria-live': 'polite' }); document.body.append(box); }
    const t = el('div', { class: 'a-toast ' + (kind || ''), text: msg });
    box.append(t); setTimeout(() => t.remove(), 5200);
  }

  window.NVA = Object.freeze({
    pbkdf2, login, logout, session, loadTenant, getDraft, saveDraft, discardDraft, commit, undo, redo, counts, hist,
    token, setToken, publish, putFile, deleteFile, KINDS, IMG_TYPES, VID_TYPES, MAX_IMG, MAX_VID, readImage, readVideo, checkSize, cropResize,
    usage, quotaCheck, uploadMedia, fmtBytes, el, toast, clone, getPath, MAX_STEPS
  });
})();
