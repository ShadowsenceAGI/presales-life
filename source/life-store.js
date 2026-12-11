(function (root) {
  'use strict';

  var KEY = 'xingxun-life-v4';
  var VERSION = 1;
  var FOOD_IDS = ['riceball', 'soda', 'milk', 'coffee', 'bento', 'ramen', 'sandwich', 'pudding', 'croissant', 'juice', 'water', 'icecream'];
  var GACHA_IDS = ['starbot', 'mooncat', 'capsuleduck', 'bookfox', 'cloudtrain', 'streetlamp', 'hologram', 'miniStreet'];

  var catalog = [
    { id: 'riceball', name: '星海饭团', kind: 'food', category: '便当', price: 8, energy: 12, mood: 4, color: '#ffb5c3', description: '暖乎乎的鲑鱼饭团。', icon: 'riceball' },
    { id: 'soda', name: '极光苏打', kind: 'food', category: '饮料', price: 7, energy: 4, mood: 10, color: '#8de5e1', description: '打开时会冒出小星光。', icon: 'soda' },
    { id: 'milk', name: '月光牛奶', kind: 'food', category: '饮料', price: 8, energy: 9, mood: 6, color: '#f8f3dc', description: '晚班搭子。', icon: 'milk' },
    { id: 'coffee', name: '加班咖啡', kind: 'food', category: '饮料', price: 12, energy: 18, mood: -2, color: '#bd8a70', description: '提神，但记得按时睡觉。', icon: 'coffee' },
    { id: 'bento', name: '小街便当', kind: 'food', category: '便当', price: 18, energy: 26, mood: 12, color: '#ffc98e', description: '有炸虾和玉子烧。', icon: 'bento' },
    { id: 'ramen', name: '深夜拉面', kind: 'food', category: '热食', price: 22, energy: 30, mood: 15, color: '#ffd477', description: '热气能赶走一点疲惫。', icon: 'ramen' },
    { id: 'sandwich', name: '云朵三明治', kind: 'food', category: '轻食', price: 13, energy: 17, mood: 8, color: '#d5eebb', description: '适合匆忙的午后。', icon: 'sandwich' },
    { id: 'pudding', name: '布丁信号', kind: 'food', category: '甜点', price: 11, energy: 6, mood: 18, color: '#ffe18e', description: '晃一晃，烦恼也会晃走。', icon: 'pudding' },
    { id: 'croissant', name: '星角可颂', kind: 'food', category: '烘焙', price: 10, energy: 14, mood: 7, color: '#f4c56c', description: '酥皮里藏着晨光。', icon: 'croissant' },
    { id: 'juice', name: '像素果汁', kind: 'food', category: '饮料', price: 9, energy: 8, mood: 13, color: '#ff9f98', description: '酸甜的红色能量。', icon: 'juice' },
    { id: 'water', name: '清醒气泡水', kind: 'food', category: '饮料', price: 6, energy: 7, mood: 3, color: '#94cfff', description: '最朴素的补给。', icon: 'water' },
    { id: 'icecream', name: '彗星冰淇淋', kind: 'food', category: '甜点', price: 16, energy: 5, mood: 20, color: '#b9a4ff', description: '一口降温，一口开心。', icon: 'icecream' },
    { id: 'starbot', name: '星星巡逻机', kind: 'collectible', category: '摆件', price: 0, energy: 0, mood: 0, rarity: 'common', color: '#ffd369', description: '会在夜里数窗户的迷你机器人。', icon: 'starbot' },
    { id: 'mooncat', name: '月球猫咪', kind: 'collectible', category: '摆件', price: 0, energy: 0, mood: 0, rarity: 'common', color: '#c7b7ff', description: '尾巴是弯弯的月牙。', icon: 'mooncat' },
    { id: 'capsuleduck', name: '胶囊小鸭', kind: 'collectible', category: '玩具', price: 0, energy: 0, mood: 0, rarity: 'common', color: '#ffe28c', description: '听说它会游进咖啡杯。', icon: 'capsuleduck' },
    { id: 'bookfox', name: '书页狐狸', kind: 'collectible', category: '摆件', price: 0, energy: 0, mood: 0, rarity: 'rare', color: '#ffae7b', description: '翻页时会竖起耳朵。', icon: 'bookfox' },
    { id: 'cloudtrain', name: '云端列车', kind: 'collectible', category: '模型', price: 0, energy: 0, mood: 0, rarity: 'rare', color: '#93d9ff', description: '下一站是下班。', icon: 'cloudtrain' },
    { id: 'streetlamp', name: '晚安路灯', kind: 'collectible', category: '摆件', price: 0, energy: 0, mood: 0, rarity: 'rare', color: '#ffc97c', description: '照亮迷你生活街。', icon: 'streetlamp' },
    { id: 'hologram', name: '全息招牌', kind: 'collectible', category: '模型', price: 0, energy: 0, mood: 0, rarity: 'epic', color: '#82f0df', description: '会播放一段无声的霓虹。', icon: 'hologram' },
    { id: 'miniStreet', name: '口袋生活街', kind: 'collectible', category: '模型', price: 0, energy: 0, mood: 0, rarity: 'epic', color: '#ff93c0', description: '把整个街区装进口袋。', icon: 'miniStreet' },
    { id: 'moleBadge', name: '打地鼠好手', kind: 'collectible', category: '徽章', price: 0, energy: 0, mood: 0, rarity: 'badge', color: '#95e6a5', description: '十次精准敲击的证明。', icon: 'moleBadge' },
    { id: 'blockBadge', name: '消砖大师', kind: 'collectible', category: '徽章', price: 0, energy: 0, mood: 0, rarity: 'badge', color: '#9fc6ff', description: '累计消除两行的纪念。', icon: 'blockBadge' }
  ];
  var items = Object.create(null);
  catalog.forEach(function (item) { items[item.id] = item; });

  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function baseState() { return { schema: VERSION, coins: 160, energy: 60, mood: 55, inventory: { bag: {}, fridge: {}, cabinet: {} }, discovered: [], best: { mole: 0, blocks: 0 }, transactions: [], activeGame: null, loadWarning: null }; }
  function validCount(value) { return Number.isSafeInteger(value) && value >= 0; }
  function validInventory(inv) {
    return inv && ['bag', 'fridge', 'cabinet'].every(function (place) {
      return inv[place] && typeof inv[place] === 'object' && Object.keys(inv[place]).every(function (id) { return !!items[id] && validCount(inv[place][id]); });
    });
  }
  function validActiveGame(active) {
    return active === null || (!!active && typeof active.id === 'string' && active.id.length > 0 && (active.kind === 'mole' || active.kind === 'blocks') && Number.isFinite(active.startedAt));
  }
  function sanitize(raw, preserveActiveGame) {
    if (!raw || raw.schema !== VERSION || !Number.isSafeInteger(raw.coins) || raw.coins < 0 || !Number.isSafeInteger(raw.energy) || raw.energy < 0 || raw.energy > 100 || !Number.isSafeInteger(raw.mood) || raw.mood < 0 || raw.mood > 100 || !validInventory(raw.inventory)) return null;
    if (!raw.best || !Number.isSafeInteger(raw.best.mole) || raw.best.mole < 0 || !Number.isSafeInteger(raw.best.blocks) || raw.best.blocks < 0) return null;
    if (!Array.isArray(raw.discovered) || raw.discovered.some(function (id, i, list) { return !items[id] || list.indexOf(id) !== i; }) || !validActiveGame(raw.activeGame === undefined ? null : raw.activeGame)) return null;
    var state = baseState();
    state.coins = raw.coins;
    state.energy = raw.energy;
    state.mood = raw.mood;
    state.inventory = clone(raw.inventory);
    state.discovered = raw.discovered.slice();
    state.best.mole = raw.best.mole;
    state.best.blocks = raw.best.blocks;
    state.transactions = Array.isArray(raw.transactions) ? raw.transactions.slice(-30) : [];
    state.activeGame = preserveActiveGame && raw.activeGame ? clone(raw.activeGame) : null;
    return state;
  }
  function add(inv, id, qty) { inv[id] = (inv[id] || 0) + qty; }
  function remove(inv, id, qty) { inv[id] -= qty; if (!inv[id]) delete inv[id]; }
  function clamp(value) { return Math.max(0, Math.min(100, value)); }

  function create(options) {
    options = options || {};
    var storage = options.storage === undefined ? root.localStorage : options.storage;
    var rng = typeof options.rng === 'function' ? options.rng : Math.random;
    var now = typeof options.now === 'function' ? options.now : Date.now;
    var preserveActiveGame = options.preserveActiveGame === true;
    var listeners = [];
    function recoverInvalidSave(saved) {
      var recovered = baseState();
      try {
        if (!storage || typeof storage.setItem !== 'function') throw new Error('unavailable');
        storage.setItem(KEY + '.corrupt.' + now(), saved);
        storage.setItem(KEY, JSON.stringify(recovered));
        recovered.loadWarning = '存档内容无效，已备份并恢复初始状态。';
        return { ok: true, state: recovered, hadActive: false, recovered: true };
      } catch (_) {
        recovered.loadWarning = '存档内容无效，但备份或恢复失败；原存档未改动。';
        return { ok: false, error: 'invalid_save', state: recovered, hadActive: false };
      }
    }
    function readStored(keepActive) {
      var saved;
      try {
        if (!storage) return { ok: true, state: baseState(), hadActive: false };
        saved = storage.getItem(KEY);
      } catch (_) {
        var failedState = baseState(); failedState.loadWarning = '存档读取失败，当前会话使用初始状态。';
        return { ok: false, error: 'storage_read_failed', state: failedState, hadActive: false };
      }
      if (saved === null) return { ok: true, state: baseState(), hadActive: false };
      var parsed;
      try { parsed = JSON.parse(saved); } catch (_) { return recoverInvalidSave(saved); }
      var clean = sanitize(parsed, keepActive);
      if (!clean) return recoverInvalidSave(saved);
      return { ok: true, state: clean, hadActive: !!parsed.activeGame };
    }
    var loaded = readStored(preserveActiveGame);
    var state = loaded.state;
    // Do not revive an unfinished canvas session. Its entry fee remains spent.
    if (!preserveActiveGame && loaded.ok && loaded.hadActive) {
      try { if (storage && typeof storage.setItem === 'function') storage.setItem(KEY, JSON.stringify(state)); } catch (_) {}
    }

    function result(ok, extra) { return Object.assign({ ok: ok, state: clone(state) }, extra || {}); }
    function notify() { var snap = clone(state); listeners.slice().forEach(function (fn) { try { fn(snap); } catch (_) {} }); }
    function persist(next) {
      try { if (!storage || typeof storage.setItem !== 'function') throw new Error('unavailable'); storage.setItem(KEY, JSON.stringify(next)); return true; } catch (_) { return false; }
    }
    function refreshFromStorage(silent) {
      var previous = JSON.stringify(state);
      var latest = readStored(true);
      state = latest.state;
      if (!silent && previous !== JSON.stringify(state)) notify();
      return latest;
    }
    function mutate(label, change) {
      var latest = refreshFromStorage(true);
      if (!latest.ok) return result(false, { error: latest.error });
      var next = clone(state);
      var extra = change(next);
      if (extra && extra.error) return result(false, { error: extra.error });
      next.transactions.push({ type: label, at: now(), detail: extra && extra.detail ? extra.detail : null });
      next.transactions = next.transactions.slice(-30);
      if (!persist(next)) return result(false, { error: 'save_failed' });
      state = next; notify(); return result(true, extra);
    }
    function owned(inv, id) { return inv[id] || 0; }
    function addCollectible(next, id) { add(next.inventory.bag, id, 1); if (next.discovered.indexOf(id) === -1) next.discovered.push(id); }

    return {
      getState: function () { return clone(state); },
      refresh: function () {
        var latest = refreshFromStorage(false);
        return result(latest.ok, latest.ok ? null : { error: latest.error });
      },
      subscribe: function (fn) { if (typeof fn !== 'function') return function () {}; listeners.push(fn); return function () { listeners = listeners.filter(function (x) { return x !== fn; }); }; },
      buy: function (id, qty) {
        qty = qty === undefined ? 1 : qty;
        return mutate('buy', function (next) {
          var item = items[id];
          if (!item || item.kind !== 'food') return { error: 'invalid_item' };
          if (!Number.isSafeInteger(qty) || qty <= 0) return { error: 'invalid_quantity' };
          var cost = item.price * qty;
          if (!Number.isSafeInteger(cost) || cost > next.coins) return { error: 'insufficient_coins' };
          next.coins -= cost; add(next.inventory.bag, id, qty);
          return { item: id, qty: qty, cost: cost, detail: { id: id, qty: qty, cost: cost } };
        });
      },
      drawGacha: function () {
        return mutate('gacha', function (next) {
          if (next.coins < 20) return { error: 'insufficient_coins' };
          var roll = Math.max(0, Math.min(0.999999999, Number(rng()) || 0));
          var rarity = roll < 0.6 ? 'common' : roll < 0.9 ? 'rare' : 'epic';
          var choices = GACHA_IDS.filter(function (id) { return items[id].rarity === rarity; });
          var pick = choices[Math.min(choices.length - 1, Math.floor((Math.max(0, Math.min(0.999999999, Number(rng()) || 0))) * choices.length))];
          next.coins -= 20; addCollectible(next, pick);
          return { item: pick, rarity: rarity, cost: 20, detail: { id: pick, rarity: rarity, cost: 20 } };
        });
      },
      move: function (id, from, to, qty) {
        qty = qty === undefined ? 1 : qty;
        return mutate('move', function (next) {
          var item = items[id];
          if (!item || ['bag', 'fridge', 'cabinet'].indexOf(from) === -1 || ['bag', 'fridge', 'cabinet'].indexOf(to) === -1 || from === to) return { error: 'invalid_move' };
          if (!Number.isSafeInteger(qty) || qty <= 0) return { error: 'invalid_quantity' };
          var correct = item.kind === 'food' ? 'fridge' : 'cabinet';
          if (!((from === 'bag' && to === correct) || (from === correct && to === 'bag'))) return { error: 'invalid_destination' };
          if (owned(next.inventory[from], id) < qty) return { error: 'insufficient_items' };
          remove(next.inventory[from], id, qty); add(next.inventory[to], id, qty);
          return { item: id, qty: qty, from: from, to: to, detail: { id: id, qty: qty, from: from, to: to } };
        });
      },
      use: function (id, from) {
        from = from === undefined ? 'bag' : from;
        return mutate('use', function (next) {
          var item = items[id];
          if (!item || item.kind !== 'food' || (from !== 'bag' && from !== 'fridge')) return { error: 'invalid_item' };
          if (owned(next.inventory[from], id) < 1) return { error: 'insufficient_items' };
          remove(next.inventory[from], id, 1);
          next.energy = clamp(next.energy + item.energy); next.mood = clamp(next.mood + item.mood);
          return { item: id, energy: next.energy, mood: next.mood, detail: { id: id, from: from } };
        });
      },
      beginGame: function (kind) {
        return mutate('game_start', function (next) {
          if (kind !== 'mole' && kind !== 'blocks') return { error: 'invalid_game' };
          if (next.activeGame) return { error: 'game_active' };
          if (next.coins < 3) return { error: 'insufficient_coins' };
          next.coins -= 3;
          var id = kind + '-' + now() + '-' + Math.floor(Math.max(0, Math.min(0.999999999, Number(rng()) || 0)) * 1000000);
          next.activeGame = { id: id, kind: kind, startedAt: now() };
          return { gameId: id, game: clone(next.activeGame), cost: 3, detail: { id: id, kind: kind, cost: 3 } };
        });
      },
      finishGame: function (gameId, metrics) {
        return mutate('game_finish', function (next) {
          if (!next.activeGame || next.activeGame.id !== gameId) return { error: 'invalid_game_session' };
          metrics = metrics || {};
          var kind = next.activeGame.kind;
          var amount = kind === 'mole' ? Number(metrics.hits) : Number(metrics.lines);
          var count = Number.isFinite(amount) ? Math.max(0, Math.floor(amount)) : 0;
          var score = Number.isFinite(Number(metrics.score)) ? Math.max(0, Math.floor(Number(metrics.score))) : 0;
          var reward = kind === 'mole' ? Math.min(48, 8 + count * 2) : Math.min(56, 8 + count * 8);
          next.coins += reward; next.best[kind] = Math.max(next.best[kind], score);
          var badge = kind === 'mole' && count >= 10 ? 'moleBadge' : kind === 'blocks' && count >= 2 ? 'blockBadge' : null;
          if (badge) addCollectible(next, badge);
          next.activeGame = null;
          return { gameId: gameId, coins: reward, reward: reward, item: badge, items: badge ? [badge] : [], metrics: { score: score, count: count, elapsed: Number.isFinite(Number(metrics.elapsed)) ? Math.max(0, Math.floor(Number(metrics.elapsed))) : 0 }, detail: { id: gameId, reward: reward, badge: badge } };
        });
      },
      cancelGame: function (gameId) {
        return mutate('game_cancel', function (next) {
          if (!next.activeGame || (gameId !== undefined && next.activeGame.id !== gameId)) return { error: 'invalid_game_session' };
          var id = next.activeGame.id; next.activeGame = null;
          return { gameId: id, detail: { id: id } };
        });
      },
      earn: function (amount, opts) {
        opts = opts || {};
        return mutate('quest_reward', function (next) {
          if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 500) return { error: 'invalid_amount' };
          var moodDelta = Number.isSafeInteger(opts.mood) ? opts.mood : 0;
          var energyDelta = Number.isSafeInteger(opts.energy) ? opts.energy : 0;
          next.coins += amount;
          next.mood = clamp(next.mood + moodDelta);
          next.energy = clamp(next.energy + energyDelta);
          return { reward: amount, coins: next.coins, mood: next.mood, energy: next.energy, detail: { id: String(opts.id || 'quest'), reward: amount } };
        });
      },
      rest: function (opts) {
        opts = opts || {};
        return mutate('cozy_rest', function (next) {
          var moodDelta = Number.isSafeInteger(opts.mood) ? opts.mood : 8;
          var energyDelta = Number.isSafeInteger(opts.energy) ? opts.energy : 8;
          next.mood = clamp(next.mood + moodDelta);
          next.energy = clamp(next.energy + energyDelta);
          return { mood: next.mood, energy: next.energy, detail: { id: String(opts.id || 'rest') } };
        });
      }
    };
  }

  root.LifeCatalog = catalog;
  root.LifeItems = items;
  root.LifeStore = { create: create, key: KEY, schema: VERSION };
})(typeof window !== 'undefined' ? window : globalThis);
