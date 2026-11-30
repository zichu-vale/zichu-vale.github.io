(function () {
  'use strict';
  var list = document.getElementById('playlist');
  var audio = document.getElementById('audio');
  var player = document.getElementById('player');
  if (!list || !audio || !player) return;

  var KEY = 'chuyu.tracks';

  /* 合并本机上传的曲目 */
  try {
    var local = JSON.parse(localStorage.getItem(KEY) || '[]');
    var existing = {};
    list.querySelectorAll('.track').forEach(function (t) { existing[t.getAttribute('data-src')] = true; });
    local.forEach(function (t, i) {
      if (!t.src || existing[t.src]) return;
      var el = document.createElement('div');
      el.className = 'track';
      el.setAttribute('role', 'button');
      el.setAttribute('tabindex', '0');
      el.setAttribute('data-src', t.src);
      el.setAttribute('data-title', t.title || '未命名');
      el.setAttribute('data-artist', t.artist || '未知');
      el.setAttribute('data-cover', t.cover || '');
      el.innerHTML =
        '<span class="track__index"><em>--</em><span class="eq"><i></i><i></i><i></i></span></span>' +
        '<span><div class="track__title">' + (t.title || '未命名') +
        ' <small style="color:var(--ink-3);font-size:10px;letter-spacing:.14em">本机</small></div>' +
        '<div class="track__artist">' + (t.artist || '未知') + '</div></span>' +
        '<span class="track__dur">--:--</span>';
      list.appendChild(el);
    });
  } catch (e) {}

  var tracks = Array.prototype.slice.call(list.querySelectorAll('.track'));
  var current = -1;

  var cover = document.getElementById('playerCover');
  var titleEl = document.getElementById('playerTitle');
  var artistEl = document.getElementById('playerArtist');
  var bar = document.getElementById('playerBar');
  var progress = document.getElementById('playerProgress');
  var playBtn = document.getElementById('playBtn');
  var playIcon = document.getElementById('playIcon');

  var ICON_PLAY = 'M8 5v14l11-7L8 5z';
  var ICON_PAUSE = 'M7 5h4v14H7zM13 5h4v14h-4z';

  function fmt(sec) {
    if (!isFinite(sec)) return '--:--';
    var m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return m + ':' + String(s).padStart(2, '0');
  }

  function markPlaying() {
    tracks.forEach(function (t, i) { t.classList.toggle('is-playing', i === current); });
  }

  function load(i, autoplay) {
    if (!tracks.length) return;
    current = (i + tracks.length) % tracks.length;
    var el = tracks[current];
    audio.src = el.getAttribute('data-src');
    titleEl.textContent = el.getAttribute('data-title');
    artistEl.textContent = el.getAttribute('data-artist');
    var c = el.getAttribute('data-cover');
    cover.innerHTML = c ? '<img src="' + c + '" alt="">' : '♪';
    player.classList.add('is-visible');
    markPlaying();
    if (autoplay) audio.play().catch(function () {});
  }

  function toggle() {
    if (current < 0) { load(0, true); return; }
    if (audio.paused) audio.play().catch(function () {}); else audio.pause();
  }

  list.addEventListener('click', function (e) {
    var el = e.target.closest('.track');
    if (!el) return;
    var i = tracks.indexOf(el);
    if (i === current) { toggle(); return; }
    load(i, true);
  });

  list.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') {
      var el = e.target.closest('.track');
      if (!el) return;
      e.preventDefault();
      var i = tracks.indexOf(el);
      if (i === current) toggle(); else load(i, true);
    }
  });

  playBtn.addEventListener('click', toggle);
  document.getElementById('prevBtn').addEventListener('click', function () { load(current - 1, true); });
  document.getElementById('nextBtn').addEventListener('click', function () { load(current + 1, true); });

  audio.addEventListener('play', function () { playIcon.setAttribute('d', ICON_PAUSE); playBtn.setAttribute('aria-label', '暂停'); });
  audio.addEventListener('pause', function () { playIcon.setAttribute('d', ICON_PLAY); playBtn.setAttribute('aria-label', '播放'); });
  audio.addEventListener('timeupdate', function () {
    if (audio.duration) progress.style.width = (audio.currentTime / audio.duration * 100) + '%';
  });
  audio.addEventListener('ended', function () { load(current + 1, true); });
  audio.addEventListener('error', function () {
    artistEl.textContent = '这首音频加载失败，检查一下链接';
  });
  audio.addEventListener('loadedmetadata', function () {
    var el = tracks[current];
    if (el) el.querySelector('.track__dur').textContent = fmt(audio.duration);
  });

  bar.addEventListener('click', function (e) {
    if (!audio.duration) return;
    var rect = bar.getBoundingClientRect();
    audio.currentTime = ((e.clientX - rect.left) / rect.width) * audio.duration;
  });

  /* 首屏把时长补全 */
  tracks.forEach(function (el) {
    var probe = new Audio();
    probe.preload = 'metadata';
    probe.src = el.getAttribute('data-src');
    probe.addEventListener('loadedmetadata', function () {
      var d = el.querySelector('.track__dur');
      if (d) d.textContent = fmt(probe.duration);
    });
  });
})();
