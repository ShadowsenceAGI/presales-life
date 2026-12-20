(function (root) {
  'use strict';

  var KEY = 'xingxun-cozy-career-v1';

  var QUESTS = [
    {
      id: 'q_first_visit',
      title: '初入未来街',
      desc: '走进任一建筑，在家具旁完成 1 次工位互动',
      icon: 'mapWork',
      coins: 15,
      mood: 4,
      energy: 0,
      target: 1,
      progress: function (s) { return Math.min(1, Object.keys(s.stamps).length); },
      go: { page: 'work', hash: '#intel/intel-research', label: '去情报站' }
    },
    {
      id: 'q_first_draft',
      title: '落笔留痕',
      desc: '在工位手账中保存草稿、查看示例或导出 1 次记录',
      icon: 'pen',
      coins: 20,
      mood: 5,
      energy: 0,
      target: 1,
      progress: function (s) { return Math.min(1, Object.keys(s.drafts).length); },
      go: { page: 'work', hash: '#solution/solution-goal', label: '去方案工坊' }
    },
    {
      id: 'q_intel_tender',
      title: '有据可依',
      desc: '在「情报站」与「标书工坊」各点亮 1 枚工位印章',
      icon: 'tender',
      coins: 25,
      mood: 4,
      energy: 4,
      target: 2,
      progress: function (s) {
        return (hasRoomStamp(s, 'intel') ? 1 : 0) + (hasRoomStamp(s, 'tender') ? 1 : 0);
      },
      go: { page: 'work', hash: '#tender/tender-project', label: '去标书工坊' }
    },
    {
      id: 'q_solution_demo',
      title: '沙盘推演',
      desc: '在「方案工坊」与「演示剧场」各点亮 1 枚工位印章',
      icon: 'demo',
      coins: 25,
      mood: 5,
      energy: 4,
      target: 2,
      progress: function (s) {
        return (hasRoomStamp(s, 'solution') ? 1 : 0) + (hasRoomStamp(s, 'demo') ? 1 : 0);
      },
      go: { page: 'work', hash: '#demo/demo-stage', label: '去演示剧场' }
    },
    {
      id: 'q_handoff_library',
      title: '闭环复盘',
      desc: '在「交付驿站」与「复盘书屋」各点亮 1 枚工位印章',
      icon: 'library',
      coins: 25,
      mood: 6,
      energy: 4,
      target: 2,
      progress: function (s) {
        return (hasRoomStamp(s, 'handoff') ? 1 : 0) + (hasRoomStamp(s, 'library') ? 1 : 0);
      },
      go: { page: 'work', hash: '#library/library-daily', label: '去复盘书屋' }
    },
    {
      id: 'q_three_rooms',
      title: '三馆巡礼',
      desc: '在至少 3 栋不同工作建筑中留下巡礼足迹',
      icon: 'stamp',
      coins: 30,
      mood: 6,
      energy: 8,
      target: 3,
      progress: function (s) {
        var rooms = ['intel', 'tender', 'solution', 'demo', 'handoff', 'library'];
        return Math.min(3, rooms.filter(function (r) { return hasRoomStamp(s, r); }).length);
      },
      go: { page: 'work', hash: '#town', label: '看街区总图' }
    },
    {
      id: 'q_after_hours',
      title: '晚风小确幸',
      desc: '在生活街购买美食、抽扭蛋、玩街机或装扮小家 1 次',
      icon: 'gacha',
      coins: 20,
      mood: 8,
      energy: 5,
      target: 1,
      progress: function (s) { return Math.min(1, s.lifeCount || 0); },
      go: { page: 'life', hash: '#street', label: '逛生活街' }
    },
    {
      id: 'q_master_ten',
      title: '王牌售前人',
      desc: '累计点亮 10 个不同工位的巡礼印章',
      icon: 'quest',
      coins: 50,
      mood: 12,
      energy: 12,
      target: 10,
      progress: function (s) { return Math.min(10, Object.keys(s.stamps).length); },
      go: { page: 'work', hash: '#town', label: '继续探索' }
    }
  ];

  var RANKS = [
    { min: 0, level: 1, title: '见习售前侦探', next: 40 },
    { min: 40, level: 2, title: '线索寻宝员', next: 110 },
    { min: 110, level: 3, title: '方案筑梦师', next: 220 },
    { min: 220, level: 4, title: '王牌讲标师', next: 360 },
    { min: 360, level: 5, title: '星讯合伙人', next: 500 }
  ];

  function hasRoomStamp(state, roomPrefix) {
    return Object.keys(state.stamps || {}).some(function (id) {
      return id.indexOf(roomPrefix + '-') === 0;
    });
  }

  function defaultState() {
    return {
      v: 1,
      stamps: {},
      drafts: {},
      claimed: {},
      lifeCount: 0
    };
  }

  function readState() {
    try {
      if (!root.localStorage) return defaultState();
      var raw = root.localStorage.getItem(KEY);
      if (!raw) return defaultState();
      var p = JSON.parse(raw);
      if (!p || typeof p !== 'object') return defaultState();
      return {
        v: 1,
        stamps: p.stamps && typeof p.stamps === 'object' ? p.stamps : {},
        drafts: p.drafts && typeof p.drafts === 'object' ? p.drafts : {},
        claimed: p.claimed && typeof p.claimed === 'object' ? p.claimed : {},
        lifeCount: Number.isFinite(p.lifeCount) ? Math.max(0, Math.floor(p.lifeCount)) : 0
      };
    } catch (_) {
      return defaultState();
    }
  }

  var state = readState();
  var listeners = [];

  function saveState() {
    try {
      root.localStorage.setItem(KEY, JSON.stringify(state));
    } catch (_) {
      state=readState();
      return false;
    }
    notify();
    return true;
  }
  function notify() {
    var snap = summary();
    listeners.slice().forEach(function (fn) {
      try { fn(snap); } catch (_) {}
    });
  }

  function computeXp(s) {
    return (
      Object.keys(s.stamps).length * 12 +
      Object.keys(s.drafts).length * 18 +
      Math.min(15, s.lifeCount) * 8 +
      Object.keys(s.claimed).length * 15
    );
  }

  function computeRank(xp) {
    var cur = RANKS[0];
    for (var i = 0; i < RANKS.length; i++) {
      if (xp >= RANKS[i].min) cur = RANKS[i];
    }
    var span = Math.max(1, cur.next - cur.min);
    var pct = cur.level >= 5 ? 100 : Math.min(100, Math.round(((xp - cur.min) / span) * 100));
    return { level: cur.level, title: cur.title, xp: xp, nextXp: cur.next, pct: pct };
  }

  function destination(q) {
    const paired={q_intel_tender:['intel','tender'],q_solution_demo:['solution','demo'],q_handoff_library:['handoff','library']};
    const pair=paired[q.id];
    if(!pair)return q.go;
    const target=pair.find(id=>!hasRoomStamp(state,id));
    if(!target)return q.go;
    const [name,station]={
      intel:['情报站','research'],tender:['标书工坊','project'],
      solution:['方案工坊','goal'],demo:['演示剧场','stage'],
      handoff:['交付驿站','archive'],library:['复盘书屋','daily']
    }[target];
    return {page:'work',hash:'#'+target+'/'+target+'-'+station,label:'去'+name};
  }

  function summary() {
    state = readState();
    var xp = computeXp(state);
    var rank = computeRank(xp);
    var quests = QUESTS.map(function (q) {
      var cur = q.progress(state);
      var done = cur >= q.target;
      var isClaimed = !!state.claimed[q.id];
      return {
        id: q.id,
        title: q.title,
        desc: q.desc,
        icon: q.icon,
        coins: q.coins,
        mood: q.mood,
        energy: q.energy,
        current: cur,
        target: q.target,
        done: done,
        claimed: isClaimed,
        claimable: done && !isClaimed,
        go: destination(q)
      };
    });
    var claimableCount = quests.filter(function (q) { return q.claimable; }).length;
    return {
      stamps: Object.assign({}, state.stamps),
      drafts: Object.assign({}, state.drafts),
      stampCount: Object.keys(state.stamps).length,
      draftCount: Object.keys(state.drafts).length,
      lifeCount: state.lifeCount,
      rank: rank,
      quests: quests,
      claimableCount: claimableCount
    };
  }

  function recordStation(stationId) {
    if (!stationId) return { newlyStamped: false, summary: summary() };
    state = readState();
    var isNew = !state.stamps[stationId];
    state.stamps[stationId] = (state.stamps[stationId] || 0) + 1;
    const ok=saveState();
    return { ok, newlyStamped: ok&&isNew, summary: summary() };
  }

  function recordDraft(stationId, kind) {
    if (!stationId) return { newlyDrafted: false, summary: summary() };
    state = readState();
    var isNew = !state.drafts[stationId];
    state.drafts[stationId] = kind || 'save';
    const ok=saveState();
    return { ok, newlyDrafted: ok&&isNew, summary: summary() };
  }

  function recordLifeAction() {
    state = readState();
    state.lifeCount = (state.lifeCount || 0) + 1;
    saveState();
    return summary();
  }

  function claim(questId, lifeStore) {
    state = readState();
    var q = QUESTS.find(function (x) { return x.id === questId; });
    if (!q) return { ok: false, error: 'not_found' };
    if (state.claimed[questId]) return { ok: false, error: 'already_claimed' };
    if (q.progress(state) < q.target) return { ok: false, error: 'not_complete' };

    // Reserve the stamp before crediting the wallet. If either storage
    // write fails we must not invite a duplicate claim on the next visit.
    const store=lifeStore || root.LifeStore?.create({preserveActiveGame:true});
    if(!store?.earn)return {ok:false,error:'no_wallet'};
    const before=JSON.stringify(state);
    state.claimed[questId]=Date.now();
    try{
      root.localStorage.setItem(KEY,JSON.stringify(state));
      const result=store.earn(q.coins,{id:q.id,mood:q.mood,energy:q.energy});
      if(!result.ok)throw new Error('save_failed');
    }catch(_){
      try{root.localStorage.setItem(KEY,before)}catch(_){}
      state=readState();
      return {ok:false,error:'save_failed'};
    }
    notify();
    return { ok: true, quest: q, coins: q.coins, mood: q.mood, energy: q.energy, summary: summary() };
  }

  function subscribe(fn) {
    if (typeof fn !== 'function') return function () {};
    listeners.push(fn);
    return function () {
      listeners = listeners.filter(function (x) { return x !== fn; });
    };
  }

  if (typeof root.addEventListener === 'function') {
    root.addEventListener('storage', function (e) {
      if (e && e.key === KEY) {
        var snap = summary();
        listeners.slice().forEach(function (fn) {
          try { fn(snap); } catch (_) {}
        });
      }
    });
  }

  root.CozyQuest = {
    key: KEY,
    summary: summary,
    recordStation: recordStation,
    recordDraft: recordDraft,
    recordLifeAction: recordLifeAction,
    claim: claim,
    subscribe: subscribe,
    hasStamp: function (stationId) { return !!(readState().stamps[stationId]); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
