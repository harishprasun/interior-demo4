/* editor.js – Elementor-style visual editor.
   The page is loaded in a same-origin iframe with ?edit=1. Click any text, photo, link or
   section on the page to edit it in the left panel. Every change is stored per section with
   3-step undo / redo, saved as a draft, and published from the dashboard. */
(function () {
  'use strict';
  const CFG = window.NV_CONFIG;
  const A = window.NVA;
  const { el, toast } = A;
  const $ = (s) => document.querySelector(s);
  let T, D, PAGES = [], page = null, frame, fdoc, FNV, selected = null, section = null;
  const blobs = {};   // slot:variant -> object URL for instant preview of fresh uploads
  const DEVICES = { mobile: [390, 844], tablet: [820, 1180], desktop: [1440, 900] };
  let device = window.innerWidth < 900 ? 'mobile' : 'desktop';

  /* ---------------------------------------------------------------- frame */
  function loadPage(p) {
    page = p; selected = null; section = null;
    const q = new URLSearchParams({ edit: '1' });
    if (T.id !== 'demo') q.set(CFG.tenantParam, T.id);
    frame.src = '../' + p.path + '?' + q.toString();
    $('#ed-page').value = p.id;
    history.replaceState(null, '', '?page=' + encodeURIComponent(p.path));
    drawPanel();
  }
  function fit() {
    const [w, h] = DEVICES[device];
    const stage = $('.ed-stage');
    const avail = stage.clientWidth - 40;
    const scale = Math.min(1, avail / w);
    const wrap = $('.ed-frame-wrap');
    wrap.style.width = w + 'px';
    wrap.style.height = Math.max(h, (stage.clientHeight - 40) / scale) + 'px';
    wrap.style.transform = 'scale(' + scale + ')';
    wrap.style.marginBottom = (-(1 - scale) * parseFloat(wrap.style.height)) + 'px';
    wrap.style.marginRight = (-(1 - scale) * w) + 'px';
    wrap.style.marginLeft = Math.max(0, (avail - w * scale) / 2) + 'px';
    document.querySelectorAll('.ed-dev button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.dev === device)));
  }
  function rerender() {
    if (!FNV) return;
    const data = FNV.clean(FNV.merge(FNV.base, D));
    FNV.render(data);
    Object.entries(blobs).forEach(([k, url]) => {
      const [slot, v] = k.split('|');
      const pic = fdoc.querySelector('[data-m="' + CSS.escape(slot) + '"]'); if (!pic) return;
      if (v === 'm') pic.querySelectorAll('source').forEach((s) => { if (/max-width:\s*6/.test(s.media)) s.srcset = url; });
      if (v === 't') pic.querySelectorAll('source').forEach((s) => { if (/max-width:\s*10/.test(s.media)) s.srcset = url; });
      const img = pic.querySelector('img'); const kind = pic.getAttribute('data-m-kind');
      if ((v === 'd' && kind !== 'card' && kind !== 'land') || (v === 't' && kind === 'land') || (v === 'm' && kind === 'card')) img.src = url;
    });
    if (selected) selected.classList.add('nv-sel');
    $('#ed-status').textContent = 'Draft saved ' + new Date().toLocaleTimeString();
  }
  function onFrameLoad() {
    fdoc = frame.contentDocument; FNV = frame.contentWindow.NV;
    if (!FNV) return;
    FNV.ready.then(() => {
      if (!fdoc.documentElement.classList.contains('nv-editing')) {
        toast('Editing session expired. Please log in again.', 'error'); return;
      }
      rerender();
      fdoc.addEventListener('click', onCanvasClick, true);
      fdoc.addEventListener('submit', (e) => e.preventDefault(), true);
      fdoc.addEventListener('keydown', (e) => { if (e.key === 'Escape') select(null); });
      drawPanel();
    });
  }
  function sectionOf(node) { const s = node && node.closest('[data-s]'); return s ? s.getAttribute('data-s') : null; }
  function secKey(sid) { return page.id + ':' + sid; }
  function onCanvasClick(e) {
    const a = e.target.closest('a,button,summary,label');
    let target = e.target.closest('[data-e],[data-m],[data-l]');
    if (!target) { const host = e.target.closest('figure,.framed,.svc-card,.insta a,.page-hero--img'); if (host) target = host.querySelector('[data-m]'); }
    if (a && !(target && target.isContentEditable)) e.preventDefault();
    if (target) { if (target === selected) return; e.preventDefault(); select(target); return; }
    const s = e.target.closest('[data-s]');
    if (s) { select(null); section = s.getAttribute('data-s'); setTab('element'); drawPanel(); }
  }
  function select(node) {
    if (selected) { selected.classList.remove('nv-sel'); if (selected.isContentEditable) { selected.contentEditable = 'false'; } }
    selected = node;
    if (node) {
      node.classList.add('nv-sel');
      section = sectionOf(node) || section;
      if (node.hasAttribute('data-e')) {
        try { node.contentEditable = 'plaintext-only'; } catch (err) { node.contentEditable = 'true'; }
        if (node.contentEditable !== 'plaintext-only') node.contentEditable = 'true';
        node.focus();
        node.addEventListener('input', () => { const ta = $('#ed-text'); if (ta) ta.value = node.textContent; }, { once: false });
        node.addEventListener('blur', () => commitText(node, node.textContent), { once: true });
      }
    }
    setTab('element'); drawPanel();
  }

  /* ---------------------------------------------------------------- commits */
  function commitText(node, value) {
    const key = node.getAttribute('data-e');
    value = String(value).replace(/\s+\n/g, '\n').trim().slice(0, 2000);
    if (!value) { toast('Text cannot be empty. Hide the section instead if you do not need it.', 'error'); rerender(); return; }
    const orig = node.getAttribute('data-orig');
    const after = value === orig ? undefined : value;
    if (A.commit(T.id, D, secKey(sectionOf(node) || 'misc'), ['content', key], after, 'Text: ' + value.slice(0, 30))) rerender();
    drawHist();
  }
  function commitLink(node, text, href) {
    const key = node.getAttribute('data-l');
    const clean = href ? FNV.S.url(href) : '';
    if (href && !clean) { toast('Links must start with https://, tel: or mailto:', 'error'); return; }
    A.commit(T.id, D, secKey(sectionOf(node) || 'misc'), ['links', key], { href: clean, text: String(text || '').slice(0, 120) }, 'Link');
    rerender(); drawPanel();
  }
  function toggleSection(sid, show) {
    const cur = new Set((D.hidden && D.hidden[page.id]) || []);
    if (show) cur.delete(sid); else cur.add(sid);
    A.commit(T.id, D, secKey(sid), ['hidden', page.id], Array.from(cur), (show ? 'Show ' : 'Hide ') + sid);
    rerender(); drawPanel();
  }

  /* ---------------------------------------------------------------- panel */
  function setTab(t) { document.querySelectorAll('.ed-panel .a-tab').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === t))); }
  function curTab() { const b = document.querySelector('.ed-panel .a-tab[aria-selected="true"]'); return b ? b.dataset.tab : 'element'; }
  let hU = null, hR = null, hInfo = null;
  function drawHist() {
    const box = $('#ed-hist'); if (!box) return;
    if (!hU) {
      hInfo = el('span', { class: 'ed-status' });
      hU = el('button', { class: 'a-btn a-btn--sm', type: 'button', title: 'Undo in this section', onclick: () => { if (!section) return; A.undo(T.id, D, secKey(section)); rerender(); drawPanel(); } });
      hR = el('button', { class: 'a-btn a-btn--sm', type: 'button', title: 'Redo in this section', onclick: () => { if (!section) return; A.redo(T.id, D, secKey(section)); rerender(); drawPanel(); } });
      box.append(hInfo, hU, hR);
    }
    const c = section && page ? A.counts(T.id, secKey(section)) : { undo: 0, redo: 0 };
    hInfo.textContent = section ? 'Section:' : 'Select a section';
    hU.textContent = '↶ ' + c.undo; hU.disabled = !c.undo;
    hR.textContent = '↷ ' + c.redo; hR.disabled = !c.redo;
  }
  function drawPanel() {
    drawHist();
    const pane = $('#ed-pane');
    if (!pane || !T) return;
    pane.replaceChildren(...(curTab() === 'sections' ? sectionsPane() : elementPane()));
  }
  function sectionHeader() {
    if (!section || !fdoc) return [];
    const s = fdoc.querySelector('[data-s="' + CSS.escape(section) + '"]');
    const label = s ? (s.getAttribute('data-label') || section) : section;
    const hidden = ((D.hidden || {})[page.id] || []).includes(section);
    const c = A.counts(T.id, secKey(section));
    return [el('div', { class: 'a-card' }, el('h3', { text: 'Section: ' + label }),
      el('div', { class: 'a-row' },
        el('button', { class: 'a-btn a-btn--sm', type: 'button', text: hidden ? 'Show section' : 'Hide section', onclick: () => toggleSection(section, hidden) }),
        el('button', { class: 'a-btn a-btn--sm', type: 'button', disabled: !c.undo, text: '↶ Undo (' + c.undo + ')', onclick: () => { A.undo(T.id, D, secKey(section)); rerender(); drawPanel(); } }),
        el('button', { class: 'a-btn a-btn--sm', type: 'button', disabled: !c.redo, text: '↷ Redo (' + c.redo + ')', onclick: () => { A.redo(T.id, D, secKey(section)); rerender(); drawPanel(); } })),
      el('small', { text: 'Undo and redo keep the last ' + A.MAX_STEPS + ' changes of this section.' }))];
  }
  function elementPane() {
    const out = sectionHeader();
    if (section === 'showreel' || section === 'hero') out.push(videoPane());
    if (!selected && section && fdoc) {
      const sec = fdoc.querySelector('[data-s="' + CSS.escape(section) + '"]');
      const pics = sec ? Array.from(sec.querySelectorAll('[data-m]')) : [];
      if (pics.length) {
        const box = el('div', { class: 'a-card' }, el('h3', { text: 'Photos in this section' }));
        const row = el('div', { class: 'a-row' });
        pics.slice(0, 24).forEach((pc, i) => {
          const im = pc.querySelector('img');
          row.append(el('button', { class: 'a-btn a-btn--sm', type: 'button', title: im ? im.alt : '', onclick: () => select(pc) },
            el('img', { class: 'a-thumb', src: im ? (im.currentSrc || im.src) : '', alt: '' }), 'Photo ' + (i + 1)));
        });
        box.append(row); out.push(box);
      }
    }
    if (!selected) {
      out.push(el('p', { class: 'ed-empty', text: 'Click any text, photo, button or link on the page to edit it. Click empty space in a section to show or hide that section.' }));
      return out;
    }
    if (selected.hasAttribute('data-e')) {
      const ta = el('textarea', { id: 'ed-text', maxlength: '2000' }); ta.value = selected.textContent;
      ta.addEventListener('input', () => { selected.textContent = ta.value; });
      ta.addEventListener('change', () => commitText(selected, ta.value));
      out.push(el('div', { class: 'a-card' }, el('h3', { text: 'Text' }), el('div', { class: 'a-field' }, el('label', { for: 'ed-text', text: 'Content' }), ta),
        el('small', { text: 'You can also type directly on the page. Changes save when you click elsewhere.' }),
        el('div', { class: 'a-row' }, el('button', { class: 'a-btn a-btn--sm', type: 'button', text: 'Restore original text', onclick: () => {
          A.commit(T.id, D, secKey(section || 'misc'), ['content', selected.getAttribute('data-e')], undefined, 'Restore text'); rerender(); drawPanel();
        } }))));
    }
    const link = selected.closest('[data-l]');
    if (link) {
      const cur = (D.links || {})[link.getAttribute('data-l')] || {};
      const t = el('input', { id: 'ed-lt', value: cur.text || (link.querySelector('[data-lt]') || link).textContent.trim() });
      const h = el('input', { id: 'ed-lh', type: 'url', value: cur.href || '', placeholder: 'https://… (leave empty for default)' });
      out.push(el('div', { class: 'a-card' }, el('h3', { text: 'Button / link' }),
        el('div', { class: 'a-field' }, el('label', { for: 'ed-lt', text: 'Button text' }), t),
        el('div', { class: 'a-field' }, el('label', { for: 'ed-lh', text: 'Link address' }), h),
        el('button', { class: 'a-btn a-btn--primary a-btn--sm', type: 'button', text: 'Apply', onclick: () => commitLink(link, t.value, h.value) })));
    }
    const pic = selected.closest('[data-m]');
    if (pic) out.push(mediaPane(pic));
    return out;
  }

  /* ---------------------------------------------------------------- media */
  function mediaPane(pic) {
    const slot = pic.getAttribute('data-m'), kind = pic.getAttribute('data-m-kind') || 'wide';
    const need = A.KINDS[kind];
    const cur = (D.media || {})[slot] || {};
    const img = pic.querySelector('img');
    const card = el('div', { class: 'a-card' }, el('h3', { text: 'Photo' }),
      el('p', { class: 'a-field' }, el('small', { text: 'Each photo has its own size for each screen so it never looks stretched or badly cropped. Upload one file per screen size below.' })));
    Object.entries(need).forEach(([v, [w, h, label]]) => {
      const box = el('div', { class: 'ed-slot' });
      const src = blobs[slot + '|' + v] || (cur[v] ? '../' + cur[v] : srcFor(pic, v));
      const input = el('input', { type: 'file', accept: A.IMG_TYPES.join(','), id: 'up-' + v, class: 'sr-only' });
      input.addEventListener('change', () => handleImage(input.files[0], slot, kind, v, box));
      box.append(el('header', {}, el('strong', { text: label }), el('span', { text: w + '×' + h + ' px' })),
        el('div', { class: 'a-row' }, el('img', { class: 'a-thumb', src, alt: '' }), el('label', { class: 'a-btn a-btn--sm', for: 'up-' + v }, 'Upload new', input)));
      card.append(box);
    });
    const alt = el('input', { id: 'ed-alt', value: cur.alt || (img ? img.alt : ''), maxlength: '200' });
    card.append(el('div', { class: 'a-field' }, el('label', { for: 'ed-alt', text: 'Description for search engines and screen readers' }), alt),
      el('button', { class: 'a-btn a-btn--sm', type: 'button', text: 'Save description', onclick: () => {
        const next = Object.assign({}, cur, { alt: alt.value.trim() });
        A.commit(T.id, D, secKey(section || 'misc'), ['media', slot], next, 'Photo description'); rerender();
      } }),
      el('button', { class: 'a-btn a-btn--sm', type: 'button', text: 'Restore original photo', onclick: () => {
        Object.keys(blobs).forEach((k) => { if (k.startsWith(slot + '|')) delete blobs[k]; });
        A.commit(T.id, D, secKey(section || 'misc'), ['media', slot], undefined, 'Restore photo'); rerender(); drawPanel();
      } }));
    return card;
  }
  function srcFor(pic, v) {
    const s = Array.from(pic.querySelectorAll('source'));
    if (v === 'm') { const x = s.find((x) => /max-width:\s*6/.test(x.media)); if (x) return x.srcset; }
    if (v === 't') { const x = s.find((x) => /max-width:\s*10/.test(x.media)); if (x) return x.srcset; }
    return pic.querySelector('img').src;
  }
  async function handleImage(file, slot, kind, v, box) {
    box.querySelectorAll('.a-msg,.ed-crop').forEach((n) => n.remove());
    const say = (level, text) => box.append(el('div', { class: 'a-msg ' + level, text }));
    if (!file) return;
    if (!A.IMG_TYPES.includes(file.type)) { say('error', 'Please upload a JPG, PNG or WebP image.'); return; }
    if (file.size > A.MAX_IMG) { say('error', 'This file is ' + A.fmtBytes(file.size) + '. The limit is 5 MB. Compress it for free at squoosh.app and upload again.'); return; }
    const [nw, nh] = A.KINDS[kind][v];
    let info;
    try { info = await A.readImage(file); } catch (e) { say('error', e.message); return; }
    const res = A.checkSize(info.w, info.h, A.KINDS[kind][v], false);
    say(res.level, res.message);
    if (res.fix) say('warn', 'How to fix: ' + res.fix);
    const crop = el('div', { class: 'ed-crop' });
    const canvas = el('canvas', { width: String(Math.round(nw / 4)), height: String(Math.round(nh / 4)), 'aria-label': 'Crop preview' });
    const fx = el('input', { type: 'range', min: '0', max: '100', value: '50', 'aria-label': 'Horizontal position' });
    const fy = el('input', { type: 'range', min: '0', max: '100', value: '50', 'aria-label': 'Vertical position' });
    const draw = () => {
      const ctx = canvas.getContext('2d'); const sw = info.w, sh = info.h; const sc = Math.max(canvas.width / sw, canvas.height / sh);
      const cw = canvas.width / sc, ch = canvas.height / sc;
      ctx.drawImage(info.img, (sw - cw) * fx.value / 100, (sh - ch) * fy.value / 100, cw, ch, 0, 0, canvas.width, canvas.height);
    };
    fx.addEventListener('input', draw); fy.addEventListener('input', draw); draw();
    const go = el('button', { class: 'a-btn a-btn--primary a-btn--sm', type: 'button', text: res.ok ? 'Optimise & upload' : 'Crop & resize for me, then upload' });
    go.addEventListener('click', async () => {
      go.disabled = true; go.textContent = 'Uploading…';
      try {
        const blob = await A.cropResize(info.img, nw, nh, fx.value / 100, fy.value / 100);
        const path = await A.uploadMedia(T.id, D, T.plan, blob, 'image', slot + ' (' + v + ')');
        blobs[slot + '|' + v] = URL.createObjectURL(blob);
        const next = Object.assign({}, (D.media || {})[slot] || {}, { [v]: path });
        A.commit(T.id, D, secKey(section || 'misc'), ['media', slot], next, 'Photo ' + v);
        rerender(); drawPanel();
        toast('Uploaded. It appears on the live site after you publish.', 'ok');
      } catch (e) { go.disabled = false; go.textContent = 'Try again'; say('error', e.message); }
    });
    crop.append(el('small', { text: 'Preview of the final ' + nw + '×' + nh + ' crop. Move the sliders to choose what stays in view.' }), canvas,
      el('label', {}, 'Left ↔ right ', fx), el('label', {}, 'Top ↕ bottom ', fy), go);
    box.append(crop);
  }
  function videoPane() {
    const b = FNV ? FNV.clean(FNV.merge(FNV.base, D)).business : {};
    const card = el('div', { class: 'a-card' });
    if (section === 'showreel') {
      const url = el('input', { id: 'ed-reel', type: 'url', value: b.showreelUrl || '', placeholder: 'https://www.youtube.com/watch?v=…' });
      card.append(el('h3', { text: 'Showreel video' }), el('div', { class: 'a-field' }, el('label', { for: 'ed-reel', text: 'YouTube or Vimeo link (recommended)' }), url),
        el('button', { class: 'a-btn a-btn--sm a-btn--primary', type: 'button', text: 'Save link', onclick: () => {
          if (url.value && !FNV.S.video(url.value)) { toast('Please paste a YouTube or Vimeo link.', 'error'); return; }
          A.commit(T.id, D, secKey('showreel'), ['business', 'showreelUrl'], url.value.trim(), 'Showreel'); toast('Saved. Preview to see it.', 'ok');
        } }), videoUpload('videoD', 'showreelUrl', 'Or upload a video file (16:9, MP4, max 25 MB)'));
    } else {
      card.append(el('h3', { text: 'Hero background video (optional)' }),
        el('p', { class: 'a-field' }, el('small', { text: 'A silent 6–10 second loop. Upload a landscape version for laptops and a portrait version for phones. Without videos, the photo slideshow is shown.' })),
        videoUpload('videoD', 'heroVideoD', 'Laptop / desktop video (1920×1080)'), videoUpload('videoM', 'heroVideoM', 'Mobile video (1080×1920)'),
        el('button', { class: 'a-btn a-btn--sm', type: 'button', text: 'Remove hero videos', onclick: () => {
          const next = Object.assign({}, D.business || {}); delete next.heroVideoD; delete next.heroVideoM;
          A.commit(T.id, D, secKey('hero'), ['business'], next, 'Remove hero video'); rerender();
        } }));
    }
    return card;
  }
  function videoUpload(kind, field, label) {
    const id = 'vu-' + field;
    const box = el('div', { class: 'ed-slot' });
    const input = el('input', { type: 'file', accept: A.VID_TYPES.join(','), id, class: 'sr-only' });
    input.addEventListener('change', async () => {
      box.querySelectorAll('.a-msg').forEach((n) => n.remove());
      const say = (l, t) => box.append(el('div', { class: 'a-msg ' + l, text: t }));
      const f = input.files[0]; if (!f) return;
      if (!A.VID_TYPES.includes(f.type)) { say('error', 'Please upload an MP4 or WebM video.'); return; }
      if (f.size > A.MAX_VID) { say('error', 'This video is ' + A.fmtBytes(f.size) + '. The limit is 25 MB. Shorten or compress it (HandBrake, preset "Web"), or use a YouTube link.'); return; }
      let info; try { info = await A.readVideo(f); } catch (e) { say('error', e.message); return; }
      const need = Object.values(A.KINDS[kind])[0];
      const res = A.checkSize(info.w, info.h, need, true);
      say(res.level, res.message); if (res.fix) say('warn', 'How to fix: ' + res.fix);
      if (!res.ok) return;
      try {
        say('ok', 'Uploading…');
        const path = await A.uploadMedia(T.id, D, T.plan, f, 'video', field);
        A.commit(T.id, D, secKey(section), ['business', field], path, 'Video');
        say('ok', 'Uploaded. Publish to make it live.');
      } catch (e) { say('error', e.message); }
    });
    box.append(el('header', {}, el('strong', { text: label })), el('label', { class: 'a-btn a-btn--sm', for: id }, 'Choose video', input));
    return box;
  }

  function sectionsPane() {
    if (!fdoc) return [el('p', { class: 'ed-empty', text: 'Loading page…' })];
    const hidden = new Set((D.hidden || {})[page.id] || []);
    const list = el('div');
    fdoc.querySelectorAll('[data-s]').forEach((s) => {
      const sid = s.getAttribute('data-s'), c = A.counts(T.id, secKey(sid));
      const sw = el('input', { type: 'checkbox', checked: !hidden.has(sid), 'aria-label': 'Show ' + (s.getAttribute('data-label') || sid) });
      sw.addEventListener('change', () => toggleSection(sid, sw.checked));
      list.append(el('div', { class: 'ed-sec' },
        el('span', { class: 'name', role: 'button', tabindex: '0', onclick: () => { s.scrollIntoView({ behavior: 'smooth' }); section = sid; select(null); } },
          s.getAttribute('data-label') || sid, el('small', { text: hidden.has(sid) ? 'Hidden from visitors' : 'Visible' })),
        el('div', { class: 'ed-hist' },
          el('button', { class: 'a-btn', type: 'button', disabled: !c.undo, 'aria-label': 'Undo', text: '↶' + c.undo, onclick: () => { A.undo(T.id, D, secKey(sid)); rerender(); drawPanel(); } }),
          el('button', { class: 'a-btn', type: 'button', disabled: !c.redo, 'aria-label': 'Redo', text: '↷' + c.redo, onclick: () => { A.redo(T.id, D, secKey(sid)); rerender(); drawPanel(); } })),
        el('span', { class: 'a-switch' }, sw, el('span'))));
    });
    return [el('h3', { text: 'Sections on this page' }), list];
  }

  /* ---------------------------------------------------------------- boot */
  window.NV.ready.then(async () => {
    const s = A.session();
    if (!s) { location.href = 'index.html'; return; }
    T = await A.loadTenant(s.tenant);
    D = A.getDraft(T.id, T.published);
    try { PAGES = await (await fetch('../data/pages.json', { cache: 'no-cache' })).json(); } catch (e) { PAGES = []; }
    const sel = $('#ed-page');
    PAGES.forEach((p) => sel.append(el('option', { value: p.id, text: p.label })));
    sel.addEventListener('change', () => loadPage(PAGES.find((p) => p.id === sel.value)));
    document.querySelectorAll('.ed-dev button').forEach((b) => b.addEventListener('click', () => { device = b.dataset.dev; fit(); }));
    document.querySelectorAll('.ed-panel .a-tab').forEach((b) => b.addEventListener('click', () => { setTab(b.dataset.tab); drawPanel(); }));
    $('#ed-preview').addEventListener('click', () => window.open('../' + page.path + '?preview=1' + (T.id === 'demo' ? '' : '&' + CFG.tenantParam + '=' + T.id), '_blank', 'noopener'));
    frame = $('#ed-frame');
    frame.addEventListener('load', onFrameLoad);
    window.addEventListener('resize', fit);
    const want = new URLSearchParams(location.search).get('page') || '';
    loadPage(PAGES.find((p) => p.path === want) || PAGES[0] || { id: 'home', path: '', label: 'Home' });
    fit();
  });
})();
