(function () {
  'use strict';
  const W = 1536,
    H = 1024,
    M = window.NPCMotion,
    R = window.HeroRig;
  function direction(dx, dy) {
    if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) return 'NW';
    return ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'][
      (Math.round(Math.atan2(dx, dy / 0.5) / (Math.PI / 4)) + 8) % 8
    ];
  }
  // Look at the actual surface, then turn to share the result with the
  // colleague. The walking spot and the label can both be far from the prop.
  const propAction = {
    radar: 'scan',
    screen: 'tablet',
    board: 'check',
    scanner: 'scan',
    book: 'read',
    shelfbook: 'read',
    blueprint: 'blueprint',
    calendar: 'write',
    package: 'carrybox',
    folder: 'carry',
    binder: 'carry',
    server: 'repair',
    stage: 'wave',
    pen: 'write',
  };
  function performance(room, station, interaction, height) {
    const cfg = window.PropInteractions.catalog[station.id];
    const [, right, left] = cfg.plane;
    const [x, y] = station.spot;
    const dx = (right[0] + left[0]) / 2 - x;
    const dy = (right[1] + left[1]) / 2 - y + height * 0.67;
    const facing = direction(dx, dy);
    const share = (Math.abs(dx) > 80 ? dx : room.npcPos[0] - x) < 0 ? 'SW' : 'SE';
    const action = propAction[cfg.type];
    const mode = action === 'wave' ? 'wave' : ['carrybox', 'carry'].includes(action) ? 'carry' : 'read';
    const elapsed = interaction.elapsed - 0.78;
    const operating = interaction.phase === 'operating';
    return {
      action,
      mode,
      elapsed,
      active: operating && elapsed >= 0,
      dir: operating && elapsed < -0.24 ? facing : action === 'wave' ? 'S' : share,
    };
  }
  // Put down both feet before picking up a prop. A replay gets its own clock
  // so the player sees one complete action even when entering late in the day.
  function perform(options, action, elapsed, duration) {
    const phase = Math.min(1, Math.max(0, elapsed / duration));
    const edge = Math.min(1, elapsed / 0.52, (duration - elapsed) / 0.52);
    options.mode = action;
    options.actionElapsed = elapsed;
    options.envelope = Math.max(0, edge * edge * (3 - 2 * edge));
    return phase * R.actionPeriod(action);
  }
  function path(from, to, room) {
    return window.Navigation.route(from, to, room.navigation);
  }
  function sample(points, elapsed, speed = 190) {
    if (!points?.length) return null;
    let dist = Math.max(0, elapsed) * speed;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i],
        d = Math.hypot(b.x - a.x, b.y - a.y);
      if (dist < d) {
        const q = dist / d;
        return {
          x: a.x + (b.x - a.x) * q,
          y: a.y + (b.y - a.y) * q,
          walking: true,
          dir: direction(b.x - a.x, b.y - a.y),
          segment: i,
        };
      }
      dist -= d;
    }
    const p = points.at(-1);
    return { ...p, walking: false, dir: 'NW', segment: points.length };
  }
  function frontAt(poly, x) {
    const ys = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i],
        b = poly[(i + 1) % poly.length];
      if (x >= Math.min(a[0], b[0]) && x <= Math.max(a[0], b[0])) {
        if (a[0] === b[0]) ys.push(a[1], b[1]);
        else ys.push(a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]));
      }
    }
    return ys.length ? Math.max(...ys) : -Infinity;
  }
  function clipX(poly, edge, greater) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i],
        b = poly[(i + 1) % poly.length],
        ia = greater ? a[0] >= edge : a[0] <= edge,
        ib = greater ? b[0] >= edge : b[0] <= edge;
      if (ia) out.push(a);
      if (ia !== ib) {
        const q = (edge - a[0]) / (b[0] - a[0]);
        out.push([edge, a[1] + q * (b[1] - a[1])]);
      }
    }
    return out;
  }
  function occlusionMaskAt(obj, y) {
    if (!obj.mask) return [];
    if (obj.floor.every((p) => p[1] > y)) return obj.mask;
    const xs = [];
    for (let i = 0; i < obj.floor.length; i++) {
      const a = obj.floor[i],
        b = obj.floor[(i + 1) % obj.floor.length];
      if (a[1] > y) xs.push(a[0]);
      if (a[1] > y !== b[1] > y) xs.push(a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]));
    }
    if (!xs.length) return [];
    return clipX(clipX(obj.mask, Math.min(...xs), true), Math.max(...xs), false);
  }
  function clipFurniture(c, room, x, y) {
    for (const obj of room.furniture || []) {
      const mask = occlusionMaskAt(obj, y);
      if (mask.length < 3) continue;
      const min = Math.min(...mask.map((p) => p[0])),
        max = Math.max(...mask.map((p) => p[0]));
      if (x + 90 < min || x - 90 > max) continue;
      c.beginPath();
      c.rect(0, 0, W, H);
      mask.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
      c.closePath();
      c.clip('evenodd');
    }
  }
  function shadow(c, x, y, w = 37) {
    c.save();
    c.fillStyle = '#173d5b26';
    c.beginPath();
    c.ellipse(x, y + 2, w, w * 0.3, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  function name(c, x, y, text, color) {
    c.save();
    c.font = 'bold 18px "Microsoft YaHei"';
    c.textAlign = 'center';
    const w = c.measureText(text).width + 22;
    c.fillStyle = '#fffbedee';
    c.strokeStyle = color;
    c.lineWidth = 2;
    c.beginPath();
    c.roundRect(x - w / 2, y + 15, w, 29, 7);
    c.fill();
    c.stroke();
    c.fillStyle = color;
    c.fillText(text, x, y + 36);
    c.restore();
  }
  function draw(c, A, room, t, hero, selected, options = {}) {
    window.CozyCamera?.beginFrame(c);
    c.save();
    const background = A['room_' + room.id];
    if (background) {
      if (window.CozyCamera) window.CozyCamera.drawBackdrop(c, background);
      else c.drawImage(background, 0, 0, W, H);
    } else {
      c.fillStyle = '#f4ead2';
      c.fillRect(0, 0, W, H);
    }
    const interaction = options.interaction,
      engaged =
        interaction &&
        interaction.station === selected?.id &&
        ['operating', 'ready', 'feedback'].includes(interaction.phase),
      operating = engaged && interaction.phase === 'operating',
      cfg = window.PropInteractions?.catalog[selected?.id];
    window.PropInteractions?.draw(c, room, t, interaction);
    window.PropInteractions?.overlay(c, room, t, interaction);
    window.CozyScenes?.drawUnderActors(c, room.id, t, interaction);
    // Small ambient light and dust layers, kept below actors.
    for (let i = 0; i < 8; i++) {
      const x = 320 + ((i * 137) % 850) + Math.sin(t * 0.2 + i) * 20,
        y = 220 + ((i * 83) % 510) + Math.cos(t * 0.25 + i) * 16;
      c.fillStyle = `rgba(255,250,205,${0.11 + 0.1 * Math.sin(t + i)})`;
      c.beginPath();
      c.arc(x, y, 2 + (i % 3), 0, 7);
      c.fill();
    }
    c.save();
    c.globalCompositeOperation = 'screen';
    c.globalAlpha = 0.025 + 0.015 * Math.sin(t * 1.7);
    c.fillStyle = room.color;
    c.fillRect(0, 0, W, 450);
    c.restore();
    if (selected && interaction?.station === selected.id && !engaged) {
      const [sx, sy] = selected.spot;
      c.strokeStyle = room.color + 'aa';
      c.lineWidth = 3;
      c.setLineDash([7, 7]);
      c.beginPath();
      c.ellipse(sx, sy, 43, 14, 0, 0, 7);
      c.stroke();
      c.setLineDash([]);
    }
    if (window.CozyWorld) {
      window.CozyWorld.drawStationPads(
        c,
        t,
        room.stations.map((s) => ({ spot: s.spot, color: room.color }))
      );
      window.CozyWorld.drawGroundFX(c, t, hero, 'room_' + room.id, 1);
      if (hero.walking && options.trail && options.showRoute !== false)
        window.CozyWorld.drawBreadcrumbs(c, t, hero, options.trail);
    } else if (hero.walking && options.trail && options.showRoute !== false) {
      c.strokeStyle = '#fff9d9d9';
      c.lineWidth = 4;
      c.setLineDash([7, 11]);
      c.beginPath();
      c.moveTo(hero.x, hero.y);
      options.trail.slice(hero.segment || 1).forEach((p) => c.lineTo(p.x, p.y));
      c.stroke();
      c.setLineDash([]);
    }
    const heroH = window.CozyCamera ? 188 : 155,
      npcH = window.CozyCamera ? 190 : 158;
    const nx = room.npcPos[0],
      ny = room.npcPos[1];
    const dutyState = window.CozyActing
      ? window.CozyActing.getDutyPartnerState(
          room.id,
          room.npc,
          nx,
          ny,
          hero,
          t,
          engaged,
          cfg?.npc,
          room.job,
          room.npcDir || 'SE'
        )
      : null;
    const roomNeighbors = window.CozyActing ? window.CozyActing.getSceneNeighbors(room.id, t, hero, A) : [];
    const actors = [
      { x: nx, y: ny, type: 'npc' },
      { x: hero.x, y: hero.y, type: 'hero' },
      ...roomNeighbors.map((nb, idx) => ({ x: nb.x, y: nb.y, type: 'castb', nb, idx })),
    ].sort((a, b) => a.y - b.y);
    for (const actor of actors) {
      c.save();
      const x = actor.x,
        y = actor.y;
      clipFurniture(c, room, x, y);
      if (actor.type === 'castb' && window.CozyActing) {
        shadow(c, x, y, window.CozyCamera ? 41 : 33);
        window.CozyActing.drawCastNeighbor(c, A, actor.nb, t, actor.idx + 2);
      } else if (actor.type === 'npc') {
        shadow(c, nx, ny, window.CozyCamera ? 43 : 35);
        const action = dutyState
          ? dutyState.action
          : engaged
            ? cfg?.npc || 'point'
            : t % 15 < 2
              ? 'wave'
              : room.job;
        const nDir = dutyState
          ? dutyState.direction
          : engaged
            ? direction(hero.x - nx, hero.y - ny)
            : room.npcDir || 'SE';
        const drawDuty = () => {
          const np = M.pose(nx, ny, npcH, t, {
            npc: room.npc,
            direction: nDir,
            action,
            speaking: options.speaking || !!dutyState?.speech,
          });
          M.draw(c, A, np);
          return np;
        };
        const np =
          window.CozyActing && dutyState
            ? window.CozyActing.drawRiggedActor(c, dutyState.actorKey, t, nx, ny, drawDuty)
            : drawDuty();
        if (window.CozyActing && dutyState)
          window.CozyActing.drawFaceAndEmote(c, dutyState.actorKey, np, 'npc', t, action);
      } else {
        shadow(c, hero.x, hero.y, window.CozyCamera ? 41 : 33);
        const act = engaged && cfg && !hero.walking ? performance(room, selected, interaction, heroH) : null;
        const dir = act ? act.dir : hero.dir,
          opts = window.Locomotion
            ? window.Locomotion.poseOptions(hero, dir)
            : {
                direction: dir,
                walk: hero.walking,
                gait: hero.gait || 'walk',
                mode: 'idle',
                phase: hero.phase ?? t / 0.9,
              };
        opts.faceTime = t;
        let actionTime = t;
        if (act?.active) {
          const actName = act.mode;
          if (!window.CozyLoader || window.CozyLoader.isTaskReady(A, dir, actName)) {
            opts.route = undefined;
            opts.walk = false;
            opts.direction = dir;
            opts.paintedAction = act.action;
            actionTime = perform(opts, actName, act.elapsed, 3.42);
          } else window.CozyLoader.prioritizeTask(dir, actName);
        } else if (window.CozyActing) {
          actionTime = window.CozyActing.applyHeroPose(hero, opts, t, A);
        }
        const drawHero = () => {
          const hp = R.pose(hero.x, hero.y, heroH, actionTime, opts);
          R.draw(c, A, hp);
          return hp;
        };
        const hp = window.CozyActing
          ? window.CozyActing.drawRiggedActor(c, 'hero', t, hero.x, hero.y, drawHero)
          : drawHero();
        window.CozyActing?.drawFaceAndEmote(c, 'hero', hp, 'hero', t, opts.mode);
      }
      c.restore();
    }
    window.CozyScenes?.drawOverActors(c, room.id, t, interaction);
    const bubbleLift = window.CozyCamera ? 198 : 162;
    if (dutyState?.speech && window.CozyWorld) {
      window.CozyWorld.drawSpeechBubble(c, nx, ny - bubbleLift, dutyState.speech, room.color, t * 3.2, true);
    } else if (operating && interaction.elapsed > 0.5 && interaction.elapsed < 2.7) {
      const text = {
        intel: '看看这条线索 ✦',
        tender: '原文在这里 📜',
        solution: '我们一起对一下 💡',
        demo: '准备，开始排练！🎬',
        handoff: '清单也一起带上 📦',
        library: '这本正好 📖',
      }[room.id];
      if (window.CozyWorld) window.CozyWorld.drawSpeechBubble(c, nx, ny - bubbleLift, text, room.color, t * 3);
      else {
        c.save();
        c.font = 'bold 19px "Microsoft YaHei"';
        const width = c.measureText(text).width + 28;
        c.fillStyle = '#fff8e9';
        c.strokeStyle = room.color;
        c.lineWidth = 2;
        c.beginPath();
        c.roundRect(nx - width / 2, ny - 191, width, 34, 9);
        c.fill();
        c.stroke();
        c.beginPath();
        c.moveTo(nx - 6, ny - 157);
        c.lineTo(nx, ny - 148);
        c.lineTo(nx + 6, ny - 157);
        c.fill();
        c.fillStyle = '#28465b';
        c.textAlign = 'center';
        c.fillText(text, nx, ny - 168);
        c.restore();
      }
    } else if (!engaged && window.CozyWorld && t % 10 < 6.2) {
      const idleHint = {
        intel: '✦ 线索整理中',
        tender: '✒ 条款核对中',
        solution: '📐 方案构思中',
        demo: '🎬 舞台就绪',
        handoff: '📦 归档值班中',
        library: '🍵 静心复盘中',
      }[room.id];
      if (idleHint) window.CozyWorld.drawSpeechBubble(c, nx, ny - bubbleLift, idleHint, room.color, t * 2.1);
    }
    if (window.CozyWorld) {
      window.CozyWorld.drawAtmosphere(c, t, room.id, false);
      window.CozyWorld.drawPopups(c);
    }
    if (options.title) {
      c.fillStyle = '#173d5be8';
      c.beginPath();
      c.roundRect(24, 22, 420, 94, 13);
      c.fill();
      c.fillStyle = '#fff3d1';
      c.font = 'bold 30px "Microsoft YaHei"';
      c.fillText('售前人生 · ' + room.title, 44, 64);
      c.font = '18px "Microsoft YaHei"';
      c.fillStyle = '#bce8e3';
      c.fillText(room.subtitle, 44, 94);
    }
    c.restore();
  }
  function drawMap(c, A, t) {
    window.CozyCamera?.beginFrame(c);
    if (window.CozyWorld) {
      window.CozyWorld.drawTownMap(c, A, t);
      return;
    }
    c.drawImage(A.town, 0, 0, W, H);
    for (const r of window.RoomData.rooms) {
      const [x, y] = r.map;
      c.fillStyle = r.color + '35';
      c.beginPath();
      c.ellipse(x, y + 25, 64 + Math.sin(t * 2) * 3, 20, 0, 0, 7);
      c.fill();
    }
  }
  window.RoomScene = {
    W,
    H,
    path,
    sample,
    draw,
    drawMap,
    direction,
    frontAt,
    occlusionMaskAt,
    perform,
    performance,
  };
})();
