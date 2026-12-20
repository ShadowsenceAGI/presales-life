/* Local-only workbench renderer. It never calls an external product or service. */
(function () {
  'use strict';
  const KEY = (id) => `xingxun-workbench:${id}`;
  const text = (value) => (value == null ? '' : String(value));
  const el = (tag, className, content) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content != null) node.textContent = text(content);
    return node;
  };
  const scratchKey = (id) => 'xingxun-workbench-session:' + id;
  const fallback = new Map();
  function read(id, temporary = false) {
    try {
      const raw = temporary ? sessionStorage.getItem(scratchKey(id)) : localStorage.getItem(KEY(id));
      if (!raw) return null;
      const value = JSON.parse(raw);
      if (!value || Array.isArray(value) || typeof value !== 'object') return null;
      const fields = Object.entries(value).filter(
        ([key, v]) =>
          (/^(field:\d+|article|memo|filter|matrix)$/.test(key) && typeof v === 'string') ||
          (/^check:\d+$/.test(key) && typeof v === 'boolean') ||
          (key === 'step' && Number.isInteger(v))
      );
      return Object.fromEntries(fields);
    } catch {
      return null;
    }
  }
  function keep(id, current) {
    if (current) fallback.set(id, current);
    else fallback.delete(id);
    try {
      if (current) sessionStorage.setItem(scratchKey(id), JSON.stringify(current));
      else sessionStorage.removeItem(scratchKey(id));
      return true;
    } catch {
      return false;
    }
  }
  function save(id, value) {
    try {
      localStorage.setItem(KEY(id), JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }
  function getValue(station, draft, key, fallback = '') {
    return draft[key] ?? station?.[key] ?? fallback;
  }
  function field(field, value, key) {
    const label = el('label', 'wb__field', field.label);
    const input = document.createElement(field.multiline ? 'textarea' : 'input');
    input.name = key;
    input.dataset.wbField = key;
    input.value = text(value ?? field.value ?? '');
    if (!field.multiline) input.type = 'text';
    label.append(input);
    return label;
  }
  function flow(station) {
    const process =
      {
        form: '填写与暂存',
        table: '筛选查看',
        matrix: '关系矩阵',
        review: '逐项审校',
        timeline: '步骤查看',
        article: '阅读与整理',
      }[station.kind] || '本地演练';
    const bar = el('div', 'wb__flow');
    [
      ['输入', station.prop || '本地材料'],
      ['过程', process],
      ['产出', station.output || '示例结果'],
    ].forEach(([name, value]) => {
      const card = el('div');
      card.append(el('small', '', name), el('b', '', value));
      bar.append(card);
    });
    return bar;
  }
  function tablePanel(station, ui) {
    const wrap = el('div');
    const filter = document.createElement('input');
    filter.className = 'wb__filter';
    filter.value = ui.filter || '';
    filter.dataset.wbField = 'filter';
    const count = el('small', 'wb__count');
    count.setAttribute('aria-live', 'polite');
    filter.placeholder = '筛选本页行…';
    filter.setAttribute('aria-label', '筛选本页表格');
    const area = el('div', 'wb__table-wrap');
    const draw = () => {
      area.replaceChildren();
      const table = document.createElement('table'),
        head = document.createElement('thead'),
        tr = document.createElement('tr');
      (station.columns || []).forEach((c) => tr.append(el('th', '', c)));
      head.append(tr);
      table.append(head);
      const body = document.createElement('tbody'),
        needle = filter.value.trim().toLowerCase();
      (station.rows || [])
        .filter((row) => !needle || row.some((cell) => text(cell).toLowerCase().includes(needle)))
        .forEach((row) => {
          const line = document.createElement('tr');
          row.forEach((cell) => line.append(el('td', '', cell)));
          body.append(line);
        });
      count.textContent = body.children.length + ' / ' + station.rows.length + ' 条材料';
      if (!body.children.length) {
        const row = document.createElement('tr'),
          cell = el('td', 'wb__empty', '本页没有匹配行。');
        cell.colSpan = Math.max(1, (station.columns || []).length);
        row.append(cell);
        body.append(row);
      }
      table.append(body);
      area.append(table);
    };
    filter.addEventListener('input', draw);
    draw();
    wrap.append(filter, count, area);
    return wrap;
  }
  function matrixPanel(station, ui) {
    const wrap = el('div'),
      area = el('div', 'wb__table-wrap'),
      table = document.createElement('table'),
      head = document.createElement('thead'),
      headRow = document.createElement('tr'),
      columns = (station.columns || []).slice();
    if (!columns.length) columns.push('项目', '关系');
    columns.forEach((column) => headRow.append(el('th', '', column)));
    head.append(headRow);
    table.append(head);
    const body = document.createElement('tbody'),
      detail = el('div', 'wb__detail', '点击矩阵单元格查看行、列和值。');
    (station.rows || []).forEach((row, rowIndex) => {
      const line = document.createElement('tr'),
        values = Array.isArray(row) ? row : [row];
      for (let colIndex = 0; colIndex < columns.length; colIndex++) {
        const value = values[colIndex] ?? '';
        if (colIndex === 0) {
          line.append(el('th', '', value));
          continue;
        }
        const cell = document.createElement('td'),
          button = el('button', 'wb__node', value || '—');
        button.type = 'button';
        button.dataset.wbMatrix = `${rowIndex}:${colIndex}`;
        button.setAttribute('aria-pressed', 'false');
        const selectCell = () => {
          table.querySelectorAll('.wb__node').forEach((node) => {
            node.classList.toggle('is-active', node === button);
            node.setAttribute('aria-pressed', node === button);
          });
          button.setAttribute('aria-pressed', 'true');
          button.classList.add('is-active');
          detail.textContent = `${values[0] || `第 ${rowIndex + 1} 行`} / ${columns[colIndex] || `第 ${colIndex + 1} 列`}：${value || '无示例值'}`;
          ui.matrix = button.dataset.wbMatrix;
        };
        button.addEventListener('click', selectCell);
        if (ui.matrix === button.dataset.wbMatrix) selectCell();
        cell.append(button);
        line.append(cell);
      }
      body.append(line);
    });
    if (!body.children.length) {
      const line = document.createElement('tr'),
        cell = el('td', 'wb__empty', '本页暂无矩阵行。');
      cell.colSpan = columns.length;
      line.append(cell);
      body.append(line);
    }
    table.append(body);
    area.append(table);
    wrap.append(area, detail);
    return wrap;
  }
  function reviewPanel(station, draft) {
    const host = el('div', 'wb__checks');
    const count = el('small', 'wb__review-count');
    const update = () => {
      count.textContent =
        '已核对 ' +
        host.querySelectorAll('input:checked').length +
        ' / ' +
        host.querySelectorAll('input').length +
        ' 项';
    };
    host.append(count);
    host.addEventListener('change', update);
    (station.checks || station.steps || []).forEach((item, index) => {
      const key = `check:${index}`,
        line = el('label', 'wb__check'),
        box = document.createElement('input');
      box.type = 'checkbox';
      box.dataset.wbCheck = key;
      box.checked = Boolean(draft[key]);
      line.append(box, el('span', '', typeof item === 'string' ? item : item.label || item.title || text(item)));
      host.append(line);
    });
    update();
    return host;
  }
  function timelinePanel(station, ui) {
    const host = el('div', 'wb__timeline');
    (station.steps || []).forEach((item, index) => {
      const label = typeof item === 'string' ? item : item.label || item.title || `步骤 ${index + 1}`,
        detail =
          typeof item === 'string'
            ? '待执行：本页仅展示预设步骤。'
            : item.detail || item.output || item.state || '待执行：本页仅展示预设步骤。';
      const button = el('button', 'wb__step');
      button.type = 'button';
      button.dataset.wbStep = String(index);
      button.append(el('span', '', `${index + 1}. ${label}`));
      const extra = el('small', '', window.ProjectNotes?.guidance[station.id]?.[index] || detail);
      button.setAttribute('aria-expanded', ui.step === index);
      button.classList.toggle('is-open', ui.step === index);
      extra.hidden = ui.step !== index;
      button.append(extra);
      button.addEventListener('click', () => {
        ui.step = ui.step === index ? -1 : index;
        host.querySelectorAll('.wb__step').forEach((node, i) => {
          node.classList.toggle('is-open', i === ui.step);
          node.setAttribute('aria-expanded', i === ui.step);
          node.querySelector('small').hidden = i !== ui.step;
        });
      });
      host.append(button);
    });
    return host;
  }
  function formPanel(station, draft) {
    const host = el('div');
    (station.fields || []).forEach((item, index) =>
      host.append(field(item, draft[`field:${index}`], `field:${index}`))
    );
    return host;
  }
  function articlePanel(station, draft) {
    const host = el('div');
    host.append(
      field({ label: '本页演练总结', multiline: true, value: station.content || '' }, draft.article, 'article')
    );
    return host;
  }
  function makeMarkdown(room, station, draft) {
    const process =
        {
          form: '填写与暂存',
          table: '筛选查看',
          matrix: '关系矩阵',
          review: '逐项审校',
          timeline: '步骤查看',
          article: '阅读与整理',
        }[station.kind] || '本地演练',
      columns = station.columns || [],
      rows = station.rows || [],
      steps = station.steps || [];
    const lines = [
      `# ${station.title || station.id} · 本地演练记录`,
      '',
      `- 房间：${room.title || room.id || ''}`,
      `- 产品模块：${room.product || ''}`,
      `- 状态：${station.state === 'existing' ? '源码映射' : '设计预设'}`,
      `- 输入：${station.prop || ''}`,
      `- 过程：${process}`,
      `- 产出：${station.output || ''}`,
      '',
      '## 本页草稿',
    ];
    (station.fields || []).forEach((item, index) =>
      lines.push(`- ${item.label}：${draft[`field:${index}`] ?? item.value ?? ''}`)
    );
    if (draft.filter) lines.push('- 筛选内容　' + draft.filter);
    if (draft.matrix) {
      const [r, c] = draft.matrix.split(':').map(Number);
      if (rows[r] && columns[c]) lines.push('- 关注项　' + rows[r][0] + ' · ' + columns[c] + ' · ' + rows[r][c]);
    }
    if (steps[draft.step]) lines.push('- 当前步骤　' + steps[draft.step]);
    if (draft.memo) lines.push('', '## 下一步', '', draft.memo);
    const article = draft.article ?? station.content;
    if (article) lines.push('', article);
    if (columns.length && rows.length) {
      lines.push('', '## 表格或矩阵', `| ${columns.join(' | ')} |`, `| ${columns.map(() => '---').join(' | ')} |`);
      rows.forEach((row) => lines.push(`| ${(Array.isArray(row) ? row : [row]).map(text).join(' | ')} |`));
    }
    if (steps.length)
      lines.push(
        '',
        '## 步骤',
        ...steps.map(
          (item, index) =>
            `- ${index + 1}. ${typeof item === 'string' ? item : item.label || item.title || text(item)}`
        )
      );
    const checks = Object.keys(draft).filter((k) => k.startsWith('check:') && draft[k]);
    if (checks.length)
      lines.push(
        '',
        '## 已勾选核对',
        ...checks.map((k) => `- ${(station.checks || steps)[Number(k.split(':')[1])] || k}`)
      );
    lines.push('', '## 边界', station.boundary || '本页仅为本地演练，未执行真实任务。');
    return lines.join('\n');
  }
  function download(name, content) {
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' }),
      url = URL.createObjectURL(blob),
      a = document.createElement('a');
    a.href = url;
    a.download = `${name || 'workbench'}_演练记录.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
  function render(root, room = {}, station = {}) {
    if (!root) throw new Error('Workbench.render requires a root element.');
    if (root.__wbCleanup) root.__wbCleanup();
    root.replaceChildren();
    root.scrollTop = 0;
    root.className = 'wb';
    root.style.setProperty('--wb-room', room.color || '#13aead');
    const id = station.id || 'untitled';
    const pending = fallback.get(id) || read(id, true);
    const saved = read(id);
    const draft = pending || saved || {};
    const ui = { step: draft.step ?? -1, matrix: draft.matrix || '', filter: draft.filter };
    const head = el('header', 'wb__head'),
      eyebrow = el('div', 'wb__eyebrow');
    eyebrow.append(
      el('span', '', `${String(station.number || 1).padStart(2, '0')} 号工位 · ${station.prop || room.title}`)
    );
    const status = el(
      'span',
      'wb__save-state',
      pending ? '已恢复本标签页暂存' : saved ? '已读取本机草稿' : '仅在本机演练'
    );
    status.setAttribute('role', 'status');
    eyebrow.append(status);
    head.append(
      eyebrow,
      el('h2', 'wb__title', station.title || '工位预演'),
      el('p', 'wb__intro', station.intro || '本页用于本地情境预演。')
    );
    root.append(head, flow(station));
    const body = el('section', 'wb__body');
    if (station.kind !== 'form' && (station.fields || []).length) body.append(formPanel(station, draft));
    let panel;
    switch (station.kind) {
      case 'table':
        panel = tablePanel(station, ui);
        break;
      case 'matrix':
        panel = matrixPanel(station, ui);
        break;
      case 'review':
        panel = reviewPanel(station, draft);
        break;
      case 'timeline':
        panel = timelinePanel(station, ui);
        break;
      case 'article':
        panel = articlePanel(station, draft);
        break;
      default:
        panel = formPanel(station, draft);
    }
    const memo = field({ label: '下一步', multiline: true }, draft.memo, 'memo');
    memo.querySelector('textarea').placeholder = '写下需要确认的证据、联系人或下一次行动…';
    body.append(panel, memo);
    const actions = el('div', 'wb__actions'),
      saveButton = el('button', 'wb__button wb__button--primary', '保存草稿'),
      exampleButton = el('button', 'wb__button', '查看示例'),
      exportButton = el('button', 'wb__button', '导出记录');
    [saveButton, exampleButton, exportButton].forEach((b) => (b.type = 'button'));
    actions.append(saveButton, exampleButton, exportButton);
    const feedback = el('div', 'wb__feedback', '本页仅作本地演练，未执行真实任务。');
    feedback.hidden = true;
    feedback.setAttribute('role', 'status');
    const example = el('section', 'wb__example');
    example.append(
      el('b', '', '星桥科技 · 参考思路'),
      el('p', '', window.ProjectNotes?.examples[id] || station.output)
    );
    example.hidden = true;
    example.id = 'wb-example';
    exampleButton.setAttribute('aria-controls', example.id);
    exampleButton.setAttribute('aria-expanded', 'false');
    body.append(example, feedback, actions);
    root.append(body);
    const notes = el('details', 'wb__notes'),
      summary = el('summary', '', '保存方式与演练范围');
    notes.append(
      summary,
      el(
        'p',
        '',
        '编辑过程会暂存在当前标签页。点击保存后可从同一浏览器、同一网址的项目手记找回。导出只生成 Markdown 文件。' +
          (station.boundary || '')
      )
    );
    root.append(notes);
    const collect = () => {
      const next = { ...draft, step: ui.step, matrix: ui.matrix };
      root.querySelectorAll('[data-wb-field]').forEach((input) => (next[input.dataset.wbField] = input.value));
      root.querySelectorAll('[data-wb-check]').forEach((input) => (next[input.dataset.wbCheck] = input.checked));
      return next;
    };
    const changed = () => {
      status.textContent = keep(id, collect()) ? '本标签页已暂存 · 待保存' : '仅本页暂存 · 建议导出';
      if (feedback.dataset.kind !== 'failure') feedback.hidden = true;
    };
    const onClick = (event) => {
      const target = event.target.closest('button');
      if (!target || !root.contains(target)) return;
      if (target.matches('[data-wb-step],[data-wb-matrix]')) changed();
      if (target === saveButton) {
        const ok = save(id, collect());
        if (ok) {
          keep(id, null);
          status.textContent = '已保存到本机';
        }
        feedback.dataset.kind = ok ? 'saved' : 'failure';
        feedback.textContent = ok
          ? '草稿已收进「项目手记」，下次可以接着写。'
          : '保存失败。请检查浏览器存储空间，或先导出记录。';
        feedback.hidden = false;
        window.dispatchEvent(
          new CustomEvent('workbench:action', { detail: { stationId: id, kind: 'save', success: ok } })
        );
      } else if (target === exampleButton) {
        example.hidden = !example.hidden;
        exampleButton.textContent = example.hidden ? '查看示例' : '收起示例';
        exampleButton.setAttribute('aria-expanded', String(!example.hidden));
        if (!example.hidden) {
          example.scrollIntoView({ block: 'nearest' });
          window.dispatchEvent(
            new CustomEvent('workbench:action', { detail: { stationId: id, kind: 'example', success: true } })
          );
        }
      } else if (target === exportButton) {
        download(station.id || 'workbench', makeMarkdown(room, station, collect()));
        feedback.dataset.kind = 'export';
        feedback.textContent = '已发起下载，请在浏览器的下载记录中查看。';
        feedback.hidden = false;
        window.dispatchEvent(
          new CustomEvent('workbench:action', { detail: { stationId: station.id, kind: 'export', success: true } })
        );
      }
    };
    root.addEventListener('input', changed);
    root.addEventListener('click', onClick);
    root.__wbCleanup = () => {
      root.removeEventListener('input', changed);
      root.removeEventListener('click', onClick);
      delete root.__wbCleanup;
    };
    return root;
  }
  function clear(root) {
    if (!root) return;
    if (root.__wbCleanup) root.__wbCleanup();
    root.replaceChildren();
    root.removeAttribute('class');
    root.removeAttribute('style');
  }
  window.Workbench = { render, clear, saved: read, download };
})();
