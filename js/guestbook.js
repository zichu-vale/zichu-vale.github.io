(function () {
  'use strict';

  var cfg = window.TWIKOO_CONFIG || {};
  var mount = document.getElementById('tcomment');
  if (!mount || !cfg.enable || !cfg.envId) return;

  var VERSION = cfg.version || '2.0.18';
  var CDN = 'https://cdn.jsdelivr.net/npm/twikoo@' + VERSION + '/dist/twikoo.min.js';

  function clearSkeleton() {
    var sk = mount.querySelector('.tk-skeleton');
    if (sk) sk.parentNode.removeChild(sk);
  }

  function fail(msg) {
    clearSkeleton();
    var box = document.createElement('div');
    box.className = 'tk-fail';
    box.innerHTML =
      '<strong>留言墙暂时连不上</strong>' +
      '<p>' + msg + '</p>' +
      '<p class="tk-fail__hint">可以稍后刷新重试，或者直接写信给我。</p>';
    mount.appendChild(box);
  }

  function boot() {
    if (!window.twikoo || typeof window.twikoo.init !== 'function') {
      fail('脚本没有加载成功，可能是网络被挡住了。');
      return;
    }
    try {
      window.twikoo.init({
        envId: cfg.envId,
        el: '#tcomment',
        path: window.location.pathname || '/guestbook/',
        lang: cfg.lang || 'zh-CN',
        onCommentLoaded: function () {
          document.documentElement.classList.add('tk-ready');
        }
      });
    } catch (e) {
      fail('初始化失败：' + (e && e.message ? e.message : '未知错误'));
    }
  }

  var s = document.createElement('script');
  s.src = CDN;
  s.async = true;
  s.onload = boot;
  s.onerror = function () {
    fail('脚本没有加载成功，可能是网络被挡住了。');
  };
  document.head.appendChild(s);
})();
