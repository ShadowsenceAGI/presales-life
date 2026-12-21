(function () {
  'use strict';

  var S = window.CozySprites;
  var A = window.CozyAudio;
  var W = window.CozyWorld;
  var Q = window.CozyQuest;
  var Cam = window.CozyCamera;
  var PG = window.PresalesGames;
  if (!S) return;

  var isLife = !!document.querySelector('#life-scene');
  var isWork = !!document.querySelector('#scene');
  if (!isLife && !isWork) return;

  var htmlRoot = document.documentElement;
  var worldFrame = document.querySelector('.world-frame');
  var canvasEl = document.querySelector('#scene') || document.querySelector('#life-scene');
  var notebook = document.querySelector('.notebook');
  var spine = document.querySelector('.notebook-spine');
  var workbenchEl = document.querySelector('#workbench');

  function getLifeStore() {
    if (window.LifePreview && window.LifePreview.store) return window.LifePreview.store;
    if (window.LifeStore) return window.LifeStore.create({ preserveActiveGame: true });
    return null;
  }

  // 1. Upgrade Top-Left Satchel Dock
  function upgradeSatchel() {
    var nav = document.querySelector('.main-nav');
    if (nav) {
      var links = Array.from(nav.querySelectorAll('a'));
      links.forEach(function (link) {
        var href = link.getAttribute('href') || '';
        var iconKey = href.indexOf('index.html') >= 0
          ? 'mapWork'
          : href.indexOf('life.html') >= 0
            ? 'streetShop'
            : 'puppet';
        var label = href.indexOf('index.html') >= 0
          ? '工作街'
          : href.indexOf('life.html') >= 0
            ? '生活街'
            : '动作坊';
        link.innerHTML = S.svg(iconKey, 25) + '<span>' + label + '</span>';
        link.addEventListener('mouseenter', function () { A?.hover(); });
      });

      if (links.length >= 3 && !nav.querySelector('[data-cozy-home]')) {
        var homeLink = document.createElement('a');
        homeLink.href = 'life.html#home';
        homeLink.dataset.cozyHome = '1';
        homeLink.innerHTML = S.svg('cottage', 25) + '<span>小家</span>';
        homeLink.title = '回到温馨小家';
        if (isLife && location.hash === '#home') homeLink.classList.add('is-active');
        homeLink.addEventListener('click', function (e) {
          if (isLife && window.LifePreview && !e.ctrlKey && !e.metaKey) {
            e.preventDefault();
            A?.click();
            window.LifePreview.enter('home');
          }
        });
        nav.insertBefore(homeLink, links[links.length - 1]);
      }
    }

    var guideBtn = document.querySelector('#guide-button');
    if (guideBtn) {
      guideBtn.innerHTML = S.svg('satchel', 28) + '<span>目录</span><b class="cozy-satchel-badge" id="stamp-badge">0</b>';
    }
    var bagBtn = document.querySelector('#bag-button');
    if (bagBtn) {
      var cnt = document.querySelector('#bag-count');
      var val = cnt ? cnt.textContent : '0';
      bagBtn.innerHTML = S.svg('satchel', 28) + '<span>背包</span><b id="bag-count">' + val + '</b>';
    }
  }

  // 2. Build Top-Right Cozy Grove Book & Commission Strip!
  var rightDock = document.createElement('aside');
  rightDock.className = 'cozy-right-dock';
  rightDock.setAttribute('aria-label', '手账与委托快捷栏');
  rightDock.innerHTML =
    '<button type="button" class="cozy-right-cap" id="cozy-open-board-btn" title="打开工位实战台 / 店铺手账">' +
      S.svg('book', 28) +
      '<span>' + (isWork ? '实战台' : '手账') + '</span>' +
    '</button>' +
    '<div class="cozy-right-body">' +
      '<button type="button" class="cozy-right-slot" id="cozy-ai-btn" title="启动 NOVA-AI 智脑 [Q]" aria-controls="cozy-ai-brief" aria-expanded="false">' +
        S.svg('aiCore', 26) + '<span>AI 智脑</span></button>' +
      '<button type="button" class="cozy-right-slot is-highlight" id="cozy-play-slot" title="' + (isWork ? '开启当前建筑售前闯关' : '打开当前店铺/收纳面板') + '">' +
        S.svg(isWork ? 'stamp' : 'gacha', 24) +
        '<span>' + (isWork ? '闯关' : '互动') + '</span>' +
      '</button>' +
      '<button type="button" class="cozy-right-slot" id="cozy-quest-btn" title="巡礼手札与委托赏金">' +
        S.svg('quest', 24) +
        '<span>委托</span>' +
        '<b class="slot-bang" id="cozy-quest-bang" hidden>!</b>' +
      '</button>' +
      '<button type="button" class="cozy-right-slot" id="cozy-emote-btn" title="主角动作与表情轮盘（点击主角或按 G / F）">' +
        S.svg('mood', 24) +
        '<span>动作</span>' +
      '</button>' +
      '<button type="button" class="cozy-right-slot" id="cozy-cam-btn" title="切换自由 / 全景 / 聚焦视野（滚轮也可缩放）">' +
        S.svg('radar', 24) +
        '<span id="cozy-cam-label">自由</span>' +
      '</button>' +
      '<button type="button" class="cozy-right-slot" id="cozy-tools-btn" title="画面与标签工具">' +
        S.svg('gear', 24) +
        '<span>设置</span>' +
      '</button>' +
    '</div>';
  document.body.appendChild(rightDock);

  var recenterBtn = document.createElement('button');
  recenterBtn.type = 'button';
  recenterBtn.id = 'cozy-recenter-btn';
  recenterBtn.hidden = true;
  recenterBtn.innerHTML = S.svg('recenter', 18) + '<span>⌖ 回中 [C]</span>';
  function recenterCamera() {
    Cam?.recenter();
    recenterBtn.hidden = true;
    A?.click();
  }
  recenterBtn.onclick = recenterCamera;
  document.body.appendChild(recenterBtn);

  var aiButton = rightDock.querySelector('#cozy-ai-btn');
  if (isLife && !PG) {
    // The life page shares the same timed reward when the player returns to work.
    var gamesScript = document.createElement('script');
    gamesScript.src = document.currentScript.src.replace('cozy-hud.js', 'presales-games.js');
    aiButton.disabled = true;
    gamesScript.onload = function () { PG = window.PresalesGames; aiButton.disabled = false; };
    document.head.appendChild(gamesScript);
  }
  var brief = document.createElement('section');
  brief.id = 'cozy-ai-brief';
  brief.hidden = true;
  brief.setAttribute('aria-labelledby', 'cozy-ai-title');
  brief.innerHTML = '<header>' + S.svg('aiCore', 32) + '<h2 id="cozy-ai-title">NOVA-AI 战术简报</h2>' +
    '<button type="button" aria-label="关闭战术简报" data-dismiss>×</button></header>' +
    '<p data-insight></p><strong data-destination></strong>' +
    '<button type="button" data-navigate>自动导航前往 →</button><small data-sync></small>';
  document.body.appendChild(brief);

  var lifeVisits = new Set();
  var lifeStage = document.querySelector('#life-stage');
  if (lifeStage) {
    try { lifeVisits = new Set(JSON.parse(localStorage.getItem('xingxun-life-visits') || '[]')); } catch (_) {}
    new MutationObserver(function () {
      var state = window.LifePreview?.state;
      if (!state?.atPoint || !state.selected) return;
      lifeVisits.add(state.scene + '/' + state.selected);
      try { localStorage.setItem('xingxun-life-visits', JSON.stringify(Array.from(lifeVisits))); } catch (_) {}
    }).observe(lifeStage, { attributes: true, attributeFilter: ['data-phase'] });
  }

  function nextDestination() {
    if (isLife) {
      var scene = window.LifePreview.state.scene;
      var poi = window.LifeLayouts[scene].points.find(function (p) {
        return p.id !== 'home' && p.id !== 'street' && !lifeVisits.has(scene + '/' + p.id);
      });
      return poi && { title: poi.title, go: function () { window.LifePreview.choose(poi.id); } };
    }
    var indoor = window.IndoorPreview;
    var rooms = window.RoomData.rooms;
    var current = indoor.state.map ? null : indoor.currentRoom;
    var ordered = current ? [current].concat(rooms.filter(function (r) { return r !== current; })) : rooms;
    var stamps = Q?.summary().stamps || {};
    for (var room of ordered) {
      var station = room.stations.find(function (s) { return !stamps[s.id]; });
      if (station) return {
        title: room.title + ' · ' + station.title.split(' / ')[0],
        go: function () {
          if (room !== current) indoor.enter(room.id, station.id);
          else indoor.choose(station.id);
        }
      };
    }
    return null;
  }

  var syncUntil = 0;
  var syncTimer;
  function closeBrief() {
    clearInterval(syncTimer);
    brief.hidden = true;
    aiButton.setAttribute('aria-expanded', 'false');
  }
  function updateBrief() {
    var destination = nextDestination();
    var nav = brief.querySelector('[data-navigate]');
    var indoor = window.IndoorPreview;
    var insight = isWork
      ? (indoor.state.map ? '先核对客户线索的来源，再把已确认的问题带入审标与方案设计。' : PG.scenarios[indoor.currentRoom.id].brief)
      : (window.LifePreview.state.scene === 'home' ? '盘点库存并补充精神，下一次答辩前可以回看操作记录。' : '采购前核对星币和已有物资，为下一次客户演练预留补给。');
    brief.querySelector('[data-insight]').textContent = insight;
    brief.querySelector('[data-destination]').textContent = destination ? '推荐下一站 · ' + destination.title : '本区地点已全部到访';
    nav.hidden = !destination;
    nav.onclick = destination && function () { closeBrief(); Cam?.recenter(); destination.go(); };
    var seconds = Math.max(0, Math.ceil((syncUntil - Date.now()) / 1000));
    brief.querySelector('[data-sync]').textContent = seconds ? 'AI 算力协同 · 奖励 +25% · 剩余 ' + seconds + ' 秒' : '协同已结束 · 按 Q 重新接入';
  }
  function activateCopilot() {
    if (!PG || !(isWork ? window.IndoorPreview?.state.ready : window.LifePreview?.state.ready)) return;
    htmlRoot.classList.remove('tools-open');
    document.querySelector('#cozy-tools-btn')?.setAttribute('aria-expanded','false');
    var hero = isWork ? (window.IndoorPreview.state.map ? W?.townHero : window.IndoorPreview.state.hero) : window.LifePreview.state.hero;
    window.CozyScenes?.triggerAiScan(hero?.x, hero?.y);
    syncUntil = PG.activateAiBoost(60);
    A?.sparkle();
    clearInterval(syncTimer);
    brief.hidden = false;
    aiButton.setAttribute('aria-expanded', 'true');
    updateBrief();
    syncTimer = setInterval(updateBrief, 1000);
  }
  aiButton.onclick = activateCopilot;
  brief.querySelector('[data-dismiss]').onclick = function () { closeBrief(); aiButton.focus(); };

  // 3. Build Bottom-Left Coin Pill + Vitals + Sound & Bottom-Right Clock/Ambience
  var hudBL = document.createElement('div');
  hudBL.className = 'cozy-hud-bl';
  var coinStrongId = isWork ? 'work-coin-count' : 'hud-coin-mirror';
  hudBL.innerHTML =
    '<div class="cozy-coin-pill" title="持有星币（完成售前闯关、委托或街机均可赚取！）">' +
      '<span class="cozy-coin-cap">' + S.svg('coin', 24) + '</span>' +
      '<strong id="' + coinStrongId + '">160</strong>' +
    '</div>' +
    '<div class="cozy-vitals-pill" title="精神与心情状态">' +
      '<span class="cozy-vital-chip">' + S.svg('energy', 18) + '<b id="hud-energy-mirror">60</b></span>' +
      '<span class="cozy-vital-chip">' + S.svg('mood', 18) + '<b id="hud-mood-mirror">55</b></span>' +
    '</div>' +
    '<button type="button" class="cozy-sq-btn" id="cozy-audio-btn" aria-label="切换游戏音效与轻音乐" title="切换音效 / 轻音乐 / 静音"></button>';

  var hudBR = document.createElement('div');
  hudBR.className = 'cozy-hud-br';
  hudBR.title = '点击切换暖昼 / 晚霞 / 星灯光影';
  hudBR.innerHTML =
    '<button type="button" class="cozy-sq-btn" id="cozy-ambience-btn" aria-label="切换昼夜光影氛围"></button>' +
    '<div class="cozy-clock-box">' +
      '<span class="cozy-clock-time" id="cozy-clock-time">2:30 PM</span>' +
      '<span class="cozy-clock-sub" id="cozy-clock-sub">暖昼 · 晴空微风</span>' +
    '</div>';

  document.body.appendChild(hudBL);
  document.body.appendChild(hudBR);

  // Subtle Auto-Fading Control Guide Pill + Campaign Ribbon
  var ctrlHint = document.createElement('div');
  ctrlHint.className = 'cozy-ctrl-whisper';
  ctrlHint.textContent = matchMedia('(pointer:coarse)').matches
    ? '点地面行走，拖动左下角控制方向，点目标互动'
    : '点地面或 WASD 移动　按住 Shift 慢走　E 互动　G 动作';
  document.body.appendChild(ctrlHint);
  setTimeout(function () { ctrlHint.classList.add('is-faded'); }, 7500);

  var campaignPill = null;
  if (isWork && PG) {
    campaignPill = document.createElement('button');
    campaignPill.type = 'button';
    campaignPill.className = 'cozy-campaign-pill';
    campaignPill.onclick = continueCampaign;
    document.body.appendChild(campaignPill);
  }

  // Town Overview Hotbar on Work District
  if (isWork && worldFrame) {
    var townBarWrap = document.createElement('div');
    townBarWrap.className = 'cozy-town-hotbar-wrap';
    townBarWrap.innerHTML = '<div id="town-hotbar" class="cozy-town-hotbar" aria-label="街区六大建筑快捷栏"></div>';
    document.body.appendChild(townBarWrap);
    if (window.RoomData) {
      var th = townBarWrap.querySelector('#town-hotbar');
      window.RoomData.rooms.forEach(function (r, idx) {
        var hb = document.createElement('button');
        hb.innerHTML = '<span class="slot-num">' + (idx + 1) + '</span>' + S.svg(r.id, 28) + '<b>' + r.title + '</b>';
        hb.dataset.room = r.id;
        hb.title = '进入' + r.title;
        hb.onclick = function () { A?.click(); window.IndoorPreview?.enter(r.id); };
        th.appendChild(hb);
      });
    }
  }

  // Hide old duplicate wallet in world-heading while keeping #coin-count alive
  var oldWallet = document.querySelector('.world-heading .wallet');
  if (oldWallet) {
    oldWallet.style.position = 'absolute';
    oldWallet.style.opacity = '0';
    oldWallet.style.pointerEvents = 'none';
    oldWallet.style.width = '1px';
    oldWallet.style.height = '1px';
    oldWallet.style.overflow = 'hidden';
  }

  // 4. Transform <aside.notebook> into Centered Interactive Game Caseboard / Shop Stall Modal!
  var boardBackdrop = document.createElement('div');
  boardBackdrop.className = 'cozy-board-backdrop';
  document.body.appendChild(boardBackdrop);

  var challengeHost = null;
  var boardTabs = null;
  var notesHost=null;
  var boardMode = 'challenge'; // 'challenge' | 'workbench'

  if (notebook && spine) {
    document.body.appendChild(notebook);
    notebook.setAttribute('inert','');
    var bookSpan = spine.querySelector('span');
    if (bookSpan) {
      var labelNode = bookSpan.querySelector('b');
      var labelText = labelNode ? labelNode.textContent : '实战手账';
      var labelId = labelNode && labelNode.id ? ' id="' + labelNode.id + '"' : '';
      bookSpan.innerHTML = S.svg('book', 25) + '<b' + labelId + '>' + labelText + '</b>';
    }

    var closeBoardBtn = document.createElement('button');
    closeBoardBtn.type = 'button';
    closeBoardBtn.className = 'cozy-board-close';
    closeBoardBtn.setAttribute('aria-label', '关闭面板');
    closeBoardBtn.textContent = '×';
    closeBoardBtn.onclick = closeBoard;
    spine.appendChild(closeBoardBtn);

    if (isWork) {
      boardTabs = document.createElement('div');
      boardTabs.className = 'cozy-board-tabs';
      boardTabs.innerHTML =
        '<button type="button" data-tab="challenge" class="is-active">项目闯关</button>' +
        '<button type="button" data-tab="workbench">工位草稿</button>' +
        '<button type="button" data-tab="notes">项目手记</button>';
      spine.insertAdjacentElement('afterend', boardTabs);

      challengeHost = document.createElement('div');
      challengeHost.className = 'cozy-challenge-host';
      boardTabs.insertAdjacentElement('afterend', challengeHost);
      notesHost=document.createElement('div');
      notesHost.className='project-book';
      notesHost.hidden=true;
      challengeHost.insertAdjacentElement('afterend',notesHost);

      var dlg = document.querySelector('.game-column > .dialogue');
      var rsw = document.querySelector('.game-column > .room-switch');
      if (dlg) notebook.appendChild(dlg);
      if (rsw) notebook.appendChild(rsw);

      boardTabs.addEventListener('click', function (e) {
        var b = e.target.closest('[data-tab]');
        if (!b) return;
        A?.click();
        setBoardTab(b.dataset.tab);
        notebook.scrollTop=0;
      });
    }
  }

  function continueCampaign() {
    var status = PG.campaignStatus();
    var target = status.next?.id || 'library';
    if (window.IndoorPreview.state.map || window.IndoorPreview.currentRoom.id !== target) {
      window.IndoorPreview.enter(target);
    }
    openBoard('challenge');
  }

  function setBoardTab(tab) {
    boardMode = tab;
    if (notebook) notebook.dataset.boardMode = tab;
    if (!isWork || !challengeHost || !workbenchEl) return;
    var isOverview = document.body.dataset.overview === 'true';
    if(isOverview && tab==='challenge'){continueCampaign();return;}
    if (boardTabs) {
      boardTabs.querySelector('[data-tab=workbench]').textContent=isOverview?'街区地图':'工位草稿';
      boardTabs.style.display='flex';
      notebook.dataset.overview = String(isOverview);
      boardTabs.querySelectorAll('button').forEach(function (b) {
        b.classList.toggle('is-active', b.dataset.tab === tab);
        b.setAttribute('aria-pressed',b.dataset.tab===tab);
      });
    }
    notesHost.hidden=tab!=='notes';
    if(tab==='notes') {
      challengeHost.hidden=true;
      workbenchEl.hidden=true;
      window.ProjectNotes.render(notesHost);
    } else if (isOverview) {
      challengeHost.hidden = true;
      workbenchEl.hidden = false;
    } else if (tab === 'challenge') {
      challengeHost.hidden = false;
      workbenchEl.hidden = true;
      var rm = window.IndoorPreview?.currentRoom;
      var st = window.IndoorPreview?.currentStation;
      var hero = window.IndoorPreview?.state?.hero;
      if (PG && rm && challengeHost.dataset.room !== rm.id) {
        challengeHost.dataset.room = rm.id;
        PG.mount(challengeHost, rm, st, { heroX: hero?.x, heroY: hero?.y });
      }
    } else {
      challengeHost.hidden = true;
      workbenchEl.hidden = false;
    }
  }

  var focusBeforeBoard;
  function openBoard(preferredTab) {
    window.CozyActing?.closeConversation?.();
    if (!htmlRoot.classList.contains('board-open')) focusBeforeBoard = document.activeElement;
    htmlRoot.classList.remove('tools-open');
    document.querySelector('#cozy-tools-btn')?.setAttribute('aria-expanded','false');
    window.CozyActing?.closeActionWheel?.();
    A?.click();
    if (isWork) {
      setBoardTab(preferredTab || (document.body.dataset.overview === 'true' ? 'workbench' : 'challenge'));
    }
    closeBrief();
    htmlRoot.classList.add('board-open');
    notebook.setAttribute('role','dialog');
    notebook.setAttribute('aria-modal','true');
    notebook.removeAttribute('inert');
    notebook.scrollTop=0;
    const content=notebook.querySelector('.life-panel,.cozy-challenge-host:not([hidden]),.project-book:not([hidden]),#workbench:not([hidden])');
    if(content)content.scrollTop=0;
    closeBoardBtn.focus({preventScroll:true});
  }

  function closeBoardIfOpen(){
    if(htmlRoot.classList.contains('board-open'))closeBoard();
  }
  function closeBoard() {
    A?.click();
    htmlRoot.classList.remove('board-open');
    notebook?.setAttribute('inert','');
    if (focusBeforeBoard?.isConnected) focusBeforeBoard.focus({preventScroll:true});
  }

  boardBackdrop.onclick = closeBoard;
  window.addEventListener('cozy:close-board',closeBoard);
  document.querySelector('#cozy-open-board-btn')?.addEventListener('click', function () { openBoard('workbench'); });
  document.querySelector('#cozy-play-slot')?.addEventListener('click', function () {
    if (isWork && document.body.dataset.overview === 'true') {
      if (PG) continueCampaign();
      else openBoard('workbench');
    } else {
      openBoard('challenge');
    }
  });

  // Close Town fast-travel board automatically when clicking a building inside it!
  notebook?.addEventListener('click', function (e) {
    if (e.target.closest('.map-room')) {
      closeBoard();
    }
  });

  window.addEventListener('cozy:open-caseboard', function (e) {
    if(e.detail?.reset && challengeHost)delete challengeHost.dataset.room;
    openBoard(e.detail?.mode || 'challenge');
  });
  window.addEventListener('cozy:open-lifepanel', function () {
    openBoard();
  });

  // 5. Quest & Stamp Passport Modal
  var questModal = document.createElement('dialog');
  questModal.id = 'cozy-quest-dialog';
  questModal.className = 'cozy-quest-modal';
  questModal.setAttribute('aria-label', '售前人生巡礼手札与委托赏金');
  questModal.innerHTML =
    '<header style="display:flex;align-items:center;justify-content:space-between;gap:12px">' +
      '<div style="display:flex;align-items:center;gap:10px">' + S.svg('quest', 30) + '<h2>巡礼手札 · 售前委托</h2></div>' +
      '<button type="button" class="cozy-board-close" data-quest-close aria-label="关闭委托手札">×</button>' +
    '</header>' +
    '<div class="cozy-quest-body" id="cozy-quest-body"></div>';
  document.body.appendChild(questModal);

  questModal.querySelector('[data-quest-close]').onclick = function () { A?.click(); questModal.close(); };
  questModal.addEventListener('click', function (e) { if (e.target === questModal) questModal.close(); });

  function renderQuestModal() {
    if (!Q) return;
    var sum = Q.summary();
    var r = sum.rank;
    var body = questModal.querySelector('#cozy-quest-body');
    var cardsHtml = sum.quests.map(function (q) {
      var cls = 'cozy-quest-card' + (q.claimable ? ' is-claimable' : '') + (q.claimed ? ' is-claimed' : '');
      var btnHtml = q.claimed
        ? '<span class="cozy-quest-btn" style="opacity:.6">已盖章 ★</span>'
        : q.claimable
          ? '<button type="button" class="cozy-quest-btn claim" data-claim-quest="' + q.id + '">盖章领赏 +' + q.coins + '✦</button>'
          : (q.go ? '<button type="button" class="cozy-quest-btn" data-go-quest="' + q.id + '">' + q.go.label + ' →</button>' : '');
      return (
        '<article class="' + cls + '">' +
          '<div class="cozy-quest-top">' +
            S.svg(q.icon, 32) +
            '<div><b>' + q.title + ' <span style="color:var(--muted-ink)">(' + q.current + '/' + q.target + ')</span></b><small style="display:block;color:var(--muted-ink);font-size:11.5px;margin-top:2px">' + q.desc + '</small></div>' +
          '</div>' +
          '<div class="cozy-quest-foot">' +
            '<span class="cozy-quest-reward">✦ +' + q.coins + ' 星币' + (q.mood ? ' · ♥+' + q.mood : '') + '</span>' +
            btnHtml +
          '</div>' +
        '</article>'
      );
    }).join('');

    body.innerHTML =
      '<div class="cozy-rank-banner">' +
        '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
          '<span class="cozy-rank-badge">Lv.' + r.level + '</span>' +
          '<strong style="font-size:17px">' + r.title + '</strong>' +
          '<span style="font-size:12px;color:var(--muted-ink);margin-left:auto">工位集章 ' + sum.stampCount + ' / 34 · 实战通关 ' + sum.draftCount + ' 次</span>' +
        '</div>' +
        '<div class="cozy-xp-track"><div class="cozy-xp-fill" style="width:' + r.pct + '%"></div></div>' +
      '</div>' +
      '<div class="cozy-quest-grid">' + cardsHtml + '</div>';
  }

  questModal.addEventListener('click', function (e) {
    var claimBtn = e.target.closest('[data-claim-quest]');
    if (claimBtn) {
      var res = Q.claim(claimBtn.dataset.claimQuest, getLifeStore());
      if (res.ok) {
        A?.coin();
        var heroPos = isWork ? window.IndoorPreview?.state?.hero : window.LifePreview?.state?.hero;
        Cam?.flyCoins(10, heroPos?.x, heroPos?.y);
        Cam?.confettiBurst();
        window.LifePreview?.refreshHud?.();
        syncEconomyHud();
        renderQuestModal();
      }else {
        const msg=document.createElement('p');
        msg.setAttribute('role','alert');
        msg.textContent=res.error==='already_claimed'?'已在其他页面领取。':'本次未入账，请检查浏览器存储后重试。';
        renderQuestModal();
        questModal.querySelector('.cozy-quest-body').prepend(msg);
      }
      return;
    }
    var goBtn = e.target.closest('[data-go-quest]');
    if (goBtn) {
      var q = Q.summary().quests.find(function (x) { return x.id === goBtn.dataset.goQuest; });
      if (!q || !q.go) return;
      A?.click();
      questModal.close();
      if (q.go.page === 'work') {
        if (isWork) {
          closeBoardIfOpen();
          const [id,station]=q.go.hash.slice(1).split('/');
          if(id==='town')window.IndoorPreview.town();
          else if(!window.IndoorPreview.state.map&&window.IndoorPreview.currentRoom.id===id)
            window.IndoorPreview.choose(station);
          else window.IndoorPreview.enter(id,station);
        }
        else location.href = 'index.html' + q.go.hash;
      } else {
        if (isLife) {closeBoardIfOpen();window.LifePreview.enter(q.go.hash.slice(1))}
        else location.href = 'life.html' + q.go.hash;
      }
    }
  });

  // 6. HUD Button Actions & Sync
  function syncAudioBtn() {
    var btn = document.querySelector('#cozy-audio-btn');
    if (!btn || !A) return;
    var m = A.mode;
    btn.innerHTML = S.svg(m === 'all' ? 'soundBgm' : m === 'sfx' ? 'soundOn' : 'soundOff', 24);
    btn.title = m === 'all' ? '轻音乐+音效开启中（点击静音）' : m === 'sfx' ? '音效开启中（点击开启卡林巴轻音乐）' : '已静音（点击开启音效）';
  }

  function syncAmbienceBtn() {
    var btn = document.querySelector('#cozy-ambience-btn');
    var sub = document.querySelector('#cozy-clock-sub');
    if (!btn || !W) return;
    var a = W.ambience;
    var icon = a === 'night' ? 'moon' : a === 'sunset' ? 'sunset' : 'sun';
    var label = a === 'night' ? '星灯 · 暖夜灯火' : a === 'sunset' ? '晚霞 · 橘金黄昏' : '暖昼 · 晴空微风';
    btn.innerHTML = S.svg(icon, 24);
    if (sub) sub.textContent = label;
  }

  function syncCamBtn() {
    var lbl = document.querySelector('#cozy-cam-label');
    if (lbl && Cam) lbl.textContent = Cam.mode === 'wide' ? '全景' : Cam.mode === 'focus' ? '聚焦' : '自由';
  }

  function syncEconomyHud() {
    var store = getLifeStore();
    if (store) {
      var st = store.getState();
      var cm = document.querySelector('#' + coinStrongId);
      var em = document.querySelector('#hud-energy-mirror');
      var mm = document.querySelector('#hud-mood-mirror');
      if (cm) cm.textContent = st.coins;
      if (em) em.textContent = st.energy;
      if (mm) mm.textContent = st.mood;
    }
    if (Q) {
      var qs = Q.summary();
      var bang = document.querySelector('#cozy-quest-bang');
      if (bang) {
        bang.hidden = qs.claimableCount === 0;
        bang.textContent = qs.claimableCount > 1 ? String(qs.claimableCount) : '!';
      }
      var sb = document.querySelector('#stamp-badge');
      if (sb) sb.textContent = String(qs.stampCount);
    }
    if (campaignPill && PG) {
      var cs = PG.campaignStatus();
      const step = cs.next;
      const tasks = {intel:'核实客户线索',tender:'核对投标红线',solution:'设计试点方案',demo:'演练客户答辩',handoff:'确认交付边界',library:'整理项目复盘'};
      const title = step ? tasks[step.id] : cs.jackpotClaimed ? '查看项目复盘' : '签单领取 120 星币';
      const stages = window.RoomData.rooms.map(r=>'<i class="'+(cs.doneMap[r.id]?'done':r.id===step?.id?'next':'')+'"></i>').join('');
      campaignPill.classList.toggle('is-jackpot',cs.allDone && !cs.jackpotClaimed);
      campaignPill.innerHTML = '<img alt="" data-star-portrait src="'+(window.V17SpriteRig?.portraitUrl?.('hero')||'assets/v17/portraits/game/xingche-classic.png')+'"><span class="mission-copy">' +
        '<small>星桥科技 <em>'+cs.doneCount+' / '+cs.total+'</em></small><b>'+title+' <span>›</span></b>' +
        '<span class="mission-progress" aria-hidden="true">'+stages+'</span></span>';
      campaignPill.title = step ? '继续项目 · '+step.title : title;
      for(const hb of document.querySelectorAll('#town-hotbar [data-room]')){
        hb.classList.toggle('is-stamped',!!cs.doneMap[hb.dataset.room]);
        hb.classList.toggle('is-next',step?.id===hb.dataset.room);
      }
    }
  }

  function syncClock() {
    var elTime = document.querySelector('#cozy-clock-time');
    if (!elTime) return;
    var now = new Date();
    var h = now.getHours(), m = String(now.getMinutes()).padStart(2, '0');
    elTime.textContent = (h % 12 || 12) + ':' + m + ' ' + (h >= 12 ? 'PM' : 'AM');
  }

  document.querySelector('#cozy-audio-btn')?.addEventListener('click', function () { A?.cycleMode(); syncAudioBtn(); });
  hudBR.addEventListener('click', function () { A?.click(); W?.cycleAmbience(); syncAmbienceBtn(); });
  document.querySelector('#cozy-quest-btn')?.addEventListener('click', function () { A?.click(); renderQuestModal(); if (!questModal.open) questModal.showModal(); });
  document.querySelector('#cozy-emote-btn')?.addEventListener('click', function (e) {
    e.stopPropagation();
    A?.click();
    window.CozyActing?.openActionWheel();
  });
  document.querySelector('#cozy-cam-btn')?.addEventListener('click', function () { A?.click(); Cam?.toggleMode(); syncCamBtn(); });
  document.querySelector('#cozy-tools-btn')?.addEventListener('click', function () {
    A?.click();
    closeBrief();
    htmlRoot.classList.toggle('tools-open');
  });

  // Mouse wheel smooth camera zoom!
  window.addEventListener('wheel', function (e) {
    if (htmlRoot.classList.contains('board-open') || document.querySelector('dialog[open]')) return;
    if (!Cam || e.target.closest?.('.scene-dialogue,.cozy-action-wheel,.station-section,.cozy-town-hotbar-wrap,.street-locations,#cozy-ai-brief,.map-caption')) return;
    Cam.adjustZoom(e.deltaY < 0 ? 0.08 : -0.08);
    syncCamBtn();
  }, { passive: true });

  // 7. Click-Anywhere-on-World Floor Walking + Click Hero to Emote! + Touch Virtual Joystick!
  var touchStick = { active: false, id: -1, sx: 0, sy: 0, vx: 0, vy: 0, moved: false, running: false };
  var stickRing = document.createElement('div');
  stickRing.className = 'cozy-touch-stick';
  stickRing.hidden = true;
  stickRing.innerHTML = '<i></i>';
  document.body.appendChild(stickRing);

  if (canvasEl) {
    var pan = null;
    var didDrag = false;
    canvasEl.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || !e.isPrimary || htmlRoot.classList.contains('board-open')) return;
      didDrag = false;
      touchStick.moved = false;
      canvasEl.setPointerCapture(e.pointerId);
      if (e.pointerType !== 'touch' || e.clientX > innerWidth * 0.38 || e.clientY < innerHeight * 0.55) {
        pan = { id: e.pointerId, x: e.clientX, y: e.clientY };
        return;
      }
      touchStick.active = true;
      touchStick.id = e.pointerId;
      touchStick.sx = e.clientX;
      touchStick.sy = e.clientY;
      touchStick.vx = 0;
      touchStick.vy = 0;
      touchStick.moved = false;
      touchStick.running = false;
      stickRing.style.left = e.clientX + 'px';
      stickRing.style.top = e.clientY + 'px';
      stickRing.querySelector('i').style.transform = 'translate(0px,0px)';
    }, { passive: true });

    window.addEventListener('pointermove', function (e) {
      if (pan && pan.id === e.pointerId) {
        var dxScreen = pan.x - e.clientX, dyScreen = pan.y - e.clientY;
        if (!didDrag && Math.hypot(dxScreen, dyScreen) <= 7) return;
        didDrag = true;
        canvasEl.classList.add('is-panning');
        Cam?.panByScreenDelta(dxScreen, dyScreen);
        pan.x = e.clientX;
        pan.y = e.clientY;
        ctrlHint.classList.add('is-faded');
        return;
      }
      if (!touchStick.active || e.pointerId !== touchStick.id) return;
      var dx = e.clientX - touchStick.sx, dy = e.clientY - touchStick.sy;
      var dist = Math.hypot(dx, dy);
      if (dist > 14) {
        touchStick.moved = true;
        // A little hysteresis keeps a steady thumb from toggling the gait.
        touchStick.running = dist >= (touchStick.running ? 21 : 24);
        stickRing.hidden = false;
        var clamped = Math.min(36, dist);
        touchStick.vx = dx / dist * clamped / 36;
        touchStick.vy = dy / dist * clamped / 36;
        stickRing.querySelector('i').style.transform = 'translate(' + ((dx / dist) * clamped).toFixed(1) + 'px,' + ((dy / dist) * clamped).toFixed(1) + 'px)';
      } else if (touchStick.moved) {
        // Stay in the same drag so the release cannot become a floor click.
        touchStick.vx = touchStick.vy = 0;
        touchStick.running = false;
        stickRing.querySelector('i').style.transform = 'translate(0px,0px)';
      }
    }, { passive: true });

    var endTouch = function (e) {
      if (pan && (!e || e.type === 'blur' || e.pointerId === pan.id)) {
        pan = null;
        canvasEl.classList.remove('is-panning');
      }
      if (!touchStick.active || (e && e.type !== 'blur' && e.pointerId !== touchStick.id)) return;
      touchStick.active = false;
      touchStick.vx = 0;
      touchStick.vy = 0;
      stickRing.hidden = true;
    };
    window.addEventListener('pointerup', endTouch, { passive: true });
    window.addEventListener('pointercancel', endTouch, { passive: true });
    canvasEl.addEventListener('lostpointercapture', endTouch, { passive: true });
    window.addEventListener('blur', endTouch);

    canvasEl.addEventListener('click', function (e) {
      if (htmlRoot.classList.contains('board-open') || touchStick.moved || didDrag) {
        didDrag = false;
        touchStick.moved = false;
        return;
      }
      ctrlHint.classList.add('is-faded');
      var pt = Cam ? Cam.screenToWorld(e.clientX, e.clientY) : null;
      if (!pt) {
        var rect = canvasEl.getBoundingClientRect();
        pt = { x: ((e.clientX - rect.left) / rect.width) * 1536, y: ((e.clientY - rect.top) / rect.height) * 1024 };
      }
      // 1. Clicking directly on the Hero opens the 6-Action & Expression Radial Wheel!
      var heroActor = isWork
        ? (document.body.dataset.overview === 'true' ? W?.townHero : window.IndoorPreview?.state?.hero)
        : window.LifePreview?.state?.hero;
      var isHomeScene = isLife && window.LifePreview?.state?.scene === 'home';
      var heroMidOffset = isHomeScene ? 128 : 86;
      var heroHitR = isHomeScene ? 86 : 66;
      if (heroActor && Math.hypot(pt.x - heroActor.x, pt.y - (heroActor.y - heroMidOffset)) < heroHitR) {
        if (window.CozyActing) window.CozyActing.openActionWheel(e.clientX, e.clientY);
        else W?.triggerHeroEmote(heroActor.x, heroActor.y);
        return;
      }
      // 2. Clicking on any Neighbor NPC or Cozy Home Sofa triggers interactive greeting & chat!
      if (window.CozyActing && window.CozyActing.handleWorldClick(pt.x, pt.y)) {
        return;
      }
      if (isWork && window.IndoorPreview?.walkTo) window.IndoorPreview.walkTo(pt.x, pt.y);
      else if (isLife && window.LifePreview?.walkTo) window.LifePreview.walkTo(pt.x, pt.y);
    });
  }

  // 8. Real-Time 60fps Continuous WASD / Arrow Controller + [E] Interact + 1-9 Hotbar!
  var heldKeys = new Set();
  var slowWalk = false;
  var MOVE_CODES = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

  function isTypingTarget(t) {
    return t && (t.matches?.('input, textarea, select, [contenteditable="true"]') || t.isContentEditable);
  }

  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || document.querySelector('dialog[open]')) return;
    if (e.key === 'Tab' && htmlRoot.classList.contains('board-open')) {
      const controls=Array.from(notebook.querySelectorAll('a[href],button:not(:disabled),input:not(:disabled),textarea,select,summary'))
        .filter(n=>n.getClientRects().length && !n.closest('[hidden]'));
      const first=controls[0],last=controls.at(-1);
      if (first && (e.shiftKey && document.activeElement===first || !e.shiftKey && document.activeElement===last)) {
        e.preventDefault(); (e.shiftKey?last:first).focus();
      }
      return;
    }
    if (e.key === 'Escape' && !brief.hidden) {
      closeBrief();
      return;
    }
    if (e.key === 'Escape') {
      if (document.querySelector('.cozy-action-wheel:not([hidden])')) {
        window.CozyActing?.closeActionWheel?.();return;
      }
      if (htmlRoot.classList.contains('tools-open')) {
        document.querySelector('#cozy-tools-btn').click();return;
      }
      if (htmlRoot.classList.contains('board-open')) {
        e.preventDefault();
        closeBoard();
        return;
      }
      const runtime = isWork ? window.IndoorPreview : window.LifePreview;
      if (runtime?.cancelWalk?.()) e.preventDefault();
    }
    if (e.altKey || e.ctrlKey || e.metaKey || isTypingTarget(e.target)) return;
    if (htmlRoot.classList.contains('board-open') || document.querySelector('dialog[open]')) return;

    if (['KeyC', 'Space', 'KeyQ'].includes(e.code)) {
      if (e.defaultPrevented || document.querySelector('.scene-dialogue:not([hidden]):not(.is-collapsed)')) return;
      if (e.code === 'Space' && e.target.closest?.('button, a, summary')) return;
      e.preventDefault();
      if (!e.repeat) {
        if (e.code === 'KeyQ') activateCopilot();
        else recenterCamera();
      }
      return;
    }
    if (e.key==='Shift') slowWalk=true;
    if (MOVE_CODES.has(e.code)) {
      slowWalk=e.shiftKey;
      e.preventDefault();
      heldKeys.add(e.code);
      return;
    }

    if (e.repeat) return;
    if (e.code === 'KeyF') {
      e.preventDefault();
      if (window.CozyActing) window.CozyActing.quickGreet();
      else {
        var ha = isWork ? (document.body.dataset.overview === 'true' ? W?.townHero : window.IndoorPreview?.state?.hero) : window.LifePreview?.state?.hero;
        if (ha) W?.triggerHeroEmote(ha.x, ha.y);
      }
      return;
    }

    if (e.code === 'KeyG') {
      e.preventDefault();
      window.CozyActing?.openActionWheel();
      return;
    }

    if (e.code === 'KeyE') {
      e.preventDefault();
      if (isWork) window.IndoorPreview?.interactNearest?.();
      else window.LifePreview?.interactNearest?.();
      return;
    }

    if (e.code === 'KeyV') {
      e.preventDefault();
      Cam?.toggleMode();
      syncCamBtn();
      return;
    }

    if (/^[1-9]$/.test(e.key)) {
      var idx = Number(e.key) - 1;
      var bar = isWork
        ? (document.body.dataset.overview === 'true' ? document.querySelector('#town-hotbar') : document.querySelector('#station-list'))
        : document.querySelector('#street-directory');
      var btns = bar ? bar.querySelectorAll('button') : [];
      if (btns[idx]) {
        e.preventDefault();
        btns[idx].click();
      }
    }
  });

  document.addEventListener('keyup', function (e) { heldKeys.delete(e.code); if(e.key==='Shift')slowWalk=false; });
  window.addEventListener('blur', function () { heldKeys.clear();slowWalk=false; });

  var lastMovePush = 0;
  var wasDrivingMove = false;
  function driveContinuousMovement(now) {
    var hideRecenter = !Cam?.isPanned;
    if (recenterBtn.hidden !== hideRecenter) recenterBtn.hidden = hideRecenter;
    const steering = touchStick.active && (touchStick.vx !== 0 || touchStick.vy !== 0);
    var hasInput = heldKeys.size > 0 || steering;
    var blocked = htmlRoot.classList.contains('board-open') || !!document.querySelector('dialog[open]');
    if (hasInput && !blocked) {
      ctrlHint.classList.add('is-faded');
      if (now - lastMovePush > 45) {
        var vx = steering ? touchStick.vx : 0;
        var vy = steering ? touchStick.vy : 0;
        if (heldKeys.has('KeyA') || heldKeys.has('ArrowLeft')) vx -= 1;
        if (heldKeys.has('KeyD') || heldKeys.has('ArrowRight')) vx += 1;
        if (heldKeys.has('KeyW') || heldKeys.has('ArrowUp')) vy -= 1;
        if (heldKeys.has('KeyS') || heldKeys.has('ArrowDown')) vy += 1;
        if (!vx && !vy && wasDrivingMove) {
          wasDrivingMove=false;
          (isWork?window.IndoorPreview:window.LifePreview)?.stopStepMove?.();
        }
        if (vx || vy) {
          var len = Math.hypot(vx, vy);
          vx /= len;
          vy /= len;
          lastMovePush = now;
          wasDrivingMove = true;
          const gait = slowWalk || (steering && !touchStick.running) ? 'walk' : 'run';
          if (isWork) window.IndoorPreview?.stepMove?.(vx, vy, gait);
          else window.LifePreview?.stepMove?.(vx, vy, gait);
        }
      }
    } else if (wasDrivingMove) {
      wasDrivingMove = false;
      if (isWork) window.IndoorPreview?.stopStepMove?.();
      else window.LifePreview?.stopStepMove?.();
    }
    requestAnimationFrame(driveContinuousMovement);
  }
  requestAnimationFrame(driveContinuousMovement);

  // Sync listeners
  var lifeCoinNode = document.querySelector('#coin-count');
  if (lifeCoinNode && typeof MutationObserver !== 'undefined') {
    new MutationObserver(syncEconomyHud).observe(lifeCoinNode, { childList: true, characterData: true, subtree: true });
  }
  window.addEventListener('cozy:economy-updated', function () {
    window.LifePreview?.refreshHud?.();
    syncEconomyHud();
  });
  Q?.subscribe(syncEconomyHud);
  W?.onAmbience(syncAmbienceBtn);
  window.addEventListener('hashchange', function () {
    syncEconomyHud();
    var homeSlot = document.querySelector('[data-cozy-home]');
    if (homeSlot) homeSlot.classList.toggle('is-active', isLife && location.hash === '#home');
  });
  window.addEventListener('storage', function (e) {
    syncEconomyHud();
    if (challengeHost && (!e.key || e.key.startsWith('xingxun-presales-'))) {
      delete challengeHost.dataset.room;
    }
  });

  upgradeSatchel();
  syncAudioBtn();
  syncAmbienceBtn();
  syncCamBtn();
  syncEconomyHud();
  syncClock();
  setInterval(syncClock, 15000);
})();
