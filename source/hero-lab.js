(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const stage = $('hero-stage');
  const loading = $('hero-loading');
  const actions = [
    ['idle', '待机', '观察呼吸时双脚的位置，以及肩膀和背包的轻微起伏。'],
    ['walk', '走路', '观察落跟、承重、蹬地与回收。左右手应与对侧腿配合。'],
    ['run', '跑步', '观察身体前倾、手肘回摆，以及支撑脚到腾空的连续变化。'],
    ['wave', '挥手', '观察抬肘、摆手和收手。切换侧后方，可检查肩袖遮挡。'],
    ['reach', '伸手', '从预备到伸出，再看手到位后的短暂停顿与回收。'],
    ['read', '阅读', '切换前后视角，检查双手和书页的接触位置。'],
    ['carry', '抱档案', '观察双臂如何托住牛皮档案袋。切到侧面，可检查掌心和袋边的接触。']
  ];
  const directions = [
    ['NW','↖','左后方'], ['N','↑','背面'], ['NE','↗','右后方'],
    ['W','←','左侧'], ['','·',''], ['E','→','右侧'],
    ['SW','↙','左前方'], ['S','↓','正面'], ['SE','↘','右前方']
  ];
  const stripOrder = ['S','SE','E','NE','N','NW','W','SW'];
  const tour = [
    ['walk','SE'], ['run','E'], ['idle','N'], ['wave','NW'],
    ['reach','SW'], ['read','S'], ['carry','NE']
  ];
  const query = new URLSearchParams(location.search);
  const chosenAction = actions.find(([id]) => id === query.get('action'));
  const state = {
    action: chosenAction?.[0] || 'walk',
    direction: stripOrder.includes(query.get('direction')) ? query.get('direction') : 'SE',
    paused: matchMedia('(prefers-reduced-motion: reduce)').matches,
    time: 0, speed: 1, height: matchMedia('(max-width: 360px)').matches ? 185 : 240, skeleton: false,
    tour: false, tourIndex: 0, tourTime: 0, ready: false, error: null
  };
  if (['1','0.5','0.25'].includes(query.get('speed'))) state.speed = Number(query.get('speed'));
  if (['75','185','240'].includes(query.get('size'))) state.height = Number(query.get('size'));

  const strips = [];
  const stripFrames = new Map();
  const atlasImages = new Map();
  const atlas = window.HERO_LAB_ATLAS;
  function atlasFor(action) {
    if (!atlas || !rig?.renderFingerprint || atlas.fingerprint !== rig.renderFingerprint) return;
    const clip = atlas.actions[action];
    if (clip && clip.frames === Math.ceil(duration(action) * 60 - 1e-7) &&
        Math.abs(clip.period - duration(action)) < 1e-8) return clip;
  }
  function atlasImage(action, index) {
    const key = action + '-' + index;
    if (atlasImages.has(key)) return atlasImages.get(key);
    // Keep only nearby decoded sheets. Browsers can reuse the compressed files.
    while (atlasImages.size >= 5) atlasImages.delete(atlasImages.keys().next().value);
    const image = new Image();
    image.src = 'assets/hero-lab-atlas/' + key + '.webp?v=' + atlas.fingerprint;
    atlasImages.set(key,image);
    return image;
  }
  const maxStripBytes = 28 * 1024 * 1024;
  let stripBytes = 0;
  let rig, assets, designImage, lastTick = 0, lastPainted = '', referenceKey = '';

  function duration(action = state.action) {
    if (rig?.actionPeriod) return rig.actionPeriod(action);
    if (['walk','run'].includes(action) && rig) return rig.period(action);
    return { idle: 4, walk: 1 / 1.3, run: .5, wave: 2.8, reach: 3.2, read: 5, carry: 5 }[action];
  }
  const frameCount = () => Math.max(1, Math.ceil(duration() * 60 - 1e-7));
  function currentFrame() {
    return Math.min(frameCount() - 1, Math.floor(state.time * 60 + 1e-7));
  }
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const element = document.createElement('script');
      element.src = src + '?v=' + encodeURIComponent(document.body.dataset.previewBuild);
      element.onload = resolve;
      element.onerror = () => reject(new Error('未能读取 ' + src));
      document.head.appendChild(element);
    });
  }
  function loadImage(src, revision) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      let attempts = 0;
      image.onload = () => resolve(image);
      image.onerror = () => {
        if (!attempts++) image.src = src + '?v=' + revision + '&retry=1';
        else reject(new Error('未能读取 ' + src));
      };
      image.src = src + '?v=' + revision;
    });
  }
  async function setup() {
    await loadScript('assets/manifest.js');
    await loadScript('source/rig-v32-reference.js');
    window.PreviousRig = window.HeroRig;
    await loadScript('source/rig.js');
    rig = window.HeroRig;
    if (!rig || typeof rig.pose !== 'function' || typeof rig.draw !== 'function') throw new Error('人物动作尚未载入');
    const entries = Object.entries(window.ASSET_MANIFEST || {})
      .filter(([key]) => /^rig_hero(?:[789]|1[0-6])_/.test(key));
    if (!entries.length) throw new Error('未找到主角素材');
    assets = {};
    let next = 0, loaded = 0;
    const revision = encodeURIComponent(document.body.dataset.previewBuild);
    async function loadBatch() {
      while (next < entries.length) {
        const [key, meta] = entries[next++];
        assets[key] = await loadImage(meta.src, revision);
        if (state.error) return;
        loading.textContent = '正在准备主角… ' + (++loaded) + ' / ' + entries.length;
      }
    }
    const reference = loadImage('assets/hero-v5/hero-five-view-design.png', revision);
    [,designImage] = await Promise.all([Promise.all(Array.from({length: 6}, loadBatch)), reference]);
    // The atlas authoring tool calls the same camera, artwork and shadow sampler as the live desk.
    window.HeroLabPreview = Object.freeze({ drawSample: actor, directions: Object.freeze([...stripOrder]) });
    state.ready = true;
    stage.dataset.ready = document.body.dataset.ready = 'true';
    loading.hidden = true;
    syncControls();
    render();
    requestAnimationFrame(tick);
  }

  function stopTour() {
    state.tour = false;
    $('tour-toggle').checked = false;
  }
  function chooseAction(action) {
    stopTour();
    state.action = action;
    state.time = 0;
    syncControls();
    render();
  }
  function chooseDirection(direction) {
    stopTour();
    state.direction = direction;
    syncControls();
    render();
  }
  actions.forEach(([id,label], i) => {
    const button = document.createElement('button');
    const shortcut = document.createElement('small');
    shortcut.textContent = String(i + 1);
    shortcut.setAttribute('aria-hidden','true');
    button.type = 'button';
    button.dataset.action = id;
    button.title = label + '（' + (i + 1) + '）';
    button.append(label, shortcut);
    button.addEventListener('click', () => chooseAction(id));
    $('action-choices').appendChild(button);
  });
  directions.forEach(([id,arrow,label]) => {
    const item = document.createElement(id ? 'button' : 'span');
    item.textContent = arrow;
    if (id) {
      item.type = 'button';
      item.dataset.direction = id;
      item.title = label;
      item.setAttribute('aria-label',label);
      item.addEventListener('click', () => chooseDirection(id));
    } else {
      item.className = 'compass-center';
      item.setAttribute('aria-hidden','true');
    }
    $('direction-choices').appendChild(item);
  });
  stripOrder.forEach(direction => {
    const [,arrow,label] = directions.find(d => d[0] === direction);
    const button = document.createElement('button');
    const canvas = document.createElement('canvas');
    const caption = document.createElement('b');
    button.type = 'button';
    button.className = 'direction-preview';
    button.dataset.stripDirection = direction;
    button.setAttribute('aria-label', '放大查看' + label);
    button.addEventListener('click', () => {
      chooseDirection(direction);
      if (stage.getBoundingClientRect().bottom <= 0) stage.scrollIntoView({block: 'start'});
    });
    canvas.setAttribute('aria-hidden','true');
    caption.textContent = arrow + ' ' + label;
    button.append(canvas,caption);
    $('direction-strip').appendChild(button);
    strips.push({canvas,direction});
  });

  function syncControls() {
    for (const [selector, field, value] of [
      ['[data-action]', 'action', state.action], ['[data-direction]', 'direction', state.direction],
      ['[data-strip-direction]', 'stripDirection', state.direction]
    ]) {
      document.querySelectorAll(selector).forEach(button =>
        button.setAttribute('aria-pressed', String(button.dataset[field] === value)));
    }
    const [,label,note] = actions.find(action => action[0] === state.action);
    $('pose-caption').textContent = label + ' · ' + directions.find(d => d[0] === state.direction)[2];
    $('action-note').textContent = note;
    $('play-toggle').textContent = state.paused ? '播放' : '暂停';
    $('play-toggle').setAttribute('aria-pressed',String(!state.paused));
    $('size-caption').textContent = state.height + ' px';
    $('tour-status').textContent = state.tour ? (state.paused ? '巡览暂停' : '自动巡览中') : '手动观察';
    $('time-scrub').max = frameCount() - 1;
    $('speed-select').value = String(state.speed);
    $('size-select').value = String(state.height);
  }
  function togglePlay() {
    state.paused = !state.paused;
    lastTick = 0;
    syncControls();
    render();
  }
  function seek(frame) {
    stopTour();
    state.paused = true;
    const count = frameCount();
    state.time = ((frame % count + count) % count) / 60;
    syncControls();
    render();
  }
  $('play-toggle').addEventListener('click',togglePlay);
  $('prev-step').addEventListener('click', () => seek(currentFrame() - 1));
  $('step-button').addEventListener('click', () => seek(currentFrame() + 1));
  $('pose-step').addEventListener('click', () => {
    const next = Math.floor(state.time / duration() * 8 + .000001) + 1;
    seek(next === 8 ? 0 : Math.ceil(next / 8 * duration() * 60 - .000001));
  });
  $('time-scrub').addEventListener('pointerdown', () => {
    stopTour();
    state.paused = true;
    syncControls();
    render();
  });
  $('time-scrub').addEventListener('input', e => seek(Number(e.target.value)));
  $('reset-button').addEventListener('click', () => { chooseAction('idle'); seek(0); });
  $('speed-select').addEventListener('change', e => { state.speed = Number(e.target.value); render(); });
  $('size-select').addEventListener('change', e => { state.height = Number(e.target.value); syncControls(); render(); });
  $('skeleton-toggle').addEventListener('change', e => { state.skeleton = e.target.checked; render(); });
  $('tour-toggle').addEventListener('change', e => {
    state.tour = e.target.checked;
    state.tourTime = state.tourIndex = 0;
    if (state.tour) {
      [state.action,state.direction] = tour[0];
      state.time = 0;
      state.paused = false;
      lastTick = 0;
    }
    syncControls();
    render();
  });
  document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest('input, select, textarea, [contenteditable]')) return;
    if (/^[1-7]$/.test(e.key)) { e.preventDefault(); chooseAction(actions[Number(e.key) - 1][0]); }
    else if (e.code === 'Space' && !e.target.closest('button, a, summary')) { e.preventDefault(); togglePlay(); }
    else if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') { e.preventDefault(); seek(currentFrame() + (e.code === 'ArrowLeft' ? -1 : 1)); }
  });
  document.addEventListener('visibilitychange', () => { lastTick = 0; });

  function surface(canvas, maxDpr = 2) {
    const w = Math.max(1, canvas.clientWidth), h = Math.max(1, canvas.clientHeight);
    const ratio = Math.min(maxDpr, window.devicePixelRatio || 1);
    const width = Math.round(w * ratio), height = Math.round(h * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(width / w, 0, 0, height / h, 0, 0);
    return {ctx,w,h};
  }
  function baseline(ctx,w,y) {
    const center = w * .5;
    ctx.save();
    ctx.strokeStyle = '#7a8a745e';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(9,y + 1.5); ctx.lineTo(w - 9,y + 1.5);
    ctx.moveTo(center + .5,y - 3); ctx.lineTo(center + .5,y + 7);
    ctx.stroke();
    ctx.restore();
  }
  function actor(ctx,x,y,height,direction,debug,clock,action = state.action) {
    const moving = action === 'walk' || action === 'run';
    const options = {
      direction, walk: moving, gait: action === 'run' ? 'run' : 'walk',
      mode: moving ? 'idle' : action
    };
    if (moving) options.phase = clock / duration(action);
    // At frame zero the workbench shows the loop's contact pose. The real street
    // still supplies its own acceleration and stop envelopes through its route.
    const t = moving ? duration(action) * 2 + clock : clock;
    const pose = rig.pose(x,y,height,t,options);
    ctx.save();
    ctx.fillStyle = 'rgba(65,76,54,.12)';
    ctx.beginPath(); ctx.ellipse(x,y+1,height*.16,height*.026,0,0,2*Math.PI); ctx.fill();
    ctx.restore();
    rig.draw(ctx,assets,pose);
    if (debug) rig.debug(ctx,pose);
    return pose;
  }
  function cacheBitmap(key,canvas) {
    const bytes = canvas.width * canvas.height * 4;
    while (stripBytes + bytes > maxStripBytes && stripFrames.size) {
      const oldest = stripFrames.keys().next().value, entry = stripFrames.get(oldest);
      stripFrames.delete(oldest);
      stripBytes -= entry.width * entry.height * 4;
      entry.width = entry.height = 0;
    }
    stripFrames.set(key,canvas);
    stripBytes += bytes;
  }
  function drawStrip(clock) {
    const bounds = $('direction-strip').getBoundingClientRect();
    if (bounds.top >= window.innerHeight || bounds.bottom <= 0) return;
    const frame = currentFrame(), clip = atlasFor(state.action);
    let sheet, localFrame;
    if (clip) {
      const sheetIndex = Math.floor(frame / atlas.framesPerSheet);
      sheet = atlasImage(state.action,sheetIndex);
      localFrame = frame % atlas.framesPerSheet;
      // Prime the following sheet before crossing the boundary during playback.
      if (!state.paused && localFrame >= atlas.framesPerSheet / 2) {
        atlasImage(state.action,(sheetIndex + 1) % Math.ceil(clip.frames/atlas.framesPerSheet));
      }
    }
    for (const [index,{canvas,direction}] of strips.entries()) {
      const bounds = canvas.getBoundingClientRect();
      if (bounds.top >= window.innerHeight || bounds.bottom <= 0) continue;
      const s = surface(canvas, 1);
      if (sheet?.complete && sheet.naturalWidth) {
        s.ctx.clearRect(0,0,s.w,s.h);
        s.ctx.drawImage(sheet,index*atlas.width,localFrame*atlas.height,atlas.width,atlas.height,
          s.w/2-atlas.rootX,s.h-8-atlas.rootY,atlas.width,atlas.height);
        continue;
      }
      const key = [state.action,direction,frame,canvas.width,canvas.height].join('/');
      let cached = stripFrames.get(key);
      if (!cached) {
        cached = document.createElement('canvas');
        cached.width = canvas.width; cached.height = canvas.height;
        const ctx = cached.getContext('2d');
        ctx.scale(cached.width / s.w, cached.height / s.h);
        actor(ctx,s.w/2,s.h-8,75,direction,false,clock);
        cacheBitmap(key,cached);
      }
      s.ctx.clearRect(0,0,s.w,s.h);
      s.ctx.drawImage(cached,0,0,s.w,s.h);
    }
  }
  function drawReference(pose,y) {
    const ref = surface($('design-canvas'));
    const view = pose.gait3d.view, flip = pose.gait3d.flip;
    const key = [ref.w,ref.h,y,state.height,view,flip,window.devicePixelRatio].join('/');
    if (key === referenceKey) return;
    referenceKey = key;
    const meta = window.HERO7_PARTS.directions[view], source = meta.frameSourceXYWH;
    const k = state.height / meta.zeroImageSize[1], ctx = ref.ctx;
    ctx.clearRect(0,0,ref.w,ref.h);
    ctx.save();
    ctx.translate(ref.w/2,y); ctx.scale(flip,1);
    ctx.drawImage(designImage,...source,-meta.root[0]*k,-meta.root[1]*k,source[2]*k,source[3]*k);
    ctx.restore();
    baseline(ctx,ref.w,y);
  }
  function render() {
    if (!state.ready) return;
    try {
      const start = performance.now(), frame = currentFrame(), clock = frame / 60;
      const main = surface($('hero-canvas')), y = main.h - 18;
      main.ctx.clearRect(0,0,main.w,main.h);
      baseline(main.ctx,main.w,y);
      const pose = actor(main.ctx,main.w/2,y,state.height,state.direction,state.skeleton,clock);
      drawReference(pose,y);
      drawStrip(clock);
      $('time-scrub').value = frame;
      const caption = (frame + 1) + ' / ' + frameCount() + ' 帧';
      $('frame-caption').textContent = caption;
      $('time-scrub').setAttribute('aria-valuetext',caption);
      $('time-caption').textContent = clock.toFixed(2) + ' s';
      stage.dataset.time = clock.toFixed(6);
      const proof = {
        action: state.action, direction: state.direction, paused: state.paused, speed: state.speed,
        height: state.height, skeleton: state.skeleton, tour: state.tour, tourIndex: state.tourIndex,
        time: Number(stage.dataset.time), frame, frames: frameCount(), period: duration(),
        rigVersion: rig.version, phase: pose.gait3d.phase,
        shoes: pose.hero7?.legs?.map(l => ({side:l.side,phase:l.phase,art:l.shoe?.selected?.state,planted:l.planted}))
      };
      document.body.dataset.state = stage.dataset.state = JSON.stringify(proof);
      stage.dataset.renderMs = (performance.now() - start).toFixed(2);
      lastPainted = state.action + '/' + frame;
    } catch (error) { fail(error); }
  }
  function tick(now) {
    if (state.error) return;
    if (lastTick && !state.paused && !document.hidden) {
      const elapsed = Math.min(.5, (now-lastTick)/1000) * state.speed;
      state.time = (state.time + elapsed) % duration();
      if (state.tour) {
        state.tourTime += elapsed;
        const next = Math.floor(state.tourTime / 4) % tour.length;
        if (next !== state.tourIndex) {
          state.tourIndex = next;
          [state.action,state.direction] = tour[next];
          state.time = 0;
          syncControls();
        }
      }
      if (lastPainted !== state.action + '/' + currentFrame()) render();
    }
    lastTick = now;
    requestAnimationFrame(tick);
  }
  function fail(error) {
    state.error = error?.message || String(error);
    state.ready = false;
    stage.dataset.ready = document.body.dataset.ready = 'error';
    stage.dataset.state = document.body.dataset.state = JSON.stringify({error: state.error});
    loading.hidden = false;
    loading.className = 'error';
    loading.textContent = '人物加载失败。' + state.error + '。请刷新重试。';
    console.error(error);
  }
  window.addEventListener('resize', render);
  window.addEventListener('scroll', () => { if (state.paused) render(); }, {passive: true});
  syncControls();
  setup().catch(fail);
})();

