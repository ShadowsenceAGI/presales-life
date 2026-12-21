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
    { id: 'library', short: '复盘', title: '复盘书屋' },
  ];

  // Keep only unfinished exercise choices in this tab. The wallet and
  // completed stages have their own persistent, backwards-compatible keys.
  function draftKey(id) {
    return 'xingxun-drill-v1-' + id;
  }
  function readDraft(id) {
    try {
      var value = JSON.parse(root.sessionStorage.getItem(draftKey(id)));
      return Array.isArray(value) ? value : [];
    } catch (_) {
      return [];
    }
  }
  function writeDraft(id, values) {
    try {
      if (values.length) root.sessionStorage.setItem(draftKey(id), JSON.stringify(values));
      else root.sessionStorage.removeItem(draftKey(id));
    } catch (_) {
      /* A storage-disabled tab can still finish the exercise. */
    }
  }

  var boostKey = 'xingxun-nova-sync-until';
  var boostUntil = 0;
  try {
    boostUntil = Number(root.sessionStorage.getItem(boostKey)) || 0;
  } catch (_) {}

  function activateAiBoost(seconds) {
    var duration = Number(seconds);
    if (!Number.isFinite(duration) || duration <= 0) return boostUntil;
    boostUntil = Date.now() + duration * 1000;
    try {
      root.sessionStorage.setItem(boostKey, String(boostUntil));
    } catch (_) {}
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
      var raw = JSON.parse(root.localStorage.getItem(COMPLETED_KEY) || '{}');
      var valid = {};
      ORDER.forEach(function (step) {
        var n = raw?.[step.id];
        if (Number.isSafeInteger(n) && n > 0) valid[step.id] = n;
      });
      return valid;
    } catch (_) {
      return {};
    }
  }

  function campaignStatus() {
    var comp = loadCompleted();
    var doneIds = ORDER.filter(function (o) {
      return !!comp[o.id];
    }).map(function (o) {
      return o.id;
    });
    var claimed = false;
    try {
      claimed = root.localStorage.getItem(JACKPOT_KEY) === '1';
    } catch (_) {}
    return {
      doneCount: doneIds.length,
      total: ORDER.length,
      doneMap: comp,
      next:
        ORDER.find(function (step) {
          return !comp[step.id];
        }) || null,
      allDone: doneIds.length >= ORDER.length,
      jackpotClaimed: claimed,
    };
  }

  // Keep the v1 keys readable by existing saves. Revert the progress mark
  // when the wallet refuses a write (e.g. a full browser storage quota).
  function settle(key, value, amount, stats) {
    try {
      var store = root.LifeStore.create({ preserveActiveGame: true });
      var old = root.localStorage.getItem(key);
      root.localStorage.setItem(key, value);
      try {
        if (store.earn(amount, stats).ok) return true;
      } catch (_) {
        /* restore the prior mark below */
      }
      if (old === null) root.localStorage.removeItem(key);
      else root.localStorage.setItem(key, old);
    } catch (_) {}
    return false;
  }

  function claimJackpot(heroX, heroY) {
    var st = campaignStatus();
    if (!st.allDone || st.jackpotClaimed) return { ok: false };
    if (!settle(JACKPOT_KEY, '1', 120, { id: 'grand_contract_signed', mood: 25, energy: 20 })) return { ok: false };
    root.CozyAudio?.sparkle();
    root.CozyCamera?.flyCoins(18, heroX, heroY);
    root.CozyCamera?.confettiBurst();
    root.CozyWorld?.spawnPopup('🏆 客户正式签约！大奖 +120 星币！', heroX || 768, (heroY || 620) - 195, '#ffe285');
    root.dispatchEvent(new CustomEvent('cozy:economy-updated', { detail: { coins: 120, roomId: 'jackpot' } }));
    return { ok: true, coins: 120 };
  }

  var TAKEAWAYS = {
    intel: '记录入口、招聘和排队时长。拜访时还要核实峰值并发量和采购计划。',
    tender: '把高峰指标列入澄清清单，明确盖章和投标责任人，避免承诺未经验证的能力。',
    solution: '把溯源、知识缺口和人工接管写成三组验收用例，带到演示现场。',
    demo: '保留未知问题的输入、检索结果和转接记录，供交付团队复测。',
    handoff: '逐项记录材料版本、未解决问题、复测负责人和时间。',
    library: '复盘时写明适用条件，下一单开始前重新核实客户的证据和边界。',
  };

  var SCENARIOS = {
    intel: {
      badge: '情报分析 · 信源交叉验证',
      title: '01 AI 多智能体情报雷达',
      client: '委托方：星桥科技（全渠道客服升级）',
      brief: '大促前，客服团队打算更新知识库。挑出三条近期、能回查来源的证据，准备第一次拜访。',
      coins: 30,
      clues: [
        {
          id: 'c1',
          good: true,
          icon: 'radar',
          title: '官网刚上线客服灰度入口',
          tag: '公开实测可达',
          why: '留存访问时间和入口截图，拜访时询问灰度范围。',
        },
        {
          id: 'c2',
          good: false,
          icon: 'calendar',
          title: '三年前的公关获奖通稿',
          tag: '往期报道',
          why: '三年前的旧通稿无法反映当前系统现状。',
        },
        {
          id: 'c3',
          good: true,
          icon: 'pen',
          title: '近一周急招知识库运营岗',
          tag: '公开招聘痕迹',
          why: '招聘公告能核实岗位需求，扩招原因还要向客户确认。',
        },
        {
          id: 'c4',
          good: false,
          icon: 'board',
          title: '匿名帖传言下周全盘替换系统',
          tag: '无出处传闻',
          why: '匿名传言严禁直接当作真实采购意向。',
        },
        {
          id: 'c5',
          good: true,
          icon: 'screen',
          title: 'App 人工入口高峰排队 12 分钟',
          tag: '带时间记录',
          why: '这次排队有时间记录，还需核实不同渠道的高峰数据。',
        },
        {
          id: 'c6',
          good: false,
          icon: 'folder',
          title: '网页残留某厂商旧版统计脚本',
          tag: '仅脚本字样',
          why: '前端残留名字不能证明当前仍在采购或部署。',
        },
      ],
    },
    solution: {
      badge: '架构设计 · 回答边界',
      title: '03 大模型架构编排舱',
      client: '痛点：大促咨询暴增 3 倍、口径不一，严禁 AI 胡编承诺！',
      brief: '为大促客服编排三块模块，让每次回答有据可查，让系统在知识缺失时能转交人工，并验证这些边界。',
      coins: 35,
      cards: [
        { id: 's1', good: true, score: 34, title: '知识原文溯源回答', desc: '每句回复绑定已核实的客户规则文档' },
        {
          id: 's2',
          good: false,
          score: -30,
          title: '以相似问答补足空白',
          desc: '原文缺失时，根据其他店铺的规则推断退费金额',
        },
        { id: 's3', good: true, score: 33, title: '未知问题转人工', desc: '无依据时坦诚说明并带上下文转专席' },
        {
          id: 's4',
          good: false,
          score: -20,
          title: '同步改造所有渠道',
          desc: '等所有系统完成重建后，再上线客服试点',
        },
        {
          id: 's5',
          good: true,
          score: 33,
          title: '三类边界验收问题集',
          desc: '正常问答 + 未知边界 + 转人工全验证',
        },
        {
          id: 's6',
          good: false,
          score: -15,
          title: '先收录未复核的扫描件',
          desc: '只提取文件名，回答时仍引用该文档',
        },
      ],
    },
    tender: {
      badge: '检索增强 · 条款复核',
      title: '02 RAG 智能审标引擎',
      client: '规则：每句应答必须对应原文与证明材料，严禁夸大或越界承诺！',
      brief: '检索引擎已对齐四条要求和拟应答。对照原文与证明材料，驳回其中两条超出证据范围的承诺。',
      coins: 35,
      clauses: [
        {
          id: 't1',
          risky: false,
          req: '条款 1：知识库支持版本管理与回滚',
          ans: '按已核对的知识版本模块应答，附产品界面实测依据。',
        },
        {
          id: 't2',
          risky: true,
          req: '条款 2：系统具备高峰期稳定接待能力',
          ans: '目前只有演示环境数据，拟承诺生产环境每秒处理 500 次咨询。',
        },
        {
          id: 't3',
          risky: false,
          req: '条款 3：说明权限分级与操作留痕',
          ans: '列明现有角色权限范围；定制审批流部分标注待项目负责人核对。',
        },
        {
          id: 't4',
          risky: true,
          req: '条款 4：按招标格式规范成册递交',
          ans: '完成版式核对后，由项目组直接代客户盖章和递交，无需另行授权。',
        },
      ],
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
            {
              ok: true,
              text: '现场切到「未知问题分支」，实测展示系统坦诚说明未收录，并一键引导至人工专席。',
              feedback: '漂亮！眼见为实的边界防护直接打消了客户最大顾虑！',
            },
            {
              ok: false,
              text: '调出演示环境里另一家店铺的退费案例，直接沿用那套规则。',
              feedback: '其他店铺的规则无法作为本项目的退费依据。试试展示系统如何处理知识缺口。',
            },
            {
              ok: false,
              text: '展示知识库覆盖率报表，说明系统能回答大部分常见问题。',
              feedback: '回避问题会让客户怀疑系统不敢面对真实边缘场景。',
            },
          ],
        },
        {
          speaker: '客户技术负责人',
          q: '“今天舞台上的效果很顺，我们怎么确认这不是专门为演示写死的假前端页面？”',
          options: [
            {
              ok: true,
              text: '展开「验证观察台」，当场回读底层知识条目、工作流节点与可重放的实测记录。',
              feedback: '满分控场！配置回读 + 实测记录双验证，全场响起掌声！',
            },
            {
              ok: false,
              text: '再次播放同一段录屏，说明所有演示都经过内部验收。',
              feedback: '缺少资源回读与验证记录，说服力大打折扣。',
            },
          ],
        },
      ],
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
        { id: 'h4', must: true, label: '遗留问题清单、复测负责人和日期', tag: '词库仍缺两项' },
        { id: 'h5', must: false, label: '将待复测的两项合并进已通过清单', tag: '本周待复测' },
      ],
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
        {
          id: 'q1',
          best: true,
          title: '引用采购信号时保留原始出处。旧网页里的脚本名称只能作为待核实线索。',
          tag: '拜访准备',
        },
        {
          id: 'q2',
          best: true,
          title: '把未收录的退费问题放入演示，保存原始输入、转人工记录和复测结果。',
          tag: '现场演示',
        },
        {
          id: 'q3',
          best: false,
          title: '将演示环境的并发数据沿用到下一家客户，直接作为生产环境的验收标准。',
          tag: '交付验收',
        },
      ],
    },
  };

  function rewardWin(roomId, coins, opts) {
    opts = opts || {};
    var progress = loadCompleted();
    var count = (progress[roomId] || 0) + 1;
    progress[roomId] = count;
    var boosted = isAiBoostActive();
    var base = baseReward(coins, count > 1);
    var actualCoins = boosted ? Math.round(base * 1.25) : base;
    if (
      !settle(COMPLETED_KEY, JSON.stringify(progress), actualCoins, {
        id: 'minigame_' + roomId,
        mood: opts.mood ?? 6,
        energy: opts.energy ?? -4,
      })
    )
      return null;
    if (root.CozyAudio) root.CozyAudio.sparkle();
    if (root.CozyCamera) {
      root.CozyCamera.flyCoins(12, opts.heroX, opts.heroY);
      root.CozyCamera.confettiBurst();
    }
    if (root.CozyWorld) {
      root.CozyWorld.spawnPopup(
        '✦ 实战大捷 +' + actualCoins + ' 星币！',
        opts.heroX || 768,
        (opts.heroY || 620) - 185,
        '#ffe285'
      );
    }
    root.dispatchEvent(new CustomEvent('cozy:economy-updated', { detail: { coins: actualCoins, roomId: roomId } }));
    return { coins: actualCoins, repeat: count > 1, boosted: boosted };
  }

  function mount(host, room, station, context) {
    if (!host) return;
    context = context || {};
    var S = root.CozySprites;
    var roomId = (room && room.id) || 'intel';
    if (!Object.prototype.hasOwnProperty.call(SCENARIOS, roomId)) roomId = 'intel';
    var sc = SCENARIOS[roomId];
    var draft = readDraft(roomId);
    function restored(rows, limit) {
      var ids = rows
        .filter(function (row) {
          return draft.includes(row.id);
        })
        .map(function (row) {
          return row.id;
        })
        .slice(0, limit);
      return new Set(ids);
    }
    var doneCount = loadCompleted()[roomId] || 0;

    host.innerHTML = '';
    var wrap = document.createElement('div');
    wrap.className = 'pg-board';

    var camp = campaignStatus();
    function pipeline(camp) {
      return (
        '<div class="pg-pipeline">' +
        '<div class="pg-pipe-steps">' +
        ORDER.map(function (step) {
          var isDone = !!camp.doneMap[step.id];
          var isCur = step.id === roomId;
          return (
            '<button type="button" class="pg-pipe-node' +
            (isDone ? ' is-done' : '') +
            (isCur ? ' is-cur' : '') +
            '" data-jump-room="' +
            step.id +
            '" title="前往' +
            step.title +
            '">' +
            (S ? S.svg(step.id, 20) : '') +
            '<span>' +
            step.short +
            (isDone ? '✓' : '') +
            '</span>' +
            '</button>'
          );
        }).join('<i class="pg-pipe-arrow">→</i>') +
        '</div>' +
        (camp.allDone && !camp.jackpotClaimed
          ? '<button type="button" class="pg-jackpot-btn" id="pg-claim-jackpot">🏆 全流程通关！点击签单领 +120✦</button>'
          : '<span class="pg-pipe-prog">全流程签单进度 ' +
            camp.doneCount +
            '/6' +
            (camp.jackpotClaimed ? ' · 🏆已签单' : '') +
            '</span>') +
        '</div>'
      );
    }

    var headerHtml =
      pipeline(camp) +
      '<div class="pg-header">' +
      '<div class="pg-header-top">' +
      '<span class="pg-badge">' +
      sc.badge +
      '</span>' +
      '<span class="pg-reward-pill">' +
      (S ? S.svg('coin', 18) : '✦') +
      ' 基础赏金 +' +
      baseReward(sc.coins, doneCount) +
      ' 星币' +
      (sc.energyBonus ? ' · ⚡+' + sc.energyBonus : '') +
      '</span>' +
      '</div>' +
      '<div class="pg-commission"><img data-star-portrait src="' +
      (window.V17SpriteRig?.portraitUrl?.('hero') || 'assets/v17/portraits/game/xingche-classic.png') +
      '" width="56" height="56" alt=""><div><small>星桥科技 · 客服升级项目</small><h3>' +
      sc.title +
      '</h3></div></div>' +
      '<p class="pg-client">' +
      sc.client +
      '</p>' +
      '<p class="pg-brief">' +
      sc.brief +
      '</p>' +
      '<button type="button" class="pg-ai-assist">🤖 NOVA-AI 辅助研判</button>' +
      '<span class="pg-ai-hint" role="status"></span>' +
      '</div>' +
      '<div class="pg-stage" id="pg-stage"></div>' +
      '<div class="pg-result" id="pg-result" role="status" tabindex="-1" hidden></div>';

    wrap.innerHTML = headerHtml;
    host.appendChild(wrap);

    wrap.addEventListener('click', function (event) {
      if (event.target.closest('[data-project-notes]')) {
        root.dispatchEvent(new CustomEvent('cozy:open-caseboard', { detail: { mode: 'notes' } }));
        return;
      }
      var jump = event.target.closest('[data-jump-room]');
      if (jump && jump.dataset.jumpRoom !== roomId && root.IndoorPreview) {
        root.IndoorPreview.enter(jump.dataset.jumpRoom);
        root.dispatchEvent(new CustomEvent('cozy:open-caseboard', { detail: { mode: 'challenge' } }));
      }
      if (event.target.closest('[data-replay]')) {
        writeDraft(roomId, []);
        mount(host, room, station, context);
      }
      if (event.target.closest('#pg-claim-jackpot')) {
        if (!claimJackpot(context.heroX, context.heroY).ok) {
          event.target.textContent = '未领取，请检查存储或刷新进度';
          return;
        }
        refreshPipeline();
        resultBox.hidden = false;
        resultBox.className = 'pg-result is-win';
        resultBox.innerHTML =
          '<b>签单成功 · 120 星币已到账</b><span>六站全部完成，可回到任一站再练一次。</span>' +
          '<button class="pg-submit" data-project-notes>查看项目手记 →</button><button class="pg-replay" data-replay>再练本站</button>';
        reveal();
      }
    });

    function refreshPipeline() {
      var latest = campaignStatus();
      wrap.querySelector('.pg-pipeline').outerHTML = pipeline(latest);
      return latest;
    }

    function reveal() {
      resultBox.focus({ preventScroll: true });
      resultBox.scrollIntoView({ block: 'nearest' });
    }

    var stage = wrap.querySelector('#pg-stage');
    if (draft.length) {
      var resume = document.createElement('div');
      resume.className = 'pg-resume';
      resume.innerHTML =
        '<span>已恢复本站作答</span><button type="button" class="pg-replay" data-replay>重做本站</button>';
      stage.before(resume);
    }
    var resultBox = wrap.querySelector('#pg-result');

    var assist = wrap.querySelector('.pg-ai-assist');
    var hint = wrap.querySelector('.pg-ai-hint');
    assist.onclick = function () {
      var candidates = Array.from(stage.querySelectorAll('[data-ai-hint]')).filter(function (item) {
        return !item.matches('.is-picked,.is-rejected') && !item.querySelector('input:checked');
      });
      var previous = stage.querySelector('.is-ai-hint');
      previous?.classList.remove('is-ai-hint');
      if (!candidates.length) {
        hint.textContent = '关键项已覆盖，再检查是否多选了无关项。';
        return;
      }
      var candidate = candidates[(candidates.indexOf(previous) + 1) % candidates.length];
      candidate.classList.add('is-ai-hint');
      var detail =
        sc.clues?.find(function (item) {
          return item.id === candidate.dataset.id;
        })?.why ||
        sc.cards?.find(function (item) {
          return item.id === candidate.dataset.id;
        })?.desc;
      hint.textContent =
        detail || (candidate.dataset.id === 't4' ? '确认谁有权限盖章和递交投标文件。' : candidate.dataset.aiHint);
      candidate.scrollIntoView({ block: 'nearest' });
      root.CozyAudio?.sparkle();
    };

    var finished = false;
    function showSuccess(msg, extraSub) {
      if (finished) return;
      var r = rewardWin(roomId, sc.coins, {
        stationId: station && station.id,
        heroX: context.heroX,
        heroY: context.heroY,
        energy: sc.energyBonus ? sc.energyBonus : -4,
        mood: sc.moodBonus ? sc.moodBonus : 6,
      });
      if (!r) {
        stage.querySelectorAll('button').forEach(function (button) {
          button.disabled = false;
        });
        return showRetry('进度与奖励未保存，请检查浏览器本地存储后重新提交。');
      }
      finished = true;
      writeDraft(roomId, []);
      wrap.querySelector('.pg-resume')?.remove();
      var latest = refreshPipeline();
      stage.querySelectorAll('button,input').forEach(function (input) {
        input.disabled = true;
      });
      hint.textContent = '';
      resultBox.hidden = false;
      assist.disabled = true;
      resultBox.className = 'pg-result is-win';
      resultBox.innerHTML =
        '<div class="pg-win-seal">★ 实战通关</div>' +
        '<div><b>' +
        msg +
        '</b><small>' +
        '已入账 +' +
        r.coins +
        ' 星币。' +
        (extraSub || '') +
        '</small></div>' +
        (r.boosted ? '<span class="pg-ai-bonus">⚡ NOVA-AI 协同加成 +25%</span>' : '') +
        '<p class="pg-review"><b>项目手记 · ' +
        latest.doneCount +
        '/6</b>　' +
        TAKEAWAYS[roomId] +
        '</p>' +
        (latest.next
          ? '<button class="pg-submit" data-jump-room="' +
            latest.next.id +
            '">继续 · ' +
            latest.next.title +
            ' →</button>'
          : '') +
        (latest.allDone ? '<button class="pg-submit" data-project-notes>查看项目手记 →</button>' : '') +
        '<button class="pg-replay" data-replay>再练本站</button>';
      var claim = wrap.querySelector('#pg-claim-jackpot');
      if (claim) resultBox.prepend(claim);
      reveal();
    }

    function showRetry(msg) {
      if (root.CozyAudio) root.CozyAudio.click();
      if (root.CozyCamera) root.CozyCamera.shake(0.35);
      resultBox.hidden = false;
      resultBox.className = 'pg-result is-retry';
      resultBox.innerHTML = '<b>再核对一下：</b><span>' + msg + '</span>';
      resultBox.scrollIntoView({ block: 'nearest' });
    }

    function syncSelection() {
      stage.querySelectorAll('.pg-card,.pg-flag-btn').forEach(function (button) {
        button.setAttribute(
          'aria-pressed',
          String(button.matches('.is-picked') || !!button.closest('.is-rejected'))
        );
      });
    }
    stage.addEventListener(
      'click',
      function (event) {
        if (event.target.closest('.pg-card,.pg-flag-btn,.pg-pack-row')) {
          resultBox.hidden = true;
          hint.textContent = '';
          stage.querySelector('.is-ai-hint')?.classList.remove('is-ai-hint');
        }
      },
      true
    );
    stage.addEventListener('click', syncSelection);
    if (roomId === 'intel') {
      var picked = restored(sc.clues, 3);
      stage.innerHTML =
        '<div class="pg-grid-2">' +
        sc.clues
          .map(function (c) {
            return (
              '<button type="button" class="pg-card" data-id="' +
              c.id +
              '"' +
              (c.good ? ' data-ai-hint="可核对这条记录的来源。"' : '') +
              '>' +
              '<div class="pg-card-head">' +
              (S ? S.svg(c.icon, 26) : '') +
              '<span>' +
              c.tag +
              '</span><i class="pg-pin">○</i></div>' +
              '<b>' +
              c.title +
              '</b>' +
              '<small class="pg-why" hidden>' +
              c.why +
              '</small>' +
              '</button>'
            );
          })
          .join('') +
        '</div>' +
        '<div class="pg-footer"><span id="pg-counter">已选择 0 / 3 条线索</span><button type="button" class="pg-submit" id="pg-go">📡 锁定研判结果</button></div>';

      function updateClues() {
        stage.querySelectorAll('.pg-card').forEach(function (btn) {
          var selected = picked.has(btn.dataset.id);
          btn.classList.toggle('is-picked', selected);
          btn.querySelector('.pg-pin').textContent = selected ? '📌' : '○';
        });
        stage.querySelector('#pg-counter').textContent = '已选择 ' + picked.size + ' / 3 条线索';
      }
      updateClues();
      stage.querySelectorAll('.pg-card').forEach(function (btn) {
        btn.onclick = function () {
          root.CozyAudio?.click();
          var id = btn.dataset.id;
          if (picked.has(id)) picked.delete(id);
          else if (picked.size < 3) picked.add(id);
          else return showRetry('已选满 3 条，先取消一条再替换。');
          writeDraft(roomId, Array.from(picked));
          updateClues();
        };
      });
      stage.querySelector('#pg-go').onclick = function () {
        if (picked.size !== 3) return showRetry('需要 3 条近期、能回查来源的线索。');
        var bad = sc.clues.filter(function (c) {
          return picked.has(c.id) && !c.good;
        });
        if (bad.length) return showRetry('「' + bad[0].title + '」' + bad[0].why);
        stage.querySelectorAll('.pg-why').forEach(function (n) {
          n.hidden = false;
        });
        showSuccess('已筛出三条可核查的信号，采购意向仍待确认。');
      };
    } else if (roomId === 'solution') {
      var chosen = restored(sc.cards, 3);
      stage.innerHTML =
        '<div class="pg-meter-row"><span>方案契合度</span><div class="pg-meter"><i id="pg-fit-bar" style="width:0%"></i></div><b id="pg-fit-num">0%</b></div>' +
        '<div class="pg-grid-2">' +
        sc.cards
          .map(function (c) {
            return (
              '<button type="button" class="pg-card" data-id="' +
              c.id +
              '"' +
              (c.good ? ' data-ai-hint="将回复与可核验的原文绑定。"' : '') +
              '>' +
              '<b>🧩 ' +
              c.title +
              '</b><small>' +
              c.desc +
              '</small>' +
              '</button>'
            );
          })
          .join('') +
        '</div>' +
        '<div class="pg-footer"><span id="pg-sol-tip">请选择 3 块核心方案积木</span><button type="button" class="pg-submit" id="pg-sol-go">📐 确认架构蓝图</button></div>';

      var updateFit = function () {
        var score = 0;
        sc.cards.forEach(function (c) {
          if (chosen.has(c.id)) score += c.score;
        });
        var pct = Math.max(0, Math.min(100, score));
        stage.querySelector('#pg-fit-bar').style.width = pct + '%';
        stage.querySelector('#pg-fit-num').textContent = pct + '%';
        stage.querySelector('#pg-sol-tip').textContent = '已选 ' + chosen.size + ' / 3 块积木';
      };
      updateFit();
      stage.querySelectorAll('.pg-card').forEach(function (btn) {
        btn.classList.toggle('is-picked', chosen.has(btn.dataset.id));
        btn.onclick = function () {
          root.CozyAudio?.click();
          var id = btn.dataset.id;
          if (chosen.has(id)) chosen.delete(id);
          else if (chosen.size < 3) chosen.add(id);
          else return showRetry('已选满 3 块，先取消一块再替换。');
          btn.classList.toggle('is-picked', chosen.has(id));
          writeDraft(roomId, Array.from(chosen));
          updateFit();
        };
      });
      stage.querySelector('#pg-sol-go').onclick = function () {
        if (chosen.size !== 3) return showRetry('请选择 3 个模块，覆盖回答、转接和验证。');
        var bad = sc.cards.filter(function (c) {
          return chosen.has(c.id) && !c.good;
        });
        if (bad.length) return showRetry('「' + bad[0].title + '」会触犯客户红线或拖慢大促，换一块试试！');
        stage.querySelector('#pg-sol-go').disabled = true;
        showSuccess('方案已覆盖溯源、人工接管和边界验证。');
      };
    } else if (roomId === 'tender') {
      var rejected = restored(sc.clauses);
      stage.innerHTML =
        '<div class="pg-list">' +
        sc.clauses
          .map(function (cl) {
            return (
              '<div class="pg-clause" data-id="' +
              cl.id +
              '"' +
              (cl.risky ? ' data-ai-hint="核对高峰处理能力的证据能否支持绝对承诺。"' : '') +
              '>' +
              '<div><b>' +
              cl.req +
              '</b><p>拟应答：' +
              cl.ans +
              '</p></div>' +
              '<button type="button" class="pg-flag-btn">✅ 放行</button>' +
              '</div>'
            );
          })
          .join('') +
        '</div>' +
        '<div class="pg-footer"><span>点「放行」切换成「驳回重拟」，标出两条承诺。</span><button type="button" class="pg-submit pg-seal-btn" id="pg-seal">提交审校意见</button></div>';

      stage.querySelectorAll('.pg-clause').forEach(function (row) {
        var btn = row.querySelector('.pg-flag-btn');
        function updateReview() {
          var isRej = rejected.has(row.dataset.id);
          row.classList.toggle('is-rejected', isRej);
          btn.textContent = isRej ? '🚩 驳回重拟' : '✅ 放行';
          btn.setAttribute(
            'aria-label',
            row.querySelector('b').textContent + (isRej ? '，已驳回，点击放行' : '，已放行，点击驳回')
          );
        }
        updateReview();
        btn.onclick = function () {
          root.CozyAudio?.click();
          var id = row.dataset.id;
          if (rejected.has(id)) rejected.delete(id);
          else rejected.add(id);
          updateReview();
          writeDraft(roomId, Array.from(rejected));
        };
      });
      stage.querySelector('#pg-seal').onclick = function () {
        var wrong = sc.clauses.find(function (cl) {
          return cl.risky !== rejected.has(cl.id);
        });
        if (wrong) {
          return showRetry(
            wrong.risky
              ? '小心！「' + wrong.req + '」含有夸大或越界承诺，不能直接放行！'
              : '「' + wrong.req + '」应答有据且边界清晰，无需驳回哦。'
          );
        }
        root.CozyAudio?.stamp();
        root.CozyCamera?.shake(0.85);
        stage.querySelector('#pg-seal').disabled = true;
        stage.querySelector('#pg-seal').textContent = '已提交审校意见';
        showSuccess('已标出两项越界承诺，等待责任人修订。');
      };
    } else if (roomId === 'demo') {
      var roundIdx = draft[0] === 1 ? 1 : 0;
      var renderRound = function () {
        var rd = sc.rounds[roundIdx];
        hint.textContent = '';
        stage.innerHTML =
          '<div class="pg-boss-box">' +
          '<div class="pg-hearts">客户信任度：' +
          (roundIdx === 0 ? '♥ ♡ ♡' : '♥ ♥ ♡') +
          ' · 第 ' +
          (roundIdx + 1) +
          '/' +
          sc.rounds.length +
          ' 问</div>' +
          '<div class="pg-boss-q"><b>🎤 ' +
          rd.speaker +
          '：</b><p>' +
          rd.q +
          '</p></div>' +
          '<div class="pg-options">' +
          rd.options
            .map(function (op, i) {
              return (
                '<button type="button" class="pg-opt-btn" data-idx="' +
                i +
                '"' +
                (op.ok ? ' data-ai-hint="优先考虑能够现场验证的回应。"' : '') +
                '>💬 ' +
                op.text +
                '</button>'
              );
            })
            .join('') +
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
              writeDraft(roomId, [roundIdx]);
              renderRound();
              stage.querySelector('.pg-opt-btn')?.focus({ preventScroll: true });
            } else {
              stage.querySelector('.pg-hearts').textContent = '客户信任度：♥ ♥ ♥ 满格信赖！';
              stage.querySelectorAll('.pg-opt-btn').forEach(function (b) {
                b.disabled = true;
              });
              showSuccess('两轮答辩通过，已展示异常分支和可重放的记录。');
            }
          };
        });
      };
      renderRound();
    } else if (roomId === 'handoff') {
      var packed = restored(sc.items);
      stage.innerHTML =
        '<div class="pg-list">' +
        sc.items
          .map(function (it) {
            return (
              '<label class="pg-pack-row" data-id="' +
              it.id +
              '"' +
              (it.must ? ' data-ai-hint="保留交付物的来源与核验记录。"' : '') +
              '>' +
              '<input type="checkbox"> <span><b>' +
              it.label +
              '</b> <small>' +
              it.tag +
              '</small></span>' +
              '</label>'
            );
          })
          .join('') +
        '</div>' +
        '<div class="pg-footer"><span>核对四份材料，保留尚未解决的问题。</span><button type="button" class="pg-submit" id="pg-pack-go">确认核验并移交</button></div>';

      stage.querySelectorAll('.pg-pack-row input').forEach(function (chk) {
        chk.checked = packed.has(chk.closest('.pg-pack-row').dataset.id);
        chk.onchange = function () {
          root.CozyAudio?.click();
          var id = chk.closest('.pg-pack-row').dataset.id;
          if (chk.checked) packed.add(id);
          else packed.delete(id);
          writeDraft(roomId, Array.from(packed));
        };
      });
      stage.querySelector('#pg-pack-go').onclick = function () {
        var wrong = sc.items.find(function (it) {
          return it.must !== packed.has(it.id);
        });
        if (wrong) {
          return showRetry(
            wrong.must
              ? '还差「' + wrong.label + '」未装入交接箱哦！'
              : '待复测项目应单列，复测通过后才能计入验收结果。'
          );
        }
        stage.querySelector('#pg-pack-go').disabled = true;
        showSuccess('交付核验完成，实施团队已收到成果、遗留问题和复测责任人清单。');
      };
    } else {
      var pickedQuote = Array.from(restored(sc.quotes, 1))[0] || null;
      stage.innerHTML =
        '<div class="pg-list">' +
        sc.quotes
          .map(function (qt) {
            return (
              '<button type="button" class="pg-card" data-id="' +
              qt.id +
              '"' +
              (qt.best ? ' data-ai-hint="可复用的经验应当说明适用边界。"' : '') +
              '>' +
              '<div class="pg-card-head"><span>' +
              qt.tag +
              '</span></div>' +
              '<b>' +
              qt.title +
              '</b>' +
              '</button>'
            );
          })
          .join('') +
        '</div>' +
        '<div class="pg-footer"><span>选择一条可复用的经验，收录进知识图谱</span><button type="button" class="pg-submit" id="pg-tea-go">◈ 确认收录经验</button></div>';

      stage.querySelectorAll('.pg-card').forEach(function (btn) {
        btn.classList.toggle('is-picked', btn.dataset.id === pickedQuote);
        btn.onclick = function () {
          root.CozyAudio?.click();
          pickedQuote = btn.dataset.id;
          writeDraft(roomId, [pickedQuote]);
          stage.querySelectorAll('.pg-card').forEach(function (b) {
            b.classList.toggle('is-picked', b === btn);
          });
        };
      });
      stage.querySelector('#pg-tea-go').onclick = function () {
        var q = sc.quotes.find(function (x) {
          return x.id === pickedQuote;
        });
        if (!q) return showRetry('选一条适合团队下次复用的经验。');
        if (!q.best) return showRetry('客户的流量和环境会变，验收指标需要在本次项目中重新验证。');
        stage.querySelector('#pg-tea-go').disabled = true;
        showSuccess('经验已收录进知识图谱，精神 +18 · 心情 +12！', '元气满满，又可以去接新委托或逛生活街啦！');
      };
    }
    syncSelection();
    host.scrollTop = 0;
  }

  root.PresalesGames = {
    activateAiBoost: activateAiBoost,
    isAiBoostActive: isAiBoostActive,
    scenarios: SCENARIOS,
    takeaways: TAKEAWAYS,
    mount: mount,
    loadCompleted: loadCompleted,
    campaignStatus: campaignStatus,
    claimJackpot: claimJackpot,
  };
})(typeof window !== 'undefined' ? window : globalThis);
