(function (root) {
  'use strict';

  var COMPLETED_KEY = 'xingxun-presales-minigames-v1';
  var JACKPOT_KEY = 'xingxun-presales-jackpot-v1';
  var ORDER = [
    { id: 'intel', short: '情报', title: '情报站' },
    { id: 'tender', short: '标书', title: '标书工坊' },
    { id: 'solution', short: '方案', title: '方案工坊' },
    { id: 'demo', short: '演示', title: '演示剧场' },
    { id: 'handoff', short: '交付', title: '交付驿站' },
    { id: 'library', short: '复盘', title: '复盘书屋' }
  ];

  var boostKey = 'xingxun-nova-sync-until';
  var boostUntil = 0;
  try { boostUntil = Number(root.sessionStorage.getItem(boostKey)) || 0; } catch (_) {}

  function activateAiBoost(seconds) {
    var duration = Number(seconds);
    if (!Number.isFinite(duration) || duration <= 0) return boostUntil;
    boostUntil = Date.now() + duration * 1000;
    try { root.sessionStorage.setItem(boostKey, String(boostUntil)); } catch (_) {}
    return boostUntil;
  }

  function isAiBoostActive() {
    return Date.now() < boostUntil;
  }

  function baseReward(coins, repeat) {
    return repeat ? Math.max(10, Math.round(coins * 0.5)) : coins;
  }

  function loadCompleted() {
    try {
      return JSON.parse(root.localStorage.getItem(COMPLETED_KEY) || '{}');
    } catch (_) {
      return {};
    }
  }

  function campaignStatus() {
    var comp = loadCompleted();
    var doneIds = ORDER.filter(function (o) { return !!comp[o.id]; }).map(function (o) { return o.id; });
    var claimed = false;
    try { claimed = root.localStorage.getItem(JACKPOT_KEY) === '1'; } catch (_) {}
    return {
      doneCount: doneIds.length,
      total: ORDER.length,
      doneMap: comp,
      allDone: doneIds.length >= ORDER.length,
      jackpotClaimed: claimed
    };
  }

  function claimJackpot(heroX, heroY) {
    var st = campaignStatus();
    if (!st.allDone || st.jackpotClaimed) return { ok: false };
    var store = root.LifeStore ? root.LifeStore.create({ preserveActiveGame: true }) : null;
    if (store && typeof store.earn === 'function') {
      store.earn(120, { id: 'grand_contract_signed', mood: 25, energy: 20 });
    }
    try { root.localStorage.setItem(JACKPOT_KEY, '1'); } catch (_) {}
    root.CozyAudio?.sparkle();
    root.CozyCamera?.flyCoins(18, heroX, heroY);
    root.CozyCamera?.confettiBurst();
    root.CozyWorld?.spawnPopup('🏆 客户正式签约！大奖 +120 星币！', heroX || 768, (heroY || 620) - 195, '#ffe285');
    root.dispatchEvent(new CustomEvent('cozy:economy-updated', { detail: { coins: 120, roomId: 'jackpot' } }));
    return { ok: true, coins: 120 };
  }

  function markCompleted(roomId) {
    try {
      var cur = loadCompleted();
      cur[roomId] = (cur[roomId] || 0) + 1;
      root.localStorage.setItem(COMPLETED_KEY, JSON.stringify(cur));
      return cur[roomId];
    } catch (_) {
      return 1;
    }
  }

  var SCENARIOS = {
    intel: {
      badge: '情报分析 · 信源交叉验证',
      title: '01 AI 多智能体情报雷达',
      client: '委托方：星桥科技（全渠道客服升级）',
      brief: '三个情报智能体为星桥科技找到了六条信号。挑出三条能回查出处的证据，作为客户拜访的依据。',
      coins: 30,
      clues: [
        { id: 'c1', good: true, icon: 'radar', title: '官网刚上线客服灰度入口', tag: '公开实测可达', why: '实测可访问的公开入口变化，是一手客观证据。' },
        { id: 'c2', good: false, icon: 'calendar', title: '三年前的公关获奖通稿', tag: '历史过期资讯', why: '三年前的旧通稿无法反映当前系统现状。' },
        { id: 'c3', good: true, icon: 'pen', title: '近一周急招知识库运营岗', tag: '公开招聘痕迹', why: '近期岗位扩编清晰指向知识维护工作量增长。' },
        { id: 'c4', good: false, icon: 'board', title: '匿名帖传言下周全盘替换系统', tag: '无出处传闻', why: '匿名传言严禁直接当作真实采购意向。' },
        { id: 'c5', good: true, icon: 'screen', title: 'App 人工入口高峰排队 12 分钟', tag: '三端取证记录', why: '带时间戳的真实体验瓶颈，直击客户痛点。' },
        { id: 'c6', good: false, icon: 'folder', title: '网页残留某厂商旧版统计脚本', tag: '仅脚本字样', why: '前端残留名字不能证明当前仍在采购或部署。' }
      ]
    },
    solution: {
      badge: '架构设计 · 回答边界',
      title: '03 大模型架构编排舱',
      client: '痛点：大促咨询暴增 3 倍、口径不一，严禁 AI 胡编承诺！',
      brief: '为大促客服编排三块模块，让每次回答有据可查，让系统在知识缺失时能转交人工，并验证这些边界。',
      coins: 35,
      cards: [
        { id: 's1', good: true, score: 34, title: '知识原文溯源回答', desc: '每句回复绑定已核实的客户规则文档' },
        { id: 's2', good: false, score: -30, title: '无限制自由发挥生成', desc: '缺乏材料时自行猜测回答（触犯红线！）' },
        { id: 's3', good: true, score: 33, title: '未知问题丝滑转人工', desc: '无依据时坦诚说明并带上下文转专席' },
        { id: 's4', good: false, score: -20, title: '全套昂贵模块一次堆满', desc: '脱离本次核心诉求，拖慢大促上线' },
        { id: 's5', good: true, score: 33, title: '三类边界验收问题集', desc: '正常问答 + 未知边界 + 转人工全验证' },
        { id: 's6', good: false, score: -15, title: '模糊跳过扫描件缺口', desc: '未提取正文的扫描件假装已理解' }
      ]
    },
    tender: {
      badge: '检索增强 · 条款复核',
      title: '02 RAG 智能审标引擎',
      client: '规则：每句应答必须对应原文与证明材料，严禁夸大或越界承诺！',
      brief: '检索引擎已对齐四条要求和拟应答。对照原文与证明材料，驳回其中两条超出证据范围的承诺。',
      coins: 35,
      clauses: [
        { id: 't1', risky: false, req: '条款 1：知识库支持版本管理与回滚', ans: '按已核对的知识版本模块应答，附产品界面实测依据。' },
        { id: 't2', risky: true, req: '条款 2：系统具备高峰期稳定接待能力', ans: '承诺 100% 零延迟完全替代所有人工，用一张宣传海报覆盖全部指标！' },
        { id: 't3', risky: false, req: '条款 3：说明权限分级与操作留痕', ans: '列明现有角色权限范围；定制审批流部分标注待项目负责人核对。' },
        { id: 't4', risky: true, req: '条款 4：按招标格式规范成册递交', ans: '由本工具全自动代盖企业公章、自动生成复杂商务报价并直接代投！' }
      ]
    },
    demo: {
      badge: '数字人演练 · 现场验证',
      title: '04 全息数字人路演答辩',
      client: '评审席：客户技术总监 & 客服运营负责人',
      brief: '两位数字人评审分别关心知识缺口和演示真实性。逐轮选出能当场验证的回应。',
      coins: 40,
      rounds: [
        {
          speaker: '客户客服总监',
          q: '“常规问题演示挺好。但如果买家问了个知识库里根本没有的偏门退运费规则，你们系统会瞎编承诺吗？”',
          options: [
            { ok: true, text: '现场切到「未知问题分支」，实测展示系统坦诚说明未收录，并一键引导至人工专席。', feedback: '漂亮！眼见为实的边界防护直接打消了客户最大顾虑！' },
            { ok: false, text: '拍胸脯保证我们的大模型极其聪明，绝对能猜对所有退货规则！', feedback: '糟糕！无依据承诺大模型的确定性正是售前大忌，客户眉头紧锁。' },
            { ok: false, text: '赶紧切回精美的架构 PPT，避开实机演示。', feedback: '回避问题会让客户怀疑系统不敢面对真实边缘场景。' }
          ]
        },
        {
          speaker: '客户技术负责人',
          q: '“今天舞台上的效果很顺，我们怎么确认这不是专门为演示写死的假前端页面？”',
          options: [
            { ok: true, text: '展开「验证观察台」，当场回读底层知识条目、工作流节点与可重放的实测记录。', feedback: '满分控场！配置回读 + 实测记录双验证，全场响起掌声！' },
            { ok: false, text: '口头解释工期太紧，等签完合同进场后再慢慢搭真实环境。', feedback: '缺少资源回读与验证记录，说服力大打折扣。' }
          ]
        }
      ]
    },
    handoff: {
      badge: '交付核验 · 证据追溯',
      title: '05 零信任数字交付核验',
      client: '交接对象：实施团队负责人 & 客户对接人',
      brief: '逐项核验数据来源、配置记录和验收用例，再附上遗留问题与复测责任人。选齐四项才能交付。',
      coins: 30,
      items: [
        { id: 'h1', must: true, label: '客户原始资料清单与来源指纹', tag: '资料已核验' },
        { id: 'h2', must: true, label: '确认版方案与搭建步骤回读记录', tag: '过程可追溯' },
        { id: 'h3', must: true, label: '三类验收用例实测结果与边界说明', tag: '实测已留档' },
        { id: 'h4', must: true, label: '【阳光交接单】客户词库待补项 + 失败复测责任人', tag: '坦诚透明' },
        { id: 'h5', must: false, label: '把尚未复测的报错偷偷删掉假装全部通过', tag: '违规隐患！' }
      ]
    },
    library: {
      badge: '知识提炼 · 经验复用',
      title: '06 AI 知识图谱经验蒸馏',
      client: '知识库维护人：阿禾 · 本轮收录一条已验证的经验',
      brief: '为团队知识图谱挑选一条可复用经验，将真实案例与判断边界关联后归档。',
      coins: 25,
      energyBonus: 18,
      moodBonus: 12,
      quotes: [
        { id: 'q1', best: true, title: '「摘要不是原文，脚本字样不是采购关系；先写适用边界，再谈成功经验。」', tag: '星讯首席心法 ★' },
        { id: 'q2', best: true, title: '「演示不仅要演顺风局，敢于当场演示『未知问题不瞎编』才是最强信任状。」', tag: '讲标控场真言 ★' },
        { id: 'q3', best: false, title: '「不管客户问什么先一口答应下来，签单以后再让实施同事想办法。」', tag: '踩坑反面教材' }
      ]
    }
  };

  function rewardWin(roomId, coins, opts) {
    opts = opts || {};
    var count = markCompleted(roomId);
    var boosted = isAiBoostActive();
    var base = baseReward(coins, count > 1);
    var actualCoins = boosted ? Math.round(base * 1.25) : base;
    var store = root.LifeStore ? root.LifeStore.create({ preserveActiveGame: true }) : null;
    if (store && typeof store.earn === 'function') {
      store.earn(actualCoins, {
        id: 'minigame_' + roomId,
        mood: opts.mood !== undefined ? opts.mood : 6,
        energy: opts.energy !== undefined ? opts.energy : -4
      });
    }
    if (root.CozyQuest) {
      root.CozyQuest.recordDraft(opts.stationId || (roomId + '-challenge'), 'challenge');
    }
    if (root.CozyAudio) root.CozyAudio.sparkle();
    if (root.CozyCamera) {
      root.CozyCamera.flyCoins(12, opts.heroX, opts.heroY);
      root.CozyCamera.confettiBurst();
    }
    if (root.CozyWorld) {
      root.CozyWorld.spawnPopup('✦ 实战大捷 +' + actualCoins + ' 星币！', opts.heroX || 768, (opts.heroY || 620) - 185, '#ffe285');
    }
    root.dispatchEvent(new CustomEvent('cozy:economy-updated', { detail: { coins: actualCoins, roomId: roomId } }));
    return { coins: actualCoins, repeat: count > 1, boosted: boosted };
  }

  function mount(host, room, station, context) {
    if (!host) return;
    context = context || {};
    var S = root.CozySprites;
    var roomId = (room && room.id) || 'intel';
    var sc = SCENARIOS[roomId] || SCENARIOS.intel;
    var doneCount = loadCompleted()[roomId] || 0;

    host.innerHTML = '';
    var wrap = document.createElement('div');
    wrap.className = 'pg-board';

    var camp = campaignStatus();
    var pipelineHtml =
      '<div class="pg-pipeline">' +
        '<div class="pg-pipe-steps">' +
          ORDER.map(function (step) {
            var isDone = !!camp.doneMap[step.id];
            var isCur = step.id === roomId;
            return '<button type="button" class="pg-pipe-node' + (isDone ? ' is-done' : '') + (isCur ? ' is-cur' : '') + '" data-jump-room="' + step.id + '" title="前往' + step.title + '">' +
              (S ? S.svg(step.id, 20) : '') +
              '<span>' + step.short + (isDone ? '✓' : '') + '</span>' +
            '</button>';
          }).join('<i class="pg-pipe-arrow">→</i>') +
        '</div>' +
        (camp.allDone && !camp.jackpotClaimed
          ? '<button type="button" class="pg-jackpot-btn" id="pg-claim-jackpot">🏆 全流程通关！点击签单领 +120✦</button>'
          : '<span class="pg-pipe-prog">全流程签单进度 ' + camp.doneCount + '/6' + (camp.jackpotClaimed ? ' · 🏆已签单' : '') + '</span>') +
      '</div>';

    var headerHtml =
      pipelineHtml +
      '<div class="pg-header">' +
        '<div class="pg-header-top">' +
          '<span class="pg-badge">' + sc.badge + '</span>' +
          '<span class="pg-reward-pill">' + (S ? S.svg('coin', 18) : '✦') + ' 基础赏金 +' + baseReward(sc.coins, doneCount) + ' 星币' + (sc.energyBonus ? ' · ⚡+' + sc.energyBonus : '') + '</span>' +
        '</div>' +
        '<h3>' + sc.title + '</h3>' +
        '<p class="pg-client">' + sc.client + '</p>' +
        '<p class="pg-brief">' + sc.brief + '</p>' +
        '<button type="button" class="pg-ai-assist">🤖 NOVA-AI 辅助研判</button>' +
        '<span class="pg-ai-hint" role="status"></span>' +
      '</div>' +
      '<div class="pg-stage" id="pg-stage"></div>' +
      '<div class="pg-result" id="pg-result" hidden></div>';

    wrap.innerHTML = headerHtml;
    host.appendChild(wrap);

    wrap.querySelectorAll('[data-jump-room]').forEach(function (btn) {
      btn.onclick = function () {
        var targetRoom = btn.dataset.jumpRoom;
        if (targetRoom && targetRoom !== roomId && root.IndoorPreview) {
          root.CozyAudio?.click();
          document.documentElement.classList.remove('board-open');
          root.IndoorPreview.enter(targetRoom);
        }
      };
    });
    var jpBtn = wrap.querySelector('#pg-claim-jackpot');
    if (jpBtn) {
      jpBtn.onclick = function () {
        if (claimJackpot(context.heroX, context.heroY).ok) {
          mount(host, room, station, context);
        }
      };
    }

    var stage = wrap.querySelector('#pg-stage');
    var resultBox = wrap.querySelector('#pg-result');

    var assist = wrap.querySelector('.pg-ai-assist');
    var hint = wrap.querySelector('.pg-ai-hint');
    assist.onclick = function () {
      var candidate = stage.querySelector('[data-ai-hint]');
      if (!candidate) return;
      candidate.classList.add('is-ai-hint');
      hint.textContent = candidate.dataset.aiHint;
      candidate.scrollIntoView({ block: 'nearest' });
      root.CozyAudio?.sparkle();
    };

    function showSuccess(msg, extraSub) {
      var r = rewardWin(roomId, sc.coins, {
        stationId: station && station.id,
        heroX: context.heroX,
        heroY: context.heroY,
        energy: sc.energyBonus ? sc.energyBonus : -4,
        mood: sc.moodBonus ? sc.moodBonus : 6
      });
      resultBox.hidden = false;
      assist.disabled = true;
      resultBox.className = 'pg-result is-win';
      resultBox.innerHTML =
        '<div class="pg-win-seal">★ 实战通关</div>' +
        '<div><b>' + msg + '</b><small>' + '已入账 +' + r.coins + ' 星币。' + (extraSub || '') + '</small></div>' +
        (r.boosted ? '<span class="pg-ai-bonus">⚡ NOVA-AI 协同加成 +25%</span>' : '');
    }

    function showRetry(msg) {
      if (root.CozyAudio) root.CozyAudio.click();
      if (root.CozyCamera) root.CozyCamera.shake(0.35);
      resultBox.hidden = false;
      resultBox.className = 'pg-result is-retry';
      resultBox.innerHTML = '<b>再核对一下：</b><span>' + msg + '</span>';
    }

    if (roomId === 'intel') {
      var picked = new Set();
      stage.innerHTML =
        '<div class="pg-grid-2">' +
          sc.clues.map(function (c) {
            return '<button type="button" class="pg-card" data-id="' + c.id + '"' + (c.good ? ' data-ai-hint="可核对这条记录的来源。"' : '') + '>' +
              '<div class="pg-card-head">' + (S ? S.svg(c.icon, 26) : '') + '<span>' + c.tag + '</span><i class="pg-pin">○</i></div>' +
              '<b>' + c.title + '</b>' +
              '<small class="pg-why" hidden>' + c.why + '</small>' +
            '</button>';
          }).join('') +
        '</div>' +
        '<div class="pg-footer"><span id="pg-counter">已锁定 0 / 3 条有效线索</span><button type="button" class="pg-submit" id="pg-go">📡 锁定研判结果</button></div>';

      stage.querySelectorAll('.pg-card').forEach(function (btn) {
        btn.onclick = function () {
          root.CozyAudio?.click();
          var id = btn.dataset.id;
          if (picked.has(id)) picked.delete(id);
          else if (picked.size < 3) picked.add(id);
          btn.classList.toggle('is-picked', picked.has(id));
          btn.querySelector('.pg-pin').textContent = picked.has(id) ? '📌' : '○';
          stage.querySelector('#pg-counter').textContent = '已锁定 ' + picked.size + ' / 3 条有效线索';
        };
      });
      stage.querySelector('#pg-go').onclick = function () {
        stage.querySelectorAll('.pg-why').forEach(function (n) { n.hidden = false; });
        if (picked.size !== 3) return showRetry('请恰好选满 3 条真实可核查的有效线索哦！');
        var bad = sc.clues.filter(function (c) { return picked.has(c.id) && !c.good; });
        if (bad.length) return showRetry('「' + bad[0].title + '」属于噪音或未证实推论，不能直接采信！');
        stage.querySelector('#pg-go').disabled = true;
        showSuccess('火眼金睛！3 条核心客观线索全部锁定，研判报告已归档！');
      };
    } else if (roomId === 'solution') {
      var chosen = new Set();
      stage.innerHTML =
        '<div class="pg-meter-row"><span>方案契合度</span><div class="pg-meter"><i id="pg-fit-bar" style="width:0%"></i></div><b id="pg-fit-num">0%</b></div>' +
        '<div class="pg-grid-2">' +
          sc.cards.map(function (c) {
            return '<button type="button" class="pg-card" data-id="' + c.id + '"' + (c.good ? ' data-ai-hint="将回复与可核验的原文绑定。"' : '') + '>' +
              '<b>🧩 ' + c.title + '</b><small>' + c.desc + '</small>' +
            '</button>';
          }).join('') +
        '</div>' +
        '<div class="pg-footer"><span id="pg-sol-tip">请选择 3 块核心方案积木</span><button type="button" class="pg-submit" id="pg-sol-go">📐 确认架构蓝图</button></div>';

      var updateFit = function () {
        var score = 0;
        sc.cards.forEach(function (c) { if (chosen.has(c.id)) score += c.score; });
        var pct = Math.max(0, Math.min(100, score));
        stage.querySelector('#pg-fit-bar').style.width = pct + '%';
        stage.querySelector('#pg-fit-num').textContent = pct + '%';
        stage.querySelector('#pg-sol-tip').textContent = '已选 ' + chosen.size + ' / 3 块积木';
      };
      stage.querySelectorAll('.pg-card').forEach(function (btn) {
        btn.onclick = function () {
          root.CozyAudio?.click();
          var id = btn.dataset.id;
          if (chosen.has(id)) chosen.delete(id);
          else if (chosen.size < 3) chosen.add(id);
          btn.classList.toggle('is-picked', chosen.has(id));
          updateFit();
        };
      });
      stage.querySelector('#pg-sol-go').onclick = function () {
        if (chosen.size !== 3) return showRetry('请选满 3 块方案积木完成架构闭环！');
        var bad = sc.cards.filter(function (c) { return chosen.has(c.id) && !c.good; });
        if (bad.length) return showRetry('「' + bad[0].title + '」会触犯客户红线或拖慢大促，换一块试试！');
        stage.querySelector('#pg-sol-go').disabled = true;
        showSuccess('100% 黄金契合！既有原文溯源又有人工兜底，客户当场点头认可！');
      };
    } else if (roomId === 'tender') {
      var rejected = new Set();
      stage.innerHTML =
        '<div class="pg-list">' +
          sc.clauses.map(function (cl) {
            return '<div class="pg-clause" data-id="' + cl.id + '"' + (cl.risky ? ' data-ai-hint="核对高峰处理能力的证据能否支持绝对承诺。"' : '') + '>' +
              '<div><b>' + cl.req + '</b><p>拟应答：' + cl.ans + '</p></div>' +
              '<button type="button" class="pg-flag-btn">✅ 放行</button>' +
            '</div>';
          }).join('') +
        '</div>' +
        '<div class="pg-footer"><span>点击右侧按钮将夸大/越界应答标为「🚩 驳回重拟」</span><button type="button" class="pg-submit pg-seal-btn" id="pg-seal">💮 咚！加盖审校大印</button></div>';

      stage.querySelectorAll('.pg-clause').forEach(function (row) {
        var btn = row.querySelector('.pg-flag-btn');
        btn.onclick = function () {
          root.CozyAudio?.click();
          var id = row.dataset.id;
          if (rejected.has(id)) rejected.delete(id);
          else rejected.add(id);
          var isRej = rejected.has(id);
          row.classList.toggle('is-rejected', isRej);
          btn.textContent = isRej ? '🚩 驳回重拟' : '✅ 放行';
        };
      });
      stage.querySelector('#pg-seal').onclick = function () {
        var wrong = sc.clauses.find(function (cl) { return cl.risky !== rejected.has(cl.id); });
        if (wrong) {
          return showRetry(wrong.risky
            ? '小心！「' + wrong.req + '」含有夸大或越界承诺，不能直接放行！'
            : '「' + wrong.req + '」应答有据且边界清晰，无需驳回哦。');
        }
        root.CozyAudio?.stamp();
        root.CozyCamera?.shake(0.85);
        stage.querySelector('#pg-seal').disabled = true;
        stage.querySelector('#pg-seal').textContent = '💮 已加盖【审校合格章】';
        showSuccess('咚！！两处夸大越界风险全部排清，严谨标书顺利成册！');
      };
    } else if (roomId === 'demo') {
      var roundIdx = 0;
      var renderRound = function () {
        var rd = sc.rounds[roundIdx];
        hint.textContent = '';
        stage.innerHTML =
          '<div class="pg-boss-box">' +
            '<div class="pg-hearts">客户信任度：' + (roundIdx === 0 ? '♥ ♡ ♡' : '♥ ♥ ♡') + ' · 第 ' + (roundIdx + 1) + '/' + sc.rounds.length + ' 问</div>' +
            '<div class="pg-boss-q"><b>🎤 ' + rd.speaker + '：</b><p>' + rd.q + '</p></div>' +
            '<div class="pg-options">' +
              rd.options.map(function (op, i) {
                return '<button type="button" class="pg-opt-btn" data-idx="' + i + '"' + (op.ok ? ' data-ai-hint="优先考虑能够现场验证的回应。"' : '') + '>💬 ' + op.text + '</button>';
              }).join('') +
            '</div>' +
          '</div>';
        stage.querySelectorAll('.pg-opt-btn').forEach(function (btn) {
          btn.onclick = function () {
            var op = rd.options[Number(btn.dataset.idx)];
            if (!op.ok) return showRetry(op.feedback);
            root.CozyAudio?.sparkle();
            resultBox.hidden = true;
            if (roundIdx < sc.rounds.length - 1) {
              roundIdx += 1;
              renderRound();
            } else {
              stage.querySelector('.pg-hearts').textContent = '客户信任度：♥ ♥ ♥ 满格信赖！';
              stage.querySelectorAll('.pg-opt-btn').forEach(function (b) { b.disabled = true; });
              showSuccess('全场掌声雷动！两轮灵魂拷问完美控场，客户信任度拉满！');
            }
          };
        });
      };
      renderRound();
    } else if (roomId === 'handoff') {
      var packed = new Set();
      stage.innerHTML =
        '<div class="pg-list">' +
          sc.items.map(function (it) {
            return '<label class="pg-pack-row" data-id="' + it.id + '"' + (it.must ? ' data-ai-hint="保留交付物的来源与核验记录。"' : '') + '>' +
              '<input type="checkbox"> <span><b>' + it.label + '</b> <small>' + it.tag + '</small></span>' +
            '</label>';
          }).join('') +
        '</div>' +
        '<div class="pg-footer"><span>勾选全部真实成果与阳光遗留单后封箱</span><button type="button" class="pg-submit" id="pg-pack-go">确认核验并移交</button></div>';

      stage.querySelectorAll('.pg-pack-row input').forEach(function (chk) {
        chk.onchange = function () {
          root.CozyAudio?.click();
          var id = chk.closest('.pg-pack-row').dataset.id;
          if (chk.checked) packed.add(id); else packed.delete(id);
        };
      });
      stage.querySelector('#pg-pack-go').onclick = function () {
        var wrong = sc.items.find(function (it) { return it.must !== packed.has(it.id); });
        if (wrong) {
          return showRetry(wrong.must
            ? '还差「' + wrong.label + '」未装入交接箱哦！'
            : '千万不能勾选删除未测报错记录！诚实移交才是专业底线。');
        }
        stage.querySelector('#pg-pack-go').disabled = true;
        showSuccess('交付核验完成，实施团队已收到成果、遗留问题和复测责任人清单。');
      };
    } else {
      var pickedQuote = null;
      stage.innerHTML =
        '<div class="pg-list">' +
          sc.quotes.map(function (qt) {
            return '<button type="button" class="pg-card" data-id="' + qt.id + '"' + (qt.best ? ' data-ai-hint="可复用的经验应当说明适用边界。"' : '') + '>' +
              '<div class="pg-card-head"><span>' + qt.tag + '</span></div>' +
              '<b>' + qt.title + '</b>' +
            '</button>';
          }).join('') +
        '</div>' +
        '<div class="pg-footer"><span>选择一条可复用的经验，收录进知识图谱</span><button type="button" class="pg-submit" id="pg-tea-go">◈ 确认收录经验</button></div>';

      stage.querySelectorAll('.pg-card').forEach(function (btn) {
        btn.onclick = function () {
          root.CozyAudio?.click();
          pickedQuote = btn.dataset.id;
          stage.querySelectorAll('.pg-card').forEach(function (b) { b.classList.toggle('is-picked', b === btn); });
        };
      });
      stage.querySelector('#pg-tea-go').onclick = function () {
        var q = sc.quotes.find(function (x) { return x.id === pickedQuote; });
        if (!q) return showRetry('请先挑选一张今日售前心法金句卡！');
        if (!q.best) return showRetry('这张是踩坑反面教材哈哈，换一张真正的星讯实战心法吧！');
        stage.querySelector('#pg-tea-go').disabled = true;
        showSuccess('经验已收录进知识图谱，精神 +18 · 心情 +12！', '元气满满，又可以去接新委托或逛生活街啦！');
      };
    }
  }

  root.PresalesGames = {
    activateAiBoost: activateAiBoost,
    isAiBoostActive: isAiBoostActive,
    scenarios: SCENARIOS,
    mount: mount,
    loadCompleted: loadCompleted,
    campaignStatus: campaignStatus,
    claimJackpot: claimJackpot
  };
})(typeof window !== 'undefined' ? window : globalThis);
