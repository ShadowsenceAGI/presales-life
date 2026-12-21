(function () {
  'use strict';
  const D = window.RoomData.rooms,
    S = window.RoomScene,
    W = window.Workbench,
    F = window.PropInteractions,
    $ = (s) => document.querySelector(s),
    canvas = $('#scene'),
    ctx = canvas.getContext('2d'),
    A = {};
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const HERO_H = () => (window.CozyCamera ? 188 : 155);
  let room = D[0],
    station = room.stations[0],
    clock = 0,
    last = 0,
    lastHudSync = 0,
    lastNearEl = null,
    paused = false,
    map = false,
    hero = { x: 775, y: 915, walking: false, dir: 'N' },
    route = [],
    freeWalk = false,
    visit = null,
    stepVec = { x: 0, y: 0 },
    mover = window.Locomotion.create({ height: HERO_H(), x: 775, y: 915, pace: 2.15 }),
    ready = false,
    showRoute = true,
    routeResult = null,
    tour = null;
  const I = window.InteractionState.create(),
    dialogue = window.SceneDialogue.create($('.world-frame') || $('#stage'), { onAction: dialogueAction });
  function stopTour() {
    tour = null;
    $('#tour').textContent = '自动体验';
    $('#tour').setAttribute('aria-pressed', 'false');
  }
  function updateInteractionDOM() {
    const state = I.state;
    $('#stage').dataset.phase = state.phase;
    const panel = document.querySelector('.scene-dialogue');
    if(panel) {
      panel.classList.toggle('is-performing',state.phase==='operating');
      panel.style.setProperty('--task-progress', String(Math.min(1,state.elapsed/4.2)));
    }
    canvas.dataset.interaction = JSON.stringify({
      phase: state.phase,
      station: state.station,
      elapsed: +state.elapsed.toFixed(2),
      serial: state.serial,
      feedback: state.feedback,
    });
    $('#replay').disabled = map || !['operating', 'ready', 'feedback'].includes(state.phase);
  }
  function clearInteraction() {
    I.cancel();
    visit = null;
    window.CozyActing?.closeConversation?.();
    dialogue.close();
    $('#stage').dataset.phase = 'idle';
    updateInteractionDOM();
  }
  const V17_ROOMS = new Set(['intel', 'tender', 'solution', 'demo', 'handoff', 'library']);
  const roomUses = {
    intel: '线索与调研',
    tender: '标书与审校',
    solution: '需求与方案',
    demo: '搭建与排练',
    handoff: '归档与交接',
    library: '案例与复盘',
  };
  const address = (r) => String(D.indexOf(r) + 1).padStart(2, '0');
  function setLocation(isMap) {
    document.body.dataset.overview = String(isMap);
    $('#location-sign').textContent = isMap ? '总图' : address(room);
    $('#book-label').textContent = isMap ? '街区手册' : '工位手册';
    $('#labels').textContent =
      ($('#stage').classList.contains('hide-labels') ? '显示' : '隐藏') + (isMap ? '地标' : '工位');
  }
  const tabHost = $('#rooms');
  D.forEach((r) => {
    const b = el('button', 'room-tab');
    b.style.setProperty('--r', r.color);
    b.dataset.room = r.id;
    b.setAttribute('aria-label', '进入' + r.title);
    b.append(el('span', 'room-icon', address(r)));
    const v = el('span');
    v.append(el('b', '', r.title));
    b.append(v);
    b.onclick = () => {
      stopTour();
      enter(r.id);
    };
    tabHost.append(b);
  });
  function pin(text, number, x, y, onClick, proposal = false, iconKey = '', stamped = false) {
    const b = el('button', 'hotspot' + (proposal ? ' proposal' : '') + (stamped ? ' is-stamped' : ''));
    b.style.left = (x / 1536) * 100 + '%';
    b.style.top = (y / 1024) * 100 + '%';
    if (window.CozySprites && iconKey) {
      b.insertAdjacentHTML('beforeend', window.CozySprites.svg(iconKey, 24, 'cozy-pin-svg'));
    }
    b.append(el('span', 'number', number), el('span', '', text));
    if (stamped) b.append(el('i', 'cozy-stamp-dot'));
    b.onclick = onClick;
    return b;
  }
  function arrive() {
    if (freeWalk) {
      freeWalk = false;
      route = [];
      hero.walking = false;
      const done=visit;
      visit=null;
      $('#route-status').textContent = done?.title ? '已到达 · '+done.title : '漫步停驻 · 点击工位家具即可互动';
      done?.onArrive?.();
      return;
    }
    if (!I.arrive(station.id)) return;
    route = [];
    hero.walking = false;
    $('#route-status').textContent = '正在互动 · ' + F.catalog[station.id].verb;
    $('#stage-status').textContent = F.catalog[station.id].verb;
    $('#dialogue').textContent = F.catalog[station.id].reply;
    if (window.CozyAudio) window.CozyAudio.sparkle();
    let stamped = false;
    if (window.CozyQuest) {
      const rec = window.CozyQuest.recordStation(station.id);
      if(!rec.ok) window.CozyWorld?.spawnPopup('未能保存印章，请检查浏览器存储',hero.x,hero.y-165,'#ffd5a3');
      if (rec.newlyStamped) {
        document.querySelectorAll(`[data-station="${station.id}"]`).forEach((n) => n.classList.add('is-stamped'));
        stamped=true;
      }
    }
    updateInteractionDOM();
    openConversation(undefined,stamped);
  }
  function openConversation(feedback,stamped=false) {
    const cfg = F.catalog[station.id];
    let lines = [cfg.reply, station.dialogue];
    if (feedback)
      lines = [
        {
          save: '这份演练草稿已经保存在当前浏览器里了。下次回到这个工位，可以接着整理。',
          example: '示例结果已在工作台展开。我们可以先对照样例，看看自己的材料还缺什么。',
          export: '演练记录已交给浏览器下载。带着这份笔记，下一次整理就有起点了。',
        }[feedback],
      ];
    dialogue.open({
      room,
      station,
      lines,
      actions: [
        { id: 'workbench', label: '打开工作台' },
        { id: 'challenge', label: '本馆闯关' },
        { id: 'replay', label: '再操作一次' },
        { id: 'next', label: '下一工位' },
      ],
    });
    const panel = document.querySelector('.scene-dialogue');
    if(panel) panel.classList.toggle('is-new-stamp',stamped);
    const focus = document.activeElement;
    if (
      focus === document.body ||
      focus === $('#stage') ||
      focus?.closest('#hotspots, #object-zones, #station-list') ||
      ['tour', 'replay'].includes(focus?.id)
    )
      $('#stage').focus({ preventScroll: true });
    $('#stage-status').textContent = station.prop + ' · 伙伴通讯';
    $('#dialogue').textContent = cfg.reply;
  }
  function choose(s, move = true, manual = true) {
    if (manual && paused) {
      $('#pause').click();
    }
    if (manual && !map && station?.id===s.id) {
      if (['operating','ready','feedback'].includes(I.state.phase)) {
        dialogueAction('workbench');
        return;
      }
      if (I.state.phase==='walking') {
        window.CozyCamera?.recenter();
        return;
      }
    }
    if (manual) {
      stopTour();
      window.CozyAudio?.click();
    }
    clearInteraction();
    freeWalk = false;
    station = s;
    $('#stage-status').textContent = s.prop + ' · ' + (s.state === 'proposal' ? '设计预设' : '功能工位');
    $('#speaker').textContent = room.npcName + ' · ' + room.npcRole;
    $('#dialogue').textContent = move
      ? '走到操作侧后，物件与伙伴会作出回应。'
      : '点一个家具编号，或按“自动体验”看一段连续互动。';
    document
      .querySelectorAll('[data-station]')
      .forEach((n) => n.classList.toggle('selected', n.dataset.station === s.id));
    document
      .querySelectorAll('.station-list button')
      .forEach((n) => n.classList.toggle('active', n.dataset.station === s.id));
    W.render($('#workbench'), room, s);
    if (move) {
      window.CozyWorld?.spawnRipple(s.spot[0], s.spot[1], room.color);
      window.CozyCamera?.recenter();
      const result = S.path(hero, s.spot, room);
      routeResult = result;
      canvas.dataset.route = JSON.stringify(result);
      route = result.points;
      I.select(s.id);
      if (route.length) {
        hero = mover.move(route);
        $('#route-status').textContent =
          (result.direct ? '空地直达' : '避开家具与伙伴') +
          ' · ' +
          (hero.gait === 'run' ? '跑步前往' : '步行前往') +
          ' · 预计 ' +
          mover.duration.toFixed(1) +
          ' 秒';
        if (!hero.walking) arrive();
      } else {
        hero = mover.halt();
        I.cancel();
        $('#route-status').textContent = '当前无法到达该工位，请选择其他入口';
      }
    }
    updateInteractionDOM();
    location.hash = move ? room.id + '/' + s.id : room.id;
  }
  function enter(id, stationId) {
    window.CozyWorld?.cancelTownWalk?.();
    clearInteraction();
    room = D.find((r) => r.id === id) || D[0];
    map = false;
    lastNearEl = null;
    setLocation(false);
    document.documentElement.style.setProperty('--accent', room.color);
    $('#room-title').textContent = room.title;
    $('#room-subtitle').textContent = room.npcName + '值班 · ' + roomUses[room.id];
    $('#room-count').textContent = room.stations.length + ' 个互动工位';
    document.querySelectorAll('.room-tab').forEach((n) => {
      n.classList.toggle('active', n.dataset.room === room.id);
      n.setAttribute('aria-current', n.dataset.room === room.id ? 'page' : 'false');
    });
    $('#hotspots').replaceChildren();
    $('#object-zones').replaceChildren();
    $('#station-list').replaceChildren();
    const npcId = room.npc;
    const updatePortrait = () => {
      if (room.npc === npcId)
        $('#npc-face').style.backgroundImage =
          'url(' + (window.V17SpriteRig?.portraitUrl(npcId) || 'assets/portraits/' + npcId + '_SE.png') + ')';
    };
    updatePortrait();
    window.V17SpriteRig?.preload([npcId]).then(updatePortrait);
    room.stations.forEach((s) => {
      const cfg = F.catalog[s.id],
        q = cfg.plane,
        points = [...q, [q[1][0] + q[2][0] - q[0][0], q[1][1] + q[2][1] - q[0][1]]],
        xs = points.map((p) => p[0]),
        ys = points.map((p) => p[1]),
        cx = (Math.min(...xs) + Math.max(...xs)) / 2,
        cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      const zone = el('button', 'object-zone');
      zone.style.left = (cx / 1536) * 100 + '%';
      zone.style.top = (cy / 1024) * 100 + '%';
      zone.style.width = (Math.max(64, Math.max(...xs) - Math.min(...xs)) / 1536) * 100 + '%';
      zone.style.height = (Math.max(56, Math.max(...ys) - Math.min(...ys)) / 1024) * 100 + '%';
      zone.setAttribute('aria-label', '操作' + s.prop);
      zone.title = cfg.verb;
      zone.onclick = () => choose(s);
      $('#object-zones').append(zone);
      const stamped = !!window.CozyQuest?.hasStamp(s.id);
      const b = pin(
        s.title.split(' / ')[0],
        s.number,
        ...s.pin,
        () => choose(s),
        s.state === 'proposal',
        cfg.type,
        stamped
      );
      b.dataset.station = s.id;
      b.setAttribute('aria-label', s.number + '号工位 ' + s.title);
      $('#hotspots').append(b);
      const row = el('button');
      row.dataset.station = s.id;
      row.setAttribute('aria-label',s.number+'号工位 '+s.title);
      row.classList.toggle('is-stamped',stamped);
      row.append(el('span', '', String(s.number)));
      if (window.CozySprites) row.insertAdjacentHTML('beforeend', window.CozySprites.svg(cfg.type, 26));
      row.append(el('b', '', s.title.split(' / ')[0]));
      row.title = s.title;
      row.onclick = () => choose(s);
      $('#station-list').append(row);
    });
    mover = window.Locomotion.create({
      height: HERO_H(),
      x: room.entrance[0],
      y: room.entrance[1],
      dir: room.entrance[0] > 768 ? 'SW' : 'SE',
      pace: 2.15,
    });
    hero = mover.state;
    route = [];
    freeWalk = false;
    stepVec = { x: 0, y: 0 };
    routeResult = null;
    window.CozyLoader?.prioritize?.(['room_' + room.id]);
    window.CozyCamera?.snapTo(room.entrance[0], room.entrance[1] - 70);
    window.CozyCamera?.playTransition('进入 · ' + room.title);
    $('#route-status').textContent = room.layout + ' · 选择家具开始互动';
    const requested = room.stations.find((s) => s.id === stationId);
    choose(requested || room.stations[0], !!requested, false);
  }
  function town() {
    stopTour();
    clearInteraction();
    map = true;
    lastNearEl = null;
    freeWalk = false;
    stepVec = { x: 0, y: 0 };
    window.CozyLoader?.prioritize?.(['town']);
    setLocation(true);
    $('#stage').classList.remove('hide-labels');
    $('#labels').textContent = '隐藏地标';
    $('#labels').setAttribute('aria-pressed', 'false');
    route = [];
    hero = mover.halt();
    document.querySelectorAll('.room-tab').forEach((n) => n.classList.remove('active'));
    W.clear($('#workbench'));
    $('#room-title').textContent = '星讯未来街';
    $('#room-subtitle').textContent = '工作街区 · 六处地点开放';
    $('#room-count').textContent = '6 间室内场景';
    $('#stage-status').textContent = '街区总览 · 选择建筑';
    $('#hotspots').replaceChildren();
    $('#object-zones').replaceChildren();
    $('#station-list').replaceChildren();
    const townHotbar = $('#town-hotbar');
    if (townHotbar) townHotbar.replaceChildren();
    const th = window.CozyWorld?.townHero;
    if (th) window.CozyCamera?.snapTo(th.x, th.y - 60);
    D.forEach((r, idx) => {
      const door = window.CozyWorld?.townDoors?.[r.id] || r.map;
      const b = pin(
        r.title,
        address(r),
        ...r.map,
        () => {
          window.CozyAudio?.click();
          if (
            window.CozyWorld &&
            Math.hypot(
              (window.CozyWorld.townHero?.x || 0) - door[0],
              (window.CozyWorld.townHero?.y || 0) - door[1]
            ) > 150
          ) {
            window.CozyWorld.moveTownHero(door[0], door[1], { title:r.title, onArrive: () => enter(r.id) });
          } else enter(r.id);
        },
        false,
        r.id
      );
      b.dataset.building = r.id;
      b.style.setProperty('--accent', r.color);
      b.setAttribute('aria-label', '进入' + r.title);
      $('#hotspots').append(b);
      if (townHotbar) {
        const hb = el('button');
        hb.append(el('span', 'slot-num', String(idx + 1)));
        if (window.CozySprites) hb.insertAdjacentHTML('beforeend', window.CozySprites.svg(r.id, 26));
        hb.append(el('b', '', r.title));
        hb.dataset.room=r.id;
        hb.title = '进入' + r.title;
        hb.onclick = () => {
          window.CozyAudio?.click();
          enter(r.id);
        };
        townHotbar.append(hb);
      }
    });
    const portalPin = pin(
      '去生活街',
      '🏪',
      795,
      948,
      () => {
        window.CozyAudio?.click();
        window.CozyCamera?.playTransition('前往星讯生活街');
        setTimeout(() => {
          location.href = 'life.html#street';
        }, 220);
      },
      false,
      'streetShop'
    );
    portalPin.classList.add('is-portal');
    portalPin.style.setProperty('--accent', '#00e5ff');
    $('#hotspots').append(portalPin);
    const box = el('div', 'map-intro');
    const title = el('header', 'ledger-title');
    title.append(el('h2', '', '去哪里？'), el('span', 'ledger-total', D.length + ' 处'));
    box.append(title);
    const list = el('div', 'map-list');
    D.forEach((r) => {
      const b = el('button', 'map-room');
      const thumb = el('img', 'map-thumbnail');
      const thumbFallbacks = ['assets/rooms-v2/' + r.id + '.png', r.image];
      let fbIdx = 0;
      thumb.onerror = () => {
        if (fbIdx < thumbFallbacks.length) thumb.src = thumbFallbacks[fbIdx++];
      };
      thumb.src = V17_ROOMS.has(r.id) ? 'assets/v17/rooms/' + r.id + '.png' : 'assets/rooms-v2/' + r.id + '.png';
      thumb.alt = '';
      thumb.width = 75;
      thumb.height = 54;
      const wording = el('span', 'map-wording');
      wording.append(el('b', '', r.title), el('small', '', roomUses[r.id] + ' · ' + r.stations.length + ' 个工位'));
      b.append(thumb, wording, el('span', 'map-index', address(r)));
      b.setAttribute('aria-label', '进入' + r.title);
      b.onclick = () => enter(r.id);
      list.append(b);
    });
    box.append(list);
    const street = el('a', 'book-link');
    street.href = 'life.html';
    street.append(el('span', '', '去生活街逛逛'), el('span', 'link-arrow', '→'));
    box.append(street);
    $('#workbench').append(box);
    $('#speaker').textContent = '街区向导';
    $('#dialogue').textContent = '调研、方案、演示、标书、交付与复盘，都有自己的去处。';
    $('#route-status').textContent = '选择建筑进入';
    updateInteractionDOM();
    location.hash = 'town';
  }
  function replay() {
    stopTour();
    if (I.replay(station.id)) {
      dialogue.close();
      openConversation();
      $('#stage-status').textContent = F.catalog[station.id].verb;
      $('#route-status').textContent = '正在互动 · ' + F.catalog[station.id].verb;
      updateInteractionDOM();
    }
  }
  function dialogueAction(id) {
    if (id === 'replay') replay();
    if (id === 'next') {
      const i=room.stations.indexOf(station)+1;
      const order=room.stations.slice(i).concat(room.stations.slice(0,i));
      choose(order.find(s=>!window.CozyQuest?.hasStamp(s.id))||order[0]);
    }
    if (id === 'challenge') {
      stopTour();
      dialogue.close();
      window.dispatchEvent(
        new CustomEvent('cozy:open-caseboard', { detail: { mode: 'challenge', room, station } })
      );
    }
    if (id === 'workbench') {
      stopTour();
      dialogue.close();
      window.dispatchEvent(
        new CustomEvent('cozy:open-caseboard', { detail: { mode: 'workbench', room, station } })
      );
    }
  }
  function startTour() {
    if (tour) {
      stopTour();
      return;
    }
    if (paused) {
      paused = false;
      $('#pause').textContent = '暂停动效';
      dialogue.setPaused(false);
    }
    const featured = {
      intel: ['intel-research', 'intel-brand'],
      tender: ['tender-files', 'tender-export'],
      solution: ['solution-goal', 'solution-spec'],
      demo: ['demo-stage', 'demo-build'],
      handoff: ['handoff-issues', 'handoff-report'],
      library: ['library-knowledge', 'library-daily'],
    };
    const ri = D.indexOf(room),
      ordered = [...D.slice(ri), ...D.slice(0, ri)];
    tour = { ids: ordered.flatMap((r) => featured[r.id]), index: 0, wait: 0 };
    $('#tour').textContent = '停止体验';
    $('#tour').setAttribute('aria-pressed', 'true');
    tourNext();
  }
  function tourNext() {
    if (!tour) return;
    const id = tour.ids[tour.index++];
    if (!id) {
      stopTour();
      return;
    }
    const r = D.find((r) => r.stations.some((s) => s.id === id));
    if (map || r.id !== room.id) enter(r.id, id);
    choose(
      r.stations.find((s) => s.id === id),
      true,
      false
    );
    tour.wait = 0;
  }
  $('#tour').onclick = startTour;
  $('#replay').onclick = replay;
  $('#labels').onclick = () => {
    const hidden = $('#stage').classList.toggle('hide-labels');
    $('#labels').textContent = (hidden ? '显示' : '隐藏') + (map ? '地标' : '工位');
    $('#labels').setAttribute('aria-pressed', String(hidden));
  };
  $('#route-toggle').onclick = () => {
    showRoute = !showRoute;
    $('#route-toggle').textContent = showRoute ? '隐藏路线' : '显示路线';
    $('#route-toggle').setAttribute('aria-pressed', String(showRoute));
  };
  $('#town-button').onclick = town;
  $('#pause').onclick = () => {
    paused = !paused;
    dialogue.setPaused(paused);
    $('#pause').textContent = paused ? '继续动效' : '暂停动效';
    $('#stage').classList.toggle('paused', paused);
  };
  $('#guide-button').onclick = () => $('#guide').showModal();
  $('.dialog-close').onclick = () => $('#guide').close();
  $('#guide').addEventListener('click', (e) => {
    if (e.target === $('#guide')) $('#guide').close();
  });
  D.forEach((r) => {
    const d = el('section', 'guide-room');
    d.style.setProperty('--r', r.color);
    d.append(el('h3', '', r.title));
    r.stations.forEach((s) => {
      const b = el('button', 'guide-row');
      b.append(el('span', '', s.number + '. ' + s.title), el('small', '', F.catalog[s.id].verb));
      b.onclick = () => {
        $('#guide').close();
        stopTour();
        enter(r.id, s.id);
      };
      d.append(b);
    });
    $('#guide-content').append(d);
  });
  window.addEventListener('workbench:action', (e) => {
    const { stationId, kind, success } = e.detail || {};
    if (!success || map || stationId !== station.id) return;
    stopTour();
    window.CozyAudio?.stamp();
    window.CozyQuest?.recordDraft(stationId, kind);
    window.CozyWorld?.spawnPopup(
      { save: '📜 草稿已归档', example: '💡 示例已展开', export: '📤 记录已导出' }[kind] || '◈ 已更新',
      hero.x,
      hero.y - 168,
      '#00e5ff'
    );
    if (I.feedback(stationId, kind)) {
      openConversation(kind);
      updateInteractionDOM();
      $('#route-status').textContent =
        '工作台回应 · ' + { save: '本地草稿已保存', example: '已查看示例', export: '演练记录已导出' }[kind];
    }
  });
  function frame(now) {
    const frameMs = last ? now - last : 0,
      dt = Math.min(0.25, frameMs / 1000);
    last = now;
    const renderStart = performance.now();
    if (!paused && !document.hidden) {
      clock += dt;
      hero = mover.advance(dt);
      if (route.length && !hero.walking) arrive();
      if (I.update(dt)) {
        if (tour && !dialogue.state.open) openConversation();
        $('#route-status').textContent = '互动完成 · ' + station.title + ' · 可继续对话';
        updateInteractionDOM();
      }
      dialogue.update(dt);
      if (tour && I.state.phase === 'ready') {
        const talk = dialogue.state;
        if (!talk.typing) {
          tour.wait += dt;
          if (talk.status === 'actions' && tour.wait > 4) tourNext();
          else if (talk.status === 'ready' && tour.wait > 2.8) {
            dialogue.advance();
            tour.wait = 0;
          }
        } else tour.wait = 0;
      }
    }
    if (ready) {
      const activeActor = map ? window.CozyWorld?.townHero || { x: 560, y: 555, walking: false, dir: 'SE' } : hero;
      window.CozyCamera?.update($('#stage'), canvas, dt, {
        scene: map ? 'town' : room.id,
        x: activeActor.x,
        y: activeActor.y,
        walking: activeActor.walking,
        dir: activeActor.dir,
        interacting: !map && I.state.phase === 'operating',
        talking: !!window.CozyActing?.talkTarget || (!map && dialogue.state.open && !dialogue.state.collapsed),
        focusPoint: window.CozyActing?.talkTarget || (!map && station ? station.pin : null),
      });
      if (map) S.drawMap(ctx, A, clock);
      else
        S.draw(ctx, A, room, clock, hero, station, {
          trail: route,
          showRoute,
          interaction: I.state,
          speaking: dialogue.state.typing && !dialogue.state.collapsed,
        });
      const renderMs = performance.now() - renderStart;
      if (!lastHudSync || now - lastHudSync >= 150) {
        lastHudSync = now;
        let nearNode = null,
          nearDist = 195;
        const hs = document.querySelectorAll('#hotspots .hotspot');
        for (let i = 0; i < hs.length; i++) {
          const n = hs[i],
            sid = n.dataset.station,
            bid = n.dataset.building;
          let d = 999;
          if (map && bid) {
            const door = window.CozyWorld?.townDoors?.[bid];
            if (door) d = Math.hypot(activeActor.x - door[0], activeActor.y - door[1]);
          } else if (!map && sid) {
            const st = room.stations.find((x) => x.id === sid);
            if (st) d = Math.hypot(hero.x - st.spot[0], hero.y - st.spot[1]);
          }
          if (d < nearDist) {
            nearDist = d;
            nearNode = n;
          }
        }
        if (nearNode !== lastNearEl) {
          if (lastNearEl) lastNearEl.classList.remove('is-near');
          if (nearNode) nearNode.classList.add('is-near');
          lastNearEl = nearNode;
        }
        if (I.state.phase === 'operating') updateInteractionDOM();
        canvas.dataset.hero = JSON.stringify({ ...window.Locomotion.telemetry(hero), room: room.id });
        canvas.dataset.performance = JSON.stringify({
          frameMs: +frameMs.toFixed(2),
          renderMs: +renderMs.toFixed(2),
        });
      }
    }
    requestAnimationFrame(frame);
  }
  const manifest = {
    ...window.ASSET_MANIFEST,
    town: { src: 'assets/v17/town.png', fallback: window.ASSET_MANIFEST?.town?.src || 'assets/town-runtime.png' },
    ...Object.fromEntries(
      D.map((r) => [
        'room_' + r.id,
        V17_ROOMS.has(r.id)
          ? { src: 'assets/v17/rooms/' + r.id + '.png', fallbacks: ['assets/rooms-v2/' + r.id + '.png', r.image] }
          : { src: 'assets/rooms-v2/' + r.id + '.png', fallback: r.image },
      ])
    ),
  };
  const [initR] = location.hash.slice(1).split('/');
  const activeKey = !initR || initR === 'town' ? 'town' : 'room_' + (D.find((r) => r.id === initR)?.id || D[0].id);
  const loaderUI = window.CozyLoader
    ? window.CozyLoader.mount($('#loading'), '售前人生 · 星讯未来街')
    : null;
  const loadFallbackImg = (v) =>
    new Promise((res) => {
      const list = [v.src, v.fallback, ...(v.fallbacks || [])].filter(Boolean);
      let i = 0;
      const next = () => {
        if (i >= list.length) return res(null);
        const im = new Image();
        im.onload = () => res(im);
        im.onerror = next;
        im.src = list[i++];
      };
      next();
    });
  const bootPromise = window.CozyLoader
    ? window.CozyLoader.loadProgressive(Object.entries(manifest), A, {
        activeKeys: [activeKey],
        onProgress: (d, t, lbl) => loaderUI.setProgress(d, t, lbl),
      })
    : Promise.all(
        Object.entries(manifest).map(async ([key, v]) => {
          const im = await loadFallbackImg(v);
          if (im) A[key] = im;
        })
      );
  bootPromise
    .then(() => {
      ready = true;
      if (loaderUI) loaderUI.finish();
      else {
        $('#loading').classList.add('done');
        $('#loading').setAttribute('aria-hidden', 'true');
      }
      const [r, s] = location.hash.slice(1).split('/');
      if (!r || r === 'town') town();
      else enter(r, s);
      requestAnimationFrame(frame);
    })
    .catch((e) => {
      if (loaderUI) loaderUI.fail('场景素材未能加载：' + e.message);
      else $('#loading').textContent = '场景素材未能加载：' + e.message;
      console.error(e);
    });
  window.addEventListener('hashchange', () => {
    if (!ready) return;
    const [r, s] = location.hash.slice(1).split('/');
    const navigated = !r || r === 'town' ? !map :
      map || r !== room.id || (s ? s !== station?.id : I.state.phase!=='idle' || freeWalk);
    if(navigated && document.documentElement.classList.contains('board-open'))
      window.dispatchEvent(new CustomEvent('cozy:close-board'));
    if (!r || r === 'town') {
      if (!map) town();
    } else if (r !== room.id || map) {
      stopTour();
      enter(r, s);
    } else if (!s && (I.state.phase!=='idle' || freeWalk)) {
      enter(r);
    } else if (s && s !== station.id) {
      const next = room.stations.find((x) => x.id === s);
      if (next) choose(next);
    }
  });
  function walkTo(x, y, intent) {
    if (!ready || paused) return false;
    stepVec = { x: 0, y: 0 };
    if (map) return !!window.CozyWorld?.moveTownHero(x, y, intent);
    const near = !intent && room.stations.find((s) => Math.hypot(s.spot[0] - x, s.spot[1] - y) < 48);
    if (near) {
      choose(near);
      return true;
    }
    const target = window.Navigation.floorPoint({x,y},room.navigation);
    if(!target)return false;
    const res = intent?.route || S.path(hero, target, room);
    if (!res.points.length) return false;
    stopTour();
    clearInteraction();
    freeWalk = true;
    visit = intent;
    routeResult = res;
    route = res.points;
    hero = mover.move(route);
    if (intent) window.CozyCamera?.recenter();
    window.CozyWorld?.spawnRipple(target.x, target.y, room.color);
    $('#route-status').textContent = intent?.title ? '前往 · '+intent.title : '自由漫步中 · 点击工位气泡可操作物件';
    if (!hero.walking) arrive();
    return true;
  }
  function stepMove(vx, vy, gait = 'run') {
    if (!ready || paused) return false;
    if (map) {
      return !!window.CozyWorld?.stepTownHero?.(vx, vy, gait);
    }
    stopTour();
    if (visit || I.state.phase !== 'idle' || window.CozyActing?.talkTarget) clearInteraction();
    const dot = stepVec.x * vx + stepVec.y * vy;
    if (freeWalk && hero.walking && hero.gait===gait && dot > 0.94 && (hero.eta || 0) > 0.36) return true;
    const target = window.Navigation.steer(hero,vx,vy,room.navigation);
    if (!target) {
      route=[];freeWalk=false;hero=mover.halt();
      return false;
    }
    stepVec = {x:vx,y:vy};
    freeWalk = true;
    route = [{x: hero.x,y:hero.y},target];
    hero=mover.move(route,gait);
    return true;
  }
  function stopStepMove() {
    stepVec = { x: 0, y: 0 };
    if (map) {
      window.CozyWorld?.stopTownHero?.();
      return;
    }
    if (freeWalk && hero.walking) {
      freeWalk = false;
      route = [];
      hero = mover.halt();
    }
  }
  function interactNearest() {
    if (!ready || paused) return false;
    if (map) {
      const th = window.CozyWorld?.townHero;
      if (!th) return false;
      let best = null,
        bestD = 220;
      for (const r of D) {
        const door = window.CozyWorld.townDoors?.[r.id] || r.map;
        const d = Math.hypot(th.x - door[0], th.y - door[1]);
        if (d < bestD) {
          best = r;
          bestD = d;
        }
      }
      if (best) {
        enter(best.id);
        return true;
      }
      return false;
    }
    let best = null,
      bestD = 210;
    for (const s of room.stations) {
      const d = Math.hypot(hero.x - s.spot[0], hero.y - s.spot[1]);
      if (d < bestD) {
        best = s;
        bestD = d;
      }
    }
    if (best) {
      choose(best);
      return true;
    }
    return false;
  }
  window.IndoorPreview = {
    get state() {
      return {
        room: room.id,
        station: station?.id,
        hero: { ...hero },
        clock,
        paused,
        map,
        ready,
        interaction: I.state,
        dialogue: dialogue.state,
        route: route.map((p) => ({ ...p })),
        routeResult,
        tripTitle: visit?.title,
      };
    },
    enter,
    town,
    walkTo,
    stepMove,
    stopStepMove,
    cancelWalk() {
      if (map) return window.CozyWorld?.cancelTownWalk?.();
      if (!hero.walking) return false;
      stopTour();
      clearInteraction();
      route=[];freeWalk=false;hero=mover.halt();
      $('#route-status').textContent='已停下，可重新选择工位';
      return true;
    },
    interactNearest,
    get navigation(){ return map ? window.CozyWorld.townNavigation : room.navigation; },
    get currentRoom() {
      return room;
    },
    get currentStation() {
      return station;
    },
    choose: (id) => {
      const s = room.stations.find((x) => x.id === id);
      if (s) choose(s);
    },
  };
})();
