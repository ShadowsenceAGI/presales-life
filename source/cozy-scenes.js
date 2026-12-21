/* Futuristic Living Scene Design, Holographic FX & NOVA-AI Scan Wave across ALL 9 Scenes:
   town, intel, tender, solution, demo, handoff, library, street, home. */
(function (root) {
  'use strict';

  var W = 1536, H = 1024, TAU = Math.PI * 2;
  var glowSpriteCache = Object.create(null);

  // Full-scene NOVA-AI Holographic Scan Wave state
  var aiScan = { active: false, startedAt: 0, dur: 2.35, ox: W * 0.5, oy: H * 0.55 };

  function triggerAiScan(ox, oy) {
    aiScan.active = true;
    aiScan.startedAt = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
    aiScan.ox = Number.isFinite(ox) ? ox : W * 0.5;
    aiScan.oy = Number.isFinite(oy) ? oy : H * 0.55;
  }

  function getGlowSprite(rgbTuple) {
    if (typeof document === 'undefined') return null;
    if (glowSpriteCache[rgbTuple]) return glowSpriteCache[rgbTuple];
    var cv = document.createElement('canvas');
    cv.width = 64;
    cv.height = 64;
    var gx = cv.getContext('2d');
    var g = gx.createRadialGradient(32, 32, 1, 32, 32, 32);
    g.addColorStop(0, 'rgba(' + rgbTuple + ', 1)');
    g.addColorStop(0.45, 'rgba(' + rgbTuple + ', 0.42)');
    g.addColorStop(1, 'rgba(' + rgbTuple + ', 0)');
    gx.fillStyle = g;
    gx.fillRect(0, 0, 64, 64);
    glowSpriteCache[rgbTuple] = cv;
    return cv;
  }

  function colorKeyToRgb(color) {
    if (!color) return '0, 229, 255';
    var m = color.match(/rgba?\(\s*([0-9]+)\s*,\s*([0-9]+)\s*,\s*([0-9]+)/i);
    if (m) return m[1] + ', ' + m[2] + ', ' + m[3];
    return '0, 229, 255';
  }

  function drawGlowPool(c, x, y, r, color, alpha) {
    var rgb = colorKeyToRgb(color);
    var sp = getGlowSprite(rgb);
    if (!sp) return;
    c.save();
    c.globalCompositeOperation = 'screen';
    c.globalAlpha = Math.max(0, Math.min(1, alpha));
    c.drawImage(sp, x - r, y - r, r * 2, r * 2);
    c.restore();
  }

  function drawSteam(c, baseX, baseY, t, seed, count, height, width, color, alpha) {
    c.save();
    c.strokeStyle = color || 'rgba(186, 230, 253, 0.65)';
    c.lineCap = 'round';
    var n = count || 3;
    for (var i = 0; i < n; i++) {
      var p = ((t * 0.44 + seed + i / n) % 1);
      var fade = p < 0.22 ? p / 0.22 : Math.max(0, 1 - (p - 0.22) / 0.78);
      var x0 = baseX + (i - (n - 1) * 0.5) * (width || 6);
      var y0 = baseY - p * (height || 34);
      var sway1 = Math.sin(t * 2.1 + seed + i * 1.7 + p * 4) * (4 + p * 5);
      var sway2 = Math.cos(t * 1.8 + seed + i * 2.1 + p * 4) * (4 + p * 6);
      c.globalAlpha = fade * (alpha || 0.44);
      c.lineWidth = 2.0 - p * 0.8;
      c.beginPath();
      c.moveTo(x0, y0 + 8);
      c.quadraticCurveTo(x0 + sway1, y0, x0 + sway2, y0 - 9);
      c.stroke();
    }
    c.restore();
  }

  function drawStarTwinkle(c, x, y, r, phase, color) {
    var s = Math.max(0, Math.sin(phase));
    if (s < 0.06) return;
    var rad = r * (0.45 + 0.65 * s);
    c.save();
    c.translate(x, y);
    c.globalAlpha = 0.28 + 0.68 * s;
    c.fillStyle = color || '#7dd3fc';
    c.beginPath();
    c.moveTo(0, -rad);
    c.quadraticCurveTo(rad * 0.14, -rad * 0.14, rad, 0);
    c.quadraticCurveTo(rad * 0.14, rad * 0.14, 0, rad);
    c.quadraticCurveTo(-rad * 0.14, rad * 0.14, -rad, 0);
    c.quadraticCurveTo(-rad * 0.14, -rad * 0.14, 0, -rad);
    c.closePath();
    c.fill();
    c.restore();
  }

  function drawHoloRing(c, cx, cy, rx, ry, t, color, tilt) {
    c.save();
    c.translate(cx, cy);
    if (tilt) c.rotate(tilt);
    c.strokeStyle = color || 'rgba(0, 229, 255, 0.48)';
    c.lineWidth = 1.6;
    c.setLineDash([12, 8]);
    c.lineDashOffset = -t * 22;
    c.beginPath();
    c.ellipse(0, 0, rx, ry, 0, 0, TAU);
    c.stroke();

    c.setLineDash([]);
    var ang = t * 1.4;
    c.fillStyle = '#00e5ff';
    c.beginPath();
    c.arc(Math.cos(ang) * rx, Math.sin(ang) * ry, 2.8, 0, TAU);
    c.fill();
    c.restore();
  }

  function drawAutonomousDrone(c, cx, cy, rx, ry, t, seed, accentColor) {
    var ang = t * 0.62 + seed;
    var x = cx + Math.cos(ang) * rx + Math.sin(ang * 1.9) * 8;
    var y = cy + Math.sin(ang * 1.25) * ry - Math.sin(t * 3.1 + seed) * 4;
    var dir = -Math.sin(ang) >= 0 ? 1 : -1;
    var neon = accentColor || '#00e5ff';

    c.save();
    c.translate(x, y);

    // Subtle ground beacon shadow
    c.fillStyle = 'rgba(0, 229, 255, 0.16)';
    c.beginPath();
    c.ellipse(0, 18, 6.5, 2.5, 0, 0, TAU);
    c.fill();

    // Downward volumetric micro-scan cone
    c.fillStyle = 'rgba(0, 229, 255, 0.09)';
    c.beginPath();
    c.moveTo(0, 2);
    c.lineTo(-9, 18);
    c.lineTo(9, 18);
    c.closePath();
    c.fill();

    c.scale(dir, 1);
    c.rotate(Math.sin(t * 2.4 + seed) * 0.1);

    // Rotor halo
    c.strokeStyle = neon;
    c.globalAlpha = 0.65 + 0.3 * Math.sin(t * 14 + seed);
    c.lineWidth = 1.3;
    c.beginPath();
    c.ellipse(-4, -5.5, 5.5, 1.8, 0, 0, TAU);
    c.stroke();
    c.beginPath();
    c.ellipse(4, -5.5, 5.5, 1.8, 0, 0, TAU);
    c.stroke();

    // Carbon drone hull
    c.globalAlpha = 1;
    c.fillStyle = '#0f172a';
    c.strokeStyle = '#38bdf8';
    c.lineWidth = 1.4;
    c.beginPath();
    c.roundRect(-7.5, -4, 15, 7, 3.5);
    c.fill();
    c.stroke();

    // Glowing sensor eye
    c.fillStyle = neon;
    c.beginPath();
    c.arc(4.2, -0.5, 2.1, 0, TAU);
    c.fill();
    c.restore();
  }

  function drawDataPackets(c, pts, t, color, speed) {
    if (!pts || pts.length < 2) return;
    c.save();
    c.strokeStyle = 'rgba(0, 229, 255, 0.18)';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.stroke();

    var segCount = pts.length - 1;
    for (var p = 0; p < 2; p++) {
      var u = ((t * (speed || 0.38) + p * 0.5) % 1) * segCount;
      var idx = Math.floor(u);
      var frac = u - idx;
      var a = pts[idx], b = pts[Math.min(segCount, idx + 1)];
      var px = a[0] + (b[0] - a[0]) * frac;
      var py = a[1] + (b[1] - a[1]) * frac;
      c.fillStyle = color || '#00e5ff';
      c.beginPath();
      c.arc(px, py, 3.2, 0, TAU);
      c.fill();
    }
    c.restore();
  }

  function drawRadarMini(c, cx, cy, rx, ry, t, color) {
    var ang = (t * 1.65) % TAU;
    c.save();
    c.translate(cx, cy);
    c.scale(1, ry / rx);
    c.globalCompositeOperation = 'screen';
    c.fillStyle = color || 'rgba(0, 229, 255, 0.28)';
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, rx, ang - 0.65, ang);
    c.closePath();
    c.fill();

    c.strokeStyle = 'rgba(125, 249, 255, 0.72)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(Math.cos(ang) * rx, Math.sin(ang) * rx);
    c.stroke();
    c.restore();
  }

  function drawAiScanWave(c) {
    if (!aiScan.active) return;
    var now = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
    var age = now - aiScan.startedAt;
    if (age < 0 || age >= aiScan.dur) {
      aiScan.active = false;
      return;
    }
    var p = age / aiScan.dur;
    var alpha = p < 0.15 ? p / 0.15 : Math.max(0, 1 - (p - 0.45) / 0.55);

    c.save();
    // 1. Expanding radial cyan/violet telemetry wave from Hero
    var rad = 40 + p * 1250;
    c.globalAlpha = alpha * 0.78;
    c.strokeStyle = '#00e5ff';
    c.lineWidth = 3.2;
    c.beginPath();
    c.ellipse(aiScan.ox, aiScan.oy, rad, rad * 0.62, 0, 0, TAU);
    c.stroke();

    c.strokeStyle = '#8b5cf6';
    c.lineWidth = 2.0;
    c.beginPath();
    c.ellipse(aiScan.ox, aiScan.oy, rad * 0.78, rad * 0.48, 0, 0, TAU);
    c.stroke();

    // 2. Full-scene vertical cyber scan sweep bar
    var scanY = p * (H + 120) - 60;
    c.globalAlpha = alpha * 0.42;
    var sg = c.createLinearGradient(0, scanY - 75, 0, scanY + 6);
    sg.addColorStop(0, 'rgba(0, 229, 255, 0)');
    sg.addColorStop(0.75, 'rgba(139, 92, 246, 0.34)');
    sg.addColorStop(1, 'rgba(0, 229, 255, 0.92)');
    c.fillStyle = sg;
    c.fillRect(0, scanY - 75, W, 81);

    c.globalAlpha = alpha * 0.9;
    c.strokeStyle = '#00e5ff';
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(0, scanY);
    c.lineTo(W, scanY);
    c.stroke();

    c.restore();
  }

  // =========================================================================
  // Pass 1: Under-Actor Environmental Details (Floor Conduits, Holograms)
  // =========================================================================
  function drawUnderActors(c, sceneId, t) {
    var ambience = root.CozyWorld ? root.CozyWorld.ambience : 'day';
    c.save();

    if (sceneId === 'town') {
      // 1. Glowing floor data-packets flowing along main avenue conduits
      drawDataPackets(c, [[455, 595], [696, 682], [872, 560], [1085, 348]], t, '#00e5ff', 0.22);
      drawDataPackets(c, [[305, 488], [560, 555], [866, 765], [1265, 902]], t + 0.4, '#8b5cf6', 0.19);

      // 2. Rooftop Intel Radar Dish Sweep ([1094, 66])
      drawRadarMini(c, 1094, 66, 30, 19, t, 'rgba(0, 229, 255, 0.36)');
      var dishPulse = (t * 0.85) % 1;
      c.save();
      c.strokeStyle = 'rgba(0, 229, 255, ' + ((1 - dishPulse) * 0.58).toFixed(3) + ')';
      c.lineWidth = 1.8;
      c.beginPath();
      c.ellipse(1094, 66, 10 + dishPulse * 38, 7 + dishPulse * 24, -0.3, 0, TAU);
      c.stroke();
      c.restore();

      // 3. Demo Theater Cyber Marquee Pulse
      c.save();
      c.globalCompositeOperation = 'screen';
      for (var mi = 0; mi < 7; mi++) {
        var u = mi / 6;
        var bx = 518 + u * 182;
        var by = 202 - u * 92;
        var lit = ((Math.floor(t * 5) + mi) % 3 === 0) ? 0.92 : 0.25;
        c.fillStyle = mi % 2 === 0 ? 'rgba(0, 229, 255, ' + lit + ')' : 'rgba(139, 92, 246, ' + lit + ')';
        c.beginPath();
        c.arc(bx, by, 4.0, 0, TAU);
        c.fill();
      }
      c.restore();

      // 4. Tender Rooftop Cyber Beacon & Handoff Logistics Pulse
      drawStarTwinkle(c, 1394, 370, 15, t * 2.6, '#7dd3fc');
      if (Math.sin(t * 5.2) > 0.2) {
        drawGlowPool(c, 405, 698, 16, 'rgba(0, 229, 255, ALPHA)', 0.62);
        drawGlowPool(c, 366, 715, 14, 'rgba(245, 158, 11, ALPHA)', 0.52);
      }

      // 5. Solution Holographic Blueprint Shimmer
      drawHoloRing(c, 252, 312, 26, 11, t, 'rgba(56, 189, 248, 0.45)', -0.2);
    }

    else if (sceneId === 'intel') {
      drawGlowPool(c, 382, 72, 38 + Math.sin(t * 2.8) * 5, 'rgba(0, 229, 255, ALPHA)', 0.54);
      var intelNodes = [[242, 248], [308, 206], [358, 238], [412, 188]];
      for (var ini = 0; ini < intelNodes.length; ini++) {
        var np = (t * 0.9 + ini * 0.25) % 1;
        var nd = intelNodes[ini];
        c.save();
        c.globalCompositeOperation = 'screen';
        c.strokeStyle = 'rgba(0, 229, 255, ' + ((1 - np) * 0.68).toFixed(3) + ')';
        c.lineWidth = 1.6;
        c.beginPath();
        c.arc(nd[0], nd[1], 3 + np * 17, 0, TAU);
        c.stroke();
        c.fillStyle = '#00e5ff';
        c.beginPath();
        c.arc(nd[0], nd[1], 2.5, 0, TAU);
        c.fill();
        c.restore();
      }
      // Laser compliance sweep across curved telemetry wall
      var scanX = 185 + ((t * 56) % 285);
      c.save();
      c.globalCompositeOperation = 'screen';
      c.fillStyle = 'rgba(0, 229, 255, 0.16)';
      c.fillRect(scanX - 18, 145, 22, 165);
      c.fillStyle = 'rgba(0, 229, 255, 0.72)';
      c.fillRect(scanX + 2, 145, 2.2, 165);
      c.restore();

      drawRadarMini(c, 518, 428, 20, 19, t * 1.1, 'rgba(0, 229, 255, 0.30)');
      drawRadarMini(c, 576, 448, 21, 20, t * 0.9 + 1.4, 'rgba(139, 92, 246, 0.30)');
      drawRadarMini(c, 1308, 646, 22, 18, t * 1.2 + 0.6, 'rgba(0, 229, 255, 0.30)');
      drawRadarMini(c, 1418, 650, 22, 18, t * 0.95 + 2.2, 'rgba(16, 185, 129, 0.30)');

      drawDataPackets(c, [[495, 510], [765, 490], [1080, 525], [1180, 700]], t, '#00e5ff', 0.32);

      var bollards = [[102, 870], [426, 870], [1106, 895], [1430, 870]];
      for (var bi = 0; bi < bollards.length; bi++) {
        drawGlowPool(c, bollards[bi][0], bollards[bi][1], 24 + Math.sin(t * 2.3 + bi) * 3, 'rgba(0, 229, 255, ALPHA)', 0.38);
      }
    }

    else if (sceneId === 'tender') {
      // RAG optical scanner laser bar sweep ([152, 478] -> [268, 528])
      var scanCycle = (t * 0.48) % 2.2;
      if (scanCycle < 1.0) {
        var su = scanCycle;
        var sx1 = 162 + su * 82, sy1 = 516 - su * 36;
        c.save();
        c.globalCompositeOperation = 'screen';
        c.strokeStyle = 'rgba(0, 229, 255, 0.88)';
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(sx1, sy1);
        c.lineTo(sx1 + 42, sy1 + 14);
        c.stroke();
        drawGlowPool(c, sx1 + 21, sy1 + 7, 28, 'rgba(0, 229, 255, ALPHA)', 0.45);
        c.restore();
      }
      drawDataPackets(c, [[480, 490], [760, 485], [1090, 530], [1190, 690]], t, '#38bdf8', 0.28);
      drawGlowPool(c, 1034, 242, 42, 'rgba(56, 189, 248, ALPHA)', 0.28 + 0.06 * Math.sin(t * 2.4));
      drawGlowPool(c, 1054, 446, 46, 'rgba(139, 92, 246, ALPHA)', 0.28 + 0.06 * Math.sin(t * 2.1 + 1));
      var flowNodes = [[695, 108], [755, 135], [812, 112], [855, 152]];
      var fnIdx = Math.floor(t * 1.4) % flowNodes.length;
      drawGlowPool(c, flowNodes[fnIdx][0], flowNodes[fnIdx][1], 18, 'rgba(0, 229, 255, ALPHA)', 0.54);
    }

    else if (sceneId === 'solution') {
      if (ambience !== 'night') {
        var riverPts = [[1088, 126], [1124, 138], [1165, 122], [1202, 144], [1142, 152]];
        for (var rpi = 0; rpi < riverPts.length; rpi++) {
          drawStarTwinkle(c, riverPts[rpi][0], riverPts[rpi][1], 6.5, t * 2.8 + rpi * 1.5, '#7dd3fc');
        }
      }
      drawGlowPool(c, 718, 438, 86 + Math.sin(t * 2.2) * 8, 'rgba(0, 229, 255, ALPHA)', 0.28);
      drawHoloRing(c, 718, 438, 76, 36, t, 'rgba(0, 229, 255, 0.48)', -0.15);

      var holoP = (t * 0.55) % 1;
      c.save();
      c.globalCompositeOperation = 'screen';
      c.strokeStyle = 'rgba(139, 92, 246, ' + ((1 - holoP) * 0.65).toFixed(3) + ')';
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(1352, 318 - holoP * 55, 58 - holoP * 14, 24 - holoP * 6, 0.32, 0, TAU);
      c.stroke();
      c.restore();

      drawDataPackets(c, [[490, 490], [770, 505], [1090, 530]], t, '#8b5cf6', 0.3);
      drawGlowPool(c, 875, 132, 48, 'rgba(0, 229, 255, ALPHA)', 0.30);
    }

    else if (sceneId === 'demo') {
      var stars = [[402, 74], [468, 112], [526, 68], [608, 92], [776, 66], [818, 115], [435, 162]];
      for (var sti = 0; sti < stars.length; sti++) {
        drawStarTwinkle(c, stars[sti][0], stars[sti][1], 7.5, t * 2.3 + sti * 1.3, '#7dd3fc');
      }
      // Footlight holographic strip
      c.save();
      c.globalCompositeOperation = 'screen';
      c.fillStyle = 'rgba(0, 229, 255, ' + (0.24 + 0.08 * Math.sin(t * 2.0)).toFixed(3) + ')';
      c.fillRect(260, 336, 590, 8);
      c.restore();

      // Audio / Telemetry EQ Bars & Server Rack LEDs
      c.save();
      c.globalCompositeOperation = 'screen';
      for (var eq = 0; eq < 8; eq++) {
        var lvl = 3 + Math.abs(Math.sin(t * 5.2 + eq * 0.9)) * 9;
        c.fillStyle = eq > 5 ? 'rgba(139, 92, 246, 0.78)' : 'rgba(0, 229, 255, 0.78)';
        c.fillRect(1068 + eq * 8, 372 - lvl, 4.5, lvl);
      }
      for (var rk = 0; rk < 5; rk++) {
        if (Math.sin(t * 4.1 + rk * 1.7) > -0.2) {
          c.fillStyle = rk % 2 === 0 ? 'rgba(0, 229, 255, 0.8)' : 'rgba(16, 185, 129, 0.8)';
          c.beginPath();
          c.arc(1238 + (rk % 2) * 20, 212 + rk * 18, 2.2, 0, TAU);
          c.fill();
        }
      }
      c.restore();
      drawHoloRing(c, 770, 480, 68, 24, t, 'rgba(139, 92, 246, 0.45)', 0);
    }

    else if (sceneId === 'handoff') {
      var laserMod = (t * 0.75) % 2.4;
      if (laserMod < 0.5) {
        c.save();
        c.globalCompositeOperation = 'screen';
        c.fillStyle = 'rgba(0, 229, 255, 0.36)';
        c.beginPath();
        c.moveTo(602, 474);
        c.lineTo(542, 486);
        c.lineTo(558, 508);
        c.closePath();
        c.fill();
        c.restore();
      }
      drawDataPackets(c, [[480, 490], [765, 490], [1060, 500], [1180, 675]], t, '#10b981', 0.32);
      drawGlowPool(c, 1312, 302, 12, 'rgba(16, 185, 129, ALPHA)', 0.68);
      drawGlowPool(c, 562, 95, 48, 'rgba(56, 189, 248, ALPHA)', 0.24);
      drawGlowPool(c, 855, 95, 48, 'rgba(0, 229, 255, ALPHA)', 0.24);
    }

    else if (sceneId === 'library') {
      drawGlowPool(c, 1082, 355, 46, 'rgba(0, 229, 255, ALPHA)', 0.28 + 0.05 * Math.sin(t * 1.9));
      drawGlowPool(c, 1262, 422, 48, 'rgba(16, 185, 129, ALPHA)', 0.28 + 0.05 * Math.sin(t * 2.2 + 1));
      drawGlowPool(c, 1095, 695, 42, 'rgba(56, 189, 248, ALPHA)', 0.26);
      drawGlowPool(c, 1085, 198, 55, 'rgba(139, 92, 246, ALPHA)', 0.26);
      drawHoloRing(c, 765, 490, 54, 20, t, 'rgba(16, 185, 129, 0.42)', 0);
    }

    else if (sceneId === 'street') {
      var shimmerY = 250 + ((t * 28) % 66);
      c.save();
      c.globalCompositeOperation = 'screen';
      c.fillStyle = 'rgba(0, 229, 255, 0.22)';
      c.fillRect(632, shimmerY, 120, 6);
      c.restore();

      drawStarTwinkle(c, 156, 298, 8, t * 2.4, '#00e5ff');
      drawStarTwinkle(c, 278, 276, 8, t * 2.4 + 1.6, '#8b5cf6');
      drawGlowPool(c, 320, 112, 46, 'rgba(0, 229, 255, ALPHA)', 0.28 + 0.08 * Math.sin(t * 2.0));
      drawDataPackets(c, [[339, 520], [795, 452], [1125, 516], [985, 686]], t, '#00e5ff', 0.22);
    }

    else if (sceneId === 'home') {
      drawGlowPool(c, 202, 174, 48, 'rgba(0, 229, 255, ALPHA)', 0.24);
      drawGlowPool(c, 348, 138, 48, 'rgba(139, 92, 246, ALPHA)', 0.24);
      drawGlowPool(c, 492, 102, 48, 'rgba(0, 229, 255, ALPHA)', 0.24);
      drawGlowPool(c, 102, 505, 58, 'rgba(245, 158, 11, ALPHA)', 0.26 + 0.05 * Math.sin(t * 1.8));
      drawGlowPool(c, 1478, 462, 52, 'rgba(56, 189, 248, ALPHA)', 0.28);
      drawHoloRing(c, 620, 765, 34, 12, t, 'rgba(245, 158, 11, 0.48)', 0);
    }

    c.restore();
  }

  // =========================================================================
  // Pass 2: Over-Actor Foreground Details (Drones, Holo-Cones, AI Scan Wave)
  // =========================================================================
  function drawOverActors(c, sceneId, t) {
    c.save();

    if (sceneId === 'town') {
      drawAutonomousDrone(c, 808, 795, 36, 16, t, 0.4, '#00e5ff');
      drawAutonomousDrone(c, 1038, 598, 30, 14, t, 2.5, '#8b5cf6');
      drawStarTwinkle(c, 1345, 665 - ((t * 14) % 26), 7, t * 2.5, '#00e5ff');
      drawStarTwinkle(c, 1372, 675 - (((t + 0.7) * 14) % 26), 6, t * 2.5 + 1.4, '#8b5cf6');
    }

    else if (sceneId === 'solution') {
      drawSteam(c, 558, 448, t, 0.8, 2, 24, 4, 'rgba(125, 211, 252, 0.62)', 0.42);
      drawAutonomousDrone(c, 718, 360, 48, 18, t, 1.3, '#8b5cf6');
    }

    else if (sceneId === 'demo') {
      // Volumetric Overhead Holographic Spotlight Cones
      c.save();
      c.globalCompositeOperation = 'screen';
      var spots = [[280, 42, 315], [422, 32, 435], [538, 32, 555], [692, 32, 675], [818, 32, 795]];
      for (var si = 0; si < spots.length; si++) {
        var sp = spots[si];
        var sway = Math.sin(t * 0.85 + si * 1.2) * 18;
        var tx = sp[2] + sway;
        c.fillStyle = si % 2 === 0 ? 'rgba(0, 229, 255, 0.08)' : 'rgba(139, 92, 246, 0.08)';
        c.beginPath();
        c.moveTo(sp[0] - 8, sp[1]);
        c.lineTo(sp[0] + 8, sp[1]);
        c.lineTo(tx + 52, 338);
        c.lineTo(tx - 52, 338);
        c.closePath();
        c.fill();
      }
      c.restore();
    }

    else if (sceneId === 'library') {
      drawSteam(c, 1206, 262, t, 0.3, 3, 26, 4.5, 'rgba(186, 230, 253, 0.68)', 0.46);
      drawSteam(c, 1142, 396, t, 1.9, 2, 22, 4, 'rgba(167, 243, 208, 0.62)', 0.40);
    }

    else if (sceneId === 'street') {
      var bulbs = [[1194, 118], [1232, 132], [1274, 144], [1412, 164], [1450, 176], [1488, 192]];
      for (var bi = 0; bi < bulbs.length; bi++) {
        var bAlpha = 0.28 + 0.24 * Math.sin(t * 3.2 + bi * 1.1);
        drawGlowPool(c, bulbs[bi][0], bulbs[bi][1], 18, bi % 2 === 0 ? 'rgba(0, 229, 255, ALPHA)' : 'rgba(139, 92, 246, ALPHA)', bAlpha);
      }
      drawGlowPool(c, 1342, 78, 44, 'rgba(0, 229, 255, ALPHA)', 0.28 + 0.10 * Math.sin(t * 2.2));
      drawAutonomousDrone(c, 1368, 818, 28, 15, t, 1.1, '#00e5ff');
      drawAutonomousDrone(c, 472, 758, 24, 12, t, 3.4, '#10b981');
      drawSteam(c, 962, 712, t, 2.2, 2, 24, 4, 'rgba(186, 230, 253, 0.66)', 0.44);
    }

    else if (sceneId === 'home') {
      drawSteam(c, 439, 722, t, 0.5, 3, 32, 5.5, 'rgba(224, 242, 254, 0.72)', 0.5);
      drawSteam(c, 1084, 272, t, 1.7, 3, 38, 7, 'rgba(254, 243, 199, 0.68)', 0.45);
    }

    drawAiScanWave(c);
    c.restore();
  }

  root.CozyScenes = {
    drawUnderActors: drawUnderActors,
    drawOverActors: drawOverActors,
    drawSteam: drawSteam,
    drawButterfly: drawAutonomousDrone,
    drawAutonomousDrone: drawAutonomousDrone,
    drawHoloRing: drawHoloRing,
    drawStarTwinkle: drawStarTwinkle,
    triggerAiScan: triggerAiScan
  };
})(typeof window !== 'undefined' ? window : globalThis);
