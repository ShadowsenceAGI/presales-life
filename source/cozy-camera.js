(function (root) {
  'use strict';

  const reduced = root.matchMedia?.('(prefers-reduced-motion: reduce)');
  var W = 1536, H = 1024;
  var ZOOM_KEY = 'xingxun-camera-mode-v17';
  var mode = 'comfort'; // 'comfort' (1.05x) | 'wide' (1.0x) | 'focus' (1.28x)
  try {
    var saved = root.localStorage && root.localStorage.getItem(ZOOM_KEY);
    if (saved === 'comfort' || saved === 'wide' || saved === 'focus') mode = saved;
  } catch (_) {}

  var cam = {
    x: W * 0.5,
    y: H * 0.58,
    anchorX: W * 0.5,
    anchorY: H * 0.58,
    panOffsetX: 0,
    panOffsetY: 0,
    userPanned: false,
    zoom: 1.05,
    targetX: W * 0.5,
    targetY: H * 0.58,
    targetZoom: 1.05,
    userZoomOffset: 0,
    initialized: false,
    totalScale: 1,
    tx: 0,
    ty: 0
  };

  var configuredCanvas = null;
  var worldLayers = [];
  var renderDpr = 1;
  var backdrop = null;
  var viewportPlates = new Map();
  var stationaryFrames = 0;
  var lastBubbleScale = -1;
  var lastTransformStr = '';
  var lastVw = 0;
  var lastVh = 0;

  var fxCanvas = null;
  var fxCtx = null;
  var fxDirty = false;
  var flyingCoins = [];
  var confetti = [];
  var screenShake = 0;

  function ensureFxLayer() {
    if (fxCanvas || typeof document === 'undefined') return;
    fxCanvas = document.createElement('canvas');
    fxCanvas.className = 'cozy-screen-fx';
    fxCanvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(fxCanvas);
    fxCtx = fxCanvas.getContext('2d');
  }

  function resizeFx() {
    if (!fxCanvas) return;
    var dpr = pixelRatio();
    var w = Math.max(1, Math.round(root.innerWidth * dpr));
    var h = Math.max(1, Math.round(root.innerHeight * dpr));
    if (fxCanvas.width !== w || fxCanvas.height !== h) {
      fxCanvas.width = w;
      fxCanvas.height = h;
    }
    if (fxCtx) fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function pixelRatio() {
    return Math.min(root.devicePixelRatio || 1, 2);
  }

  function setupHiDPI(canvas) {
    if (!canvas) return 1;
    if (configuredCanvas !== canvas) {
      configuredCanvas = canvas;
      var stage = canvas.parentElement;
      for (var element of [stage, canvas]) {
        element.style.setProperty('width', '100%', 'important');
        element.style.setProperty('height', '100%', 'important');
      }
      stage.style.willChange = 'auto';
      worldLayers = stage.querySelectorAll('#hotspots, #object-zones, #life-hotspots');
      for (var layer of worldLayers) {
        layer.style.width = W + 'px';
        layer.style.height = H + 'px';
        layer.style.transformOrigin = '0 0';
      }
      lastTransformStr = '';
    }
    renderDpr = pixelRatio();
    var width = Math.max(1, Math.round(root.innerWidth * renderDpr));
    var height = Math.max(1, Math.round(root.innerHeight * renderDpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      viewportPlates.clear();
      stationaryFrames = 0;
    }
    var ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    return renderDpr;
  }

  function beginFrame(ctx) {
    if (ctx.canvas !== configuredCanvas) return false;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, configuredCanvas.width, configuredCanvas.height);
    var scale = cam.totalScale * renderDpr;
    ctx.setTransform(scale, 0, 0, scale, cam.tx * renderDpr, cam.ty * renderDpr);
    return true;
  }

  // Sample the original painting and the transparent lighting independently at
  // the final device grid. A stationary camera can then blit both layers 1:1.
  function drawStationaryLayer(ctx, image, layer, version) {
    if (ctx.canvas !== configuredCanvas || stationaryFrames < 3) return false;
    var cached = viewportPlates.get(layer);
    if (!cached) {
      var plate = ctx.canvas.ownerDocument.createElement('canvas');
      plate.width = ctx.canvas.width;
      plate.height = ctx.canvas.height;
      cached = { plate: plate };
      viewportPlates.set(layer, cached);
    }
    if (cached.image !== image || cached.version !== version || cached.transform !== lastTransformStr) {
      var painter = cached.plate.getContext('2d');
      painter.resetTransform();
      painter.clearRect(0, 0, cached.plate.width, cached.plate.height);
      painter.setTransform(ctx.getTransform());
      painter.imageSmoothingQuality = layer === 'backdrop' ? 'high' : 'low';
      painter.drawImage(image, 0, 0, W, H);
      cached.image = image;
      cached.version = version;
      cached.transform = lastTransformStr;
    }
    ctx.save();
    ctx.resetTransform();
    ctx.drawImage(cached.plate, 0, 0);
    ctx.restore();
    return true;
  }

  // While panning, filter the static painting once at maximum camera density. Keep a margin
  // around the visible crop so following an actor can reuse the same pixels.
  function drawBackdrop(ctx, image) {
    if (ctx.canvas !== configuredCanvas) {
      ctx.drawImage(image, 0, 0, W, H);
      return;
    }
    if (drawStationaryLayer(ctx, image, 'backdrop')) return;
    var density = Math.max(lastVw / W, lastVh / H) * 1.65 * renderDpr;
    var scale = cam.totalScale;
    var left = Math.max(0, Math.floor(-cam.tx / scale));
    var top = Math.max(0, Math.floor(-cam.ty / scale));
    var right = Math.min(W, Math.ceil((lastVw - cam.tx) / scale));
    var bottom = Math.min(H, Math.ceil((lastVh - cam.ty) / scale));
    if (!backdrop || backdrop.image !== image || backdrop.density !== density ||
        left < backdrop.x || top < backdrop.y || right > backdrop.right || bottom > backdrop.bottom) {
      var marginX = Math.ceil((right - left) * .16);
      var marginY = Math.ceil((bottom - top) * .16);
      left = Math.max(0, left - marginX);
      top = Math.max(0, top - marginY);
      right = Math.min(W, right + marginX);
      bottom = Math.min(H, bottom + marginY);
      var plate = backdrop ? backdrop.plate : ctx.canvas.ownerDocument.createElement('canvas');
      plate.width = Math.ceil((right - left) * density);
      plate.height = Math.ceil((bottom - top) * density);
      var cache = plate.getContext('2d');
      cache.imageSmoothingEnabled = true;
      cache.imageSmoothingQuality = 'high';
      var sx = image.width / W, sy = image.height / H;
      cache.drawImage(image, left * sx, top * sy, (right - left) * sx, (bottom - top) * sy,
        0, 0, plate.width, plate.height);
      backdrop = { image: image, density: density, plate: plate, x: left, y: top, right: right, bottom: bottom };
    }
    // Only this already-filtered layer needs a bilinear texture sample.
    ctx.imageSmoothingQuality = 'low';
    ctx.drawImage(backdrop.plate, backdrop.x, backdrop.y, backdrop.right - backdrop.x, backdrop.bottom - backdrop.y);
    ctx.imageSmoothingQuality = 'high';
  }

  function worldToScreen(wx, wy) {
    return {
      x: cam.tx + wx * cam.totalScale,
      y: cam.ty + wy * cam.totalScale
    };
  }

  function screenToWorld(sx, sy) {
    return {
      x: (sx - cam.tx) / (cam.totalScale || 1),
      y: (sy - cam.ty) / (cam.totalScale || 1)
    };
  }

  function snapTo(wx, wy, zoom) {
    var ax = Number.isFinite(wx) ? wx : W * 0.5;
    var ay = Number.isFinite(wy) ? wy : H * 0.55;
    cam.anchorX = ax;
    cam.anchorY = ay;
    cam.panOffsetX = 0;
    cam.panOffsetY = 0;
    cam.userPanned = false;
    cam.x = cam.targetX = ax;
    cam.y = cam.targetY = ay;
    if (Number.isFinite(zoom)) cam.zoom = cam.targetZoom = zoom;
    cam.initialized = true;
    lastTransformStr = '';
  }

  function clampPanBounds(vw, vh, scale) {
    var scaledW = W * scale;
    var scaledH = H * scale;
    if (scaledW > vw) {
      var minX = (vw * 0.5) / scale;
      var maxX = W - minX;
      var cx = Math.max(minX, Math.min(maxX, cam.anchorX + cam.panOffsetX));
      cam.panOffsetX = cx - cam.anchorX;
    } else {
      cam.panOffsetX = 0;
    }
    if (scaledH > vh) {
      var minY = (vh * 0.5) / scale;
      var maxY = H - minY;
      var cy = Math.max(minY, Math.min(maxY, cam.anchorY + cam.panOffsetY));
      cam.panOffsetY = cy - cam.anchorY;
    } else {
      cam.panOffsetY = 0;
    }
  }

  // Keep the floor under the player's feet above the touch controls. Only
  // change the framing rectangle. Canvas resolution stays at full DPR.
  function playableHeight(width,height) {
    if (root.document?.documentElement?.classList.contains('exploring')) return height;
    return height-(width<=960 && height>555 ? Math.min(90,height*.105) : 0);
  }

  function panByScreenDelta(dsx, dsy) {
    var scale = cam.totalScale || 1;
    cam.panOffsetX += dsx / scale;
    cam.panOffsetY += dsy / scale;
    var vw = lastVw || Math.max(320, root.innerWidth || W);
    var vh = lastVh || Math.max(320, root.innerHeight || H);
    clampPanBounds(vw,playableHeight(vw,vh),scale);
    cam.userPanned = Math.hypot(cam.panOffsetX, cam.panOffsetY) > 10;
    cam.targetX = cam.anchorX + cam.panOffsetX;
    cam.targetY = cam.anchorY + cam.panOffsetY;
    cam.x = cam.targetX;
    cam.y = cam.targetY;
  }

  function recenter() {
    cam.panOffsetX = 0;
    cam.panOffsetY = 0;
    cam.userPanned = false;
  }

  function desiredZoomForMode() {
    if (mode === 'wide') return 1.0;
    if (mode === 'focus') return 1.28;
    return Math.max(0.96, Math.min(1.65, 1.05 + cam.userZoomOffset));
  }

  function update(stageEl, canvasEl, dt, opts) {
    if (!stageEl || typeof root.innerWidth !== 'number') return;
    var vw = Math.max(1, root.innerWidth);
    var vh = Math.max(1, root.innerHeight);
    if (canvasEl && (canvasEl !== configuredCanvas || vw !== lastVw || vh !== lastVh || pixelRatio() !== renderDpr)) {
      setupHiDPI(canvasEl);
    }
    opts = opts || {};
    lastVw = vw;
    lastVh = vh;
    vh = playableHeight(vw,vh);

    var coverScale = Math.max(vw / W, vh / H);
    var desiredZoom = desiredZoomForMode();
    const framing = (opts.talking || opts.interacting) && !cam.userPanned;
    if(!reduced?.matches && framing && mode==='comfort' && !cam.userZoomOffset) desiredZoom=vw<600?1.16:1.17;

    var hx = Number.isFinite(opts.x) ? opts.x : W * 0.5;
    var hy = Number.isFinite(opts.y) ? opts.y : H * 0.62;
    var yBias = opts.scene === 'home' ? 88 : 58;
    var focusX = hx;
    var focusY = hy - yBias + (opts.talking ? 88 : 0);

    if (opts.focusPoint && (opts.interacting || opts.talking)) {
      focusX = hx * .68 + opts.focusPoint[0] * .32;
      focusY = (hy * 0.72 + opts.focusPoint[1] * 0.28) - 40 + (opts.talking ? 92 : 0);
    }

    var stepDt = Math.max(0.004, Math.min(0.08, dt || 0.016));
    var curScale = coverScale * (cam.initialized ? cam.zoom : desiredZoom);
    var deadzoneW = (vw / curScale) * (framing ? .04 : vw<600 ? .21 : .36);
    var deadzoneH = (vh / curScale) * (framing ? .06 : .30);
    var halfDZ_W = deadzoneW * 0.5;
    var halfDZ_H = deadzoneH * 0.5;

    if (!cam.initialized) {
      cam.anchorX = focusX;
      cam.anchorY = focusY;
      cam.zoom = cam.targetZoom = desiredZoom;
      clampPanBounds(vw, vh, coverScale * cam.zoom);
      cam.x = cam.targetX = cam.anchorX + cam.panOffsetX;
      cam.y = cam.targetY = cam.anchorY + cam.panOffsetY;
      cam.initialized = true;
    } else {
      // Generous deadzone: camera anchor stays 100% still while hero walks inside!
      var dx = focusX - cam.anchorX;
      var dy = focusY - cam.anchorY;
      if (dx > halfDZ_W) cam.anchorX = focusX - halfDZ_W;
      else if (dx < -halfDZ_W) cam.anchorX = focusX + halfDZ_W;
      if (dy > halfDZ_H) cam.anchorY = focusY - halfDZ_H;
      else if (dy < -halfDZ_H) cam.anchorY = focusY + halfDZ_H;

      cam.targetZoom = desiredZoom;
      var kZoom = 1 - Math.exp(-stepDt * 6.5);
      cam.zoom += (cam.targetZoom - cam.zoom) * kZoom;

      clampPanBounds(vw, vh, coverScale * cam.zoom);
      cam.targetX = cam.anchorX + cam.panOffsetX;
      cam.targetY = cam.anchorY + cam.panOffsetY;

      var kPos = 1 - Math.exp(-stepDt * 6.8);
      cam.x += (cam.targetX - cam.x) * kPos;
      cam.y += (cam.targetY - cam.y) * kPos;
    }

    var totalScale = coverScale * cam.zoom;
    var scaledW = W * totalScale;
    var scaledH = H * totalScale;
    var tx = vw * 0.5 - cam.x * totalScale;
    var ty = vh * 0.5 - cam.y * totalScale;

    if (scaledW >= vw) {
      tx = Math.min(0, Math.max(vw - scaledW, tx));
    } else {
      tx = (vw - scaledW) * 0.5;
    }
    if (scaledH >= vh) {
      ty = Math.min(0, Math.max(vh - scaledH, ty));
    } else {
      ty = (vh - scaledH) * 0.5;
    }

    if (screenShake > 0.01) {
      tx += (Math.random() - 0.5) * screenShake * 14;
      ty += (Math.random() - 0.5) * screenShake * 14;
      screenShake = Math.max(0, screenShake - stepDt * 3.8);
    }

    // At the southern edge of a room the usual map clamp can put the
    // speaker behind the conversation. Ease in a small apron under the map.
    const nearY=Math.max(hy,opts.focusPoint?.[1]||0);
    const reserve=vh<=555 ? Math.min(190,vh*.47) : vw<680?211:216;
    const behind=ty+nearY*totalScale+reserve-lastVh;
    const lift=opts.talking&&!cam.userPanned?Math.max(0,Math.min(reserve,behind)):0;
    cam.lift=(cam.lift||0)+(lift-(cam.lift||0))*(1-Math.exp(-stepDt*9));
    if(Math.abs(lift-cam.lift)<.05)cam.lift=lift;
    ty-=cam.lift;
    const shade=Math.max(0,Math.ceil(lastVh-scaledH-ty));
    if(cam.shade!==shade) {
      stageEl.style.setProperty('--floor-shade',shade?shade+'px':'0px');
      cam.shade=shade;
    }
    cam.totalScale = totalScale;
    cam.tx = tx;
    cam.ty = ty;

    var tStr = 'translate3d(' + tx.toFixed(4) + 'px,' + ty.toFixed(4) + 'px,0) scale(' + totalScale.toFixed(7) + ')';
    if (tStr !== lastTransformStr) {
      stationaryFrames = 0;
      lastTransformStr = tStr;
      for (var layer of worldLayers) layer.style.transform = tStr;
    } else {
      stationaryFrames = Math.min(3, stationaryFrames + 1);
    }

    var bubbleScale = Math.max(0.72, Math.min(1.08, 1 / Math.pow(cam.zoom, 0.65)));
    if (Math.abs(bubbleScale - lastBubbleScale) > 0.012) {
      lastBubbleScale = bubbleScale;
      stageEl.style.setProperty('--bubble-scale', bubbleScale.toFixed(3));
    }

    if (flyingCoins.length > 0 || confetti.length > 0 || fxDirty) {
      ensureFxLayer();
      resizeFx();
      renderScreenFx(stepDt);
    }
  }

  function shake(intensity) {
    if(reduced?.matches)return;
    screenShake = Math.max(screenShake, intensity || 0.7);
  }

  function flyCoins(count, worldX, worldY) {
    if(reduced?.matches)return;
    ensureFxLayer();
    var start = Number.isFinite(worldX)
      ? worldToScreen(worldX, worldY)
      : { x: root.innerWidth * 0.5, y: root.innerHeight * 0.45 };
    var targetEl = document.querySelector('.cozy-coin-pill');
    var rect = targetEl ? targetEl.getBoundingClientRect() : { left: 42, top: root.innerHeight - 42, width: 40, height: 36 };
    var endX = rect.left + 22, endY = rect.top + rect.height * 0.5;
    var n = Math.max(5, Math.min(18, count || 10));
    for (var i = 0; i < n; i++) {
      var angle = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.5;
      var burstR = 45 + Math.random() * 65;
      flyingCoins.push({
        sx: start.x,
        sy: start.y,
        cx: start.x + Math.cos(angle) * burstR,
        cy: start.y + Math.sin(angle) * burstR - 45,
        ex: endX,
        ey: endY,
        delay: i * 0.038,
        age: 0,
        dur: 0.68 + Math.random() * 0.16,
        spin: Math.random() * 6
      });
    }
  }

  function confettiBurst() {
    if(reduced?.matches)return;
    ensureFxLayer();
    var cx = root.innerWidth * 0.5, cy = root.innerHeight * 0.36;
    var colors = ['#00e5ff', '#8b5cf6', '#10b981', '#f59e0b', '#38bdf8', '#f472b6'];
    for (var i = 0; i < 42; i++) {
      var a = -Math.PI * 0.92 + Math.random() * Math.PI * 0.84;
      var spd = 180 + Math.random() * 320;
      confetti.push({
        x: cx + (Math.random() - 0.5) * 120,
        y: cy + (Math.random() - 0.5) * 40,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 90,
        rot: Math.random() * 6.28,
        vr: (Math.random() - 0.5) * 10,
        w: 7 + Math.random() * 6,
        h: 5 + Math.random() * 4,
        color: colors[i % colors.length],
        age: 0,
        life: 1.35 + Math.random() * 0.5
      });
    }
  }

  function renderScreenFx(dt) {
    if (!fxCtx || !fxCanvas) return;
    if (flyingCoins.length === 0 && confetti.length === 0) {
      if (fxDirty) {
        fxCtx.clearRect(0, 0, root.innerWidth, root.innerHeight);
        fxDirty = false;
      }
      return;
    }
    fxDirty = true;
    fxCtx.clearRect(0, 0, root.innerWidth, root.innerHeight);

    for (var i = confetti.length - 1; i >= 0; i--) {
      var p = confetti[i];
      p.age += dt;
      if (p.age >= p.life) {
        confetti.splice(i, 1);
        continue;
      }
      p.vy += 460 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      fxCtx.save();
      fxCtx.globalAlpha = Math.max(0, 1 - Math.max(0, p.age - p.life * 0.65) / (p.life * 0.35));
      fxCtx.translate(p.x, p.y);
      fxCtx.rotate(p.rot);
      fxCtx.fillStyle = p.color;
      fxCtx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
      fxCtx.lineWidth = 1.2;
      fxCtx.beginPath();
      fxCtx.roundRect(-p.w / 2, -p.h / 2, p.w, p.h, 2);
      fxCtx.fill();
      fxCtx.stroke();
      fxCtx.restore();
    }

    for (var j = flyingCoins.length - 1; j >= 0; j--) {
      var fc = flyingCoins[j];
      fc.age += dt;
      if (fc.age < fc.delay) continue;
      var t = (fc.age - fc.delay) / fc.dur;
      if (t >= 1) {
        flyingCoins.splice(j, 1);
        var pill = document.querySelector('.cozy-coin-pill');
        if (pill) {
          pill.classList.remove('coin-pop');
          void pill.offsetWidth;
          pill.classList.add('coin-pop');
        }
        if (root.CozyAudio && j % 3 === 0) root.CozyAudio.coin();
        continue;
      }
      var inv = 1 - t;
      var x = inv * inv * fc.sx + 2 * inv * t * fc.cx + t * t * fc.ex;
      var y = inv * inv * fc.sy + 2 * inv * t * fc.cy + t * t * fc.ey;
      var sx = 0.55 + 0.45 * Math.abs(Math.cos(t * 10 + fc.spin));
      fxCtx.save();
      fxCtx.translate(x, y);
      fxCtx.scale(sx, 1);
      fxCtx.fillStyle = '#fbbf24';
      fxCtx.strokeStyle = '#0f172a';
      fxCtx.lineWidth = 2;
      fxCtx.beginPath();
      fxCtx.arc(0, 0, 11, 0, Math.PI * 2);
      fxCtx.fill();
      fxCtx.stroke();
      fxCtx.fillStyle = '#fef3c7';
      fxCtx.beginPath();
      fxCtx.arc(-2, -2, 4, 0, Math.PI * 2);
      fxCtx.fill();
      fxCtx.restore();
    }
  }

  function playTransition(text) {
    if(reduced?.matches)return;
    if (typeof document === 'undefined') return;
    var el = document.querySelector('#cozy-iris-wipe');
    if (!el) {
      el = document.createElement('div');
      el.id = 'cozy-iris-wipe';
      el.className = 'cozy-iris-wipe';
      document.body.appendChild(el);
    }
    el.textContent = text ? '◈ ' + text + ' ◈' : '';
    el.classList.remove('is-active');
    void el.offsetWidth;
    el.classList.add('is-active');
  }

  function toggleMode() {
    mode = mode === 'wide' ? 'focus' : 'wide';
    cam.userZoomOffset = 0;
    try {
      if (root.localStorage) root.localStorage.setItem(ZOOM_KEY, mode);
    } catch (_) {}
    return mode;
  }

  function adjustZoom(delta) {
    var cur = desiredZoomForMode();
    var next = Math.max(0.96, Math.min(1.65, cur + delta));
    mode = 'comfort';
    cam.userZoomOffset = next - 1.05;
    try {
      if (root.localStorage) root.localStorage.setItem(ZOOM_KEY, mode);
    } catch (_) {}
    return next;
  }

  root.CozyCamera = {
    get mode() { return mode; },
    get state() { return cam; },
    get isPanned() { return cam.userPanned && Math.hypot(cam.panOffsetX, cam.panOffsetY) > 10; },
    toggleMode: toggleMode,
    adjustZoom: adjustZoom,
    panByScreenDelta: panByScreenDelta,
    recenter: recenter,
    snapTo: snapTo,
    update: update,
    setupHiDPI: setupHiDPI,
    beginFrame: beginFrame,
    drawBackdrop: drawBackdrop,
    drawStationaryLayer: drawStationaryLayer,
    get rasterScale() { return cam.totalScale * renderDpr; },
    worldToScreen: worldToScreen,
    screenToWorld: screenToWorld,
    flyCoins: flyCoins,
    confettiBurst: confettiBurst,
    shake: shake,
    playTransition: playTransition
  };
})(typeof window !== 'undefined' ? window : globalThis);
