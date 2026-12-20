// Authoring aids for the fictional Starbridge case. Examples never overwrite
// a player's answers, trigger game rewards, or enter the exported notes.
(function (root) {
  'use strict';
  const examples = {
    'intel-research':
      '先问客服主管三个问题。大促前最忙的是哪个时段？退款咨询占比多少？没有答案的请求交给谁？每项都要补一份可回查的依据。',
    'intel-demand':
      '保留「排队时长增加」这条有日期的反馈。它能说明用户遇到过等待，但样本量和整体趋势还要看客服后台。',
    'intel-feed': '本周官网出现新的客服入口。已确认页面可打开，覆盖地区、启用时间和运营团队还需访谈确认。',
    'intel-brand': '从 Web 入口出发，记录打开方式和测试时间。把登录后的服务能力标成待核对，避免给未测功能打分。',
    'intel-supplier': '看见某产品的页面组件只能确认技术线索。向客户核对授权主体与服务合同后，再更新供应商关系。',
    'intel-capture': '保留网页地址、时间和脱敏截图。移动端在相同场景重测，单列入口差异，把原始记录与分析结论分开。',
    'intel-library': '以「退款政策」为关键词，先找到当前生效版本，再核对适用渠道、发布日期和答疑责任人。',
    'tender-project':
      '项目名可写「星桥科技客服升级演练」。由售前负责人管理，目标是在大促前验证退款答疑与转人工两条路径。',
    'tender-files': '标明采购要求的版本与页码。拿到澄清函后，把对应条款更新为最新口径，保留旧文档的索引。',
    'tender-split': '把「高峰时及时答复」拆成峰值并发、响应时长和测试环境三个问题，保留各自对应的原文段落。',
    'tender-proof': '为知识溯源条款关联一份脱敏截图和一段回放。由产品同事核对版本，测试同事复测后再确认。',
    'tender-answer': '回复可写「在约定知识范围内提供原文引用，未命中时转人工。并发上限以双方确认的压测报告为准。」',
    'tender-review': '正文承诺 2 秒响应，附件却只有单用户截图。把这一项留空，补充峰值条件和测试报告后再提交。',
    'tender-export': '选择采购方提供的模板，导出前核对目录、条款编号、附件版本和签章页，把未确认项留在内部草稿。',
    'solution-project': '打开星桥客服演示项目，先核对材料是否属于本次版本，再确认三条演示路径的负责人。',
    'solution-material': '访谈纪要可用来理解业务痛点。退款条件需要绑定已生效的制度文件，避免把口头描述写成政策。',
    'solution-goal': '大促高峰时，用户能查到退款依据。知识库缺失或规则冲突时，接受人工转接并带走问题上下文。',
    'solution-spec':
      '输入「拆封后还能退吗」，检索有效政策并附出处。若适用品类不明，先追问品类，证据不足时交给人工。',
    'solution-confirm': '逐项确认正常命中、未知问题、转人工三条路径。标明演示数据范围，单列尚未接入的真实接口。',
    'demo-target': '选用隔离的演示环境，核对租户、测试账号和脱敏样本。先确认有权限清理临时资源。',
    'demo-build': '导入脱敏退款条款，在工作流里配置引用和兜底，再逐一核对检索结果、答复片段和转接记录。',
    'demo-stage': '请客户先试一条有答案的退款问题，再试过期条款和未知品类。每次都打开引用，解释何时要人工介入。',
    'demo-validate': '记录「七日退款」的提问、引用段落和实际答复。若引用指向旧政策，标记待修复并保留复测条件。',
    'demo-record': '按用例编号保存输入、预期、实际结果和证据。把转接失败分给值班工程师，约定次日复测。',
    'handoff-archive': '归档需求纪要、材料目录、配置说明、验证记录和风险清单。每项附版本、负责人和更新日期。',
    'handoff-report': '本轮演练覆盖退款答疑和缺失知识处理。人工转接依赖工单系统联调，完成联调后才能核验实际流转。',
    'handoff-folder': '把原始资料、演示配置、验证证据分目录保存。先移除密钥和未脱敏日志，再核对交接权限。',
    'handoff-owner': '售前移交方案与遗留清单，实施负责人复核演示环境。接收人核实版本后再填写签收日期。',
    'handoff-issues': '新增「售后词库缺少拆封同义词」。由客服运营补词，测试同事周五前用十条脱敏咨询复测。',
    'library-daily': '今天核对了退款政策来源，补齐两条演示用例。转接接口权限仍待确认，明早请实施负责人协调。',
    'library-weekly': '本周交付三条用例和一份风险清单。下周先确认接口权限，再安排峰值压测和转接复测。',
    'library-case': '适合复用的是「有依据再答、未知转人工」的验证方法。政策内容和并发规模需要在新客户处重新确认。',
    'library-knowledge': '在鉴权条目中记录授权范围、失效策略和文档版本。分享示例时使用占位符，避免写入真实凭证。',
    'library-output': '为方案稿、演示脚本和交接清单各建一个索引项，标明版本和最后核对时间，归档后保留修改记录。',
  };
  const guidance = {
    'intel-supplier': [
      '写下品牌名称和本次调查范围。',
      '保留可访问的地址和发现时间。',
      '记录识别产品的依据，例如组件名称。',
      '列出需要向客户核实的授权、采购与部署关系。',
    ],
    'tender-split': [
      '选定当前生效的文件版本。',
      '每条原文拆成一个可核验的要求。',
      '标出约束、证明方式和对应页码。',
      '缺少条件的条款先进入澄清清单。',
    ],
    'demo-build': [
      '准备已脱敏、带生效日期的退款制度。',
      '约定知识检索、补充提问和人工转接的顺序。',
      '设置答复范围与未知问题的处理方式。',
      '逐条核对配置，并用正常和异常用例复测。',
    ],
  };
  function sections(rooms, progress, readDraft) {
    return rooms.map((room) => ({
      id: room.id,
      title: room.title,
      host: room.npcName,
      count: progress.doneMap[room.id] || 0,
      takeaway: root.PresalesGames.takeaways[room.id],
      notes: room.stations.flatMap((s) => {
        const draft = readDraft(s.id);
        if (!draft) return [];
        const parts = [];
        const add = (label, value) => {
          if (typeof value === 'string' && value.trim()) parts.push([label, value.trim()]);
        };
        s.fields.forEach((field, i) => add(field.label, draft['field:' + i]));
        add('演练总结', draft.article);
        add('筛选', draft.filter);
        if (s.kind === 'review') {
          const selected = s.checks.filter((_, i) => draft['check:' + i]);
          add('审校进度', selected.length + ' / ' + s.checks.length + ' 项');
          add('待核对', s.checks.filter((_, i) => !draft['check:' + i]).join('、'));
        }
        if (s.kind === 'timeline') add('当前步骤', s.steps[draft.step]);
        if (s.kind === 'matrix' && /^\d+:\d+$/.test(draft.matrix || '')) {
          const [row, col] = draft.matrix.split(':').map(Number);
          if (s.rows[row] && s.columns[col])
            add('重点', s.rows[row][0] + ' · ' + s.columns[col] + ' · ' + s.rows[row][col]);
        }
        add('下一步', draft.memo);
        return [{ id: s.id, title: s.title, parts }];
      }),
    }));
  }
  function board() {
    const progress = root.PresalesGames.campaignStatus();
    const pages = sections(root.RoomData.rooms, progress, root.Workbench.saved);
    return { pages, progress, total: pages.reduce((n, r) => n + r.notes.length, 0) };
  }
  function markdown({ pages, progress, total }) {
    const lines = [
      '# 星桥科技 · 客服升级项目手记',
      '',
      '本地虚构案例演练，仅供复盘。',
      '',
      '已完成 ' + progress.doneCount + ' / ' + pages.length + ' 站 · ' + total + ' 份工位草稿',
      '',
    ];
    for (const p of pages) {
      lines.push('## ' + p.title + (p.count ? ' · 已完成' : ' · 待演练'), '');
      if (p.count) lines.push(p.takeaway, '');
      for (const n of p.notes) {
        lines.push('### ' + n.title, '');
        for (const [label, value] of n.parts) lines.push('**' + label + '**', '', value, '');
        if (!n.parts.length) lines.push('已保存工位记录，暂无补充笔记。', '');
      }
    }
    return lines.join('\n');
  }
  function render(host) {
    const report = board();
    const { pages, progress, total } = report;
    const add = (tag, parent, className, content) => {
      const node = document.createElement(tag);
      node.className = className;
      if (content != null) node.textContent = content;
      parent.append(node);
      return node;
    };
    host.replaceChildren();
    const head = add('header', host, 'project-book-head');
    add('small', head, '', '星桥科技  /  客服升级项目');
    add('h2', head, '', '我的项目手记');
    add('p', head, '', '已完成 ' + progress.doneCount + ' / ' + pages.length + ' 站 · 已保存 ' + total + ' 份草稿');
    const download = add('button', head, 'book-export', '导出项目手记 ↓');
    download.type = 'button';
    download.onclick = () => root.Workbench.download('星桥科技_项目手记', markdown(report));
    const help = add(
      'p',
      host,
      'book-hint',
      '通关后可回看要点。点击工位的「保存草稿」，把笔记收进这里。导出文件会包含已保存的填写内容。'
    );
    help.id = 'book-export-range';
    download.setAttribute('aria-describedby', help.id);
    const list = add('section', host, 'book-list');
    pages.forEach((page, i) => {
      const card = add('article', list, 'book-card' + (page.count ? ' is-complete' : ''));
      const title = add('header', card, '');
      add('span', title, 'book-number', '0' + (i + 1));
      add('h3', title, '', page.title);
      add('span', title, 'book-status', page.count ? '已完成' : '待演练');
      add('p', card, '', page.count ? page.takeaway : root.PresalesGames.scenarios[page.id].brief);
      for (const note of page.notes) {
        const entry = add('details', card, 'book-entry');
        add('summary', entry, '', note.title);
        for (const [label, value] of note.parts) {
          add('b', entry, '', label);
          add('p', entry, '', value);
        }
        const open = add('button', entry, 'book-link', '回到工位');
        open.onclick = () => {
          root.dispatchEvent(new CustomEvent('cozy:close-board'));
          root.IndoorPreview.enter(page.id, note.id);
        };
      }
      const resume = add('button', card, 'book-visit', page.count ? '再练一次' : '开始演练');
      resume.type = 'button';
      resume.onclick = () => {
        root.IndoorPreview.enter(page.id);
        root.dispatchEvent(new CustomEvent('cozy:open-caseboard', { detail: { mode: 'challenge', reset: true } }));
      };
    });
  }
  root.ProjectNotes = { examples, guidance, sections, board, markdown, render };
})(window);
