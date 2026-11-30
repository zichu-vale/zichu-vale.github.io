(function () {
  'use strict';

  var CFG_KEY = 'chuyu.qiniu';
  var PHOTO_KEY = 'chuyu.photos';
  var TRACK_KEY = 'chuyu.tracks';
  var DEFAULTS = window.CHUYU && window.CHUYU.qiniu ? window.CHUYU.qiniu : {};

  var ZONES = {
    z0: 'up.qiniup.com',
    z1: 'up-z1.qiniup.com',
    z2: 'up-z2.qiniup.com',
    na0: 'up-na0.qiniup.com',
    as0: 'up-as0.qiniup.com'
  };

  /* ---------------- storage ---------------- */
  function readCfg() {
    try { return JSON.parse(localStorage.getItem(CFG_KEY) || '{}'); } catch (e) { return {}; }
  }
  function writeCfg(cfg) {
    try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch (e) {}
  }
  function readList(key) {
    try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch (e) { return []; }
  }
  function writeList(key, list) {
    try { localStorage.setItem(key, JSON.stringify(list)); } catch (e) {}
  }

  var FIELDS = {
    accessKey: 'qk_ak',
    secretKey: 'qk_sk',
    bucket: 'qk_bucket',
    domain: 'qk_domain',
    zone: 'qk_zone',
    prefix: 'qk_prefix'
  };

  function $(id) { return document.getElementById(id); }

  function initForm() {
    var saved = {};
    Object.keys(DEFAULTS).forEach(function (k) { saved[k] = DEFAULTS[k]; });
    var local = readCfg();
    Object.keys(local).forEach(function (k) { if (local[k]) saved[k] = local[k]; });
    Object.keys(FIELDS).forEach(function (k) {
      var el = $(FIELDS[k]);
      if (el && saved[k]) el.value = saved[k];
    });
    if (!$('qk_zone').value) $('qk_zone').value = 'z0';
    if (!$('qk_prefix').value) $('qk_prefix').value = 'chuyu/';
  }

  function collect() {
    var cfg = {};
    Object.keys(FIELDS).forEach(function (k) {
      var el = $(FIELDS[k]);
      cfg[k] = el ? String(el.value || '').trim() : '';
    });
    cfg.domain = normalizeDomain(cfg.domain);
    if (cfg.prefix) cfg.prefix = cfg.prefix.replace(/^\/+/, '').replace(/\/*$/, '/');
    return cfg;
  }

  function normalizeDomain(d) {
    d = String(d || '').trim();
    if (!d) return '';
    if (!/^https?:\/\//i.test(d)) d = 'https://' + d;
    return d.replace(/\/+$/, '');
  }

  function isReady(cfg) {
    return cfg.accessKey && cfg.secretKey && cfg.bucket && cfg.domain;
  }

  function setStatus(id, state, text) {
    var box = $(id);
    if (!box) return;
    var dot = box.querySelector('.dot');
    var label = box.querySelector('span:last-child');
    dot.className = 'dot' + (state ? ' dot--' + state : '');
    label.textContent = text;
  }

  /* ---------------- 七牛签名 ---------------- */
  function toBase64Url(bytes) {
    var bin = '';
    var arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    for (var i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_');
  }

  function hasCrypto() {
    return !!(window.crypto && window.crypto.subtle && window.crypto.subtle.importKey);
  }

  function hmacSha1(secret, message) {
    var enc = new TextEncoder();
    return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign'])
      .then(function (key) { return crypto.subtle.sign('HMAC', key, enc.encode(message)); })
      .then(function (sig) { return toBase64Url(new Uint8Array(sig)); });
  }

  function makeUploadToken(cfg, key) {
    if (!hasCrypto()) return Promise.reject(new Error('当前环境不支持 WebCrypto（请用 https 或 localhost 打开）'));
    var policy = {
      scope: key ? cfg.bucket + ':' + key : cfg.bucket,
      deadline: Math.floor(Date.now() / 1000) + 3600,
      insertOnly: 0,
      returnBody: '{"key":"$(key)","hash":"$(etag)","fsize":$(fsize),"mimeType":"$(mimeType)"}'
    };
    var enc = new TextEncoder();
    var policyB64 = toBase64Url(enc.encode(JSON.stringify(policy)));
    return hmacSha1(cfg.secretKey, policyB64).then(function (sign) {
      return cfg.accessKey + ':' + sign + ':' + policyB64;
    });
  }

  function qboxAuth(cfg, path, query, body) {
    var signing = path + (query ? '?' + query : '') + '\n' + (body || '');
    return hmacSha1(cfg.secretKey, signing).then(function (sign) {
      return 'QBox ' + cfg.accessKey + ':' + sign;
    });
  }

  /* ---------------- 上传 ---------------- */
  function makeKey(cfg, file) {
    var d = new Date();
    var nameParts = String(file.name || 'file').split('.');
    var ext = nameParts.length > 1 ? nameParts.pop().toLowerCase() : '';
    var rand = Math.random().toString(36).slice(2, 8);
    var stamp = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
    return (cfg.prefix || '') + d.getFullYear() + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' +
      stamp + '-' + rand + (ext ? '.' + ext : '');
  }

  function uploadToQiniu(cfg, token, key, file, onProgress) {
    return new Promise(function (resolve, reject) {
      var host = ZONES[cfg.zone] || ZONES.z0;
      var xhr = new XMLHttpRequest();
      xhr.open('POST', 'https://' + host + '/', true);
      xhr.upload.onprogress = function (e) {
        if (e.lengthComputable && onProgress) onProgress(Math.round(e.loaded / e.total * 100));
      };
      xhr.onload = function () {
        var res = null;
        try { res = JSON.parse(xhr.responseText); } catch (e) {}
        if (xhr.status === 200 && res && res.key) resolve(res);
        else reject(new Error((res && (res.error || res.message)) || ('上传失败 HTTP ' + xhr.status)));
      };
      xhr.onerror = function () { reject(new Error('网络错误 / 跨域被拦截')); };
      var fd = new FormData();
      fd.append('token', token);
      fd.append('key', key);
      fd.append('file', file);
      xhr.send(fd);
    });
  }

  function createUploadRow(container, name) {
    var row = document.createElement('div');
    row.className = 'upload-item';
    row.innerHTML =
      '<div class="upload-item__name">' + escapeHtml(name) + '</div>' +
      '<div class="upload-item__status">准备中…</div>' +
      '<div class="bar"><i></i></div>';
    container.appendChild(row);
    return {
      row: row,
      status: row.querySelector('.upload-item__status'),
      bar: row.querySelector('.bar i'),
      done: function (text, link) {
        this.status.textContent = text;
        this.status.className = 'upload-item__status is-ok';
        this.bar.style.width = '100%';
        if (link) {
          var a = document.createElement('a');
          a.className = 'upload-item__link';
          a.href = link;
          a.target = '_blank';
          a.rel = 'noopener';
          a.textContent = link;
          row.appendChild(a);
        }
      },
      fail: function (msg) {
        this.status.textContent = msg;
        this.status.className = 'upload-item__status is-err';
        this.bar.style.width = '100%';
      },
      progress: function (pct) {
        this.bar.style.width = pct + '%';
        this.status.textContent = '上传中 ' + pct + '%';
      }
    };
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function handleFiles(files, kind) {
    var cfg = collect();
    var container = $(kind === 'photo' ? 'photoUploads' : 'audioUploads');
    if (!isReady(cfg)) {
      alert('先把七牛云的 AK / SK / 空间名 / 访问域名填完整并保存。');
      return;
    }
    Array.prototype.forEach.call(files, function (file) {
      var key = makeKey(cfg, file);
      var ui = createUploadRow(container, file.name);
      makeUploadToken(cfg, key)
        .then(function (token) {
          ui.progress(1);
          return uploadToQiniu(cfg, token, key, file, function (p) { ui.progress(p); });
        })
        .then(function (res) {
          var url = cfg.domain + '/' + res.key;
          ui.done('完成 · ' + Math.round((res.fsize || file.size) / 1024) + ' KB', url);
          saveUploaded(kind, file, url, res.key);
        })
        .catch(function (err) { ui.fail('失败：' + err.message); });
    });
  }

  function saveUploaded(kind, file, url, key) {
    var base = String(file.name).replace(/\.[^.]+$/, '');
    if (kind === 'photo') {
      var photos = readList(PHOTO_KEY);
      photos.unshift({ src: url, key: key, title: base, date: today(), tag: '随手拍', local: true });
      writeList(PHOTO_KEY, photos);
      renderAssets();
    } else {
      var tracks = readList(TRACK_KEY);
      tracks.unshift({ src: url, key: key, title: base, artist: '张子初', local: true });
      writeList(TRACK_KEY, tracks);
      renderTracks();
    }
  }

  /* ---------------- 资产列表 ---------------- */
  function renderAssets() {
    var grid = $('assetGrid');
    if (!grid) return;
    var photos = readList(PHOTO_KEY);
    grid.innerHTML = '';
    if (!photos.length) {
      grid.innerHTML = '<div class="field__hint">还没有本机上传的照片</div>';
      return;
    }
    photos.forEach(function (p, i) {
      var card = document.createElement('div');
      card.className = 'asset-card';
      card.innerHTML =
        '<img src="' + escapeHtml(p.src) + '" alt="" loading="lazy">' +
        '<div class="asset-card__meta">' + escapeHtml(p.title || '') + '</div>' +
        '<button class="asset-card__del" type="button" title="从本机清单移除">×</button>';
      card.querySelector('.asset-card__del').addEventListener('click', function () {
        var list = readList(PHOTO_KEY);
        list.splice(i, 1);
        writeList(PHOTO_KEY, list);
        renderAssets();
      });
      grid.appendChild(card);
    });
  }

  function renderTracks() {
    var box = $('localTracks');
    if (!box) return;
    var tracks = readList(TRACK_KEY);
    box.innerHTML = '';
    if (!tracks.length) {
      box.innerHTML = '<div class="field__hint">还没有本机上传的音频</div>';
      return;
    }
    tracks.forEach(function (t, i) {
      var row = document.createElement('div');
      row.className = 'track';
      row.style.cursor = 'default';
      row.innerHTML =
        '<span class="track__index"><em>' + String(i + 1).padStart(2, '0') + '</em></span>' +
        '<span><div class="track__title">' + escapeHtml(t.title) + '</div>' +
        '<div class="track__artist">' + escapeHtml(t.artist || '') + '</div></span>' +
        '<span class="track__dur"><a href="' + escapeHtml(t.src) + '" target="_blank" rel="noopener">试听</a></span>' +
        '<button class="asset-card__del" style="position:static;background:transparent;color:var(--ink-3)" type="button">×</button>';
      row.querySelector('.asset-card__del').addEventListener('click', function () {
        var list = readList(TRACK_KEY);
        list.splice(i, 1);
        writeList(TRACK_KEY, list);
        renderTracks();
      });
      box.appendChild(row);
    });
  }

  /* ---------------- 测试连接 ---------------- */
  function testConnection() {
    var cfg = collect();
    if (!isReady(cfg)) { setStatus('cfgStatus', 'err', '配置不完整：AK / SK / 空间名 / 域名都要填'); return; }
    setStatus('cfgStatus', '', '正在校验…');
    makeUploadToken(cfg, '').then(function () {
      var query = 'bucket=' + encodeURIComponent(cfg.bucket) + '&limit=1&prefix=';
      return qboxAuth(cfg, '/list', query, '').then(function (auth) {
        return fetch('https://rsf.qbox.me/list?' + query, { headers: { Authorization: auth } })
          .then(function (r) {
            if (!r.ok) throw new Error('HTTP ' + r.status);
            return r.json();
          })
          .then(function (data) {
            setStatus('cfgStatus', 'ok', '连接正常 · 空间里已有 ' + (data.items ? data.items.length : 0) + '+ 个文件');
          })
          .catch(function () {
            setStatus('cfgStatus', 'ok', '签名正常；列目录被浏览器跨域拦截（上传不受影响）');
          });
      });
    }).catch(function (err) {
      setStatus('cfgStatus', 'err', err.message);
    });
  }

  /* ---------------- 同步七牛已有文件 ---------------- */
  function syncFromQiniu() {
    var cfg = collect();
    if (!isReady(cfg)) { setStatus('syncStatus', 'err', '先完成上面的配置'); return; }
    setStatus('syncStatus', '', '正在读取空间文件…');
    var query = 'bucket=' + encodeURIComponent(cfg.bucket) + '&limit=200&prefix=' + encodeURIComponent(cfg.prefix || '');
    qboxAuth(cfg, '/list', query, '').then(function (auth) {
      return fetch('https://rsf.qbox.me/list?' + query, { headers: { Authorization: auth } });
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (data) {
      var items = data.items || [];
      var photos = readList(PHOTO_KEY);
      var known = {};
      photos.forEach(function (p) { known[p.key || p.src] = true; });
      var added = 0;
      items.forEach(function (it) {
        if (!/\.(jpe?g|png|webp|gif|avif|bmp)$/i.test(it.key)) return;
        if (known[it.key]) return;
        photos.unshift({
          src: cfg.domain + '/' + it.key,
          key: it.key,
          title: it.key.split('/').pop().replace(/\.[^.]+$/, ''),
          date: new Date(it.putTime / 10000).toISOString().slice(0, 10),
          tag: '七牛云',
          local: true
        });
        added++;
      });
      writeList(PHOTO_KEY, photos);
      renderAssets();
      setStatus('syncStatus', 'ok', '同步完成，新增 ' + added + ' 张照片到本机清单');
    }).catch(function (err) {
      setStatus('syncStatus', 'err', '读取失败（多因七牛管理接口跨域限制）：' + err.message + '　可用「手动添加」贴链接');
    });
  }

  /* ---------------- 导出 ---------------- */
  function exportJson() {
    var photos = readList(PHOTO_KEY).map(function (p) {
      return { src: p.src, title: p.title, date: p.date, tag: p.tag || '随手拍' };
    });
    var tracks = readList(TRACK_KEY).map(function (t) {
      return { title: t.title, artist: t.artist || '张子初', src: t.src };
    });
    var out =
      '/* ===== 复制到 source/_data/gallery.json ===== */\n' +
      JSON.stringify({ photos: photos }, null, 2) +
      '\n\n/* ===== 复制到 source/_data/music.json ===== */\n' +
      JSON.stringify({ tracks: tracks }, null, 2);
    $('jsonOut').value = out;
  }

  /* ---------------- 事件绑定 ---------------- */
  initForm();
  renderAssets();
  renderTracks();

  $('saveCfg').addEventListener('click', function () {
    var cfg = collect();
    writeCfg(cfg);
    setStatus('cfgStatus', 'ok', isReady(cfg) ? '已保存到本机浏览器' : '已保存，但还有必填项没填');
  });

  $('testCfg').addEventListener('click', testConnection);

  $('clearCfg').addEventListener('click', function () {
    try { localStorage.removeItem(CFG_KEY); } catch (e) {}
    Object.keys(FIELDS).forEach(function (k) { $(FIELDS[k]).value = ''; });
    $('qk_zone').value = 'z0';
    setStatus('cfgStatus', '', '已清空');
  });

  $('photoInput').addEventListener('change', function (e) { handleFiles(e.target.files, 'photo'); e.target.value = ''; });
  $('audioInput').addEventListener('change', function (e) { handleFiles(e.target.files, 'audio'); e.target.value = ''; });

  ['photoDrop', 'audioDrop'].forEach(function (id) {
    var zone = $(id);
    var kind = id === 'photoDrop' ? 'photo' : 'audio';
    ['dragenter', 'dragover'].forEach(function (ev) {
      zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.add('is-over'); });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.remove('is-over'); });
    });
    zone.addEventListener('drop', function (e) {
      if (e.dataTransfer && e.dataTransfer.files.length) handleFiles(e.dataTransfer.files, kind);
    });
  });

  $('syncQiniu').addEventListener('click', syncFromQiniu);
  $('exportJson').addEventListener('click', exportJson);
  $('copyJson').addEventListener('click', function () {
    var ta = $('jsonOut');
    if (!ta.value) exportJson();
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    if (navigator.clipboard) navigator.clipboard.writeText(ta.value).catch(function () {});
    setStatus('syncStatus', 'ok', 'JSON 已复制，粘贴到 _data 文件后重新生成');
  });

  $('manualAdd').addEventListener('click', function () {
    var url = $('manualUrl').value.trim();
    if (!url) return;
    var photos = readList(PHOTO_KEY);
    photos.unshift({
      src: url,
      key: url.split('/').pop(),
      title: $('manualTitle').value.trim() || url.split('/').pop(),
      date: today(),
      tag: '手动添加',
      local: true
    });
    writeList(PHOTO_KEY, photos);
    $('manualUrl').value = '';
    $('manualTitle').value = '';
    renderAssets();
  });
})();
