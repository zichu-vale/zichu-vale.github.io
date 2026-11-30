(function () {
  'use strict';
  var esc = (window.Chuyu && window.Chuyu.escape) || function (s) { return s; };
  var KEY = 'chuyu.photos';

  function loadLocal() {
    try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; }
  }

  var grid = document.getElementById('galleryGrid');

  /* ---- merge photos uploaded from this browser ---- */
  if (grid) {
    var local = loadLocal();
    var existing = {};
    grid.querySelectorAll('img').forEach(function (img) { existing[img.getAttribute('src')] = true; });

    local.forEach(function (p) {
      if (!p.src || existing[p.src]) return;
      var fig = document.createElement('figure');
      fig.className = 'g-item reveal is-in';
      fig.setAttribute('data-tag', p.tag || '');
      fig.innerHTML =
        '<img src="' + esc(p.src) + '" alt="' + esc(p.title || '照片') + '" loading="lazy">' +
        '<span class="g-item__badge">本机</span>' +
        '<figcaption class="g-item__cap"><div class="g-item__title">' + esc(p.title || '无题') +
        '</div><div class="g-item__date">' + esc(p.date || '') + '</div></figcaption>';
      grid.appendChild(fig);
    });
  }

  /* ---- tag filter ---- */
  var chips = document.querySelectorAll('.gallery-filters .chip');
  chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      chips.forEach(function (c) { c.classList.remove('is-active'); });
      chip.classList.add('is-active');
      var val = chip.getAttribute('data-tag');
      document.querySelectorAll('#galleryGrid > *').forEach(function (item) {
        var show = val === 'all' || item.getAttribute('data-tag') === val;
        item.classList.toggle('is-hidden', !show);
      });
    });
  });

  /* ---- lightbox ---- */
  var lb = document.getElementById('lightbox');
  var lbImg = document.getElementById('lightboxImg');
  var lbCap = document.getElementById('lightboxCap');
  var current = 0;

  function visibleItems() {
    return Array.prototype.filter.call(
      document.querySelectorAll('#galleryGrid .g-item'),
      function (el) { return !el.classList.contains('is-hidden'); }
    );
  }

  function open(index) {
    var items = visibleItems();
    if (!items.length) return;
    current = (index + items.length) % items.length;
    var fig = items[current];
    var img = fig.querySelector('img');
    var title = fig.querySelector('.g-item__title');
    var dateEl = fig.querySelector('.g-item__date');
    lbImg.src = img.getAttribute('src');
    lbImg.alt = img.getAttribute('alt') || '';
    lbCap.textContent = [title ? title.textContent : '', dateEl ? dateEl.textContent : ''].filter(Boolean).join(' · ');
    lb.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  }

  function close() {
    lb.classList.remove('is-open');
    document.body.style.overflow = '';
  }

  if (grid && lb) {
    grid.addEventListener('click', function (e) {
      var fig = e.target.closest('.g-item');
      if (!fig) return;
      open(visibleItems().indexOf(fig));
    });
    lb.querySelector('.lightbox__close').addEventListener('click', close);
    lb.querySelector('.lightbox__btn--prev').addEventListener('click', function () { open(current - 1); });
    lb.querySelector('.lightbox__btn--next').addEventListener('click', function () { open(current + 1); });
    lb.addEventListener('click', function (e) { if (e.target === lb) close(); });
    document.addEventListener('keydown', function (e) {
      if (!lb.classList.contains('is-open')) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') open(current - 1);
      if (e.key === 'ArrowRight') open(current + 1);
    });
  }
})();
