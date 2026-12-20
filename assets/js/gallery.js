/* gallery.js – category filters + accessible lightbox (no libraries) */
(function () {
  'use strict';
  /* ---------- filters */
  document.querySelectorAll('[data-filter-group]').forEach((group) => {
    const target = document.getElementById(group.getAttribute('data-filter-group'));
    if (!target) return;
    group.addEventListener('click', (e) => {
      const chip = e.target.closest('.chip'); if (!chip) return;
      const f = chip.getAttribute('data-filter');
      group.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
      target.querySelectorAll('.tile').forEach((t) => {
        const show = f === 'all' || (t.getAttribute('data-cat') || '').split(' ').includes(f);
        t.classList.toggle('is-filtered', !show);
      });
    });
  });

  /* ---------- lightbox */
  const lb = document.createElement('div');
  lb.className = 'lightbox protect';
  lb.setAttribute('role', 'dialog');
  lb.setAttribute('aria-modal', 'true');
  lb.setAttribute('aria-label', 'Image viewer');
  const icon = (d) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="' + d + '"/></svg>';
  lb.innerHTML = '<button class="lb-btn lb-close" type="button" aria-label="Close image viewer">' + icon('M5 5l14 14M19 5 5 19') + '</button>' +
    '<button class="lb-btn lb-prev" type="button" aria-label="Previous image">' + icon('M15 5l-7 7 7 7') + '</button>' +
    '<button class="lb-btn lb-next" type="button" aria-label="Next image">' + icon('M9 5l7 7-7 7') + '</button>' +
    '<figure><img alt="" width="1600" height="900" draggable="false"><figcaption></figcaption></figure>';
  document.addEventListener('DOMContentLoaded', () => document.body.appendChild(lb));
  if (document.readyState !== 'loading') document.body.appendChild(lb);
  const img = lb.querySelector('img'), cap = lb.querySelector('figcaption');
  let list = [], idx = 0, opener = null;

  function full(tile) {
    const pic = tile.querySelector('img');
    const big = tile.getAttribute('data-full') || (pic && pic.currentSrc) || '';
    const small = window.matchMedia('(max-width:600px)').matches;
    return { src: small ? (tile.getAttribute('data-full-m') || big) : big, alt: pic ? pic.alt : '' };
  }
  function show(i) {
    idx = (i + list.length) % list.length;
    const f = full(list[idx]);
    img.src = f.src; img.alt = f.alt; cap.textContent = f.alt + '  ·  ' + (idx + 1) + ' / ' + list.length;
  }
  function openLb(tile) {
    const grid = tile.closest('[data-gallery]');
    list = Array.from(grid.querySelectorAll('.tile')).filter((t) => !t.classList.contains('is-filtered') && t.offsetParent !== null);
    opener = document.activeElement;
    show(list.indexOf(tile));
    lb.classList.add('is-open');
    document.body.classList.add('no-scroll');
    lb.querySelector('.lb-close').focus();
  }
  function closeLb() {
    lb.classList.remove('is-open');
    document.body.classList.remove('no-scroll');
    img.removeAttribute('src');
    if (opener) opener.focus();
  }
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.tile__btn');
    if (btn && !document.documentElement.classList.contains('nv-editing')) { e.preventDefault(); openLb(btn.closest('.tile')); }
  });
  lb.addEventListener('click', (e) => {
    if (e.target.closest('.lb-close') || e.target === lb) closeLb();
    else if (e.target.closest('.lb-prev')) show(idx - 1);
    else if (e.target.closest('.lb-next')) show(idx + 1);
  });
  document.addEventListener('keydown', (e) => {
    if (!lb.classList.contains('is-open')) return;
    if (e.key === 'Escape') closeLb();
    if (e.key === 'ArrowLeft') show(idx - 1);
    if (e.key === 'ArrowRight') show(idx + 1);
    if (e.key === 'Tab') {
      const f = Array.from(lb.querySelectorAll('button'));
      const i = f.indexOf(document.activeElement);
      e.preventDefault();
      f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  });
  // swipe
  let sx = null;
  lb.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', (e) => {
    if (sx === null) return;
    const dx = e.changedTouches[0].clientX - sx;
    if (Math.abs(dx) > 50) show(idx + (dx < 0 ? 1 : -1));
    sx = null;
  });
})();
