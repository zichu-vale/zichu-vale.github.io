(function () {
  'use strict';
  var cfg = window.GISCUS_CONFIG || {};
  var mount = document.getElementById('giscusMount');
  if (!mount || !cfg.enable) return;

  function themeName() {
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  }

  var s = document.createElement('script');
  s.src = 'https://giscus.app/client.js';
  s.async = true;
  s.crossOrigin = 'anonymous';
  s.setAttribute('data-repo', cfg.repo);
  s.setAttribute('data-repo-id', cfg.repoId);
  s.setAttribute('data-category', cfg.category);
  s.setAttribute('data-category-id', cfg.categoryId);
  s.setAttribute('data-mapping', cfg.mapping || 'pathname');
  s.setAttribute('data-strict', '0');
  s.setAttribute('data-reactions-enabled', cfg.reactionsEnabled || '1');
  s.setAttribute('data-emit-metadata', '0');
  s.setAttribute('data-input-position', cfg.inputPosition || 'top');
  s.setAttribute('data-theme', themeName());
  s.setAttribute('data-lang', cfg.lang || 'zh-CN');
  s.setAttribute('data-loading', 'lazy');
  mount.appendChild(s);

  /* 主题切换时同步 giscus 配色 */
  var observer = new MutationObserver(function () {
    var frame = document.querySelector('iframe.giscus-frame');
    if (!frame) return;
    frame.contentWindow.postMessage({ giscus: { setConfig: { theme: themeName() } } }, 'https://giscus.app');
  });
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
})();
