/* main.js – animations, hero/showreel, enquiry form, media protection */
(function () {
  'use strict';
  const CFG = window.NV_CONFIG;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;

  /* ---------- deterrents against copying (cannot be absolute on the web) */
  if (CFG.blockShortcuts) {
    const editing = () => root.classList.contains('nv-editing');
    document.addEventListener('contextmenu', (e) => { if (!editing() && !e.target.closest('input,textarea')) e.preventDefault(); });
    document.addEventListener('dragstart', (e) => { if (e.target.closest('img,picture,video,a')) e.preventDefault(); });
    document.addEventListener('keydown', (e) => {
      const k = (e.key || '').toLowerCase(), mod = e.ctrlKey || e.metaKey;
      if ((mod && ['s', 'u', 'p'].includes(k)) || k === 'f12' || (mod && e.shiftKey && ['i', 'j', 'c'].includes(k))) {
        if (!editing()) e.preventDefault();
      }
    });
    document.addEventListener('copy', (e) => {
      const sel = String(window.getSelection() || '');
      if (sel.length > 200 && !e.target.closest('input,textarea')) {
        e.preventDefault();
        const name = (window.NV && NV.data && NV.data.business.name) || CFG.business.name;
        e.clipboardData && e.clipboardData.setData('text/plain', sel.slice(0, 200) + '… — © ' + name);
      }
    });
    // shield layer on photos so "Save image as" targets nothing
    document.querySelectorAll('.tile,.framed,.svc-card,.mini-gallery figure').forEach((el) => {
      if (!el.querySelector('.shield')) { const s = document.createElement('span'); s.className = 'shield'; s.setAttribute('aria-hidden', 'true'); el.appendChild(s); }
    });
    console.log('%cStop!', 'font-size:28px;color:#B3261E;font-weight:bold', '\nThis design and its photographs are protected. Changes made here affect only your own screen.');
  }

  /* ---------- text split animation */
  function split(el) {
    if (el.dataset.split === '1') return;
    const text = el.textContent;
    const em = el.querySelector('em');
    const emText = em ? em.textContent : null;
    el.dataset.split = '1';
    el.setAttribute('aria-label', text.trim());
    el.replaceChildren();
    const words = text.trim().split(/\s+/);
    let delay = 0;
    words.forEach((w, i) => {
      const outer = document.createElement('span'); outer.className = 'w'; outer.setAttribute('aria-hidden', 'true');
      const inner = document.createElement(emText && emText.includes(w) ? 'em' : 'span');
      inner.textContent = w;
      inner.style.transitionDelay = (delay += 0.07) + 's';
      if (inner.tagName === 'EM') { const wrap = document.createElement('span'); wrap.appendChild(inner); wrap.style.transitionDelay = inner.style.transitionDelay; outer.appendChild(wrap); }
      else outer.appendChild(inner);
      el.appendChild(outer);
      if (i < words.length - 1) el.appendChild(document.createTextNode(' '));
    });
    el.classList.add('split');
  }

  /* ---------- reveal on scroll (rAF + getBoundingClientRect, no observers) */
  let pending = [];
  function checkReveal() {
    const vh = window.innerHeight;
    pending = pending.filter((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < vh * 0.9) { el.classList.add('is-in'); return false; }
      return true;
    });
  }
  let raf = 0;
  function onScroll() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; checkReveal(); }); }

  /* ---------- hero slideshow */
  function slideshow(box, interval) {
    const slides = Array.from(box.querySelectorAll('.hero__slide'));
    if (slides.length < 2) return;
    const dots = box.parentElement.querySelectorAll('.hero__dots button');
    let i = 0, timer;
    function go(n) {
      slides[i].classList.remove('is-active'); if (dots[i]) dots[i].removeAttribute('aria-current');
      i = (n + slides.length) % slides.length;
      slides[i].classList.add('is-active'); if (dots[i]) dots[i].setAttribute('aria-current', 'true');
    }
    function play() { if (!reduce) timer = setInterval(() => go(i + 1), interval); }
    dots.forEach((d, n) => d.addEventListener('click', () => { clearInterval(timer); go(n); play(); }));
    document.addEventListener('visibilitychange', () => { clearInterval(timer); if (!document.hidden) play(); });
    play();
  }

  /* ---------- showreel */
  function showreel(NV) {
    const box = document.querySelector('[data-reel]');
    if (!box) return;
    const v = NV.S.video(NV.data.business.showreelUrl);
    if (!v) { const s = box.querySelector('.reel__slides'); if (s) slideshow(s, 3200); return; }
    box.replaceChildren();
    if (v.kind === 'file') {
      const vid = document.createElement('video');
      vid.src = NV.ROOT + v.src; vid.muted = true; vid.loop = true; vid.playsInline = true; vid.autoplay = !reduce; vid.controls = true;
      vid.setAttribute('controlslist', 'nodownload noplaybackrate'); vid.disablePictureInPicture = true;
      vid.addEventListener('contextmenu', (e) => e.preventDefault());
      box.appendChild(vid);
    } else {
      const f = document.createElement('iframe');
      f.src = v.kind === 'youtube'
        ? 'https://www.youtube-nocookie.com/embed/' + v.id + '?rel=0&modestbranding=1&playsinline=1'
        : 'https://player.vimeo.com/video/' + v.id + '?dnt=1&title=0&byline=0';
      f.title = 'Showreel video';
      f.allow = 'autoplay; fullscreen; picture-in-picture; encrypted-media';
      f.allowFullscreen = true;
      f.loading = 'lazy';
      f.referrerPolicy = 'strict-origin-when-cross-origin';
      box.appendChild(f);
    }
  }

  /* ---------- enquiry form → WhatsApp (and optional Formspree) */
  function enquiry(NV) {
    document.querySelectorAll('form[data-enquiry]').forEach((form) => {
      const minDate = new Date().toISOString().slice(0, 10);
      form.querySelectorAll('input[type="date"]').forEach((d) => d.setAttribute('min', minDate));
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        let ok = true;
        const val = (n) => (form.elements[n] ? String(form.elements[n].value || '').trim() : '');
        const setErr = (n, msg) => {
          const f = form.elements[n]; if (!f) return;
          const err = form.querySelector('[data-err="' + n + '"]');
          if (err) err.textContent = msg || '';
          f.setAttribute('aria-invalid', msg ? 'true' : 'false');
          if (msg && ok) f.focus();
          if (msg) ok = false;
        };
        ['name', 'phone', 'service', 'location', 'message'].forEach((n) => setErr(n, ''));
        if (val('name').length < 2) setErr('name', 'Please enter your name.');
        if (!/^[+]?[0-9 ()-]{10,16}$/.test(val('phone'))) setErr('phone', 'Please enter a valid 10-digit mobile number.');
        if (form.elements.service && !val('service')) setErr('service', 'Please choose a service.');
        if (!ok) return;
        const b = NV.data.business;
        const lines = [
          'New enquiry for ' + b.name,
          'Name: ' + val('name').slice(0, 80),
          'Phone: ' + val('phone').slice(0, 20),
          val('service') && 'Service: ' + val('service').slice(0, 80),
          val('date') && 'Preferred date: ' + val('date'),
          val('location') && 'Location: ' + val('location').slice(0, 120),
          val('message') && 'Message: ' + val('message').slice(0, 800)
        ].filter(Boolean).join('\n');
        const status = form.querySelector('[data-status]');
        if (CFG.formEndpoint && /^https:\/\/formspree\.io\/f\/[A-Za-z0-9]+$/.test(CFG.formEndpoint)) {
          try {
            await fetch(CFG.formEndpoint, { method: 'POST', headers: { Accept: 'application/json' }, body: new FormData(form) });
          } catch (err) { /* WhatsApp still opens below */ }
        }
        if (b.whatsapp) {
          if (status) status.textContent = 'Opening WhatsApp with your enquiry…';
          window.open('https://wa.me/' + b.whatsapp + '?text=' + encodeURIComponent(lines), '_blank', 'noopener');
        } else if (status) status.textContent = 'Please call us – WhatsApp is not configured yet.';
      });
    });
  }

  /* ---------- boot after tenant data is applied */
  function start(NV) {
    if (!reduce && !root.classList.contains('nv-editing')) {
      document.querySelectorAll('[data-split]').forEach(split);
      pending = Array.from(document.querySelectorAll('.rv,.rv-line,.split'));
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll, { passive: true });
      requestAnimationFrame(() => requestAnimationFrame(checkReveal));
    } else {
      document.querySelectorAll('.rv,.rv-line').forEach((el) => el.classList.add('is-in'));
    }
    const hs = document.querySelector('.hero .hero__slides');
    const b = NV.data.business;
    if (hs && (b.heroVideoD || b.heroVideoM) && !reduce) {
      const small = window.matchMedia('(max-width:600px)').matches;
      const src = small ? (b.heroVideoM || b.heroVideoD) : (b.heroVideoD || b.heroVideoM);
      const first = hs.querySelector('img');
      const v = document.createElement('video');
      v.muted = true; v.loop = true; v.autoplay = true; v.playsInline = true; v.setAttribute('playsinline', '');
      v.disablePictureInPicture = true; v.setAttribute('aria-hidden', 'true');
      if (first) v.poster = first.currentSrc || first.src;
      v.src = NV.ROOT + src;
      const slide = document.createElement('div'); slide.className = 'hero__slide is-active hero__slide--video';
      slide.appendChild(v);
      hs.querySelectorAll('.hero__slide').forEach((s) => s.classList.remove('is-active'));
      hs.appendChild(slide);
      const dots = document.querySelector('.hero__dots'); if (dots) dots.hidden = true;
    } else if (hs) slideshow(hs, 6500);
    showreel(NV);
    enquiry(NV);
  }
  if (window.NV && window.NV.ready) window.NV.ready.then(start);
})();
