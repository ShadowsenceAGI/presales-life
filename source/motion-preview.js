(() => {
  'use strict';
  const get = (id) => document.getElementById(id);
  const contexts = Array.from(document.querySelectorAll('figure canvas'), (c) => c.getContext('2d'));
  // Each lane owns a separate canvas and a panning window on the same
  // painting. Previewing two builds never mutates the game preference.
  function lane(canvas) {
    return { canvas, context: canvas.getContext('2d'), style: canvas.parentNode.dataset.style };
  }
  const mainLane = lane(get('path'));
  const pair = Array.from(document.querySelectorAll('#pair canvas'), lane);
  const directions = { SW: '左前', S: '正面', SE: '右前', E: '右侧', NE: '右后', N: '背面', NW: '左后', W: '左侧' };
  const actions = {
    idle: '站立',
    wave: '挥手',
    celebrate: '欢呼',
    read: '读手账',
    carry: '抱文件',
    reach: '指引',
    tablet: '核对',
    write: '写字',
    blueprint: '看图纸',
    carrybox: '抱包裹',
  };
  const members = { hero: '星澈' };
  for (const [id, d] of Object.entries(TeamArt.profiles)) members[id] = d.label;
  const params = new URLSearchParams(location.search);
  const validDir = Object.hasOwn(directions, params.get('dir'));
  let actor = Object.hasOwn(members, params.get('actor')) ? params.get('actor') : 'hero';
  let dir = validDir ? params.get('dir') : 'E';
  let layout =
    params.get('mode') === 'duo' ? 'duo' : validDir || params.get('mode') === 'compare' ? 'compare' : 'tour';
  if (layout === 'duo') actor = 'hero';
  let mode = 'idle',
    time = 0,
    start = 0,
    prev,
    paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let guide = false,
    dirty = true,
    ready = false;
  const buttons = {};
  const { duration, ground, height } = Promenade;
  const pause = get('pause'),
    rate = get('rate'),
    seek = get('seek');
  function choices(id, values, active, change) {
    const host = get(id);
    for (const [key, label] of Object.entries(values)) {
      const b = document.createElement('button');
      b.textContent = label;
      b.setAttribute('aria-pressed', active === key);
      b.onclick = () => {
        for (const other of host.children) other.setAttribute('aria-pressed', other === b);
        change(key, label);
        dirty = true;
      };
      host.appendChild(b);
      if (id === 'actors') buttons[key] = b;
    }
  }
  function chooseActor(key, label) {
    actor = key;
    get('art-book').href = 'character-lab.html?actor=' + key;
    get('name').textContent = get('sheet-name').textContent = label;
    const d = TeamArt.profiles[key],
      img = document.querySelector('details img');
    img.parentNode.className = d ? 'sheet pair' + (d.top > 450 ? ' bottom' : '') : 'sheet';
    img.width = d ? 1536 : 2172;
    img.height = d ? 1024 : 724;
    img.src = d ? 'assets/v17/chars/team-' + d.sheet + '.png' : StarRig.profile().url;
    const b = buttons[key],
      nav = get('actors');
    const x = b.getBoundingClientRect().left - nav.getBoundingClientRect().left;
    if (x < 0 || x + b.offsetWidth > nav.clientWidth) nav.scrollLeft += x + (b.offsetWidth - nav.clientWidth) / 2;
    ready =
      layout === 'duo'
        ? pair.every((l) => V17SpriteRig.isAtlasReady('hero', l.style))
        : V17SpriteRig.isAtlasReady(key);
    get('loading').hidden = ready;
    document.querySelector('[role=alert]').hidden = ready;
    dirty = true;
  }
  choices('actors', members, actor, chooseActor);
  StarRig.wardrobe(get('looks'), () => {
    if (actor !== 'hero' && !buttons.hero.disabled) buttons.hero.click();
  });
  window.addEventListener('star:style', () => {
    const icon = buttons.hero.querySelector('img');
    if (icon) icon.src = V17SpriteRig.portraitUrl('hero');
    if (actor === 'hero') chooseActor(actor, members[actor]);
  });
  choices('directions', directions, dir, (key) => (dir = key));
  choices('actions', actions, mode, (key, label) => {
    mode = key;
    start = time - (paused ? 1 : 0);
    document.querySelector('figcaption').textContent = label;
  });
  function setPaused(value) {
    paused = value;
    prev = undefined;
    pause.setAttribute('aria-label', paused ? '播放' : '暂停');
    pause.querySelector('path').setAttribute('d', paused ? 'M5 3L17 10L5 17Z' : 'M4 3h4v14H4zm8 0h4v14h-4z');
  }
  function measure() {
    for (const lane of [mainLane, ...pair]) {
      lane.viewport = lane.canvas.parentNode.clientWidth;
      lane.panorama = lane.canvas.offsetWidth;
    }
    dirty = true;
  }
  function view(value) {
    layout = value;
    for (const tab of ['tour', 'compare', 'duo']) get(tab).setAttribute('aria-pressed', tab === value);
    const duo = value === 'duo';
    get('walkway').hidden = value !== 'tour';
    get('pair').hidden = get('pair-hint').hidden = !duo;
    get('triple').hidden = get('options').hidden = value !== 'compare';
    document.querySelector('.cast').hidden = duo;
    document.querySelector('.looks strong').textContent = duo ? '游戏内使用' : '星澈的形象';
    if (duo && actor !== 'hero') buttons.hero.click();
    if (V17SpriteRig.isAtlasReady(actor)) chooseActor(actor, members[actor]);
    measure();
  }
  view(layout);
  for (const key of ['tour', 'compare', 'duo']) get(key).onclick = () => view(key);
  window.addEventListener('resize', measure);
  if ('ResizeObserver' in window) {
    const resize = new ResizeObserver(measure);
    for (const l of [mainLane, ...pair]) resize.observe(l.canvas.parentNode);
  }
  setPaused(paused);
  pause.onclick = () => setPaused(!paused);
  function step(dt) {
    setPaused(true);
    time = (time + dt + duration) % duration;
    dirty = true;
  }
  get('back').onclick = () => step(-1 / 60);
  get('forward').onclick = () => step(1 / 60);
  get('guide').onclick = () => {
    guide = !guide;
    dirty = true;
    get('guide').setAttribute('aria-pressed', guide);
    get('legend').hidden = !guide;
  };
  rate.oninput = () => (get('speed').textContent = (+rate.value).toFixed(1) + '×');
  seek.oninput = () => {
    setPaused(true);
    time = +seek.value / 60;
    dirty = true;
  };
  window.addEventListener('keydown', (e) => {
    if (e.target.matches('input,summary') || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.code === 'Space' && !e.target.closest('button,a')) setPaused(!paused);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') step((e.key === 'ArrowRight' ? 1 : -1) / 60);
    else return;
    e.preventDefault();
  });
  document.addEventListener('visibilitychange', () => (prev = undefined));
  function drawGuide(c, pose) {
    const x = Consultant.projectedBalance(pose);
    c.save();
    c.lineCap = 'round';
    for (const l of pose.legs) {
      if (l.rise > 0.01) continue;
      const contact = l.plantX + (l.pitch > 0.02 ? l.pivotX : l.pitch < -0.02 ? l.pivotX : pose.side * 8);
      const radius = Math.abs(l.pitch) > 0.02 ? 4 : 15;
      const y = l.floor + l.pivotY + 1.5;
      c.beginPath();
      c.moveTo(contact - radius, y);
      c.lineTo(contact + radius, y);
      c.strokeStyle = '#ecfff7';
      c.lineWidth = 5;
      c.stroke();
      c.strokeStyle = '#008560';
      c.lineWidth = 3;
      c.stroke();
    }
    c.beginPath();
    c.moveTo(x, pose.hip - 22);
    c.lineTo(x, 19);
    c.lineWidth = 2.9;
    c.strokeStyle = '#703611aa';
    c.stroke();
    c.setLineDash([4, 4]);
    c.lineWidth = 1.8;
    c.strokeStyle = '#ffb24b';
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = '#ff921f';
    for (const y of [pose.hip - 22, 19]) {
      c.beginPath();
      c.arc(x, y, 3.7, 0, Math.PI * 2);
      c.strokeStyle = '#fff';
      c.stroke();
      c.fill();
    }
    c.restore();
  }
  function draw(c, x, y, h, options) {
    const stretch = h / 305;
    c.save();
    c.fillStyle = '#18375f24';
    c.beginPath();
    c.ellipse(x, y + stretch * 2, stretch * 52, stretch * 9, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
    if (guide) options.onConsultantPose = (body) => drawGuide(c, body);
    options.inspect = true;
    options.npc = actor;
    const pose = { x, y, h, t: time, options };
    if (actor === 'hero') HeroRig.draw(c, {}, pose);
    else V17SpriteRig.castRig.draw(c, {}, pose);
  }
  function parade({ canvas, context, viewport, panorama, style }) {
    const { x, study, label } = Promenade.at(time, actor, style);
    context.clearRect(0, 0, canvas.width, canvas.height);
    // Mobile follows the actual root. The floor and character always move
    // in the same coordinate space, including during a reverse seek.
    const track = (panorama * x) / 2172 - viewport / 2;
    const pan = Math.max(0, Math.min(panorama - viewport, track));
    canvas.style.transform = 'translate3d(' + -pan + 'px,0,0)';
    draw(context, x, ground, height, {
      direction: study.dir,
      walk: study.walking,
      phase: study.u,
      mode: study.action,
      gait: study.run ? 'run' : 'walk',
      envelope: study.envelope,
      study: { ...study, style, character: actor },
    });
    return label;
  }
  function compare() {
    const elapsed = ((time - start + duration) % duration) % 4;
    const edge = Math.max(0, Math.min(1, elapsed / 0.52, (3.1 - elapsed) / 0.52)),
      env = edge * edge * (3 - 2 * edge);
    contexts.forEach((c, i) => {
      c.clearRect(0, 0, 720, 872);
      draw(c, 360, 780, 670, {
        direction: dir,
        mode: i ? 'idle' : mode,
        walk: i > 0,
        gait: i === 2 ? 'run' : 'walk',
        phase:
          (time *
            Math.round(
              (i === 2 ? 1.92 : 1.4) * StarRig.profile(actor === 'hero' ? StarRig.style : 'cast').cadence * duration
            )) /
          duration,
        envelope: env,
        actionElapsed: elapsed,
      });
    });
    return directions[dir];
  }
  function tick(now) {
    if (!paused && !document.hidden)
      time = (time + Math.min(0.075, (now - (prev ?? now)) / 1000) * rate.value) % duration;
    prev = now;
    requestAnimationFrame(tick);
    if (!ready || (paused && !dirty)) return;
    dirty = false;
    const label = layout === 'tour' ? parade(mainLane) : layout === 'duo' ? pair.map(parade)[0] : compare();
    const action = get('action');
    if (action.textContent !== label) action.textContent = label;
    const timestamp = time.toFixed(1) + ' / ' + duration + ' s';
    if (get('time').textContent !== timestamp) get('time').textContent = timestamp;
    seek.value = Math.round(time * 60);
  }
  async function load() {
    for (const b of Object.values(buttons)) b.disabled = true;
    get('duo').disabled = true;
    await V17SpriteRig.preload([...new Set([actor, 'hero'])]);
    buttons.hero.disabled = !V17SpriteRig.isAtlasReady('hero');
    get('duo').disabled = !pair.every((l) => V17SpriteRig.isAtlasReady('hero', l.style));
    chooseActor(actor, members[actor]);
    requestAnimationFrame(tick);
    await V17SpriteRig.preload();
    for (const [id, b] of Object.entries(buttons)) {
      const url = V17SpriteRig.portraitUrl(id);
      if (url) {
        const image = new Image();
        image.alt = '';
        image.src = url;
        b.prepend(image);
      }
      b.disabled = !V17SpriteRig.isAtlasReady(id);
    }
    chooseActor(actor, members[actor]);
  }
  load().catch(() => {
    get('loading').hidden = true;
    document.querySelector('[role=alert]').hidden = false;
  });
})();
