(function () {
  'use strict';
  const $ = (s) => document.querySelector(s),
    canvas = $('#life-scene'),
    ctx = canvas.getContext('2d'),
    stage = $('#life-stage'),
    panel = $('#life-panel'),
    A = {},
    C = window.LifeCatalog,
    Items = window.LifeItems,
    icon = (id, s = 64) => window.LifeIcons.sticker(id, s),
    L = window.LifeLayouts;
  let store = window.LifeStore.create(),
    state = store.getState(),
    layout = L.street,
    hero = { x: 805, y: 860, dir: 'NW', walking: false },
    selected = null,
    visit = null,
    route = [],
    stepVec = { x: 0, y: 0 },
    keyDriving = false,
    mover = window.Locomotion.create({ height: L.street.heroHeight || 150, x: 805, y: 860, pace: 2.15 }),
    patrol = window.LifePatrol.create(L.street),
    clock = 0,
    last = 0,
    lastHudSync = 0,
    lastNearPin = null,
    ready = false,
    paused = false,
    labels = true,
    atPoint = false,
    fx = null,
    pendingGacha = null,
    lastGacha = null,
    shopFilter = '全部',
    storageTab = 'bag',
    bagTab = 'bag',
    game = null,
    gameId = null,
    gamePendingResult = null,
    toastTimer = null;
  const rarityName = { common: '普通', rare: '稀有', epic: '典藏', badge: '成就徽章' },
    sum = (inv) => Object.values(inv).reduce((a, b) => a + b, 0),
    esc = (v) =>
      String(v).replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
      ),
    action = (name, id = '', extra = '') => `data-act="${name}" data-id="${id}" ${extra}`,
    disabled = (cost=0) => (!atPoint || paused || pendingGacha || state.coins<cost ? ' disabled' : ''),
    foodEffect = (i) => `精神 +${i.energy} · 心情 ${i.mood >= 0 ? '+' : ''}${i.mood}`;
  const dialogue = window.SceneDialogue.create($('.world-frame') || stage, {
    onAction(id) {
      if (id === 'close') dialogue.close();
      else if (id === 'bag') openBag('bag');
      else if (id === 'interact') {
        dialogue.close();
        window.dispatchEvent(new CustomEvent('cozy:open-lifepanel'));
      }
    },
  });
  if (window.CozyCamera && $('#scene-toast') && $('.world-frame')) $('.world-frame').appendChild($('#scene-toast'));
  function toast(msg) {
    const dialog=document.querySelector('.life-modal[open]');
    const inBook=document.documentElement.classList.contains('board-open');
    const parent=dialog || (inBook?document.querySelector('.life-notebook'):document.body);
    parent.append($('#life-toast'));
    $('#life-toast').textContent = msg;
    $('#life-toast').classList.add('show');
    clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>{
      $('#life-toast').classList.remove('show');
      document.body.append($('#life-toast'));
    },3000);
  }

  function failure(r) {
    const messages = {
      save_failed: '暂时无法保存，本次操作没有生效。请检查浏览器存储空间。',
      insufficient_coins: '星币不够啦，先去街机赚一点吧。',
      insufficient_items: '这件物品已经用完或移走了。',
      storage_read_failed: '暂时无法读取存档，操作未生效。请检查浏览器存储。',
      invalid_save: '存档无法自动恢复，原始记录仍然保留，请先检查浏览器存储。',
      game_active: '当前还有一局游戏，请先完成或退出。',
      invalid_game_session: '这一局已经结算过了。',
    };
    toast(messages[r.error] || '操作没有完成，请重新选择。');
    return false;
  }
  function hud() {
    state = store.getState();
    $('#coin-count').textContent = state.coins;
    $('#bag-count').textContent = sum(state.inventory.bag);
    $('#energy-count').textContent = state.energy;
    $('#mood-count').textContent = state.mood;
    $('#energy-bar').style.width = state.energy + '%';
    $('#mood-bar').style.width = state.mood + '%';
    canvas.dataset.inventory = JSON.stringify(state.inventory);
    canvas.dataset.wallet = JSON.stringify({
      coins: state.coins,
      energy: state.energy,
      mood: state.mood,
      discovered: state.discovered,
      best: state.best,
    });
  }
  store.subscribe(hud);
  function effect(type, extra = {}) {
    fx = { type, age: 0, ...(extra.item?{displayAge:0}:{}), ...extra };
  }
  function vitals() {
    return `<div class="life-balance"><span>星币 <b>${state.coins}</b></span><span>精神 <b>${state.energy}</b></span><span>心情 <b>${state.mood}</b></span></div>`;
  }
  function panelHeader(title, description) {
    return `<div class="panel-head"><div><h2>${title}</h2><p>${description}</p></div>${vitals()}</div>`;
  }
  function arrival() {
    return atPoint
      ? (paused?'<div class="walk-notice">游戏已暂停。<button data-act="resume">继续</button></div>':'')
      : '<div class="walk-notice"><i></i>主角正在前往，到了就可以开始。</div>';
  }
  function welcome() {
    const encountered = state.discovered.length;
    panel.innerHTML = `<div class="street-ledger">
   <header class="ledger-title"><h2>收藏图鉴</h2><span class="ledger-total">${encountered} / 10</span></header>
   <button type="button" class="collection-print" ${action('album')} aria-label="翻开收藏图鉴">
     <span class="print-art" aria-hidden="true">${icon('mooncat', 70)}${icon('starbot', 110)}${icon('cloudtrain', 70)}</span>
     <span class="print-caption"><b>星讯迷你物语</b><span>查看图鉴 ↗</span></span>
   </button>
   <div class="ledger-lines"><div><span>随身物品</span><b>${sum(state.inventory.bag)} 件</b></div><div><span>家中陈列</span><b>${sum(state.inventory.cabinet)} 件</b></div><div><span>冰箱存货</span><b>${sum(state.inventory.fridge)} 份</b></div></div>
   <button class="book-link" ${action('go', 'gacha')}><span>前往星愿扭蛋亭</span><span class="link-arrow">→</span></button>
 </div>`;
  }
  function renderPanel() {
    if (!selected) {
      if (layout.id === 'home') {
        homePanel();
      } else {
        welcome();
      }
      return;
    }
    const p = selected;
    let html = panelHeader(p.title, p.tag);
    let body = arrival();
    if (p.id === 'shop') {
      body += `<div class="filter-strip">${['全部', '饮料', '吃点好的'].map((x) => `<button class="${shopFilter === x ? 'active' : ''}" ${action('filter', x)}>${x}</button>`).join('')}</div><div class="product-grid">`;
      for (const i of C.filter(
        (i) =>
          i.kind === 'food' &&
          (shopFilter === '全部' || (shopFilter === '饮料' ? i.category === '饮料' : i.category !== '饮料'))
      ))
        body += `<article class="product-card">
          <div class="item-art">${icon(i.id,82)}</div>
          <span class="on-hand">背包 ×${state.inventory.bag[i.id]||0}</span>
          <b>${i.name}</b><small>${foodEffect(i)}</small>
          <button ${action('buy',i.id)} aria-label="购买${i.name} ${i.price}星币"${disabled(i.price)}>
            <span>✦ ${i.price}</span><b>${state.coins<i.price?'星币不足':'买一份 ＋'}</b>
          </button></article>`;
      body += `</div><div class="shopping-foot"><button ${action('bag')}>打开背包 · ${sum(state.inventory.bag)} 件</button>
        <button ${action('go','fridge')}>回家整理冰箱 →</button></div>`;
    } else if (p.id === 'gacha') {
      const i = lastGacha && Items[lastGacha.item];
      body += `<div class="gacha-hero">${i && !pendingGacha ? icon(i.id, 150) : `<div class="capsule ${pendingGacha ? 'rolling' : ''}"></div>`}</div><h3 class="gacha-name">${pendingGacha ? '咔哒，惊喜正在出舱…' : i ? i.name : '今天，会遇到哪一款？'}</h3><div class="gacha-rarity">${i && !pendingGacha ? rarityName[i.rarity] + ' · 已收藏 '+((state.inventory.bag[i.id]||0)+(state.inventory.cabinet[i.id]||0))+' 件' : '星讯迷你物语 · 共 8 款'}</div><button class="gold wide" ${action('gacha')} ${disabled(20)}>${pendingGacha ? '正在转动…' : state.coins<20?'还差 '+(20-state.coins)+' 星币':'转一颗 · 20 星币'}</button>${i && !pendingGacha?`<div class="shopping-foot"><button ${action('album')}>查看图鉴</button><button ${action('go','cabinet')}>回家陈列 →</button></div>`:''}<div class="odds"><span>普通<b>60%</b></span><span>稀有<b>30%</b></span><span>典藏<b>10%</b></span></div><p class="small-note">每次必得1件，重复款保留数量。同档各款等概率；仅消耗演示星币。</p><details><summary style="font-size:12px;cursor:pointer;margin:15px 0 9px">看看扭蛋池里的小伙伴</summary>${C.filter(
        (i) => i.kind === 'collectible' && i.rarity !== 'badge'
      )
        .map(
          (i) =>
            `<div class="catalog-row">${icon(i.id, 42)}<div><b>${i.name}</b><small>${i.description}</small></div><span>${rarityName[i.rarity]}</span></div>`
        )
        .join('')}</details>`;
    } else if (['mole', 'blocks'].includes(p.id)) {
      const mole = p.id === 'mole';
      body += `<div class="game-poster"><span class="kicker">INSERT COIN / 挑战一下</span><h3>${mole ? '敲掉小烦恼！' : '把生活摆整齐。'}</h3>${mole ? '<div class="poster-mole"><i>•ᴗ•</i><i>•ᴗ•</i><i>•ᴗ•</i></div>' : '<div class="poster-blocks">' + Array.from({ length: 18 }, () => '<i></i>').join('') + '</div>'}<p>${mole ? '20 秒 · 点击冒出头的地鼠' : '60 秒 · 旋转、落下、消行'}</p></div><div class="reward-rule"><div><b>${mole ? '8 + 命中×2' : '8 + 消行×8'}</b>完成奖励 · 上限 ${mole ? 48 : 56} 星币</div><div><b>${mole ? '击中 10 只' : '消除 2 行'}</b>解锁专属收藏徽章</div></div><button class="gold wide" ${action('play', p.id)} ${disabled(3)}>${state.coins<3?'还差 '+(3-state.coins)+' 星币':'投币开玩 · 3 星币'}</button><p class="small-note">${mole ? '鼠标 / 触屏点击地鼠；也可用数字 1–9。' : '方向键移动、旋转；空格落到底，也支持屏幕按钮。'}<br>暂停不计时；提前退出或刷新不发奖励，已投星币不退。</p><div class="panel-mini"><span>个人最高分</span><b>${state.best[p.id]}</b></div>`;
    } else if (['cabinet', 'fridge'].includes(p.id)) {
      const place = p.id,
        food = place === 'fridge',
        destination = food ? '冰箱' : '货柜',
        kind = food ? 'food' : 'collectible',
        inv = state.inventory;
      body += `<div class="storage-summary"><span>${food ? '冷藏补给' : '家中陈列'} ${sum(inv[place])} 件</span><span>背包可放 ${C.filter((i) => i.kind === kind).reduce((n, i) => n + (inv.bag[i.id] || 0), 0)} 件</span></div><div class="stock-tabs"><button class="${storageTab === 'bag' ? 'active' : ''}" ${action('stocktab', 'bag')}>从背包放入</button><button class="${storageTab === 'stored' ? 'active' : ''}" ${action('stocktab', 'stored')}>${destination}里的物品</button></div>`;
      const from = storageTab === 'bag' ? 'bag' : place,
        entries = C.filter((i) => i.kind === kind && inv[from][i.id]);
      if (!entries.length)
        body += `<div class="stock-empty">${icon(food ? 'soda' : 'starbot', 66)}${from === 'bag' ? '背包里还没有可放的' + (food ? '食物' : '藏品') + '。' : '这里还是空的。'}<br>${food ? '去便利店选几份喜欢的。' : '扭蛋和街机徽章，都能在这里安家。'}<button ${action('go',food?'shop':'gacha')}>${food?'去便利店':'去扭蛋亭'} →</button></div>`;
      for (const i of entries)
        body += `<div class="stock-row">${icon(i.id, 56)}<div class="stock-info"><b>${i.name} ×${inv[from][i.id]}</b><small>${food ? foodEffect(i) : rarityName[i.rarity]}</small></div><div class="stock-actions"><button ${action('move', i.id, `data-from="${from}" data-to="${from === 'bag' ? place : 'bag'}"`)} ${disabled()}>${from === 'bag' ? '放入' + destination : '取回背包'}</button>${food && from !== 'bag' ? `<button ${action('use', i.id, 'data-from="fridge"')}${disabled()}>用一份</button>` : ''}</div></div>`;
      body +=
        '<p class="small-note">每次移动1件，背包与家中数量同步。重复款会叠放并显示数量。</p>';
    } else if (p.id === 'album') {
      body += `<div class="storage-summary"><span>已遇见的藏品</span><b>${state.discovered.length} / 10</b></div><p>扭蛋8款，街机徽章2款。曾经获得的藏品都会记在这里。</p><button class="primary wide" ${action('album')}>翻开收藏图鉴</button><button class="wide" ${action('go','cabinet')}>去收藏柜摆放 →</button>`;
    } else if (p.id === 'park') {
      body += `<section class="park-stop"><div>${icon('soda',84)}${icon('riceball',84)}</div>
        <h3>沿着树荫，慢慢呼吸</h3>
        <p>在街角做一轮放松练习，或者带一份喜欢的点心。</p>
        <button class="primary wide" ${action('breathe')}${disabled()}>放松片刻 · 精神 +4　心情 +6</button>
        <button class="wide" ${action('bag')}>打开背包</button>
        <button class="wide" ${action('go','shop')}>去便利店买点心 →</button></section>`;
    } else body += '<p>正在推开门…</p>';
    const minimum={shop:6,gacha:20,mole:3,blocks:3}[p.id];
    if(minimum && state.coins<minimum)body+='<p class="earn-more">星币不够了。<a href="index.html#town">回工作街闯关赚星币 →</a></p>';
    if(!['home','street'].includes(p.id))body+='<div class="life-return"><button data-act="browse">继续逛逛</button></div>';
    const focused=panel.contains(document.activeElement)&&document.activeElement.closest('button');
    const scroll=panel.scrollTop;
    panel.innerHTML = html + `<div class="panel-body">${body}</div>`;
    if(focused){
      const {act,id}=focused.dataset;
      const replacement=Array.from(panel.querySelectorAll('[data-act]')).find(b=>b.dataset.act===act&&b.dataset.id===id);
      replacement?.focus({preventScroll:true});
    }
    panel.scrollTop=scroll;
  }
  function renderPins() {
    lastNearPin = null;
    const hs = $('#life-hotspots'),
      ds = $('#street-directory');
    hs.replaceChildren();
    ds.replaceChildren();
    layout.points.forEach((p, i) => {
      const number = String(i + 1).padStart(2, '0');
      const svgPin = window.CozySprites ? window.CozySprites.svg(p.id, 24, 'cozy-pin-svg') : '';
      const svgSlot = window.CozySprites ? window.CozySprites.svg(p.id, 26) : '';
      const b = document.createElement('button');
      b.className = 'life-pin';
      b.style.setProperty('--point', p.color);
      b.style.left = (p.pin[0] / 1536) * 100 + '%';
      b.style.top = (p.pin[1] / 1024) * 100 + '%';
      b.dataset.poi = p.id;
      b.setAttribute('aria-label', '前往' + p.title);
      b.innerHTML = `${svgPin}<span class="pin-icon">${number}</span><span>${p.short}</span>`;
      b.onclick = () => choose(p.id);
      hs.append(b);
      const d = document.createElement('button');
      d.style.setProperty('--point', p.color);
      d.dataset.poi = p.id;
      d.innerHTML = `<span>${i + 1}</span>${svgSlot}<b class="slot-label">${p.short}</b>`;
      d.title = p.title;
      d.onclick = () => choose(p.id);
      ds.append(d);
    });
    if (layout.id === 'street' && window.CozySprites) {
      const portal = document.createElement('button');
      portal.className = 'life-pin is-portal';
      portal.style.setProperty('--point', '#00e5ff');
      portal.style.left = (585 / 1536) * 100 + '%';
      portal.style.top = (912 / 1024) * 100 + '%';
      portal.innerHTML = `${window.CozySprites.svg('mapWork', 24, 'cozy-pin-svg')}<span class="pin-icon">🗺</span><span>回工作街区</span>`;
      portal.onclick = () => {
        window.CozyAudio?.click();
        window.CozyCamera?.playTransition('前往工作街区');
        setTimeout(() => {
          location.href = 'index.html#town';
        }, 220);
      };
      hs.append(portal);
    }
    if (layout.id === 'home' && window.CozyActing && window.CozySprites) {
      const sofaPin = document.createElement('button');
      sofaPin.className = 'life-pin';
      sofaPin.style.setProperty('--point', '#f59e0b');
      sofaPin.style.left = (188 / 1536) * 100 + '%';
      sofaPin.style.top = (602 / 1024) * 100 + '%';
      sofaPin.dataset.cozySpot = '356,732';
      sofaPin.innerHTML = `${window.CozySprites.svg('cottage', 24, 'cozy-pin-svg')}<span class="pin-icon">🛋</span><span>沙发小憩</span>`;
      sofaPin.onclick = () => {
        window.CozyActing.performSofaRest();
      };
      hs.append(sofaPin);
      for(const [text,spot,color,iconKey,visit] of [
        ['沙发小憩','356,732','#f59e0b','cottage',()=>window.CozyActing.performSofaRest()],
        ['找妈妈','885,548','#f18c8e','mood',()=>window.CozyActing.handleWorldClick(885,500)]
      ]){
        const item=document.createElement('button');
        item.style.setProperty('--point',color);
        item.dataset.cozySpot=spot;
        item.innerHTML='<span>'+(ds.childElementCount+1)+'</span>'+window.CozySprites.svg(iconKey,27,'cozy-slot-svg')+'<b class="slot-label">'+text+'</b>';
        item.onclick=visit;
        ds.insertBefore(item,ds.querySelector('[data-poi="street"]'));
      }
      Array.from(ds.children).forEach((n,i)=>{if(n.firstElementChild?.matches('span'))n.firstElementChild.textContent=i+1;});
    }
    hs.hidden = !labels;
    ds.style.gridTemplateColumns = '';
  }
  function choose(id) {
    if (!ready || game) return;
    if (pendingGacha) {
      toast('这一颗还在转动，马上就出来。');
      return;
    }
    const p = layout.points.find((p) => p.id === id);
    if (!p) return;
    if (paused) $('#pause-button').click();
    if (atPoint && selected?.id === id && !['home', 'street'].includes(id)) {
      window.CozyAudio?.click();
      dialogue.close();
      window.dispatchEvent(new CustomEvent('cozy:open-lifepanel'));
      return;
    }
    window.CozyAudio?.click();
    if (hero.walking && selected?.id===id) return;
    window.CozyCamera?.recenter();
    clearVisit();
    panel.scrollTop=0;
    selected = p;
    fx = null;
    keyDriving = false;
    dialogue.close();
    atPoint = false;
    storageTab = 'bag';
    patrol.yieldForRoute();
    window.CozyWorld?.spawnRipple(p.spot[0], p.spot[1], p.color);
    const result = window.Navigation.route(hero, p.spot, patrol.navigation());
    route = result.points;
    if (route.length) hero = mover.move(route);
    canvas.dataset.route = JSON.stringify(result);
    $('#life-route').textContent = result.points.length
      ? (result.direct ? '空地直达' : '避开家具与花坛') +
        ' · 前往' +
        p.title +
        ' · ' +
        (hero.gait === 'run' ? '跑步' : '步行') +
        ' ' +
        mover.duration.toFixed(1) +
        '秒'
      : '这里暂时无法通行，请选择其他地点。';
    document.querySelectorAll('[data-poi]').forEach((b) => b.classList.toggle('active', b.dataset.poi === id));
    renderPanel();
    if (route.length) {
      stage.dataset.phase = 'walking';
      if (!hero.walking) arrive();
    } else hero = mover.halt();
  }
  function arrive() {
    hero.walking = false;
    route = [];
    if (!selected) {
      stage.dataset.phase = 'idle';
      const done=visit;
      visit=null;
      $('#life-route').textContent = done?.title ? '已到达 · '+done.title : '漫步停驻 · 点击店铺气泡即可互动';
      done?.onArrive?.();
      return;
    }
    atPoint = true;
    stage.dataset.phase = 'ready';
    $('#life-route').textContent = '已到达 · ' + selected.title;
    $('#world-status').textContent = selected.title + ' · 可以互动';
    if (selected.id === 'home') {
      enter('home');
      return;
    }
    if (selected.id === 'street') {
      enter('street');
      return;
    }
    window.CozyAudio?.sparkle();
    renderPanel();
    if (selected.lines.length) {
      dialogue.open({
        room: { id: layout.id, npc: selected.npc, npcName: selected.name, npcRole: selected.role },
        station: selected,
        lines: selected.lines,
        actions: [
          { id: 'interact', label: ({gacha:'转动扭蛋',shop:'选购补给',mole:'打地鼠',blocks:'星格方块',park:'放松片刻',cabinet:'整理陈列',fridge:'整理冰箱',album:'查看图鉴'})[selected.id]||'打开'+selected.short },
          { id: 'bag', label: '随身背包' },
          { id: 'close', label: '继续逛逛' },
        ],
      });
    }
  }
  function clearVisit() {
    visit=null;
    window.CozyActing?.closeConversation?.();
    if (fx?.type==='sofa') fx=null;
  }
  let sceneRequest = 0;
  async function enter(id) {
    if (game || pendingGacha) return;
    clearVisit();
    route=[]; hero=mover.halt();
    const request = ++sceneRequest,
      key = 'life_' + id;
    if (!A[key] && window.CozyLoader) await window.CozyLoader.prioritize([key]);
    if (request !== sceneRequest) return false;
    layout = window.LifeScene.paintedLayout(L[id], A[key]);
    fx = null;
    selected = null;
    atPoint = false;
    route = [];
    stepVec = { x: 0, y: 0 };
    keyDriving = false;
    dialogue.close();
    // prettier-ignore
    mover=window.Locomotion.create({height:layout.heroHeight||150,x:layout.entrance[0],y:layout.entrance[1],dir:'SW',pace:1.85});
    if (window.CozyCamera && id === 'street')
      mover = window.Locomotion.create({
        height: 186,
        x: layout.entrance[0],
        y: layout.entrance[1],
        dir: 'SE',
        pace: 2.15,
      });
    hero = mover.state;
    patrol = window.LifePatrol.create(layout);
    window.CozyLoader?.prioritize?.(['life_' + id]);
    window.CozyCamera?.snapTo(layout.entrance[0], layout.entrance[1] - 70);
    window.CozyCamera?.playTransition(id === 'home' ? '回到我的小家' : '来到星讯生活街');
    $('#world-title').textContent = id === 'home' ? '我的小家' : '星讯生活街';
    $('#world-kicker').textContent = id === 'home' ? '家中陈列与收纳' : '晴 · 商铺营业中';
    $('#life-sign').textContent = id === 'home' ? '家' : '街';
    $('#world-status').textContent = id === 'home' ? '我的小家 · 暖暖的' : '生活街 · 晴';
    $('#life-route').textContent = id === 'home' ? '点击货柜或冰箱，把今天的收获放好。' : '点击店铺编号前往';
    $('#nav-home').classList.toggle('active', id === 'home');
    $('#nav-street').classList.toggle('active', id === 'street');
    stage.dataset.scene = id;
    stage.dataset.phase = 'idle';
    location.hash = id;
    renderPins();
    panel.scrollTop=0;
    renderPanel();
    return true;
  }
  function homePanel() {
    panel.innerHTML =
      panelHeader('家中收纳与小憩', '把背包里的藏品和食物放好，也陪妈妈聊聊天。') +
      `<div class="panel-body"><div class="guide-step"><span>▤</span><div><b>星光收藏柜 · ${sum(state.inventory.cabinet)} 件</b><small>扭蛋、模型、街机徽章</small></div></div><div class="guide-step"><span>▣</span><div><b>我的冰箱 · ${sum(state.inventory.fridge)} 份</b><small>汽水、便当和小零食</small></div></div><button class="primary wide" ${action('go', 'cabinet')}>先整理收藏柜 ↗</button><button class="wide" style="margin-top:10px" ${action('go', 'fridge')}>把冰箱补满 ↗</button><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px"><button type="button" ${action('cozy-mom')}>🍲 找妈妈喝甜汤</button><button type="button" ${action('cozy-sofa')}>🛋️ 沙发小憩</button></div><p class="small-note">背包带回的物品由你自己摆放。累了随时找妈妈喝碗热汤，或在橙色沙发歇一会儿。</p></div>`;
  }
  function openBag(tab = 'bag') {
    if (game) return;
    bagTab = tab;
    renderBag();
    if (!$('#bag-dialog').open) $('#bag-dialog').showModal();
    $('#bag-content').scrollTop=0;
  }
  function renderBag() {
    const tabs = [
      ['bag', '随身背包'],
      ['fridge', '家中冰箱'],
      ['cabinet', '家中货柜'],
      ['album', '收藏图鉴'],
    ];
    $('#bag-tabs').innerHTML = tabs
      .map(
        ([id, name]) => `<button ${action('bagtab', id)} class="${bagTab === id ? 'active' : ''}">${name}</button>`
      )
      .join('');
    const album = bagTab === 'album',
      inv = state.inventory[bagTab],
      entries = album ? C.filter((i) => i.kind === 'collectible') : C.filter((i) => inv[i.id] > 0);
    let h = `${vitals()}<p class="bag-summary">${album ? '收藏进度 ' + state.discovered.length + ' / 10' : '这里共有 ' + sum(inv) + ' 件物品。' + (bagTab === 'bag' ? ' 食品可以直接使用，收藏请回家摆放。' : ' 家中物品需要到对应家具前存取。')}</p>`;
    if (!entries.length) h += `<div class="stock-empty">这里还空空的。<button ${action('go',bagTab==='cabinet'?'gacha':'shop')}>${bagTab==='cabinet'?'去扭蛋亭':'去便利店'} →</button></div>`;
    h += '<div class="bag-grid">';
    for (const i of entries) {
      const unlocked = !album || state.discovered.includes(i.id);
      h += `<article class="bag-item ${unlocked ? '' : 'locked'}">${!album ? `<span class="qty">×${inv[i.id]}</span>` : ''}${icon(i.id, 88)}<b>${unlocked ? i.name : '尚未收集'}</b><p>${album ? i.description : i.kind === 'food' ? foodEffect(i) : rarityName[i.rarity] + ' · 可在家中陈列'}</p>${!album && bagTab === 'bag' && i.kind === 'food' ? `<button ${action('use', i.id, 'data-from="bag"')}>用一份</button>` : ''}${!album && bagTab === 'bag' ? `<button ${action('home-store', i.kind === 'food' ? 'fridge' : 'cabinet')}>带回家${i.kind === 'food' ? '冷藏' : '陈列'}</button>` : ''}${!album && bagTab !== 'bag' ? `<button ${action('home-store', bagTab)}>去${bagTab === 'fridge' ? '冰箱' : '货柜'}前</button>` : ''}</article>`;
    }
    h +=
      '</div><div class="value-note">精神和心情最高为 100。食物每次消耗一份，满值时也会消耗。收藏品可带回家摆放。</div>';
    $('#bag-content').innerHTML = h;
  }
  function useItem(id, from) {
    const before = state,
      r = store.use(id, from);
    if (!r.ok) return failure(r);
    effect('use', { item: id });
    window.CozyAudio?.sparkle();
    window.CozyQuest?.recordLifeAction();
    const e = state.energy - before.energy,
      m = state.mood - before.mood;
    toast(`${Items[id].name} · 精神 +${e}　心情 ${m>=0?'+':''}${m} · 剩 ${state.inventory[from][id]||0} 份`);
    renderPanel();
    if ($('#bag-dialog').open) renderBag();
  }
  function startGame(kind) {
    if (!atPoint || game || paused) return;
    dialogue.close();
    const r = store.beginGame(kind);
    if (!r.ok) return failure(r);
    gameId = r.gameId;
    gamePendingResult = null;
    $('#arcade-dialog').showModal();
    game = window.LifeGames.mount($('#arcade-host'), {
      kind,
      onFinish(metrics) {
        const result = store.finishGame(gameId, metrics);
        if (!result.ok) {
          gamePendingResult = { id: gameId, metrics };
          $('#arcade-host').insertAdjacentHTML(
            'beforeend',
            '<div class="game-receipt">本局尚未入账，请检查存储后重试。<button data-act="retry-result">重试保存奖励</button></div>'
          );
          failure(result);
          return;
        }
        recordGameResult(result);
      },
      onClose: closeGame,
    });
    game.setPaused(paused || document.hidden);
    effect('play');
  }
  function recordGameResult(r) {
    gamePendingResult = null;
    $('#arcade-host .game-receipt')?.remove();
    $('#arcade-host').insertAdjacentHTML(
      'beforeend',
      `<div class="game-receipt" role="status">已入账 +${r.coins} 星币${r.item ? ' · ' + Items[r.item].name + ' 已放进背包' : ''}</div>`
    );
    window.CozyAudio?.coin();
    window.CozyCamera?.flyCoins(10, hero.x, hero.y - 120);
    window.CozyCamera?.confettiBurst();
    window.CozyQuest?.recordLifeAction();
    effect('reward');
    renderPanel();
  }
  function closeGame() {
    if (!game) return false;
    if (gamePendingResult) {
      toast('本局奖励尚未保存，请先点“重试保存奖励”。');
      return false;
    }
    if (store.getState().activeGame) {
      const r = store.cancelGame(gameId);
      if (!r.ok) {
        failure(r);
        return false;
      }
      toast('本局已结束，提前退出没有奖励。');
    }
    game.destroy();
    game = null;
    gameId = null;
    $('#arcade-dialog').close();
    renderPanel();
    return true;
  }
  function journal() {
    const types = {
      buy: '便利店购物',
      gacha: '转动扭蛋机',
      move: '整理收藏',
      use: '使用补给',
      game_start: '街机投币',
      game_finish: '街机结算',
      game_cancel: '提前离场',
      quest_reward: '委托盖章赏金',
      cozy_rest: '邻里关怀小憩',
    };
    $('#journal-content').innerHTML =
      (Array.isArray(state.transactions) ? state.transactions : [])
        .slice()
        .reverse()
        .filter(t=>t&&typeof t==='object')
        .map((t) => {
          const d = t.detail || {},
            item = Items[d.id],
            name=item?.name||({
              home_sofa:'沙发小憩',breath:'放松片刻','care:mom_soup':'冰糖银耳羹',
              minigame_intel:'情报站',minigame_tender:'标书工坊',minigame_solution:'方案工坊',
              minigame_demo:'演示剧场',minigame_handoff:'交付驿站',minigame_library:'复盘书屋',
              grand_contract_signed:'六站签单',mole:'打地鼠',blocks:'星格方块'
            })[d.id]||({mole:'打地鼠',blocks:'星格方块'})[d.kind]||'星讯未来街',
            amount = d.reward ? '+' + d.reward : d.cost ? '-' + d.cost : '—';
          return `<div class="journal-row"><div><b>${esc(Object.hasOwn(types,t.type) ? types[t.type] : '生活记录')}</b><small>${esc(name)}${d.qty ? ' ×' + esc(d.qty) : ''} · ${new Date(t.at).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}${d.from ? ' · ' + ({ bag: '背包', fridge: '冰箱', cabinet: '货柜' }[d.from] || '') + ' → ' + ({ bag: '背包', fridge: '冰箱', cabinet: '货柜' }[d.to] || '已使用') : ''}</small></div><span>${esc(amount)}${amount === '—' ? '' : ' 星币'}</span></div>`;
        })
        .join('') || '<div class="stock-empty">还没有收支记录。先去逛一会儿吧。</div>';
    $('#journal-dialog').showModal();
    $('#journal-content').scrollTop=0;
  }
  const dismissBoard=()=>window.dispatchEvent(new CustomEvent('cozy:close-board'));
  async function visitPoint(id){
    if(game || pendingGacha){toast('请等待本次互动结束。');return;}
    const destination=Object.values(L).find(scene=>scene.points?.some(p=>p.id===id));
    if(!destination)return;
    $('#bag-dialog').close();
    if(document.documentElement.classList.contains('board-open'))dismissBoard();
    if(destination.id!==layout.id && !await enter(destination.id))return;
    choose(id);
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const { act, id, from, to } = b.dataset;
    if(act==='go')visitPoint(id);
    else if(act==='browse')dismissBoard();
    else if(act==='resume')$('#pause-button').click();
    else if(act==='breathe'&&atPoint&&selected?.id==='park'){
      dismissBoard();
      window.CozyActing?.performHeroAction('relax');
    }
    else if (act === 'filter') {
      shopFilter = id;
      renderPanel();
    } else if (act === 'bag') openBag();
    else if (act === 'album') openBag('album');
    else if (act === 'bagtab') {
      bagTab=id;
      renderBag();
      $('#bag-content').scrollTop=0;
      $('#bag-tabs .active')?.focus({preventScroll:true});
    } else if (act === 'stocktab') {
      storageTab = id;
      renderPanel();
    } else if (act === 'home-store') {
      if (pendingGacha) {
        toast('扭蛋正在出货，稍等一下。');
        return;
      }
      visitPoint(id);
    } else if (act === 'use') {
      if (paused) {
        toast('先继续动效，再使用物品。');
        return;
      }
      useItem(id, from || 'bag');
    } else if (act === 'buy' && atPoint && !paused) {
      const r = store.buy(id);
      if (!r.ok) return failure(r);
      effect('buy', { item: id });
      window.CozyAudio?.coin();
      window.CozyQuest?.recordLifeAction();
      toast(Items[id].name + ' ×1 已放入背包 · -' + r.cost + ' 星币');
      renderPanel();
    } else if (act === 'gacha' && atPoint && !pendingGacha && !paused) {
      const r = store.drawGacha();
      if (!r.ok) return failure(r);
      pendingGacha = r;
      effect('gacha',{item:r.item});
      window.CozyAudio?.gacha();
      window.CozyQuest?.recordLifeAction();
      dialogue.close();
      renderPanel();
    } else if (act === 'move' && atPoint && !paused) {
      const r = store.move(id, from, to);
      if (!r.ok) return failure(r);
      effect('store', { item: id, to });
      window.CozyAudio?.sparkle();
      window.CozyQuest?.recordLifeAction();
      toast(Items[id].name + ' 已' + (to === 'bag' ? '取回背包' : to === 'fridge' ? '放入冰箱' : '摆上货柜'));
      renderPanel();
    } else if (act === 'play') startGame(id);
    else if (act === 'cozy-mom') {
      dismissBoard();
      window.CozyActing?.handleWorldClick(885, 500);
    } else if (act === 'cozy-sofa') {
      dismissBoard();
      window.CozyActing?.performSofaRest();
    } else if (act === 'retry-result' && gamePendingResult) {
      const r = store.finishGame(gamePendingResult.id, gamePendingResult.metrics);
      if (r.ok) recordGameResult(r);
      else failure(r);
    }
  });
  $('#bag-button').onclick = () => openBag();
  $('#journal-button').onclick = journal;
  $('#nav-home').onclick = () => {
    if (layout.id === 'home') return;
    choose('home');
  };
  $('#nav-street').onclick = () => {
    if (layout.id === 'street') return;
    choose('street');
  };
  $('#labels-button').onclick = () => {
    labels = !labels;
    $('#life-hotspots').hidden = !labels;
    $('#labels-button').setAttribute('aria-pressed', labels);
    $('#labels-button').textContent = labels ? '隐藏地点' : '显示地点';
  };
  $('#pause-button').onclick = () => {
    paused = !paused;
    $('#pause-button').textContent = paused ? '继续' : '暂停';
    $('#pause-button').setAttribute('aria-pressed', paused);
    dialogue.setPaused(paused);
    game?.setPaused(paused || document.hidden);
    stage.classList.toggle('paused-mark', paused);
    renderPanel();
  };
  const streetLink = document.querySelector('.main-nav a[aria-current="page"]');
  streetLink.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !ready) return;
    event.preventDefault();
    if (layout.id === 'home') choose('street');
  });
  window.addEventListener('hashchange', () => {
    if (!ready) return;
    const next = location.hash === '#home' ? 'home' : 'street';
    if (next === layout.id) return;
    if (game || pendingGacha) {
      history.replaceState(null, '', '#' + layout.id);
      return;
    }
    if(document.documentElement.classList.contains('board-open')) dismissBoard();
    enter(next);
  });
  document.querySelectorAll('[data-close]').forEach((b) => (b.onclick = () => b.closest('dialog').close()));
  $('#arcade-dialog').addEventListener('cancel', (e) => {
    e.preventDefault();
    closeGame();
  });
  document.addEventListener('visibilitychange', () => {
    last = 0;
    game?.setPaused(paused || document.hidden);
  });
  // A second tab must not overwrite an earlier tab's inventory snapshot.
  window.addEventListener('storage', (e) => {
    if (e.key !== window.LifeStore.key) return;
    store.refresh();
    hud();
    if (game && state.activeGame?.id !== gameId && !gamePendingResult) {
      game.destroy();
      game = null;
      gameId = null;
      $('#arcade-dialog').close();
      toast('另一页更新了本局状态，已停止当前游戏以避免重复结算。');
    }
    renderPanel();
    if ($('#bag-dialog').open) renderBag();
  });
  function frame(ms) {
    const frameMs = last ? ms - last : 0,
      dt = last && !paused && !document.hidden ? Math.min(0.25, frameMs / 1000) : 0;
    last = ms;
    clock += dt;
    const renderStart = performance.now();
    if (ready) {
      const wasWalking = hero.walking;
      hero = mover.advance(dt);
      if (wasWalking && !hero.walking) arrive();
      patrol.update(dt, hero);
      if (fx) {
        fx.age += dt;
        if (pendingGacha && fx.type === 'gacha' && fx.age >= 2.4) {
          lastGacha = pendingGacha;
          pendingGacha = null;
          window.CozyCamera?.confettiBurst();
          toast('获得 ' + Items[lastGacha.item].name + '，已放入背包');
          renderPanel();
        }
        // Purchases and gacha settle immediately in storage. Show the new
        // item to the player only when the menu is no longer covering it.
        if(fx.displayAge!=null && !pendingGacha) {
          if(hero.walking) fx.displayAge=3.6;
          else if(!document.documentElement.classList.contains('board-open') && !document.querySelector('dialog[open]'))
            fx.displayAge+=dt;
        }
        if((fx.displayAge??fx.age) > 3.5) {
          if(fx.type==='sofa') stage.dataset.phase='idle';
          fx = null;
        }
      }
      dialogue.update(dt);
      game?.update(dt);
      // The navigation endpoint stays on the rug. While resting, frame
      // the actual seat so the side rail never covers the player's face.
      const seat=layout.id==='home'&&fx?.type==='sofa'&&!hero.walking?window.LifeScene.cushion:null;
      window.CozyCamera?.update(stage, canvas, dt, {
        scene: layout.id,
        x: seat?.x ?? hero.x,
        y: hero.y,
        walking: hero.walking,
        dir: hero.dir,
        interacting: !!seat || (atPoint && !!fx),
        talking: !!window.CozyActing?.talkTarget || (dialogue.state.open && !dialogue.state.collapsed),
        focusPoint: seat ? null : window.CozyActing?.talkTarget || selected?.look,
      });
      const rendered = window.LifeScene.draw(ctx, A, layout, clock, hero, selected, state, {
        route,
        fx,
        npcs: patrol.actors,
        atPoint,
        speaking: dialogue.state.typing && !dialogue.state.collapsed,
      });
      const renderMs = performance.now() - renderStart;
      if (!lastHudSync || ms - lastHudSync >= 150) {
        lastHudSync = ms;
        let nearPin = null,
          nearPinDist = 205;
        const pins = document.querySelectorAll('#life-hotspots .life-pin');
        for (let i = 0; i < pins.length; i++) {
          const n = pins[i],
            pid = n.dataset.poi,
            cspot = n.dataset.cozySpot;
          let d = 999;
          if (pid) {
            const pt = layout.points.find((p) => p.id === pid);
            if (pt) d = Math.hypot(hero.x - pt.spot[0], hero.y - pt.spot[1]);
          } else if (cspot) {
            const [cx, cy] = cspot.split(',').map(Number);
            d = Math.hypot(hero.x - cx, hero.y - cy);
          }
          if (d < nearPinDist) {
            nearPinDist = d;
            nearPin = n;
          }
        }
        if (nearPin !== lastNearPin) {
          if (lastNearPin) lastNearPin.classList.remove('is-near');
          if (nearPin) nearPin.classList.add('is-near');
          lastNearPin = nearPin;
        }
        canvas.dataset.tick = String(Math.floor(clock * 4));
        canvas.dataset.hero = JSON.stringify({
          ...window.Locomotion.telemetry(hero),
          scene: layout.id,
          renderHeight: layout.heroHeight || 150,
          point: selected?.id,
          atPoint,
        });
        canvas.dataset.npcRigs = JSON.stringify(rendered.npcRigs);
        canvas.dataset.npcs = JSON.stringify(
          Object.fromEntries(Object.entries(patrol.actors).map(([id, a]) => [id, window.Locomotion.telemetry(a)]))
        );
        canvas.dataset.performance = JSON.stringify({
          frameMs: +frameMs.toFixed(1),
          renderMs: +renderMs.toFixed(1),
          paused,
          hidden: document.hidden,
        });
      }
    }
    requestAnimationFrame(frame);
  }
  function imageLoad(srcOrEntry) {
    return new Promise((resolve, reject) => {
      const srcs =
        typeof srcOrEntry === 'string'
          ? [srcOrEntry]
          : [srcOrEntry.src, srcOrEntry.fallback, ...(srcOrEntry.fallbacks || [])].filter(Boolean);
      let i = 0;
      const next = () => {
        if (i >= srcs.length) return reject(new Error('资源加载失败：' + (srcs[0] || '')));
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = next;
        img.src = srcs[i++];
      };
      next();
    });
  }
  async function init() {
    const initScene = location.hash === '#home' ? 'home' : 'street';
    const loaderUI = window.CozyLoader
      ? window.CozyLoader.mount(
          $('#life-loading'),
          initScene === 'home' ? '星澈的小家' : '下班时间 · 星讯生活街'
        )
      : null;
    try {
      const entries = [
        ...Object.entries(window.ASSET_MANIFEST).filter(([k]) => k !== 'town'),
        ['life_street', { src: 'assets/v17/life/street.png', fallback: 'assets/life/street.png' }],
        ['life_home', { src: 'assets/v17/life/home.png', fallback: 'assets/life/home.png' }],
      ];
      if (window.CozyLoader) {
        await window.CozyLoader.loadProgressive(entries, A, {
          activeKeys: ['life_' + initScene],
          onProgress: (d, t, lbl) => loaderUI.setProgress(d, t, lbl),
        });
      } else {
        await Promise.all(
          entries.map(async ([k, v]) => {
            A[k] = await imageLoad(v);
          })
        );
      }
      await window.LifeIcons.load(imageLoad);
      await Promise.all(
        C.filter(i => !window.LifeIcons.has(i.id)).map(async (i) => {
          A['item_' + i.id] = await imageLoad(
            'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(icon(i.id, 128))
          );
        })
      );
      ready = true;
      hud();
      if (loaderUI) loaderUI.finish();
      else $('#life-loading').hidden = true;
      await enter(initScene);
      if (state.loadWarning) toast(state.loadWarning);
      requestAnimationFrame(frame);
    } catch (e) {
      if (loaderUI) loaderUI.fail(e.message);
      else $('#life-loading').textContent = e.message;
      console.error(e);
    }
  }
  function walkTo(x, y, intent) {
    if (!ready || game || pendingGacha || paused) return false;
    keyDriving = false;
    stepVec = { x: 0, y: 0 };
    const near = !intent && layout.points.find((p) => Math.hypot(p.spot[0] - x, p.spot[1] - y) < 52);
    if (near) {
      choose(near.id);
      return true;
    }
    const nav = patrol.navigation();
    const target = window.Navigation.floorPoint({x,y},nav,64);
    if (!target) return false;
    const res = intent?.route || window.Navigation.route(hero, target, nav);
    if (!res.points.length) return false;
    clearVisit();
    visit=intent;
    if (intent) window.CozyCamera?.recenter();
    selected = null;
    atPoint = false;
    dialogue.close();
    document.querySelectorAll('[data-poi]').forEach((b) => b.classList.remove('active'));
    patrol.yieldForRoute();
    route = res.points;
    hero = mover.move(route);
    stage.dataset.phase = 'walking';
    window.CozyWorld?.spawnRipple(target.x, target.y, '#f4b952');
    $('#life-route').textContent = intent?.title ? '前往 · '+intent.title : '自由漫步中 · 点击店铺气泡可进入互动';
    renderPanel();
    if (!hero.walking) arrive();
    return true;
  }
  function stepMove(vx, vy, gait = 'run') {
    if (!ready || game || pendingGacha || paused) return false;
    clearVisit();
    const dot = stepVec.x * vx + stepVec.y * vy;
    if (keyDriving && hero.walking && hero.gait===gait && dot > 0.94 && (hero.eta || 0) > 0.36) return true;
    selected = null;
    atPoint = false;
    dialogue.close();
    document.querySelectorAll('[data-poi]').forEach((b) => b.classList.remove('active'));
    const nav = patrol.navigation();
    const target=window.Navigation.steer(hero,vx,vy,nav);
    if (!target) {
      route=[];keyDriving=false;hero=mover.halt();
      stage.dataset.phase='idle';
      return false;
    }
    stepVec={x:vx,y:vy};
    keyDriving=true;
    route=[{x:hero.x,y:hero.y},target];
    hero=mover.move(route,gait);
    stage.dataset.phase='walking';
    return true;
  }
  function stopStepMove() {
    stepVec = { x: 0, y: 0 };
    if (keyDriving && hero.walking) {
      keyDriving = false;
      route = [];
      hero = mover.halt();
      stage.dataset.phase = 'idle';
    }
  }
  function interactNearest() {
    if (!ready || game || pendingGacha || paused) return false;
    if (layout.id === 'home' && window.CozyActing) {
      if (Math.hypot(hero.x - 885, hero.y - 548) < 195) return window.CozyActing.handleWorldClick(885, 500);
      if (Math.hypot(hero.x - 356, hero.y - 732) < 145) return window.CozyActing.performSofaRest();
    }
    let best = null,
      bestD = 225;
    for (const p of layout.points) {
      const d = Math.hypot(hero.x - p.spot[0], hero.y - p.spot[1]);
      if (d < bestD) {
        best = p;
        bestD = d;
      }
    }
    if (best) {
      choose(best.id);
      return true;
    }
    return false;
  }
  window.LifePreview = {
    get navigation(){return patrol.navigation();},
    get actors(){return patrol.actors;},
    receiveSnack(item) {
      if(!hero.walking && !game && !pendingGacha) effect('use',{item});
    },
    restOnSofa(){
      if(layout.id==='home'&&!hero.walking) {
        effect('sofa');
        stage.dataset.phase='resting';
      }
    },
    get state() {
      return { scene: layout.id, tripTitle:visit?.title, effect:fx?.type, selected: selected?.id, hero: { ...hero }, atPoint, paused, ready };
    },
    enter,
    choose,
    walkTo,
    stepMove,
    stopStepMove,
    cancelWalk() {
      if (!hero.walking || game || pendingGacha) return false;
      clearVisit();
      selected=null;atPoint=false;route=[];keyDriving=false;
      hero=mover.halt();stage.dataset.phase='idle';
      document.querySelectorAll('[data-poi]').forEach(n=>n.classList.remove('active'));
      $('#life-route').textContent='已停下，可重新选择去处';
      renderPanel();return true;
    },
    interactNearest,
    refreshHud: () => {
      store.refresh();
      hud();
      renderPanel();
    },
    get store() {
      return store;
    },
  };
  init();
})();
