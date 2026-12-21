// The scene owns input, prices, progress and routing. This layer presents
// their current state without keeping a second copy of the save file.
(() => {
  'use strict';
  const find = (s) => document.querySelector(s);
  const work = !!find('#scene');
  const stage = find(work ? '#stage' : '#life-stage');
  const host = find('.cozy-right-dock');
  const ui = document.documentElement;
  if (!stage || !host) return;
  const game = work ? window.IndoorPreview : window.LifePreview;
  const quick = document.createElement('div');
  const panel = find('#cozy-open-board-btn');
  const play = find('#cozy-play-slot');
  const settings = find('#cozy-tools-btn');
  const caption = find('.map-caption');
  // The transforms on the world canvas create a separate stacking context.
  // Keep controls at the same level as the docks on small touch screens.
  caption.id = 'game-settings';
  caption.setAttribute('role', 'region');
  caption.setAttribute('aria-label', '画面与操作');
  document.body.append(caption);
  const title = document.createElement('header');
  title.className = 'settings-heading';
  title.innerHTML = '<strong>画面与操作</strong><button type="button" aria-label="关闭设置">×</button>';
  caption.prepend(title);
  const dismiss = title.querySelector('button');
  dismiss.onclick = () => settings.click();
  settings.setAttribute('aria-controls', caption.id);
  settings.setAttribute('aria-expanded', 'false');
  const camera = find('#cozy-cam-btn');
  const sceneTitle = find(work ? '#room-title' : '#world-title');
  const nav = find('.main-nav');
  const people = document.createElement('button');
  people.id = 'find-people';
  people.type = 'button';
  people.className = 'cozy-right-slot';
  people.title = '找伙伴（N）';
  people.setAttribute('aria-haspopup', 'dialog');
  people.innerHTML = window.CozySprites.svg('companions', 25) + '<span>伙伴</span>';
  nav.insertBefore(people, nav.lastElementChild);
  const roster = document.createElement('dialog');
  roster.className = 'companions';
  roster.setAttribute('aria-labelledby', 'people-title');
  roster.innerHTML =
    '<header><div><small></small><h2 id="people-title">想去找谁？</h2></div>' +
    '<button type="button" class="people-dismiss" aria-label="关闭伙伴列表">×</button></header>' +
    '<div class="people-list"></div><p role="status"></p>';
  document.body.append(roster);
  const message = roster.querySelector('p');
  const dismissPeople = roster.querySelector('.people-dismiss');
  dismissPeople.onclick = () => roster.close();
  roster.addEventListener('click', (event) => {
    if (event.target !== roster) return;
    const rect = roster.getBoundingClientRect();
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      roster.close();
  });
  window.addEventListener('hashchange', () => {
    if (roster.open) roster.close();
  });
  people.onclick = () => {
    if (!game?.state.ready || roster.open || ui.classList.contains('board-open')) return;
    ui.classList.remove('tools-open');
    settings.setAttribute('aria-expanded', 'false');
    window.CozyActing.closeActionWheel();
    find('#cozy-ai-brief:not([hidden]) [data-dismiss]')?.click();
    const visitors = window.CozyActing.people();
    const list = roster.querySelector('.people-list');
    roster.querySelector('small').textContent = sceneTitle.textContent + '　·　' + visitors.length + ' 位伙伴';
    message.textContent = '选择一位伙伴，星澈会走过去打招呼。';
    list.replaceChildren();
    for (const visitor of visitors) {
      const row = document.createElement('button');
      row.type = 'button';
      row.dataset.person = visitor.id;
      const photo = new Image();
      photo.alt = '';
      const avatar = () => {
        photo.src = window.CozyActing.portraitFor(visitor.id);
      };
      const copy = document.createElement('span');
      const title = document.createElement('b');
      title.textContent = visitor.name;
      const detail = document.createElement('small');
      detail.textContent = visitor.role;
      copy.append(title, detail);
      row.append(photo, copy);
      list.append(row);
      if (window.V17SpriteRig?.isAtlasReady(visitor.id)) avatar();
      else window.V17SpriteRig?.preload(visitor.id).then(avatar);
      row.onclick = () => {
        if (game.state.paused) message.textContent = '请先在设置里恢复播放，再去找伙伴。';
        else if (window.CozyActing.meet(visitor.key)) {
          roster.close();
          window.CozyAudio?.click();
        } else message.textContent = '现在无法前往，请稍后再试。';
      };
    }
    roster.showModal();
    list.scrollTop = 0;
    dismissPeople.focus({ preventScroll: true });
  };
  const clock = find('.cozy-hud-br');
  const route = document.createElement('button');
  const slots = find(work ? '#station-list' : '#street-directory');
  const townBar = find('#town-hotbar');
  quick.className = 'quick-board';
  quick.append(panel, play);
  document.body.append(quick);
  route.type = 'button';
  route.className = 'walk-state';
  route.hidden = true;
  route.onclick = () => game?.cancelWalk();
  document.body.append(route);
  const showSettings = () => {
    const open = ui.classList.contains('tools-open');
    settings.setAttribute('aria-expanded', String(open));
    if (open) {
      caption.scrollTop = 0;
      dismiss.focus({ preventScroll: true });
    } else settings.focus({ preventScroll: true });
  };
  settings.addEventListener('click', showSettings);
  settings.setAttribute('aria-label', '显示操作与画面设置');
  camera.title = '切换视野（V）';
  const shortcuts = document.createElement('div');
  shortcuts.className = 'game-shortcuts';
  shortcuts.innerHTML =
    '<strong>操作提示</strong><span>点地面移动，点人物对话，点目标互动</span>' +
    '<span>拖动看地图，滚轮缩放，C 回到人物</span>' +
    '<span>WASD / 方向键移动，Shift 慢走</span>' +
    '<span>数字选地点，E 互动，Esc 停步或收起</span>' +
    '<span>N 找伙伴，Q 看提示，G 做动作，F 问好</span>' +
    '<span>V 切镜头，H 隐藏或恢复界面</span>' +
    '<span>左下轻推慢走，推远跑步，回中或松手停步</span>';
  caption.append(shortcuts);
  const all = document.createElement('button');
  all.type = 'button';
  all.textContent = '展开名称';
  all.setAttribute('aria-pressed', 'false');
  all.onclick = () => {
    const value = ui.classList.toggle('show-all-labels');
    all.textContent = value ? '收起名称' : '展开名称';
    all.setAttribute('aria-pressed', value);
  };
  caption.querySelector('.scene-tools')?.append(all);
  document.addEventListener('pointerdown', (e) => {
    if (ui.classList.contains('tools-open') && !settings.contains(e.target) && !caption.contains(e.target)) {
      ui.classList.remove('tools-open');
      settings.setAttribute('aria-expanded', 'false');
    }
  });
  if (!work) {
    // In both districts the upper left is the shortcut to ongoing work.
    const card = document.createElement('a');
    card.href = 'index.html#town';
    card.className = 'cozy-campaign-pill return-work';
    card.innerHTML =
      '<img alt="" data-star-portrait src="' +
      (window.V17SpriteRig?.portraitUrl?.('hero') || 'assets/v17/portraits/game/xingche-classic.png') +
      '">' +
      '<span class="mission-copy"><small>星澈 · 下班时间</small><b>返回工作街 <span>›</span></b></span>';
    document.body.append(card);
    panel.querySelector('span').textContent = '收支';
    panel.title = '查看收支手账';
    panel.addEventListener(
      'click',
      (e) => {
        const journal = find('#journal-button');
        if (journal) {
          e.stopImmediatePropagation();
          journal.click();
        }
      },
      true
    );
  }
  // A quiet view for exploring rooms. Dialogue, object hit areas and
  // keyboard navigation still work when the surrounding controls are hidden.
  const explore = document.createElement('button');
  const restore = document.createElement('button');
  explore.type = restore.type = 'button';
  explore.textContent = '隐藏界面';
  explore.title = '只看场景和人物（H）';
  restore.className = 'restore-hud';
  restore.textContent = '显示界面';
  restore.title = '显示所有操作（H）';
  restore.hidden = true;
  caption.querySelector('.scene-tools')?.append(explore);
  const looks = document.createElement('div');
  const wardrobe = document.createElement('section');
  wardrobe.className = 'game-looks';
  wardrobe.innerHTML =
    '<strong>星澈的形象</strong><a href="motion-preview.html" target="_blank" rel="noopener">预览动作 ↗</a>';
  wardrobe.append(looks);
  caption.insertBefore(wardrobe, shortcuts);
  window.StarRig?.wardrobe(looks);
  document.body.append(restore);
  function setExplore(enabled) {
    if (enabled) find('#cozy-ai-brief:not([hidden]) [data-dismiss]')?.click();
    ui.classList.toggle('exploring', enabled);
    ui.classList.remove('tools-open');
    settings.setAttribute('aria-expanded', 'false');
    restore.hidden = !enabled;
    if (enabled) restore.focus({ preventScroll: true });
    else settings.focus({ preventScroll: true });
  }
  explore.onclick = () => setExplore(true);
  restore.onclick = () => setExplore(false);
  document.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.repeat || e.defaultPrevented || !['KeyH', 'KeyN'].includes(e.code))
      return;
    if (
      e.target.closest?.('input,textarea,select,[contenteditable]') ||
      ui.classList.contains('board-open') ||
      find('dialog[open]')
    )
      return;
    e.preventDefault();
    if (e.code === 'KeyN') {
      people.click();
      return;
    }
    setExplore(!ui.classList.contains('exploring'));
  });
  const currentFrame = () => game?.state;
  function updateScene() {
    const state = currentFrame();
    if (!state) return;
    const isMap = work && state.map;
    const home = state.scene === 'home';
    if (work) {
      panel.querySelector('span').textContent = isMap ? '地图' : '工作台';
      panel.title = isMap ? '快速进入房间' : '打开所选工位的工作台';
      play.querySelector('span').textContent = isMap ? '继续项目' : '本馆闯关';
      play.title = isMap ? '从下一项未完成的任务继续' : '进入' + sceneTitle.textContent + '的实战任务';
      // Highlight a route only after it has actually started.
      const active = state.interaction.phase !== 'idle' && state.interaction.station;
      for (const b of slots.children) {
        b.classList.toggle('active', b.dataset.station === active);
        b.setAttribute('aria-pressed', b.dataset.station === active);
      }
      for (const b of document.querySelectorAll('.hotspot[data-station]')) {
        b.classList.toggle('selected', b.dataset.station === active);
      }
    } else {
      play.querySelector('span').textContent = state.atPoint ? '开始互动' : home ? '家中收纳' : '逛街手账';
      nav.querySelector('a[href="life.html#street"]').setAttribute('aria-current', home ? 'false' : 'page');
      nav.querySelector('[data-cozy-home]')?.setAttribute('aria-current', home ? 'page' : 'false');
    }
    const bar = isMap ? townBar : slots;
    const active = bar?.querySelector('.active');
    if (active && bar.scrollWidth > bar.clientWidth) {
      bar.scrollLeft = active.offsetLeft - (bar.clientWidth - active.offsetWidth) / 2;
    }
    if (bar) bar.parentElement.style.setProperty('--destinations', bar.childElementCount);
  }
  let last = '';
  function updateWalk() {
    if (document.hidden) return;
    const s = currentFrame();
    if (!s) return;
    const hero = work && s.map ? window.CozyWorld?.townHero : s.hero;
    const walking =
      hero?.walking &&
      (s.tripTitle ||
        (work ? (s.map ? window.CozyWorld?.tripTitle : s.interaction.phase === 'walking') : s.selected));
    const where =
      walking &&
      (s.tripTitle ||
        (work
          ? s.map
            ? window.CozyWorld.tripTitle
            : game.currentStation?.title.split(' / ')[0]
          : find('#street-directory .active b')?.textContent));
    const text = where
      ? (hero.gait === 'run' ? '跑向' : '走向') +
        where +
        (hero.eta ? ' · ' + Math.max(0.1, hero.eta).toFixed(1) + 's' : '')
      : '';
    if (last !== text) {
      last = text;
      route.hidden = !text;
      route.textContent = text ? text + '　× 停下' : '';
    }
  }
  // Observe scene changes only. A new frame need not rebuild the controls.
  const observer = new MutationObserver((records) => {
    if (records.some((r) => r.type === 'childList' || r.oldValue !== r.target.getAttribute(r.attributeName)))
      updateScene();
  });
  observer.observe(stage, {
    attributes: true,
    attributeOldValue: true,
    attributeFilter: ['data-phase', 'data-scene'],
  });
  observer.observe(sceneTitle, { childList: true });
  observer.observe(slots, { childList: true });
  if (townBar) observer.observe(townBar, { childList: true });
  const dialogs = new MutationObserver(() => {
    const open = !!find('.scene-dialogue:not([hidden]):not(.is-collapsed)');
    ui.classList.toggle('talking', open);
  });
  dialogs.observe(find('.world-frame'), { subtree: true, attributes: true, attributeFilter: ['data-status'] });
  window.addEventListener('hashchange', updateScene);
  setInterval(updateWalk, 140);
  updateScene();
  if (clock) host.prepend(clock);
})();
