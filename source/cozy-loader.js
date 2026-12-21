/* Neo-Futuristic Boot Screen & Two-Stage Priority Asset Streamer with V17->Legacy Fallbacks */
(function (root) {
  'use strict';

  var TIPS = [
    '点击地面移动，点人物交谈。按 C 让镜头回到星澈身边。',
    '到「设置」里给星澈换一套 Q 版形象，或在动作坊同时查看两版。',
    '按 Q 查看下一站提示。接下来 60 秒内，闯关奖励增加 25%。',
    '按 G 打开动作轮盘。试试朝附近的伙伴挥手，看看谁会回应你。',
    '完成星桥科技的六站演练后，可以领取一次 120 星币的签约奖励。',
    '去小家找妈妈聊聊，或在沙发上小憩，恢复精神和心情。'
  ];

  var queue = [];
  var inFlight = Object.create(null);
  var waiters = Object.create(null);
  var sourceRegistry = Object.create(null);
  var targetMap = null;
  var bgRunning = false;
  var bgWorkers = 0;

  function toSrcList(val) {
    if (!val) return [];
    if (typeof val === 'string') return [val];
    if (Array.isArray(val)) return val.filter(Boolean);
    var out = [];
    if (val.src) out.push(val.src);
    if (val.fallback) out.push(val.fallback);
    if (val.fallback2) out.push(val.fallback2);
    if (Array.isArray(val.fallbacks)) {
      val.fallbacks.forEach(function (f) { if (f) out.push(f); });
    }
    return out;
  }

  function decodeOne(key, srcOrList) {
    if (targetMap && targetMap[key]) return Promise.resolve(targetMap[key]);
    if (inFlight[key]) return inFlight[key];
    var srcs = toSrcList(srcOrList);
    if (!srcs.length) return Promise.resolve(null);

    var p = new Promise(function (resolve) {
      var idx = 0;
      function finish(im, ok) {
        if (ok && targetMap) targetMap[key] = im;
        delete inFlight[key];
        var list = waiters[key];
        if (list) {
          delete waiters[key];
          list.forEach(function (fn) { try { fn(im); } catch (_) {} });
        }
        resolve(ok ? im : null);
      }
      function tryNext() {
        if (idx >= srcs.length) return finish(null, false);
        var url = srcs[idx++];
        var im = new Image();
        im.onload = function () {
          if (typeof im.decode === 'function') {
            im.decode().then(function () { finish(im, true); }, function () { finish(im, true); });
          } else {
            finish(im, true);
          }
        };
        im.onerror = function () {
          tryNext();
        };
        im.src = url;
      }
      tryNext();
    });
    inFlight[key] = p;
    return p;
  }

  function pumpBackground() {
    if (!bgRunning) return;
    while (bgWorkers < 4 && queue.length) {
      var item = queue.shift();
      if (!item || (targetMap && targetMap[item.key])) continue;
      bgWorkers++;
      decodeOne(item.key, item.srcs).then(function () {
        bgWorkers--;
        pumpBackground();
      });
    }
  }

  function mount(el, title) {
    if (!el || typeof document === 'undefined') {
      return { setProgress: function () {}, finish: function () {}, fail: function () {} };
    }
    el.classList.add('cozy-loader-screen');
    var tipIndex = Math.floor(Math.random() * TIPS.length);
    el.innerHTML =
      '<div class="cozy-loader-card" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">' +
        '<div class="cozy-loader-emblem" aria-hidden="true">' +
          '<svg viewBox="0 0 88 88" width="76" height="76">' +
            '<circle cx="44" cy="44" r="38" fill="#0f172a" stroke="#00e5ff" stroke-width="2.4"/>' +
            '<circle cx="44" cy="44" r="30" fill="none" stroke="#8b5cf6" stroke-width="2" stroke-dasharray="6 5" class="cozy-loader-ring"/>' +
            '<path d="M44 14 L50 36 L72 44 L50 52 L44 74 L38 52 L16 44 L38 36 Z" fill="#00e5ff" stroke="#e0f2fe" stroke-width="1.6" stroke-linejoin="round" class="cozy-loader-star"/>' +
            '<circle cx="44" cy="44" r="5.5" fill="#0f172a" stroke="#00e5ff" stroke-width="2.2"/>' +
          '</svg>' +
        '</div>' +
        '<h2 class="cozy-loader-title">' + (title || '星讯未来街') + '</h2>' +
        '<div class="cozy-loader-track"><div class="cozy-loader-fill" style="width:4%"></div></div>' +
        '<div class="cozy-loader-meta"><span class="cozy-loader-stage">正在准备场景</span><b class="cozy-loader-pct">4%</b></div>' +
        '<p class="cozy-loader-tip">' + TIPS[tipIndex] + '</p>' +
      '</div>';

    var card = el.querySelector('.cozy-loader-card');
    var fill = el.querySelector('.cozy-loader-fill');
    var stage = el.querySelector('.cozy-loader-stage');
    var pctEl = el.querySelector('.cozy-loader-pct');
    var tipEl = el.querySelector('.cozy-loader-tip');

    var tipTimer = setInterval(function () {
      tipIndex = (tipIndex + 1) % TIPS.length;
      if (tipEl) tipEl.textContent = TIPS[tipIndex];
    }, 2800);

    return {
      setProgress: function (done, total, label) {
        var ratio = total > 0 ? Math.max(0.04, Math.min(1, done / total)) : 0.04;
        var pct = Math.round(ratio * 100);
        if (fill) fill.style.width = pct + '%';
        if (pctEl) pctEl.textContent = pct + '%';
        if (card) card.setAttribute('aria-valuenow', String(pct));
        if (stage && label) stage.textContent = label;
      },
      finish: function () {
        clearInterval(tipTimer);
        if (fill) fill.style.width = '100%';
        if (pctEl) pctEl.textContent = '100%';
        if (stage) stage.textContent = '欢迎来到星讯未来街';
        el.classList.add('done');
        el.setAttribute('aria-hidden', 'true');
        if (el.id === 'life-loading') {
          setTimeout(function () { el.hidden = true; }, 320);
        }
      },
      fail: function (msg) {
        clearInterval(tipTimer);
        if (stage) stage.textContent = msg || '场景资源加载中断，请刷新重试';
      }
    };
  }

  function isLegacyUnusedKey(key) {
    return /^(?:rig_hero5_|rig_hero6_|dir_|rig_(?:head|torso|backpack|pelvis|upperarm|forearm|hand|grip|thigh|shin|shoe|wave|pj_)|scene_street$)/.test(key);
  }

  function isDeferredTaskKey(key) {
    return key.indexOf('rig_hero16_task_') === 0;
  }

  function loadProgressive(entries, A, opts) {
    opts = opts || {};
    targetMap = A;
    var activeKeys = new Set(opts.activeKeys || []);
    var critical = [];
    var deferredWave = [];
    var deferredRooms = [];
    var deferredOther = [];

    entries.forEach(function (pair) {
      var key = pair[0], val = pair[1];
      var srcs = toSrcList(val);
      if (!srcs.length) return;
      sourceRegistry[key] = srcs;
      if (activeKeys.has(key)) {
        critical.unshift({ key: key, srcs: srcs });
      } else if (isLegacyUnusedKey(key)) {
        // Legacy unused assets skipped
      } else if (isDeferredTaskKey(key)) {
        if (key.indexOf('_wave_') >= 0) deferredWave.push({ key: key, srcs: srcs });
        else deferredOther.push({ key: key, srcs: srcs });
      } else if (key.indexOf('room_') === 0 || key === 'town' || key === 'life_street' || key === 'life_home') {
        deferredRooms.push({ key: key, srcs: srcs });
      } else {
        critical.push({ key: key, srcs: srcs });
      }
    });

    var total = critical.length;
    var done = 0;
    var onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : function () {};
    onProgress(0, total, '正在读取街区地图…');

    var idx = 0;
    function worker() {
      if (idx >= critical.length) return Promise.resolve();
      var item = critical[idx++];
      return decodeOne(item.key, item.srcs).then(function () {
        done++;
        var stageMsg = done < total * 0.35
          ? '正在绘制街区和房间…'
          : done < total * 0.78
            ? '正在准备星澈和伙伴们的动作…'
            : '正在布置场景…';
        onProgress(done, total, stageMsg);
        return worker();
      });
    }

    var pool = [];
    var concurrency = Math.min(8, Math.max(1, critical.length));
    for (var i = 0; i < concurrency; i++) pool.push(worker());
    // The map and painted player load in parallel. Keep the curtain up
    // until the active player has decoded or its fallback has settled.
    if (root.V17SpriteRig?.preloadPlayer) pool.push(root.V17SpriteRig.preloadPlayer());

    return Promise.all(pool).then(function () {
      // Only the legacy player needs the 60 task images. Keep their URLs
      // available to prioritizeTask without queuing them ahead of rooms.
      queue = root.V17SpriteRig?.isConsultantReady?.()
        ? deferredRooms
        : deferredWave.concat(deferredRooms, deferredOther);
      bgRunning = true;
      pumpBackground();
      return A;
    });
  }

  function prioritize(keys) {
    if (!Array.isArray(keys) || !keys.length) return Promise.resolve();
    var promises = [];
    keys.forEach(function (k) {
      if (targetMap && targetMap[k]) return;
      var qIdx = queue.findIndex(function (x) { return x.key === k; });
      var item = qIdx >= 0 ? queue.splice(qIdx, 1)[0] : null;
      var srcs = item ? item.srcs : sourceRegistry[k];
      if (!srcs && root.ASSET_MANIFEST && root.ASSET_MANIFEST[k]) {
        srcs = toSrcList(root.ASSET_MANIFEST[k]);
      }
      if (srcs && srcs.length) {
        promises.push(decodeOne(k, srcs));
      } else if (inFlight[k]) {
        promises.push(inFlight[k]);
      }
    });
    return Promise.all(promises);
  }

  function isTaskReady(A, view, action) {
    if (root.V17SpriteRig?.isConsultantReady?.() || !A || !view || !action || action === 'idle') return true;
    var v = { SW: 'SE', W: 'E', NW: 'NE' }[view] || view;
    var stem = 'rig_hero16_task_' + v + '_' + action;
    return Boolean(A[stem + '_base'] && A[stem + '_frames']);
  }

  function prioritizeTask(dir, action) {
    if (root.V17SpriteRig?.isConsultantReady?.() || !dir || !action || action === 'idle') return Promise.resolve();
    var v = { SW: 'SE', W: 'E', NW: 'NE' }[dir] || dir;
    var stem = 'rig_hero16_task_' + v + '_' + action;
    return prioritize([stem + '_base', stem + '_frames', stem + '_entry']);
  }

  root.CozyLoader = {
    mount: mount,
    loadProgressive: loadProgressive,
    prioritize: prioritize,
    prioritizeTask: prioritizeTask,
    isTaskReady: isTaskReady
  };
})(typeof window !== 'undefined' ? window : globalThis);
