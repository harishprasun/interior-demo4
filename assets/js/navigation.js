/* navigation.js – sticky header, desktop mega menu, mobile drawer */
(function () {
  'use strict';
  const header = document.querySelector('.site-header');
  if (!header) return;
  const body = document.body;

  /* ---------- header state on scroll */
  let lastY = window.scrollY, ticking = false;
  const floatBtns = document.querySelector('.float-actions');
  function onScroll() {
    const y = window.scrollY;
    header.classList.toggle('is-scrolled', y > 24);
    if (floatBtns) floatBtns.classList.toggle('is-visible', y > 400);
    lastY = y; ticking = false;
  }
  window.addEventListener('scroll', () => { if (!ticking) { requestAnimationFrame(onScroll); ticking = true; } }, { passive: true });
  onScroll();

  /* ---------- desktop menus (mega + dropdown) */
  const triggers = Array.from(header.querySelectorAll('.nav__link[aria-controls]'));
  function panelOf(btn) { return document.getElementById(btn.getAttribute('aria-controls')); }
  function closeAll(except) {
    triggers.forEach((b) => {
      if (b === except) return;
      b.setAttribute('aria-expanded', 'false');
      const p = panelOf(b); if (p) p.classList.remove('is-open');
    });
    header.classList.toggle('is-open', !!except);
  }
  function open(btn, focusFirst) {
    closeAll(btn);
    btn.setAttribute('aria-expanded', 'true');
    const p = panelOf(btn);
    if (p) {
      p.classList.add('is-open');
      if (focusFirst) { const f = p.querySelector('a'); if (f) f.focus(); }
    }
    header.classList.add('is-open');
  }
  let hoverTimer;
  const canHover = window.matchMedia('(hover:hover)');
  triggers.forEach((btn) => {
    const item = btn.closest('.nav__item');
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      btn.getAttribute('aria-expanded') === 'true' ? closeAll() : open(btn);
    });
    btn.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); open(btn, true); }
    });
    if (item) {
      item.addEventListener('mouseenter', () => { if (!canHover.matches) return; clearTimeout(hoverTimer); hoverTimer = setTimeout(() => open(btn), 90); });
      item.addEventListener('mouseleave', () => { if (!canHover.matches) return; clearTimeout(hoverTimer); hoverTimer = setTimeout(() => { if (btn.getAttribute('aria-expanded') === 'true') closeAll(); }, 220); });
    }
    const p = panelOf(btn);
    if (p) {
      p.addEventListener('keydown', (e) => {
        const links = Array.from(p.querySelectorAll('a:not([hidden])')).filter((a) => a.offsetParent);
        const i = links.indexOf(document.activeElement);
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); (links[i + 1] || links[0]).focus(); }
        if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); (links[i - 1] || links[links.length - 1]).focus(); }
        if (e.key === 'Home') { e.preventDefault(); links[0].focus(); }
        if (e.key === 'End') { e.preventDefault(); links[links.length - 1].focus(); }
      });
      p.addEventListener('focusout', (e) => {
        if (!p.contains(e.relatedTarget) && e.relatedTarget !== btn) { btn.setAttribute('aria-expanded', 'false'); p.classList.remove('is-open'); header.classList.remove('is-open'); }
      });
    }
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.nav')) closeAll(); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const openBtn = triggers.find((b) => b.getAttribute('aria-expanded') === 'true');
    if (openBtn) { closeAll(); openBtn.focus(); }
  });

  /* ---------- mobile drawer */
  const toggle = header.querySelector('.nav-toggle');
  const drawer = document.getElementById('drawer');
  if (!toggle || !drawer) return;
  const panel = drawer.querySelector('.drawer__panel');
  let scrollY = 0;
  function focusables() { return Array.from(panel.querySelectorAll('a[href],button:not([disabled])')).filter((el) => el.offsetParent !== null); }
  function openDrawer() {
    scrollY = window.scrollY;
    drawer.hidden = false;
    requestAnimationFrame(() => drawer.classList.add('is-open'));
    toggle.setAttribute('aria-expanded', 'true');
    body.classList.add('no-scroll');
    body.style.position = 'fixed'; body.style.top = -scrollY + 'px'; body.style.left = '0'; body.style.right = '0';
    setTimeout(() => { const c = drawer.querySelector('.drawer__close'); if (c) c.focus(); }, 60);
  }
  function closeDrawer(restoreFocus = true) {
    drawer.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
    body.classList.remove('no-scroll');
    body.style.position = ''; body.style.top = ''; body.style.left = ''; body.style.right = '';
    window.scrollTo(0, scrollY);
    setTimeout(() => { if (!drawer.classList.contains('is-open')) drawer.hidden = true; }, 460);
    if (restoreFocus) toggle.focus();
  }
  toggle.addEventListener('click', () => (drawer.classList.contains('is-open') ? closeDrawer() : openDrawer()));
  drawer.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => closeDrawer()));
  drawer.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeDrawer(); return; }
    if (e.key !== 'Tab') return;
    const f = focusables(); if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  drawer.querySelectorAll('a[href]').forEach((a) => a.addEventListener('click', () => closeDrawer(false)));
  drawer.querySelectorAll('.acc__btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = document.getElementById(btn.getAttribute('aria-controls'));
      const isOpen = btn.getAttribute('aria-expanded') === 'true';
      drawer.querySelectorAll('.acc__btn[aria-expanded="true"]').forEach((o) => {
        if (o !== btn) { o.setAttribute('aria-expanded', 'false'); document.getElementById(o.getAttribute('aria-controls')).classList.remove('is-open'); }
      });
      btn.setAttribute('aria-expanded', String(!isOpen));
      p.classList.toggle('is-open', !isOpen);
      p.querySelectorAll('a').forEach((a) => { a.tabIndex = isOpen ? -1 : 0; });
    });
  });
  drawer.querySelectorAll('.acc__panel a').forEach((a) => { a.tabIndex = -1; });
  window.addEventListener('resize', () => { if (window.innerWidth >= 1280 && drawer.classList.contains('is-open')) closeDrawer(false); });
})();
