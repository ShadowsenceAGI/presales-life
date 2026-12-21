/* Character Expression, Action Performance, Cast-B Urban Neighbor World & Social Reactivity
   Works across index.html (Town + 6 Work Rooms) and life.html (Life Street + Home). */
(function (root) {
  'use strict';

  var TAU = Math.PI * 2;
  var DIRS = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'];

  function dirBetween(dx, dy) {
    if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) return 'SE';
    return DIRS[(Math.round(Math.atan2(dx, dy / 0.5) / (Math.PI / 4)) + 8) % 8];
  }

  // =========================================================================
  // 1. Cast-B Dynamic Loader & Portrait Synthesizer
  // =========================================================================
  var castState = {
    legacyScripts: null,
    loadingChars: Object.create(null),
    scene: null,
    sceneLoad: null,
    ready: false,
    readyAt: 0,
    readyChars: Object.create(null),
    charReadyAt: Object.create(null),
    charKeys: Object.create(null),
    loadingKeys: Object.create(null),
    assets: Object.create(null),
    portraits: Object.create(null)
  };

  var mergedAssets = Object.create(null);
  var mergedHostRef = null;
  var mergedHostCount = -1;

  function syncMergedAssets(hostAssets) {
    if (!hostAssets) return mergedAssets;
    var keys = Object.keys(hostAssets);
    if (hostAssets !== mergedHostRef || keys.length !== mergedHostCount) {
      mergedHostRef = hostAssets;
      mergedHostCount = keys.length;
      for (var i = 0; i < keys.length; i++) {
        mergedAssets[keys[i]] = hostAssets[keys[i]];
      }
      var cKeys = Object.keys(castState.assets);
      for (var j = 0; j < cKeys.length; j++) {
        mergedAssets[cKeys[j]] = castState.assets[cKeys[j]];
      }
    }
    return mergedAssets;
  }

  function activeNeighborRig() {
    if (root.V17SpriteRig?.isCastReady()) return root.V17SpriteRig.castRig;
    return root.CastBRig || null;
  }

  function loadScriptOnce(src) {
    return new Promise(function (resolve, reject) {
      if (typeof document === 'undefined') return reject(new Error('no-dom'));
      var existing = document.querySelector('script[data-castb-src="' + src + '"]');
      if (existing) {
        if (existing.dataset.loaded === '1') return resolve();
        existing.addEventListener('load', function () { resolve(); });
        existing.addEventListener('error', reject);
        return;
      }
      var rev = (document.body && document.body.dataset.previewBuild) || 'castb';
      var s = document.createElement('script');
      s.dataset.castbSrc = src;
      s.src = src + '?v=' + encodeURIComponent(rev);
      s.onload = function () { s.dataset.loaded = '1'; resolve(); };
      s.onerror = function () { reject(new Error('Failed to load ' + src)); };
      document.head.appendChild(s);
    });
  }

  function collectImageKeysFromRecord(obj, out) {
    if (!obj || typeof obj !== 'object') return;
    if (typeof obj.key === 'string' && root.CAST_B && root.CAST_B.images && root.CAST_B.images[obj.key]) {
      out.add(obj.key);
    }
    if (Array.isArray(obj)) {
      for (var i = 0; i < obj.length; i++) collectImageKeysFromRecord(obj[i], out);
    } else {
      var ks = Object.keys(obj);
      for (var j = 0; j < ks.length; j++) collectImageKeysFromRecord(obj[ks[j]], out);
    }
  }

  function renderSingleCastPortrait(id, merged) {
    var rig = activeNeighborRig();
    if (typeof document === 'undefined' || !rig || castState.portraits[id]) return;
    var bgPalettes = {
      mom: ['#1e1b4b', '#f59e0b'],
      luo: ['#042f2e', '#10b981'],
      linche: ['#0c1a38', '#00e5ff'],
      granny: ['#052e16', '#34d399'],
      atuo: ['#27160c', '#f59e0b'],
      suke: ['#1e1b4b', '#8b5cf6'],
      xuan: ['#042f2e', '#00e5ff'],
      tang: ['#1e1b4b', '#a855f7']
    };
    try {
      var cv = document.createElement('canvas');
      cv.width = 160;
      cv.height = 160;
      var c = cv.getContext('2d');
      var pal = bgPalettes[id] || ['#0f172a', '#00e5ff'];
      var g = c.createRadialGradient(80, 56, 12, 80, 88, 92);
      g.addColorStop(0, '#1e293b');
      g.addColorStop(0.65, pal[0]);
      g.addColorStop(1, '#050914');
      c.fillStyle = g;
      c.fillRect(0, 0, 160, 160);

      c.fillStyle = 'rgba(15, 23, 42, 0.55)';
      c.beginPath();
      c.arc(80, 82, 62, 0, TAU);
      c.fill();
      c.strokeStyle = pal[1] + 'aa';
      c.lineWidth = 2.0;
      c.stroke();

      var pose = rig.pose(80, 242, 295, 0.35, { npc: id, direction: 'SE', mode: 'wave', walk: false });
      rig.draw(c, merged || mergedAssets, pose);
      castState.portraits[id] = cv.toDataURL('image/png');
    } catch (_) {}
  }

  function loadCastImageKey(key, rev) {
    if (castState.assets[key]) return Promise.resolve();
    if (castState.loadingKeys[key]) return castState.loadingKeys[key];
    var rec = root.CAST_B && root.CAST_B.images && root.CAST_B.images[key];
    var src = typeof rec === 'string' ? rec : (rec && rec.src);
    if (!src) return Promise.resolve();
    var p = new Promise(function (resolve) {
      var im = new Image();
      im.onload = function () {
        castState.assets[key] = im;
        mergedAssets[key] = im;
        resolve();
      };
      im.onerror = function () { resolve(); };
      im.src = src + (src.indexOf('?') >= 0 ? '&' : '?') + 'v=' + encodeURIComponent(rev);
    });
    castState.loadingKeys[key] = p;
    return p;
  }

  function ensureLegacyCastScripts() {
    if (!castState.legacyScripts) {
      castState.legacyScripts = loadScriptOnce('assets/cast-b/base.js')
        .then(function () { return loadScriptOnce('source/cast-b-rig.js'); })
        .then(function () {
          var manifest = root.CAST_B;
          if (!manifest?.images || !root.CastBRig || root.CastBRig === root.V17SpriteRig?.castRig) {
            throw new Error('CastB incomplete');
          }
          Object.keys(manifest.characters || {}).forEach(function (id) {
            var keys = new Set();
            collectImageKeysFromRecord(manifest.characters[id], keys);
            castState.charKeys[id] = Array.from(keys);
          });
        });
    }
    return castState.legacyScripts;
  }

  async function loadCastCharacter(id, hostAssets) {
    var painted = root.V17SpriteRig;
    await painted?.initManifest();
    if (painted?.hasCast(id)) await painted.preload([id]);
    if (!painted?.isCastReady(id)) {
      await ensureLegacyCastScripts();
      var rev = document.body?.dataset.previewBuild || 'castb';
      var keys = castState.charKeys[id];
      if (!keys?.length) return;
      await Promise.all(keys.map(function (key) { return loadCastImageKey(key, rev); }));
    }
    castState.readyChars[id] = true;
    castState.charReadyAt[id] = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
    var portrait = painted?.portraitUrl(id);
    if (portrait) castState.portraits[id] = portrait;
    else renderSingleCastPortrait(id, syncMergedAssets(hostAssets));
  }

  function ensureCastB(hostAssets, sceneId) {
    if (typeof document === 'undefined') return;
    var sid = sceneId || currentSceneId();
    if (castState.scene === sid) return castState.sceneLoad;
    castState.scene = sid;
    var defs = SCENE_NEIGHBORS[sid] || [];
    root.V17SpriteRig?.initManifest?.();
    castState.ready = defs.every(function (d) { return castState.readyChars[d.id]; });
    castState.sceneLoad = Promise.all(defs.map(function (def) {
      return castState.loadingChars[def.id] ||= loadCastCharacter(def.id, hostAssets)
        .catch(function () {}); // Other neighbors can still finish independently.
    })).then(function () {
      if (castState.scene !== sid) return;
      castState.ready = defs.every(function (d) { return castState.readyChars[d.id]; });
      if (castState.ready && defs.length) castState.readyAt = castState.charReadyAt[defs[0].id];
    });
    return castState.sceneLoad;
  }

  function fallbackPortraitFor(npcId) {
    if (!npcId) return 'assets/portraits/ahe_SE.png';
    if (castState.readyChars[npcId] && !castState.portraits[npcId] && activeNeighborRig()) {
      renderSingleCastPortrait(npcId, mergedAssets);
    }
    if (castState.portraits[npcId]) return castState.portraits[npcId];
    if (['ahe', 'guyan', 'xiaolan', 'xiaomai'].indexOf(npcId) >= 0) {
      return 'assets/portraits/' + npcId + '_SE.png';
    }
    return 'assets/portraits/ahe_SE.png';
  }

  function portraitFor(npcId) {
    if (!npcId) return '';
    var painted = root.V17SpriteRig?.portraitUrl(npcId);
    if (painted) return painted;
    if (['ahe', 'guyan', 'xiaolan', 'xiaomai'].indexOf(npcId) >= 0) {
      return 'assets/portraits/' + npcId + '_SE.png';
    }
    return castState.portraits[npcId] || 'assets/portraits/ahe_SE.png';
  }

  // =========================================================================
  // 2. Per-Actor Expression, Hop, Squash-Stretch & Emote State
  // =========================================================================
  var actorStates = Object.create(null);
  var clockNow = 0;

  function getActorState(key) {
    var s = actorStates[key];
    if (!s) {
      s = {
        hopStart: -10,
        hopDur: 0.42,
        hopHeight: 13,
        blushUntil: -10,
        emote: null,       // { kind, born, life }
        greetUntil: -10,
        wasNearHero: false,
        celebrateUntil: -10,
        speechOverride: null, // { text, until, accent }
        socialCoolUntil: 0
      };
      actorStates[key] = s;
    }
    return s;
  }

  function triggerHop(key, height, dur) {
    var s = getActorState(key);
    s.hopStart = clockNow;
    s.hopHeight = height || 13;
    s.hopDur = dur || 0.42;
  }

  function triggerEmote(key, kind, life, withBlush, hopH) {
    var s = getActorState(key);
    s.emote = { kind: kind || 'joy', born: clockNow, life: life || 2.2 };
    if (withBlush) s.blushUntil = Math.max(s.blushUntil, clockNow + (life || 2.4));
    if (hopH) triggerHop(key, hopH, 0.42);
  }

  function triggerSpeech(key, text, dur, accent) {
    var s = getActorState(key);
    s.speechOverride = { text: text, until: clockNow + (dur || 3.0), accent: accent || '#e06d53' };
  }

  function speechFor(key, t) {
    const speech = actorStates[key]?.speechOverride;
    return speech?.until > t ? speech.text : '';
  }

  function computeBounce(key, t) {
    var s = actorStates[key];
    if (!s) return { jumpY: 0, sx: 1, sy: 1 };
    var age = t - s.hopStart;
    if (age < 0 || age > s.hopDur) return { jumpY: 0, sx: 1, sy: 1 };
    var p = age / s.hopDur;
    // Pure crisp vertical chibi hop (strictly uniform 1:1 scale — ZERO sprite stretching/deformation!)
    var jumpY = Math.sin(p * Math.PI) * Math.min(11, s.hopHeight || 9);
    return { jumpY: jumpY, sx: 1, sy: 1 };
  }

  // =========================================================================
  // 3. Head-Locked Facial Overlays (Blush, Sweat, Sparkles & RPG Badges)
  // =========================================================================
  function extractHeadWorld(pose, rigKind, bounce) {
    if (!pose) return null;
    var hx, hy, headH, view, effFlip;
    if (pose.consultantHead) {
      ({ x:hx, y:hy, h:headH, view, flip:effFlip } = pose.consultantHead);
    } else if (pose.kind === 'painted-cast') {
      hx = pose.x;
      hy = pose.y - pose.h * .72;
      headH = pose.h * .37;
      var dir = pose.options.direction || 'SE';
      view = ({ SW: 'SE', W: 'E', NW: 'NE' })[dir] || dir;
      effFlip = dir.includes('W') ? -1 : 1;
    } else if (rigKind === 'castb' && pose.mirrorSource) {
      var src = pose.mirrorSource;
      if (!src.bones || !src.bones.head) return null;
      hx = 2 * pose.x - (src.x + src.bones.head.x * src.scale);
      hy = src.y + src.bones.head.y * src.scale;
      headH = ((src.npc && src.npc.profile && src.npc.profile.head) || 68) * src.scale;
      view = (src.gait3d && src.gait3d.view) || 'SE';
      effFlip = -((src.gait3d && src.gait3d.flip) || 1);
    } else {
      if (!pose.bones || !pose.bones.head) return null;
      hx = pose.x + pose.bones.head.x * pose.scale;
      hy = pose.y + pose.bones.head.y * pose.scale;
      var rawHead = rigKind === 'hero'
        ? ((pose.gait3d && pose.gait3d.profile && (pose.gait3d.profile.headH || pose.gait3d.profile.head)) || 86)
        : ((pose.npc && pose.npc.profile && pose.npc.profile.head) || 80);
      headH = rawHead * pose.scale;
      view = (pose.gait3d && pose.gait3d.view) || 'SE';
      effFlip = (pose.gait3d && pose.gait3d.flip) || 1;
    }

    if (bounce) {
      hx = pose.x + (hx - pose.x) * bounce.sx;
      hy = pose.y - bounce.jumpY + (hy - pose.y) * bounce.sy;
      headH *= bounce.sy;
    }
    return { x: hx, y: hy, h: headH, view: view, flip: effFlip };
  }

  function drawCheekBlush(c, cx, cy, rx, ry, alpha) {
    c.save();
    c.globalAlpha = alpha;
    var g = c.createRadialGradient(cx, cy, 0.5, cx, cy, rx * 1.35);
    g.addColorStop(0, 'rgba(255, 112, 116, 0.56)');
    g.addColorStop(0.65, 'rgba(255, 132, 128, 0.24)');
    g.addColorStop(1, 'rgba(255, 132, 128, 0)');
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(cx, cy, rx * 1.35, ry * 1.35, 0, 0, TAU);
    c.fill();

    // Cute hand-inked diagonal blush ticks //
    c.strokeStyle = 'rgba(218, 78, 86, 0.52)';
    c.lineWidth = Math.max(1.1, rx * 0.16);
    c.lineCap = 'round';
    var d = rx * 0.28;
    c.beginPath();
    c.moveTo(cx - d * 0.6, cy + ry * 0.35);
    c.lineTo(cx - d * 0.1, cy - ry * 0.35);
    c.moveTo(cx + d * 0.2, cy + ry * 0.35);
    c.lineTo(cx + d * 0.7, cy - ry * 0.35);
    c.stroke();
    c.restore();
  }

  function drawRpgEmoteBadge(c, bx, by, kind, age, life, scale) {
    var p = age / life;
    if (p < 0 || p >= 1) return;
    var pop = p < 0.14
      ? 0.35 + Math.sin((p / 0.14) * (Math.PI * 0.65)) * 0.82
      : p > 0.82
        ? Math.max(0, (1 - p) / 0.18)
        : 1 + Math.sin(age * 5.5) * 0.05;
    var s = (scale || 1) * pop;
    if (s <= 0.03) return;

    c.save();
    c.translate(bx, by - Math.min(8, age * 6));
    c.scale(s, s);

    // Carbon Dark-Glass cyber thought/reaction badge
    c.fillStyle = 'rgba(2, 6, 23, 0.45)';
    c.beginPath();
    c.arc(1, 2.5, 15.5, 0, TAU);
    c.fill();

    c.fillStyle = 'rgba(10, 18, 34, 0.92)';
    c.strokeStyle = '#00e5ff';
    c.lineWidth = 1.8;
    c.beginPath();
    c.arc(0, 0, 15, 0, TAU);
    c.fill();
    c.stroke();

    c.fillStyle = 'rgba(10, 18, 34, 0.92)';
    c.beginPath();
    c.arc(-11, 11, 3.8, 0, TAU);
    c.fill();
    c.stroke();

    // Hand-drawn RPG emotion glyph inside!
    c.lineCap = 'round';
    c.lineJoin = 'round';
    if (kind === 'notice') {
      c.strokeStyle = '#00e5ff';
      c.lineWidth = 3.2;
      c.beginPath();
      c.moveTo(0, -7.5);
      c.lineTo(0, 1.5);
      c.stroke();
      c.fillStyle = '#00e5ff';
      c.beginPath();
      c.arc(0, 6.8, 2.1, 0, TAU);
      c.fill();
    } else if (kind === 'love') {
      c.fillStyle = '#fb7185';
      c.strokeStyle = '#0f172a';
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(0, 6.8);
      c.bezierCurveTo(-9.5, 0.5, -8.5, -7.5, -3.5, -7.5);
      c.bezierCurveTo(-0.8, -7.5, 0, -4.5, 0, -4.5);
      c.bezierCurveTo(0, -4.5, 0.8, -7.5, 3.5, -7.5);
      c.bezierCurveTo(8.5, -7.5, 9.5, 0.5, 0, 6.8);
      c.closePath();
      c.fill();
      c.stroke();
    } else if (kind === 'music') {
      c.strokeStyle = '#10b981';
      c.fillStyle = '#10b981';
      c.lineWidth = 2.4;
      c.beginPath();
      c.ellipse(-2.5, 4.5, 4.2, 3, -0.35, 0, TAU);
      c.fill();
      c.beginPath();
      c.moveTo(1.2, 4);
      c.lineTo(1.2, -7);
      c.quadraticCurveTo(6.8, -5.5, 6.2, -1);
      c.stroke();
    } else if (kind === 'idea') {
      c.fillStyle = '#fbbf24';
      c.strokeStyle = '#0f172a';
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(0, -2.2, 6.2, Math.PI * 0.78, Math.PI * 0.22, false);
      c.lineTo(2.6, 5.2);
      c.lineTo(-2.6, 5.2);
      c.closePath();
      c.fill();
      c.stroke();
      c.strokeStyle = '#fbbf24';
      c.beginPath();
      c.moveTo(-2.4, 7.6);
      c.lineTo(2.4, 7.6);
      c.stroke();
    } else if (kind === 'think') {
      for (var di = -1; di <= 1; di++) {
        var lift = Math.sin(age * 6 - di * 1.1) * 2;
        c.fillStyle = '#7dd3fc';
        c.beginPath();
        c.arc(di * 5.2, lift, 2.1, 0, TAU);
        c.fill();
      }
    } else if (kind === 'sweat') {
      c.fillStyle = '#38bdf8';
      c.strokeStyle = '#0f172a';
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(0, -7.5);
      c.bezierCurveTo(6.5, 0, 6, 7.2, 0, 7.2);
      c.bezierCurveTo(-6, 7.2, -6.5, 0, 0, -7.5);
      c.closePath();
      c.fill();
      c.stroke();
    } else if (kind === 'sleep') {
      c.fillStyle = '#a78bfa';
      c.font = '900 11px "PingFang SC", sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('Zzz', 0, 0.5);
    } else if (kind === 'fire') {
      c.fillStyle = '#f59e0b';
      c.strokeStyle = '#0f172a';
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(0, -8);
      c.bezierCurveTo(7, -1, 6.5, 7, 0, 7.5);
      c.bezierCurveTo(-6.5, 7, -7, -1, 0, -8);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = '#fde68a';
      c.beginPath();
      c.arc(0, 3, 2.8, 0, TAU);
      c.fill();
    } else {
      c.fillStyle = '#00e5ff';
      c.strokeStyle = '#0f172a';
      c.lineWidth = 1.4;
      c.beginPath();
      var r = 8;
      c.moveTo(0, -r);
      c.quadraticCurveTo(1.6, -1.6, r, 0);
      c.quadraticCurveTo(1.6, 1.6, 0, r);
      c.quadraticCurveTo(-1.6, 1.6, -r, 0);
      c.quadraticCurveTo(-1.6, -1.6, 0, -r);
      c.closePath();
      c.fill();
      c.stroke();
    }

    c.restore();
  }

  function drawFaceAndEmote(c, actorKey, pose, rigKind, t, implicitAction) {
    var head = extractHeadWorld(pose, rigKind, computeBounce(actorKey, t));
    if (!head) return;
    root.CozyWorld?.reserveHead?.(head);
    var s = getActorState(actorKey);
    var headScale = Math.max(0.75, Math.min(1.35, head.h / 72));

    // Determine blush strength (explicit blush OR joyful/greeting actions)
    var actionBlush = (implicitAction === 'wave' || implicitAction === 'celebrate' || implicitAction === 'offerbook' || implicitAction === 'offerplan') ? 0.72 : 0;
    var timerBlush = s.blushUntil > t ? Math.min(1, (s.blushUntil - t) / 0.5) : 0;
    var blush = Math.max(actionBlush, timerBlush);

    // Draw cheek blush ONLY on front/oblique/side views (never rear views NE / N!)
    if (blush > 0.05 && (head.view === 'S' || head.view === 'SE' || head.view === 'E')) {
      var cheekY = head.y + head.h * (pose.consultantHead ? .34 : -.26);
      var rx = head.h * 0.095, ry = head.h * 0.055;
      if (head.view === 'S') {
        drawCheekBlush(c, head.x - head.h * 0.19, cheekY, rx, ry, blush);
        drawCheekBlush(c, head.x + head.h * 0.19, cheekY, rx, ry, blush);
      } else if (head.view === 'SE') {
        drawCheekBlush(c, head.x - head.flip * head.h * 0.08, cheekY + 1, rx, ry, blush);
        drawCheekBlush(c, head.x + head.flip * head.h * 0.21, cheekY - 1, rx * 0.72, ry * 0.85, blush * 0.85);
      } else if (head.view === 'E') {
        drawCheekBlush(c, head.x + head.flip * head.h * 0.07, cheekY + 1, rx * 0.92, ry, blush);
      }
    }

    // Floating cheek sparkle when joyful
    if (blush > 0.55 && head.view !== 'N' && head.view !== 'NE') {
      var spX = head.x + head.flip * head.h * 0.34;
      var spY = head.y + head.h * (pose.consultantHead ? .22 : -.42) + Math.sin(t * 4.5) * 3;
      if (root.CozyScenes) root.CozyScenes.drawStarTwinkle(c, spX, spY, 5.5 * headScale, t * 3.8, '#00e5ff');
    }

    // Explicit emote OR ambient work-thought badge
    var em = s.emote && (t - s.emote.born < s.emote.life) ? s.emote : null;
    if (!em && implicitAction && implicitAction !== 'idle' && implicitAction !== 'walk' && implicitAction !== 'run') {
      var ambCycle = (t + (actorKey.length * 1.37)) % 8.5;
      if (ambCycle < 2.2) {
        var autoKind = implicitAction === 'think' ? 'think'
          : (implicitAction === 'scan' || implicitAction === 'tablet' || implicitAction === 'check') ? 'idea'
          : (implicitAction === 'carrybox' || implicitAction === 'repair') ? 'sweat'
          : implicitAction === 'wave' ? 'music'
          : implicitAction === 'celebrate' ? 'joy'
          : null;
        if (autoKind) em = { kind: autoKind, born: t - ambCycle, life: 2.2 };
      }
    }

    if (em) {
      var bx = head.x + head.h * 0.46;
      var by = head.y - head.h * 0.86;
      drawRpgEmoteBadge(c, bx, by, em.kind, t - em.born, em.life, headScale * 0.92);
    }

    // Floating NOVA-AI Mini-Drone companion beside the hand-painted Hero
    if (actorKey === 'hero') {
      // Fly over the crown on a change of side. The drone keeps its own
      // clock, so reversing mid-turn cannot teleport it across the face.
      var targetSide = head.flip < 0 ? 1 : -1;
      var dt = t - s.droneAt;
      if (!(dt >= 0 && dt < .4)) s.droneSide = targetSide;
      else s.droneSide += (targetSide - s.droneSide) * (1 - Math.exp(-dt * 7));
      s.droneAt = t;
      var arc = 1 - s.droneSide * s.droneSide;
      var dx = head.x + s.droneSide * head.h * .72 + Math.sin(t * 2.1) * 3.5;
      var dy = head.y - head.h * (.48 + .39 * arc) + Math.sin(t * 3.4) * 4.2;
      var ds = headScale * 0.86;
      c.save();
      c.translate(dx, dy);
      c.scale(ds, ds);
      var glow = c.createRadialGradient(0, 0, 2, 0, 0, 17);
      glow.addColorStop(0, 'rgba(0, 229, 255, 0.36)');
      glow.addColorStop(1, 'rgba(0, 229, 255, 0)');
      c.fillStyle = glow;
      c.beginPath(); c.arc(0, 0, 17, 0, TAU); c.fill();
      // Antenna
      c.strokeStyle = '#38bdf8'; c.lineWidth = 1.6; c.lineCap = 'round';
      c.beginPath(); c.moveTo(0, -8); c.lineTo(0, -13); c.stroke();
      c.fillStyle = '#00e5ff'; c.beginPath(); c.arc(0, -13.5, 2.0, 0, TAU); c.fill();
      // Sleek white-titanium shell
      c.fillStyle = '#f8fafc'; c.strokeStyle = '#0f172a'; c.lineWidth = 1.6;
      c.beginPath(); c.ellipse(0, 0, 11.5, 8.2, 0, 0, TAU); c.fill(); c.stroke();
      // Dark glass visor
      c.fillStyle = '#0f172a';
      c.beginPath(); c.ellipse(0, 0.4, 8.4, 4.9, 0, 0, TAU); c.fill();
      // Glowing cyan AI eyes
      c.fillStyle = '#00e5ff';
      c.beginPath(); c.arc(-3.2, 0.2, 1.8, 0, TAU); c.arc(3.2, 0.2, 1.8, 0, TAU); c.fill();
      // Tiny holo thrusters
      c.fillStyle = 'rgba(0, 229, 255, 0.65)';
      c.beginPath(); c.ellipse(0, 9.5, 4.6, 1.5, 0, 0, TAU); c.fill();
      c.restore();
    }
  }

  function drawRiggedActor(c, actorKey, t, anchorX, anchorY, drawCallback) {
    var b = computeBounce(actorKey, t);
    c.save();
    if (b.jumpY > 0.05) {
      c.translate(0, -b.jumpY);
    }
    var pose = drawCallback();
    c.restore();
    return pose;
  }

  // =========================================================================
  // 4. Hero Action Performance & 6-Slice Cozy Radial Menu
  // =========================================================================
  var HERO_ACTIONS = [
    { id: 'wave', icon: '👋', label: '热情招手', rigMode: 'wave', emote: 'music', dur: 2.6, hop: 14, msg: '👋 嗨！今天也请多关照 ♪' },
    { id: 'cheer', icon: '🎉', label: '雀跃欢呼', rigMode: 'wave', emote: 'joy', dur: 2.8, hop: 19, msg: '🎉 太棒啦！干劲满满 ✦' },
    { id: 'read', icon: '📖', label: '翻阅手账', rigMode: 'read', emote: 'idea', dur: 3.4, hop: 0, msg: '📖 翻看手账，梳理关键线索…' },
    { id: 'reach', icon: '✨', label: '灵感展示', rigMode: 'reach', emote: 'spark', dur: 2.8, hop: 11, msg: '💡 有了！这个方案切入点超赞！' },
    { id: 'carry', icon: '📁', label: '抱起案卷', rigMode: 'carry', emote: 'fire', dur: 3.2, hop: 0, msg: '📁 资料齐备，随时准备上场！' },
    { id: 'relax', icon: '☕', label: '深呼吸小憩', rigMode: 'idle', emote: 'love', dur: 2.6, hop: 0, msg: '☕ 深呼吸一口，心情舒畅 ♥' }
  ];

  var heroPerf = null; // { actionId, rigMode, born, dur, dirOverride }
  var lastRelaxStatAt = -30;
  var wheelEl = null;
  var wheelOpen = false;

  function currentSceneId() {
    if (typeof document === 'undefined') return 'town';
    if (document.querySelector('#life-scene')) {
      return (root.LifePreview && root.LifePreview.state && root.LifePreview.state.scene) || 'street';
    }
    if (document.body && document.body.dataset.overview === 'true') return 'town';
    return (root.IndoorPreview && root.IndoorPreview.state && root.IndoorPreview.state.room) || 'intel';
  }

  function currentHeroPos() {
    var sid = currentSceneId();
    if (sid === 'town') return root.CozyWorld && root.CozyWorld.townHero;
    if (sid === 'street' || sid === 'home') return root.LifePreview && root.LifePreview.state && root.LifePreview.state.hero;
    return root.IndoorPreview && root.IndoorPreview.state && root.IndoorPreview.state.hero;
  }

  const greetingReplies = {
    mom: '回来啦，歇会儿吧。',
    luo: '给你留了个饭团。',
    linche: '早啊，今天去哪儿？',
    granny: '慢点跑，闻闻桂花香。',
    atuo: '来比一局？',
    suke: '手冲咖啡刚泡好。',
    xuan: '今天也有好心情呀。',
    tang: '设备调好了，放心试。',
    ahe: '等你来聊聊新发现。',
    guyan: '一起过一遍方案？',
    xiaolan: '等会儿来排练吧！',
    xiaomai: '交付清单发你了。'
  };

  function performHeroAction(actionId) {
    var spec = HERO_ACTIONS.find(function (a) { return a.id === actionId; }) || HERO_ACTIONS[0];
    var h = currentHeroPos();
    var sid = currentSceneId();
    closeActionWheel();

    heroPerf = {
      id: spec.id,
      rigMode: spec.rigMode,
      born: clockNow,
      dur: spec.dur,
      dirOverride: null
    };

    triggerEmote('hero', spec.emote, spec.dur, true, spec.hop);
    if (spec.id === 'cheer') {
      setTimeout(function () { triggerHop('hero', 16, 0.38); }, 360);
      root.CozyCamera?.confettiBurst?.();
    }

    if (h) {
      var lift = sid === 'home' ? 255 : sid === 'town' ? 145 : 188;
      // Rest has its own result (including cooldown and storage failures).
      if (spec.id !== 'relax') root.CozyWorld?.spawnPopup?.(spec.msg, h.x, h.y - lift, '#fff4c2');
      root.CozyWorld?.spawnRipple?.(h.x, h.y, spec.id === 'relax' ? '#ef8b80' : '#74c2b1');

      // Bystanders acknowledge the gesture. Only the closest person
      // speaks, and only while this exchange is still happening.
      if (spec.id === 'wave' || spec.id === 'cheer' || spec.id === 'reach') {
        let nearest = null, nearestD = 340;
        for (const npc of collectSceneNpcPositions(sid, clockNow)) {
          const d = Math.hypot(npc.x - h.x, npc.y - h.y);
          if (d >= 340) continue;
          if (d < nearestD) { nearestD = d; nearest = npc; }
          const st = getActorState(npc.actorKey);
          st.blushUntil = clockNow + 2.2;
        }
        if (nearest) {
          heroPerf.dirOverride = dirBetween(nearest.x - h.x, nearest.y - h.y);
          const exchange = heroPerf;
          const partner = getActorState(nearest.actorKey);
          partner.greetUntil = clockNow + 3;
          partner.replyUntil = clockNow + 0.5;
          setTimeout(function () {
            if (exchange !== heroPerf || currentSceneId() !== sid || conversationTarget()) return;
            partner.replyUntil = clockNow + 3.5;
            triggerEmote(nearest.actorKey, spec.id === 'cheer' ? 'love' : 'music', 2.4, true, 7);
            triggerSpeech(nearest.actorKey, greetingReplies[nearest.id] || '嗨，今天也加油！', 3.5, nearest.accent);
            root.CozyAudio?.voice?.(nearest.id);
          }, 410);
        }
      }

      if (spec.id === 'relax') {
        const wait = Math.ceil(12 - (clockNow - lastRelaxStatAt));
        if (wait > 0) {
          root.CozyWorld?.spawnPopup?.('再等 ' + wait + ' 秒就能恢复状态', h.x, h.y - lift, '#ffe699');
        } else if (grantCareBoost(4, 6, 'breath')) {
          lastRelaxStatAt = clockNow;
        }
      }
    }
    root.CozyAudio?.sparkle?.();
  }

  function quickGreet() {
    performHeroAction('wave');
  }

  function applyHeroPose(hero, opts, t, A) {
    if (conversationTarget() && hero && !hero.walking) {
      opts.direction = dirBetween(speaker.x - hero.x, speaker.y - hero.y);
      opts.route = undefined;
    }
    if (!heroPerf) return t;
    if (hero && hero.walking) {
      heroPerf = null;
      return t;
    }
    var elapsed = t - heroPerf.born;
    if (elapsed < 0 || elapsed >= heroPerf.dur) {
      heroPerf = null;
      return t;
    }
    // Detach any lingering stop-settle route so the authored V16 acting plate faces cleanly without flipping
    var effDir = heroPerf.dirOverride || opts.direction || (hero && hero.dir) || 'SE';
    opts.route = undefined;
    opts.walk = false;
    opts.direction = effDir;
    if (!heroPerf.dirOverride && /^(N|NE|NW|E|W)$/.test(effDir)) {
      effDir = /W/.test(effDir) ? 'SW' : 'SE';
      opts.direction = effDir;
    }
    if (heroPerf.id === 'relax') {
      opts.paintedAction = 'relax';
      opts.envelope=1;
      opts.actionElapsed=elapsed;
      return t;
    }
    if (heroPerf.rigMode === 'idle') return t;
    // Never fall through to distorted legacy fallback if V16 acting plates are still streaming
    if (A && root.CozyLoader && !root.CozyLoader.isTaskReady(A, effDir, heroPerf.rigMode)) {
      root.CozyLoader.prioritizeTask(effDir, heroPerf.rigMode);
      return t;
    }
    if (heroPerf.id === 'cheer') opts.paintedAction = 'celebrate';
    if (root.RoomScene && root.HeroRig) {
      return root.RoomScene.perform(opts, heroPerf.rigMode, elapsed, heroPerf.dur);
    }
    opts.mode = heroPerf.rigMode;
    opts.actionElapsed = elapsed;
    opts.envelope = Math.sin(Math.min(1, elapsed / heroPerf.dur) * Math.PI);
    return t;
  }

  function ensureWheelDom() {
    if (wheelEl || typeof document === 'undefined') return wheelEl;
    wheelEl = document.createElement('div');
    wheelEl.className = 'cozy-action-wheel';
    wheelEl.hidden = true;
    wheelEl.setAttribute('role', 'menu');
    wheelEl.setAttribute('aria-label', '主角动作与表情轮盘');

    var centerBtn = document.createElement('button');
    centerBtn.type = 'button';
    centerBtn.className = 'cozy-wheel-center';
    centerBtn.innerHTML = '<span>×</span><small>收起</small>';
    centerBtn.onclick = function (e) { e.stopPropagation(); root.CozyAudio?.click?.(); closeActionWheel(); };
    wheelEl.appendChild(centerBtn);

    HERO_ACTIONS.forEach(function (act, idx) {
      var ang = (-Math.PI / 2) + (idx * TAU) / HERO_ACTIONS.length;
      var radius = 92;
      var bx = Math.cos(ang) * radius;
      var by = Math.sin(ang) * radius;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'cozy-wheel-item';
      b.dataset.heroAction = act.id;
      b.style.setProperty('--wx', bx.toFixed(1) + 'px');
      b.style.setProperty('--wy', by.toFixed(1) + 'px');
      b.innerHTML = '<i>' + act.icon + '</i><b>' + act.label + '</b>';
      b.onclick = function (e) {
        e.stopPropagation();
        root.CozyAudio?.click?.();
        performHeroAction(act.id);
      };
      wheelEl.appendChild(b);
    });

    document.body.appendChild(wheelEl);
    document.addEventListener('pointerdown', function (e) {
      if (wheelOpen && wheelEl && !wheelEl.contains(e.target) && !e.target.closest('#cozy-emote-btn')) {
        closeActionWheel();
      }
    });
    return wheelEl;
  }

  function openActionWheel(screenX, screenY) {
    var el = ensureWheelDom();
    if (!el) return;
    if (wheelOpen) {
      closeActionWheel();
      return;
    }
    var h = currentHeroPos();
    var sid = currentSceneId();
    var pt = (Number.isFinite(screenX) && Number.isFinite(screenY))
      ? { x: screenX, y: screenY }
      : (h && root.CozyCamera ? root.CozyCamera.worldToScreen(h.x, h.y - (sid === 'home' ? 135 : 95)) : { x: root.innerWidth * 0.5, y: root.innerHeight * 0.5 });

    var pad = 136;
    var cx = Math.max(pad, Math.min(root.innerWidth - pad, pt.x));
    var cy = Math.max(pad, Math.min(root.innerHeight - pad, pt.y));
    el.style.left = cx.toFixed(1) + 'px';
    el.style.top = cy.toFixed(1) + 'px';
    el.hidden = false;
    wheelOpen = true;
    root.CozyAudio?.hover?.();
  }

  function closeActionWheel() {
    if (!wheelEl) return;
    wheelEl.hidden = true;
    wheelOpen = false;
  }

  // =========================================================================
  // 5. Cast-B Neighbor Placements, Patrols & Rich Interactive Dialogues
  // =========================================================================
  function roomGuest(id) {
    const guest=root.RoomData?.rooms.find(r=>r.id===id)?.guest;
    if(!guest)return {};
    return {x:guest.at[0], y:guest.at[1], talkSpot:guest.talk};
  }
  var SCENE_NEIGHBORS = {
    home: [
      {
        id: 'mom', name: '妈妈 · 林暖', role: '温柔的家人',
        x: 885, y: 548, h: 258, dir: 'SW',
        talkSpot: [775, 605],
        bubble: '🍲 银耳甜汤温着呢', accent: '#e06d53',
        lines: [
          '回来啦！今天在星讯未来街跑了那么多工坊，嗓子累不累呀？',
          '厨房灶上给你温着冰糖银耳莲子羹，喝一碗暖暖胃，累了就去橙色沙发上歇会儿。'
        ],
        actions: [
          { id: 'care:mom_soup', label: '🍲 喝碗妈妈煨的甜汤（精神+15 · 心情+15）' },
          { id: 'care:home_sofa', label: '🛋️ 去橙色沙发小憩片刻' },
          { id: 'close', label: '🥰 谢谢妈妈，我去整理藏品' }
        ]
      }
    ],
    street: [
      {
        id: 'luo', name: '罗叔', role: '便利店补给员',
        x: 705, y: 412, h: 184, dir: 'SE',
        talkSpot: [755, 485],
        bubble: '🍙 热乎饭团刚补货', accent: '#159e8a',
        lines: [
          '下班辛苦啦！街坊们最爱吃的星海鲑鱼饭团，我刚给你留了两份在头排。',
          '口渴的话先喝杯罗叔泡的暖大麦茶，不收星币，邻里之间客气啥！'
        ],
        actions: [
          { id: 'goto:shop', label: '🏪 打开便利店货架' },
          { id: 'care:luo_tea', label: '🍵 喝杯罗叔请的大麦茶（精神+10 · 心情+8）' },
          { id: 'close', label: '👋 谢谢罗叔！' }
        ]
      },
      {
        id: 'atuo', name: '阿拓', role: '星讯街机店主',
        x: 1285, y: 495, h: 184, dir: 'SW',
        talkSpot: [1225, 565],
        bubble: '🕹️ 挑战高分赢徽章', accent: '#db9530',
        lines: [
          '哟！今天两台街机的摇杆和微动开关我都上过油，手感丝滑到飞起！',
          '打地鼠击中10只，或者星格方块消掉2行，就能拿走店长认证纪念徽章！'
        ],
        actions: [
          { id: 'goto:mole', label: '🔨 去玩星讯打地鼠' },
          { id: 'goto:blocks', label: '🧱 去玩星格方块' },
          { id: 'close', label: '🔥 先转一圈热热身' }
        ]
      },
      {
        id: 'suke', name: '苏珂', role: '街角手冲咖啡师',
        x: 905, y: 672, h: 180, dir: 'SW',
        talkSpot: [835, 695],
        bubble: '☕ 桂花柑橘冷萃', accent: '#c97b3d',
        lines: [
          '晚风配桂花香刚刚好。晚上这壶是低因柑橘特调，喝完也能睡个好觉。',
          '来尝一小杯试饮吧，顺便听听公园树叶沙沙响。'
        ],
        actions: [
          { id: 'care:suke_coffee', label: '☕ 品尝桂花柑橘手冲（精神+12 · 心情+10）' },
          { id: 'goto:park', label: '❀ 在公园长椅野餐' },
          { id: 'close', label: '♪ 香气太治愈了' }
        ]
      },
      {
        id: 'xuan', name: '许安', role: '社区健康医生',
        patrol: [[445, 635], [615, 555]], speed: 74, h: 184,
        talkSpot: [535, 645],
        bubble: '🌿 晚步放松肩颈', accent: '#4f9a85',
        lines: [
          '售前顾问最容易低头看材料太久，斜方肌可不能一直绷着呀。',
          '来，肩膀往后画三个大圈，深吸气——是不是整个人都轻快起来了？'
        ],
        actions: [
          { id: 'care:xuan_stretch', label: '🌿 跟着许医生舒展肩颈（精神+12 · 心情+12）' },
          { id: 'close', label: '😊 肩膀舒服多啦' }
        ]
      }
    ],
    town: [
      {
        id: 'linche', name: '林澈', role: '未来街社区巡警',
        patrol: [[674, 536], [820, 467]], speed: 78, h: 154,
        bubble: '🛡️ 街区平安执勤', accent: '#3b73c9',
        lines: [
          '早安！今天未来街六大工坊秩序井然，客户访客络绎不绝呢。',
          '想拿大单的话，建议先去东北角「01 情报站」搜集线索，再去方案与标书工坊推进！'
        ],
        actions: [
          { id: 'enter:intel', label: '📡 进入 01 情报站' },
          { id: 'care:linche_cheer', label: '🫡 击掌鼓劲（精神+4 · 心情+10）' },
          { id: 'close', label: '👋 巡逻辛苦啦' }
        ]
      },
      {
        id: 'granny', name: '叶婆婆', role: '街心花园园丁',
        x: 577, y: 740, h: 141, dir: 'SW',
        bubble: '✿ 喷泉边桂花香', accent: '#6a9e48',
        lines: [
          '孩子慢点走，好项目就像婆婆种的四季桂，根扎得实，花自然开得满街香。',
          '这小枝刚修剪下来的金桂送给你，祝你今天顺顺利利签下心仪的单子！'
        ],
        actions: [
          { id: 'care:granny_flower', label: '✿ 收下婆婆的金桂小枝（心情+12 · 精神+6）' },
          { id: 'enter:library', label: '🍵 去复盘书屋闻茶香' },
          { id: 'close', label: '♥ 谢谢叶婆婆' }
        ]
      }
    ],
    intel: [
      {
        id: 'linche', name: '林澈', role: '外勤线索联络官',
        ...roomGuest('intel'), h: 186, dir: 'NW',
        bubble: '✦ 园区一线动态', accent: '#2889b8',
        lines: [
          '刚从客户产业园巡访回来，顺路给小岚和你们捎条热乎情报！',
          '客户最近特别看重「跨部门数据互通」与「分期稳妥上线」，筛线索时记得重点留意哦。'
        ],
        actions: [
          { id: 'challenge', label: '🎮 开启情报雷达闯关' },
          { id: 'care:linche_info', label: '🤝 感谢林澈的一线情报（心情+8）' },
          { id: 'close', label: '✦ 记在手账上啦' }
        ]
      }
    ],
    tender: [
      {
        id: 'luo', name: '罗叔', role: '暖心后勤店长',
        ...roomGuest('tender'), h: 186, dir: 'NE',
        bubble: '🍙 审标能量饭团', accent: '#3568cf',
        lines: [
          '听说你们在逐条核对标书红线条款，最费眼力啦，罗叔特意送来热豆浆！',
          '越到盖章关头越要心平气和，把星号偏离项一条条核清，准能稳稳拿下！'
        ],
        actions: [
          { id: 'challenge', label: '📜 开启标书审校闯关' },
          { id: 'care:luo_soy', label: '🥛 喝口热豆浆提提神（精神+12 · 心情+8）' },
          { id: 'close', label: '🙌 谢谢罗叔惦记' }
        ]
      }
    ],
    solution: [
      {
        id: 'suke', name: '苏珂', role: '驻场特调咖啡师',
        ...roomGuest('solution'), h: 184, dir: 'NW',
        bubble: '☕ 灵感手冲补给', accent: '#d97a38',
        lines: [
          '顾言邀我带手冲壶过来驻场，给你们的架构共创添一点耶加雪菲的茉莉花香！',
          '搭方案卡片时记得「抓痛点、配模块、稳分期」，逻辑闭环最打动人。'
        ],
        actions: [
          { id: 'challenge', label: '📐 开启方案蓝图配卡' },
          { id: 'care:suke_beans', label: '☕ 喝杯耶加雪菲开脑洞（精神+14 · 心情+8）' },
          { id: 'close', label: '💡 灵感来啦！' }
        ]
      }
    ],
    demo: [
      {
        id: 'tang', name: '老唐', role: '舞台声光老师傅',
        ...roomGuest('demo'), h: 186, dir: 'NW',
        bubble: '🔧 追光音响满格', accent: '#7a5cc7',
        lines: [
          '五盏顶棚追光灯、领夹麦和控台推子，老唐我都给你校得妥妥帖帖！',
          '待会儿上台遇到客户连环发问别慌，用真实指标和诚恳预案接招，全场都为你鼓掌！'
        ],
        actions: [
          { id: 'challenge', label: '🎬 上台开启演说答辩' },
          { id: 'care:tang_check', label: '🔧 和老唐试麦对光（心情+10 · 精神+6）' },
          { id: 'close', label: '🎤 准备登台！' }
        ]
      }
    ],
    handoff: [
      {
        id: 'atuo', name: '阿拓', role: '来取件的街坊店主',
        ...roomGuest('handoff'), h: 186, dir: 'NE',
        bubble: '📦 诚实交付最靠谱', accent: '#c88d28',
        lines: [
          '我来驿站取新订的街机摇杆零件，顺便看小麦给客户打包交付箱！',
          '你们连「边界说明」和「风险待办」都写得明明白白，难怪街坊客户都信得过星讯！'
        ],
        actions: [
          { id: 'challenge', label: '📦 开启阳光封箱核验' },
          { id: 'close', label: '🤝 靠谱交付最安心' }
        ]
      }
    ],
    library: [
      {
        id: 'xuan', name: '许安', role: '静心阅读的邻居医生',
        ...roomGuest('library'), h: 186, dir: 'SW',
        bubble: '🌿 慢下来沉淀经验', accent: '#388e76',
        lines: [
          '我最喜欢午后阳光斜照进复盘书屋的样子，茶香混着纸页味特别让人安心。',
          '无论顺境还是波折，写下复盘的那一刻，经验就已经长成你自己的本领啦。'
        ],
        actions: [
          { id: 'challenge', label: '🍵 品茗开启复盘洞察' },
          { id: 'care:xuan_rest', label: '🌿 闭目养神片刻（精神+10 · 心情+12）' },
          { id: 'close', label: '📖 一起静心阅读' }
        ]
      }
    ]
  };

  // Town Partner Clickable Profiles (so clicking ANY character on Town Map talks & enters!)
  var TOWN_PARTNER_DIALOGUES = {
    xiaolan: {
      id: 'xiaolan', name: '小岚', role: '情报与演示拍档', room: 'intel',
      lines: ['嗨！情报站的大屏刚刚截获了几条高价值客户动态！', '要不要跟我进去转一圈情报雷达，先把项目底数摸透？'],
      actions: [{ id: 'enter:intel', label: '📡 进入 01 情报站' }, { id: 'enter:demo', label: '🎬 去 04 演示剧场' }, { id: 'close', label: '👋 一会儿就来' }]
    },
    guyan: {
      id: 'guyan', name: '顾言', role: '方案与标书顾问', room: 'solution',
      lines: ['好方案不怕推敲，怕的是没把客户的真痛点听进心里。', '方案工坊的沙盘和标书工坊的红线清单都备好了，我们随时开干！'],
      actions: [{ id: 'enter:solution', label: '📐 进入 03 方案工坊' }, { id: 'enter:tender', label: '📜 进入 02 标书工坊' }, { id: 'close', label: '🤝 稍后汇合' }]
    },
    xiaomai: {
      id: 'xiaomai', name: '小麦', role: '交付驿站专员', room: 'handoff',
      lines: ['每一份承诺都要稳稳落到实施团队手里，才算真正帮到客户！', '来交付驿站看看我们的阳光封箱流程吧！'],
      actions: [{ id: 'enter:handoff', label: '📦 进入 05 交付驿站' }, { id: 'close', label: '👋 辛苦啦小麦' }]
    },
    ahe: {
      id: 'ahe', name: '阿禾', role: '复盘书屋主理人', room: 'library',
      lines: ['茶已经泡好啦，桂花乌龙正冒着热气呢。', '打完硬仗记得来书屋坐坐，把闪光的经验收进卡片里。'],
      actions: [{ id: 'enter:library', label: '🍵 进入 06 复盘书屋' }, { id: 'close', label: '📖 留一杯给我' }]
    }
  };

  // Living 4-Stage Work Routine for the 6 Room Duty Partners
  var ROOM_ROUTINES = {
    intel: ['tablet', 'think', 'scan', 'wave'],
    tender: ['check', 'read', 'offerplan', 'wave'],
    solution: ['point', 'think', 'offerplan', 'wave'],
    demo: ['point', 'tablet', 'celebrate', 'wave'],
    handoff: ['carrybox', 'scan', 'check', 'wave'],
    library: ['read', 'offerbook', 'think', 'wave']
  };

  function getDutyPartnerState(roomId, npcId, nx, ny, hero, t, engaged, propNpcAction, defaultJob, defaultDir) {
    clockNow = t;
    var actorKey = 'duty_' + roomId + '_' + npcId;
    var st = getActorState(actorKey);
    var dist = hero ? Math.hypot(hero.x - nx, hero.y - ny) : 999;

    // Proximity ! notice + greeting when Hero walks close
    if (dist < 175 && !st.wasNearHero) {
      st.wasNearHero = true;
      st.greetUntil = t + 2.4;
      triggerEmote(actorKey, 'notice', 1.6, true, 12);
      root.CozyAudio?.hover?.();
    } else if (dist > 235) {
      st.wasNearHero = false;
    }

    if (st.celebrateUntil > t) {
      return {
        actorKey: actorKey,
        action: 'celebrate',
        direction: hero ? dirBetween(hero.x - nx, hero.y - ny) : defaultDir,
        speech: st.speechOverride && st.speechOverride.until > t ? st.speechOverride.text : '🎉 太漂亮啦！完美拿单 ✦'
      };
    }

    if (engaged) {
      return {
        actorKey: actorKey,
        action: propNpcAction || 'point',
        direction: hero ? dirBetween(hero.x - nx, hero.y - ny) : defaultDir,
        speech: st.speechOverride && st.speechOverride.until > t ? st.speechOverride.text : null
      };
    }

    if (st.greetUntil > t) {
      return {
        actorKey: actorKey,
        action: 'wave',
        direction: hero ? dirBetween(hero.x - nx, hero.y - ny) : defaultDir,
        speech: st.speechOverride && st.speechOverride.until > t ? st.speechOverride.text : null
      };
    }

    var seq = ROOM_ROUTINES[roomId] || [defaultJob || 'idle', 'think', 'wave'];
    var slot = Math.floor((t * 0.24) % seq.length);
    var act = seq[slot];
    var dir = (act === 'wave' && hero) ? dirBetween(hero.x - nx, hero.y - ny) : (defaultDir || 'SE');
    return {
      actorKey: actorKey,
      action: act,
      direction: dir,
      speech: st.speechOverride && st.speechOverride.until > t ? st.speechOverride.text : null
    };
  }

  function resolveNeighborFrame(def, sceneId, t, hero) {
    var x = def.x, y = def.y, dir = def.dir || 'SE', walking = false, phase = 0;
    if (def.patrol) {
      var a = def.patrol[0], b = def.patrol[1];
      const key = 'castb_' + sceneId + '_' + def.id;
      const patrol = root.CozyWorld.smoothPatrol(patrolClock(key,t), a, b, { speed: def.speed, cadence: 1.52 });
      x = patrol.x;
      y = patrol.y;
      phase = patrol.phase;
      walking = patrol.moving && !waitingFor(key);
      dir = patrol.outbound ? dirBetween(b[0] - a[0], b[1] - a[1]) : dirBetween(a[0] - b[0], a[1] - b[1]);
    }

    var actorKey = 'castb_' + sceneId + '_' + def.id;
    var st = getActorState(actorKey);
    var dist = hero ? Math.hypot(hero.x - x, hero.y - y) : 999;

    if (dist < 168 && !st.wasNearHero) {
      st.wasNearHero = true;
      st.greetUntil = t + 2.5;
      triggerEmote(actorKey, def.id === 'mom' ? 'love' : 'notice', 2.0, true, def.id === 'mom' ? 16 : 12);
      root.CozyAudio?.hover?.();
    } else if (hero && dist > 225) {
      st.wasNearHero = false;
    }

    var mode = 'idle';
    if (!walking && (st.celebrateUntil > t || st.greetUntil > t)) {
      mode = 'wave';
      if (hero && (!def.patrol || waitingFor(actorKey))) dir = dirBetween(hero.x - x, hero.y - y);
    } else if (!walking && ((t + def.id.length * 1.9) % 10.5 < 2.3)) {
      mode = 'wave';
    }

    var bubble = (st.speechOverride && st.speechOverride.until > t)
      ? st.speechOverride.text
      : def.bubble;

    return {
      kind: 'castb',
      actorKey: actorKey,
      id: def.id,
      name: def.name,
      role: def.role,
      x: x,
      y: y,
      h: def.h,
      dir: dir,
      walking: walking,
      mode: mode,
      phase: phase,
      bubble: bubble,
      accent: def.accent,
      def: def
    };
  }

  function getSceneNeighbors(sceneId, t, hero, hostAssets) {
    clockNow = t;
    ensureCastB(hostAssets, sceneId);
    if (!activeNeighborRig()) return [];
    var list = SCENE_NEIGHBORS[sceneId];
    if (!list || !list.length) return [];
    return list
      .filter(function (def) { return !!castState.readyChars[def.id]; })
      .map(function (def) { return resolveNeighborFrame(def, sceneId, t, hero); });
  }

  function drawCastNeighbor(c, hostAssets, actor, t, idx) {
    var rig = activeNeighborRig();
    if (!castState.readyChars[actor.id] || !rig) return null;
    var fade = 1;
    var bornAt = castState.charReadyAt[actor.id] || castState.readyAt;
    if (typeof performance !== 'undefined' && bornAt) {
      var since = performance.now() / 1000 - bornAt;
      fade = Math.min(1, Math.max(0, since / 0.35));
    }
    var assets = syncMergedAssets(hostAssets);
    var pose = drawRiggedActor(c, actor.actorKey, t, actor.x, actor.y, function () {
      var p = rig.pose(actor.x, actor.y, actor.h, t, {
        npc: actor.id,
        actorKey: actor.actorKey,
        direction: actor.dir,
        walk: actor.walking,
        gait: 'walk',
        mode: actor.walking ? 'idle' : actor.mode,
        phase: actor.walking ? actor.phase : undefined,
        speaking: getActorState(actor.actorKey).speechOverride?.until > t,
        alpha: fade
      });
      rig.draw(c, assets, p);
      return p;
    });
    drawFaceAndEmote(c, actor.actorKey, pose, 'castb', t, actor.mode);

    var st = getActorState(actor.actorKey);
    var showOverride = st.speechOverride && st.speechOverride.until > t;
    if (actor.bubble && (showOverride || st.wasNearHero || Math.floor(t * .30 + (idx || 0) * 1.3) % 4 === 0)) {
      root.CozyWorld?.drawSpeechBubble?.(
        c,
        actor.x,
        actor.y - actor.h - 10,
        actor.bubble,
        actor.accent || '#00e5ff',
        t * 2.1 + (idx || 0) * 1.7,
        !!showOverride
      );
    }
    return pose;
  }

  // NPC-to-NPC friendly micro-greeting when a patrolling NPC passes near a neighbor!
  function stepSocialPairs(sceneId, movers, t) {
    var neighbors = SCENE_NEIGHBORS[sceneId];
    if (!neighbors || !movers || !movers.length) return;
    movers.forEach(function (mv) {
      neighbors.forEach(function (nb) {
        var nx = nb.x || (nb.patrol && nb.patrol[0][0]) || 0;
        var ny = nb.y || (nb.patrol && nb.patrol[0][1]) || 0;
        if (!nx) return;
        var d = Math.hypot(mv.x - nx, mv.y - ny);
        var pairKey = 'pair_' + sceneId + '_' + mv.id + '_' + nb.id;
        var ps = getActorState(pairKey);
        if (d < 145 && t > ps.socialCoolUntil) {
          ps.socialCoolUntil = t + 14;
          var nbKey = 'castb_' + sceneId + '_' + nb.id;
          triggerEmote(nbKey, 'music', 2.0, true, 9);
          triggerEmote(mv.actorKey, 'joy', 2.0, true, 9);
          triggerSpeech(nbKey, '👋 ' + (mv.name || '老友') + '，散步呀 ♪', 2.4, nb.accent);
        }
      });
    });
  }

  function collectSceneNpcPositions(sceneId, t) {
    var out = [];
    var nbs = SCENE_NEIGHBORS[sceneId] || [];
    nbs.forEach(function (def) {
      var fr = resolveNeighborFrame(def, sceneId, t, null);
      out.push({ id: fr.id, actorKey: fr.actorKey, x: fr.x, y: fr.y, h: fr.h, accent: fr.accent, def: def, kind: 'castb' });
    });
    if (sceneId === 'town') {
      for (const actor of root.CozyWorld.townPartners(t)) out.push({ ...actor, kind: 'partner' });
    } else if (sceneId === 'street' && root.LifeLayouts && root.LifeLayouts.street) {
      const moving = root.LifePreview?.actors;
      root.LifeLayouts.street.npcs.forEach(function (n) {
        out.push({ id: n.id, actorKey: 'street_' + n.id, x: moving?.[n.id]?.x ?? n.at[0], y: moving?.[n.id]?.y ?? n.at[1], h: 184, accent: '#53a392', kind: 'partner' });
      });
    } else if (root.RoomData && root.RoomData.rooms) {
      var rm = root.RoomData.rooms.find(function (r) { return r.id === sceneId; });
      if (rm && rm.npcPos) {
        out.push({ id: rm.npc, actorKey: 'duty_' + rm.id + '_' + rm.npc, x: rm.npcPos[0], y: rm.npcPos[1], h: 190, accent: rm.color, kind: 'partner' });
      }
    }
    return out;
  }

  // =========================================================================
  // 6. Interactive Care Rewards, Sofa Rest & Neighbor Click-to-Talk Dialogue
  // =========================================================================
  var neighborDialogue = null;
  let speaker=null;
  let approaching=null;
  function conversationTarget() {
    const state=neighborDialogue?.state;
    return speaker && state?.open && !state.collapsed ? [speaker.x,speaker.y] : null;
  }
  function waitingFor(key) {
    return approaching===key || (speaker?.actorKey===key && !!neighborDialogue?.state.open)
      || actorStates[key]?.replyUntil > clockNow;
  }
  // Pause the patrol, including its stride phase, from the instant of a
  // greeting request. Restart at the same place when the visitor leaves.
  function patrolClock(key,t) {
    const actor=getActorState(key);
    if(waitingFor(key)) {
      if(actor.stopTime==null) actor.stopTime=t;
    } else if(actor.stopTime!=null) {
      actor.held=(actor.held||0)+Math.max(0,t-actor.stopTime);
      actor.stopTime=null;
    }
    return (actor.stopTime ?? t)-(actor.held||0);
  }
  function closeConversation(){
    if(neighborDialogue?.state.open)neighborDialogue.close();
    approaching=null;
    speaker=null;
    heroPerf=null;
  }


  function ensureNeighborDialogue() {
    if (neighborDialogue || typeof document === 'undefined' || !root.SceneDialogue) return neighborDialogue;
    var host = document.querySelector('.world-frame') || document.querySelector('#stage') || document.querySelector('#life-stage');
    if (!host) return null;
    neighborDialogue = root.SceneDialogue.create(host, {
      onAction: function (actId) {
        handleNeighborAction(actId);
      }
    });
    // Tick typewriter cleanly
    var lastTick = performance.now();
    function tick(now) {
      var dt = Math.min(0.1, (now - lastTick) / 1000);
      lastTick = now;
      neighborDialogue.update(dt);
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
    return neighborDialogue;
  }

  function grantCareBoost(energy, mood, tagId, title='深呼吸') {
    const store = root.LifePreview?.store || root.LifeStore?.create({ preserveActiveGame: true });
    const before = store?.refresh();
    const result = before?.ok && store.rest({energy,mood,id:tagId || 'care'});
    const h = currentHeroPos();
    const sid = currentSceneId();
    const lift = sid==='home' ? 255 : sid==='town' ? 145 : 188;
    const x = tagId === 'home_sofa' ? root.LifeScene?.cushion?.x ?? h?.x : h?.x;
    if(!result?.ok) {
      if (h) root.CozyWorld?.spawnPopup?.('保存失败，状态未改变',x,h.y-lift,'#ffb5a6');
      return false;
    }
    const plusEnergy=result.energy-before.state.energy, plusMood=result.mood-before.state.mood;
    const label = [plusEnergy && '精神 +'+plusEnergy,plusMood && '心情 +'+plusMood].filter(Boolean).join('  ') || '状态已满';
    root.LifePreview?.refreshHud?.();
    root.dispatchEvent?.(new CustomEvent('cozy:economy-updated',{detail:{source:'care'}}));
    if(h) root.CozyWorld?.spawnPopup?.(title+' · '+label,x,h.y-lift,'#ffe699');
    triggerEmote('hero', 'love', 2.4, true, 0);
    root.CozyAudio?.sparkle?.();
    return true;
  }

  function performSofaRest() {
    if(currentSceneId()!=='home' || root.LifePreview?.state.effect==='sofa')return false;
    return root.LifePreview.walkTo(356,732,{
      title:'沙发小憩',
      onArrive() {
        if(currentSceneId()!=='home')return;
        root.LifePreview.restOnSofa();
        grantCareBoost(12,12,'home_sofa','沙发小憩');
        triggerEmote('hero','sleep',2.8,false,0);
      }
    });
  }

  function handleNeighborAction(actId) {
    if (!actId || actId === 'close') {
      root.CozyAudio?.click?.();
      neighborDialogue?.close?.();
      return;
    }
    root.CozyAudio?.click?.();
    if(actId.startsWith('station:')) {
      closeConversation();
      root.IndoorPreview?.choose(actId.slice(8));
      return;
    }
    if (actId === 'challenge') {
      neighborDialogue?.close?.();
      var rm = root.IndoorPreview && root.IndoorPreview.currentRoom;
      var st = root.IndoorPreview && root.IndoorPreview.currentStation;
      if (typeof CustomEvent !== 'undefined') {
        root.dispatchEvent(new CustomEvent('cozy:open-caseboard', { detail: { mode: 'challenge', room: rm, station: st } }));
      }
      return;
    }
    if (actId.indexOf('enter:') === 0) {
      var targetRoom = actId.slice(6);
      neighborDialogue?.close?.();
      root.IndoorPreview?.enter?.(targetRoom);
      return;
    }
    if (actId.indexOf('goto:') === 0) {
      var poi = actId.slice(5);
      neighborDialogue?.close?.();
      root.LifePreview?.choose?.(poi);
      return;
    }
    if (actId === 'care:home_sofa') {
      performSofaRest();
      return;
    }
    var careEffects = {
      'care:mom_soup': [15,15,'银耳羹'],
      'care:luo_tea': [10,8,'大麦茶'],
      'care:luo_soy': [12,8,'热豆浆'],
      'care:suke_coffee': [12,10,'手冲咖啡'],
      'care:suke_beans': [14,8,'耶加雪菲'],
      'care:xuan_stretch': [12,12,'肩颈舒展'],
      'care:xuan_rest': [10,12,'闭目养神'],
      'care:linche_cheer': [4,10,'击掌鼓劲'],
      'care:linche_info': [0,8,'一线情报'],
      'care:granny_flower': [6,12,'金桂小枝'],
      'care:tang_check': [6,10,'声光就绪']
    };
    var fx = careEffects[actId];
    if (fx) {
      neighborDialogue?.close?.();
      if(grantCareBoost(fx[0], fx[1], actId, fx[2])){
        const item={'care:mom_soup':'soup','care:luo_soy':'milk','care:suke_coffee':'coffee'}[actId];
        if(item)root.LifePreview?.receiveSnack(item);
      }
    }
  }

  function openNeighborChat(npcEntry, sceneId) {
    var dlg = ensureNeighborDialogue();
    if (!dlg) return;
    triggerEmote(npcEntry.actorKey, npcEntry.id === 'mom' ? 'love' : 'joy', 2.8, true, 14);
    triggerEmote('hero', 'music', 2.2, true, 10);
    var st = getActorState(npcEntry.actorKey);
    st.greetUntil = clockNow + 4.5;
    st.blushUntil = clockNow + 4.5;
    root.CozyAudio?.sparkle?.();

    speaker=npcEntry;
    var spec = npcEntry.def || partnerDialog(npcEntry,sceneId);
    if (!spec) return;
    dlg.open({
      room: {
        id: sceneId,
        npc: spec.id,
        npcName: spec.name,
        npcRole: spec.role,
        portraitUrl: portraitFor(spec.id)
      },
      station: { id: 'neighbor_' + spec.id, title: spec.name },
      lines: spec.lines,
      actions: spec.actions
    });
  }

  function partnerDialog(npc,sceneId) {
    if(sceneId==='town') return TOWN_PARTNER_DIALOGUES[npc.id];
    if(sceneId==='street') {
      const points=root.LifeLayouts.street.points.filter(p=>p.npc===npc.id&&p.id!=='home');
      if(!points.length)return;
      const p=points[0];
      return {id:npc.id,name:p.name,role:p.role,lines:[p.lines[0]],
        actions:[...points.map(item=>({id:'goto:'+item.id,label:'去'+item.short})),{id:'close',label:'再逛逛'}]};
    }
    const room=root.IndoorPreview.currentRoom;
    const todo=room.stations.filter(st=>!root.CozyQuest?.hasStamp(st.id));
    const next=todo[0] || room.stations[0];
    const title=next.title.split(' / ')[0];
    return {id:npc.id,name:room.npcName,role:room.npcRole,
      lines:[room.greeting,todo.length?'还剩 '+todo.length+' 个工位可以探索。我们先去「'+title+'」，'+next.dialogue:
        '这里的工位你都体验过了。现在可以试试项目实战，或者回到工位整理草稿。'],
      actions:[{id:'station:'+next.id,label:'去'+title},{id:'challenge',label:'本馆闯关'},{id:'close',label:'自己逛逛'}]};
  }

  function greet(npc,sid) {
    const game=root.LifePreview || root.IndoorPreview;
    const hero=currentHeroPos();
    const pos=root.Navigation.approach(hero,npc,game.navigation,{
      preferred:npc.def?.talkSpot,spacing:sid==='home'?130:sid==='town'?86:100
    });
    if(!pos) {
      root.CozyWorld?.spawnPopup?.('这里暂时过不去',hero.x,hero.y-174,'#ffedb6');
      return false;
    }
    const title=npc.def?.name || partnerDialog(npc,sid)?.name;
    const started=game.walkTo(pos.target.x,pos.target.y,{
      title,route:pos.route,
      onArrive(){
        approaching=null;
        if(currentSceneId()===sid)openNeighborChat(npc,sid);
      }
    });
    if(started && currentHeroPos()?.walking)approaching=npc.actorKey;
    return started;
  }
  // A listing contains stable IDs, never a patrol's temporary position.
  // Resolve the current position again when the player starts walking.
  function people() {
    const scene=currentSceneId();
    return collectSceneNpcPositions(scene,clockNow).flatMap(npc=>{
      const spec=npc.def||partnerDialog(npc,scene);
      return spec?[{key:npc.actorKey,id:npc.id,name:spec.name,role:spec.role,host:npc.kind==='partner'}]:[];
    }).sort((a,b)=>Number(b.host)-Number(a.host));
  }
  function meet(key) {
    const sid=currentSceneId();
    const target=collectSceneNpcPositions(sid,clockNow).find(npc=>npc.actorKey===key);
    return !!target && greet(target,sid);
  }
  function handleWorldClick(worldX, worldY) {
    const sid = currentSceneId();
    if(sid==='home' && Math.hypot((worldX-217)/155,(worldY-697)/130)<=1) {
      performSofaRest();
      return true;
    }
    const candidates=collectSceneNpcPositions(sid,clockNow);
    let hit=null,best=1.04;
    for(const n of candidates){
      const centerY=n.y-n.h*.49;
      const norm=Math.hypot((worldX-n.x)/Math.max(35,n.h*.25),(worldY-centerY)/(n.h*.54));
      if(norm<best){best=norm;hit=n;}
    }
    if(!hit)return false;
    greet(hit,sid);
    return true;
  }

  // Celebrate together when winning a mini-game or quest!
  if (typeof root.addEventListener === 'function') {
    root.addEventListener('cozy:economy-updated', function (event) {
      if(event.detail?.source==='care')return;
      var sid = currentSceneId();
      triggerEmote('hero', 'joy', 2.8, true, 16);
      collectSceneNpcPositions(sid, clockNow).forEach(function (n) {
        var st = getActorState(n.actorKey);
        st.celebrateUntil = clockNow + 3.5;
        st.blushUntil = clockNow + 3.5;
        triggerEmote(n.actorKey, 'love', 2.8, true, 14);
      });
    });
  }

  root.CozyActing = {
    get castReady() { return castState.ready; },
    ensureCastB: ensureCastB,
    portraitFor: portraitFor,
    fallbackPortraitFor: fallbackPortraitFor,
    triggerHop: triggerHop,
    triggerEmote: triggerEmote,
    triggerSpeech: triggerSpeech,
    speechFor,
    drawRiggedActor: drawRiggedActor,
    drawFaceAndEmote: drawFaceAndEmote,
    performHeroAction: performHeroAction,
    quickGreet: quickGreet,
    applyHeroPose: applyHeroPose,
    openActionWheel: openActionWheel,
    closeActionWheel: closeActionWheel,
    getDutyPartnerState: getDutyPartnerState,
    getSceneNeighbors: getSceneNeighbors,
    drawCastNeighbor: drawCastNeighbor,
    stepSocialPairs: stepSocialPairs,
    handleWorldClick, people, meet, performSofaRest, closeConversation, patrolClock, waitingFor,
    get talkTarget(){return conversationTarget();}
  };
})(typeof window !== 'undefined' ? window : globalThis);
