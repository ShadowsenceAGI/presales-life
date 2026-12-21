(function () {
  'use strict';

  const $ = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const isEditable = (node) => node && (node.matches?.('input, textarea, select, [contenteditable="true"]') || node.isContentEditable);
  const stationLabel = (station) => station?.title || station?.prop || station?.id || '工作台';

  window.SceneDialogue = window.SceneDialogue || {};
  let activeDialogue;
  window.SceneDialogue.create = function create(stage, options = {}) {
    if (!stage || !(stage instanceof Element)) throw new TypeError('SceneDialogue.create requires a stage element.');
    const onAction = typeof options.onAction === 'function' ? options.onAction : () => {};
    const root = $('section', 'scene-dialogue');
    root.hidden = true;
    root.setAttribute('aria-label', '角色通讯对话');
    root.dataset.status = 'idle';
    root.innerHTML = '<div class="scene-dialogue__frame">'
      + '<div class="scene-dialogue__portrait"><img alt="" decoding="async"></div>'
      + '<div class="scene-dialogue__body"><div class="scene-dialogue__meta"><span class="scene-dialogue__channel">◈ NEXUS // AI 协同通讯</span><b class="scene-dialogue__name"></b><span class="scene-dialogue__mood"></span><span class="scene-dialogue__role"></span></div><p class="scene-dialogue__text"></p><span class="scene-dialogue__hint">点击文字或按 Enter 继续</span></div>'
      + '<button class="scene-dialogue__next" type="button" aria-label="继续对话" title="继续对话（Enter）"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14m-6-6 6 6-6 6"/></svg><span class="scene-dialogue__control-label" aria-hidden="true">继续</span></button>'
      + '<button class="scene-dialogue__minimize" type="button" aria-label="收起对话" title="收起对话（Esc）"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 12h12"/></svg><span class="scene-dialogue__control-label" aria-hidden="true">收起</span></button>'
      + '</div><div class="scene-dialogue__actions" aria-label="下一步操作"></div><p class="scene-dialogue__live" aria-live="polite" aria-atomic="true"></p>';
    const frame = root.querySelector('.scene-dialogue__frame');
    const portrait = root.querySelector('img');
    const name = root.querySelector('.scene-dialogue__name');
    const mood = root.querySelector('.scene-dialogue__mood');
    const role = root.querySelector('.scene-dialogue__role');
    const text = root.querySelector('.scene-dialogue__text');
    const hint = root.querySelector('.scene-dialogue__hint');
    const next = root.querySelector('.scene-dialogue__next');
    const minimize = root.querySelector('.scene-dialogue__minimize');
    const actionsHost = root.querySelector('.scene-dialogue__actions');
    const live = root.querySelector('.scene-dialogue__live');
    const restore = $('button', 'scene-dialogue__restore');
    restore.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-8l-5 3v-3H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/><path d="M7 9h10M7 13h7"/></svg><span>展开通讯</span>';
    restore.type = 'button';
    restore.hidden = true;
    restore.setAttribute('aria-label', '展开角色通讯对话');
    stage.append(root, restore);

    const model = { open: false, lineIndex: 0, typing: false, collapsed: false, npc: '' };
    let paused = false;
    let lines = [];
    let actions = [];
    let chars = 0;
    let progress = 0;
    const charsPerSecond = 42;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    function inferMoodLabel(line, npcId) {
      if (!line) return '😊 愉快';
      if (npcId === 'mom' || /[汤胃暖累歇家]/.test(line)) return '🥰 温暖关怀';
      if (/[线索雷达动态情报]/.test(line)) return '🔍 敏锐洞察';
      if (/[方案痛点架构切入]/.test(line)) return '💡 灵感共创';
      if (/[标书红线盖章核对]/.test(line)) return '📜 严谨审校';
      if (/[追光舞台上台鼓掌街机徽章]/.test(line)) return '🔥 干劲满满';
      if (/[茶桂花咖啡舒展放松]/.test(line)) return '🍵 舒心治愈';
      return '😊 默契交谈';
    }
    function setDataset(status) {
      root.dataset.station = model.station || '';
      root.dataset.status = status;
      root.dataset.lineIndex = String(model.lineIndex);
      root.style.setProperty('--line-count',lines.length);
      if (status!=='closed' && status!=='idle') next.title='继续对话（'+(model.lineIndex+1)+' / '+lines.length+'）';
      root.classList.toggle('is-speaking', status === 'typing');
      if (mood) mood.textContent = inferMoodLabel(currentLine(), model.npc);
    }
    function currentLine() { return lines[model.lineIndex] || ''; }
    function renderLine(announce) {
      const line = currentLine();
      text.textContent = line.slice(0, chars);
      root.style.setProperty('--sd-reveal', String(Math.min(1, chars / Math.max(1, line.length))));
      if (announce) live.textContent = line;
    }
    function renderActionButtons() {
      actionsHost.replaceChildren();
      actions.forEach((action) => {
        if (!action || !action.id || !action.label) return;
        const button = $('button', 'scene-dialogue__action', action.label);
        button.type = 'button';
        button.dataset.action = action.id;
        button.addEventListener('click', (event) => { event.stopPropagation(); onAction(action.id); });
        actionsHost.append(button);
      });
    }
    function showActions() {
      model.typing = false;
      hint.textContent = actionsHost.childElementCount ? '请选择下一步操作' : '通讯结束';
      next.hidden = true;
      setDataset('actions');
    }
    function completeLine() {
      chars = currentLine().length;
      model.typing = false;
      renderLine(true);
      if (model.lineIndex >= lines.length - 1) {
        showActions();
        return;
      }
      hint.textContent = '点击继续阅读，或直接选择下方操作';
      next.hidden = false;
      setDataset('ready');
    }
    function advance() {
      if (!model.open || model.collapsed) return;
      if (model.typing) { completeLine(); return; }
      if (model.lineIndex < lines.length - 1) {
        model.lineIndex += 1;
        chars = 0;
        progress = 0;
        model.typing = true;
        live.textContent = '';
        renderLine(false);
        setDataset('typing');
        if(reducedMotion)completeLine();
      } else {
        showActions();
      }
    }
    function collapse() {
      if (!model.open) return;
      model.collapsed = true;
      root.classList.add('is-collapsed');
      restore.hidden = false;
      setDataset('collapsed');
    }
    function expand() {
      if (!model.open) return;
      model.collapsed = false;
      root.classList.remove('is-collapsed');
      restore.hidden = true;
      setDataset(model.typing ? 'typing' : actionsHost.childElementCount ? 'actions' : 'ready');
    }
    function close() {
      if(activeDialogue===close) activeDialogue=null;
      model.open = false;
      model.typing = false;
      model.collapsed = false;
      root.hidden = true;
      root.classList.remove('is-collapsed');
      restore.hidden = true;
      actionsHost.replaceChildren();
      live.textContent = '';
      setDataset('closed');
    }
    function open(payload = {}) {
      root.classList.remove('is-new-stamp');
      // A neighbour and the station share the same space and shortcuts.
      if (activeDialogue && activeDialogue!==close) activeDialogue();
      activeDialogue=close;
      const room = payload.room || {};
      const station = payload.station || {};
      lines = (Array.isArray(payload.lines) ? payload.lines : []).filter((line) => typeof line === 'string' && line.trim());
      if (!lines.length) lines = ['已连接到当前工作台。'];
      actions = Array.isArray(payload.actions) ? payload.actions.slice() : [];
      model.open = true;
      model.collapsed = false;
      model.lineIndex = 0;
      model.typing = true;
      model.station = station.id || station.prop || station.title || '';
      model.npc = room.npc || '';
      chars = 0;
      progress = 0;
      root.hidden = false;
      root.classList.remove('is-collapsed');
      restore.hidden = true;
      renderActionButtons();
      next.hidden = false;
      live.textContent = '';
      portrait.hidden = false;
      portrait.onerror = () => {
        const fallback = window.CozyActing?.fallbackPortraitFor?.(room.npc);
        portrait.onerror = () => { portrait.hidden = true; };
        if (fallback && portrait.getAttribute('src') !== fallback) portrait.src = fallback;
        else portrait.hidden = true;
      };
      portrait.src = room.portraitUrl || (window.CozyActing ? window.CozyActing.portraitFor(room.npc) : (room.npc ? `assets/portraits/${room.npc}_SE.png` : ''));
      portrait.alt = room.npcName ? `${room.npcName}的角色头像` : '';
      name.textContent = room.npcName || room.title || '星讯伙伴';
      role.textContent = room.npcRole || room.subtitle || stationLabel(station);
      hint.textContent = '点文字继续，也可直接操作';
      const channel = root.querySelector('.scene-dialogue__channel');
      const subject = station.short || station.title?.split(' / ')[0] || '街区对话';
      // A direct conversation has no station. In the compact header,
      // pair the speaker with their job instead of repeating their name.
      channel.textContent = subject === name.textContent ? role.textContent : subject;
      channel.hidden = !channel.textContent || channel.textContent === name.textContent;
      role.hidden = role.textContent === channel.textContent || role.textContent === name.textContent;
      root.dataset.room = room.id || '';
      renderLine(false);
      setDataset('typing');
      if (reducedMotion) completeLine();
    }
    function update(dt) {
      if (!model.open || model.collapsed || paused || !model.typing) return;
      const delta = Number.isFinite(dt) ? Math.max(0, Math.min(dt, 0.1)) : 0;
      progress += delta * charsPerSecond;
      const nextChars = Math.min(currentLine().length, Math.floor(progress));
      if (nextChars !== chars) { chars = nextChars; renderLine(false); if (window.CozyAudio) window.CozyAudio.voice(model.npc); }
      if (chars >= currentLine().length) completeLine();
    }
    function shouldHandleKey(event) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || isEditable(event.target)) return false;
      if (document.querySelector('dialog[open],html.board-open,.cozy-action-wheel:not([hidden]),#cozy-ai-brief:not([hidden])')) return false;
      if (event.key==='Escape')return !model.collapsed;
      if (event.target?.closest?.('a,button,summary'))return false;
      const active = document.activeElement;
      return active === document.body || stage.contains(active);
    }
    function keydown(event) {
      if (!shouldHandleKey(event) || !model.open) return;
      if (event.key === 'Escape') { event.preventDefault(); collapse(); }
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); advance(); }
    }
    frame.addEventListener('click', (event) => {
      if (event.target.closest('button')) return;
      event.stopPropagation();
      advance();
    });
    next.addEventListener('click', (event) => { event.stopPropagation(); advance(); });
    minimize.addEventListener('click', (event) => { event.stopPropagation(); collapse(); });
    restore.addEventListener('click', (event) => { event.stopPropagation(); expand(); });
    document.addEventListener('keydown', keydown);
    setDataset('idle');

    return {
      open,
      close,
      advance,
      update,
      setPaused(value) { paused = Boolean(value); },
      get state() { return { open: model.open, lineIndex: model.lineIndex, typing: model.typing, collapsed: model.collapsed, status:root.dataset.status }; }
    };
  };
})();
