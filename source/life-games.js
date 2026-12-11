(function (global) {
  'use strict';

  var VERSION = '1.0.0';
  var PIECES = {
    I: { color: '#69d8ff', cells: [[0,1],[1,1],[2,1],[3,1]] },
    J: { color: '#5e8dff', cells: [[0,0],[0,1],[1,1],[2,1]] },
    L: { color: '#ff9e45', cells: [[2,0],[0,1],[1,1],[2,1]] },
    O: { color: '#ffd75e', cells: [[0,0],[1,0],[0,1],[1,1]] },
    S: { color: '#67df95', cells: [[1,0],[2,0],[0,1],[1,1]] },
    T: { color: '#c88cff', cells: [[1,0],[0,1],[1,1],[2,1]] },
    Z: { color: '#ff6f7d', cells: [[0,0],[1,0],[1,1],[2,1]] }
  };
  var PIECE_NAMES = Object.keys(PIECES);

  function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }
  function copyCells(cells) { return cells.map(function (p) { return [p[0], p[1]]; }); }
  function normalizeCells(cells) {
    var minX = Math.min.apply(null, cells.map(function (p) { return p[0]; }));
    var minY = Math.min.apply(null, cells.map(function (p) { return p[1]; }));
    return cells.map(function (p) { return [p[0] - minX, p[1] - minY]; });
  }
  function rotateCells(cells, clockwise) {
    if (!clockwise) return normalizeCells(cells.map(function (p) { return [p[1], -p[0]]; }));
    return normalizeCells(cells.map(function (p) { return [-p[1], p[0]]; }));
  }
  function createTimer(duration) {
    return { duration: duration, elapsed: 0, remaining: duration, done: false };
  }
  function advanceTimer(timer, dt, paused) {
    if (timer.done || paused || !(dt > 0)) return false;
    timer.elapsed = Math.min(timer.duration, timer.elapsed + dt);
    timer.remaining = Math.max(0, timer.duration - timer.elapsed);
    if (timer.remaining <= 1e-8) { timer.remaining = 0; timer.done = true; return true; }
    return false;
  }
  function createFinishGate(callback) {
    var fired = false;
    return {
      fire: function (value) {
        if (fired) return false;
        fired = true;
        if (typeof callback === 'function') callback(value);
        return true;
      },
      isFired: function () { return fired; }
    };
  }
  function shuffleBag(rng) {
    var bag = PIECE_NAMES.slice();
    for (var i = bag.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = bag[i]; bag[i] = bag[j]; bag[j] = t;
    }
    return bag;
  }
  function emptyBoard(rows, cols) {
    return Array.from({ length: rows }, function () { return Array(cols).fill(null); });
  }

  function createMoleModel(options) {
    options = options || {};
    var rng = options.rng || Math.random;
    var model = {
      timer: createTimer(options.duration || 20),
      holes: Array.from({ length: 9 }, function () { return { active: false, hit: false, life: 0, serial: 0 }; }),
      hits: 0,
      score: 0,
      combo: 0,
      bestCombo: 0,
      spawnIn: options.firstSpawn == null ? 0.22 : options.firstSpawn,
      ended: false,
      paused: false,
      spawn: function () {
        var choices = [];
        for (var i = 0; i < this.holes.length; i++) if (!this.holes[i].active) choices.push(i);
        if (!choices.length) return -1;
        var index = choices[Math.floor(rng() * choices.length)];
        var hole = this.holes[index];
        hole.active = true; hole.hit = false; hole.serial += 1;
        hole.life = 0.75 + rng() * 0.4;
        return index;
      },
      hit: function (index) {
        var hole = this.holes[index];
        if (this.ended || this.paused || !hole || !hole.active || hole.hit) return false;
        hole.hit = true; hole.active = false; hole.life = 0;
        this.hits += 1; this.score += 10; this.combo += 1;
        this.bestCombo = Math.max(this.bestCombo, this.combo);
        return true;
      },
      update: function (dt) {
        if (this.ended || this.paused || !(dt > 0)) return false;
        if (advanceTimer(this.timer, dt, false)) { this.ended = true; return true; }
        for (var i = 0; i < this.holes.length; i++) {
          var hole = this.holes[i];
          if (!hole.active) continue;
          hole.life -= dt;
          if (hole.life <= 0) { hole.active = false; hole.life = 0; this.combo = 0; }
        }
        this.spawnIn -= dt;
        while (this.spawnIn <= 0) {
          this.spawn();
          this.spawnIn += 0.48 + rng() * 0.14;
        }
        return false;
      },
      setPaused: function (value) { this.paused = !!value; }
    };
    return model;
  }

  function createBlocksModel(options) {
    options = options || {};
    var rows = options.rows || 16, cols = options.cols || 10, rng = options.rng || Math.random;
    var model = {
      rows: rows, cols: cols, board: emptyBoard(rows, cols), timer: createTimer(options.duration || 60),
      score: 0, lines: 0, ended: false, reason: null, paused: false, gravity: 0,
      bag: [], active: null, nextType: null,
      takeType: function () {
        if (!this.bag.length) this.bag = shuffleBag(rng);
        return this.bag.pop();
      },
      makePiece: function (type) {
        var cells = copyCells(PIECES[type].cells);
        var width = Math.max.apply(null, cells.map(function (p) { return p[0]; })) + 1;
        return { type: type, cells: cells, x: Math.floor((this.cols - width) / 2), y: -1, rotation: 0 };
      },
      collision: function (piece, dx, dy, cells) {
        cells = cells || piece.cells; dx = dx || 0; dy = dy || 0;
        for (var i = 0; i < cells.length; i++) {
          var x = piece.x + dx + cells[i][0], y = piece.y + dy + cells[i][1];
          if (x < 0 || x >= this.cols || y >= this.rows) return true;
          if (y >= 0 && this.board[y][x]) return true;
        }
        return false;
      },
      spawn: function () {
        var type = this.nextType || this.takeType();
        this.nextType = this.takeType();
        this.active = this.makePiece(type);
        if (this.collision(this.active, 0, 0)) { this.finish('topout'); return false; }
        return true;
      },
      move: function (dx) {
        if (this.ended || this.paused || !this.active || this.collision(this.active, dx, 0)) return false;
        this.active.x += dx; return true;
      },
      rotate: function (direction) {
        if (this.ended || this.paused || !this.active || this.active.type === 'O') return false;
        var rotated = rotateCells(this.active.cells, direction !== -1);
        var kicks = [[0,0],[-1,0],[1,0],[-2,0],[2,0],[0,-1]];
        for (var i = 0; i < kicks.length; i++) {
          if (!this.collision(this.active, kicks[i][0], kicks[i][1], rotated)) {
            this.active.cells = rotated; this.active.x += kicks[i][0]; this.active.y += kicks[i][1];
            this.active.rotation = (this.active.rotation + (direction === -1 ? 3 : 1)) % 4;
            return true;
          }
        }
        return false;
      },
      clearLines: function () {
        var kept = [], cleared = 0;
        for (var y = 0; y < this.rows; y++) {
          if (this.board[y].every(Boolean)) cleared += 1;
          else kept.push(this.board[y]);
        }
        while (kept.length < this.rows) kept.unshift(Array(this.cols).fill(null));
        this.board = kept;
        if (cleared) {
          this.lines += cleared;
          this.score += [0,100,300,500,800][cleared] || cleared * 200;
        }
        return cleared;
      },
      lock: function () {
        if (!this.active || this.ended) return false;
        var topout = false, piece = this.active;
        for (var i = 0; i < piece.cells.length; i++) {
          var x = piece.x + piece.cells[i][0], y = piece.y + piece.cells[i][1];
          if (y < 0) topout = true;
          else this.board[y][x] = piece.type;
        }
        this.active = null;
        if (topout) { this.finish('topout'); return false; }
        this.clearLines();
        return this.spawn();
      },
      stepDown: function (manual) {
        if (this.ended || this.paused || !this.active) return false;
        if (!this.collision(this.active, 0, 1)) {
          this.active.y += 1;
          if (manual) this.score += 1;
          return true;
        }
        this.lock(); return false;
      },
      hardDrop: function () {
        if (this.ended || this.paused || !this.active) return 0;
        var distance = 0;
        while (!this.collision(this.active, 0, distance + 1)) distance += 1;
        this.active.y += distance; this.score += distance * 2; this.lock();
        return distance;
      },
      ghostY: function () {
        if (!this.active) return 0;
        var d = 0; while (!this.collision(this.active, 0, d + 1)) d += 1;
        return this.active.y + d;
      },
      finish: function (reason) {
        if (this.ended) return false;
        this.ended = true; this.reason = reason; return true;
      },
      update: function (dt) {
        if (this.ended || this.paused || !(dt > 0)) return false;
        if (advanceTimer(this.timer, dt, false)) { this.finish('time'); return true; }
        this.gravity += dt;
        var interval = Math.max(0.16, 0.72 - Math.floor(this.lines / 5) * 0.07);
        while (this.gravity >= interval && !this.ended) { this.gravity -= interval; this.stepDown(false); }
        return this.ended;
      },
      setPaused: function (value) { this.paused = !!value; }
    };
    model.nextType = model.takeType(); model.spawn();
    return model;
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }
  function button(className, label, text) {
    var node = el('button', className, text); node.type = 'button'; node.setAttribute('aria-label', label); return node;
  }
  function formatTime(seconds) {
    var s = Math.max(0, Math.ceil(seconds)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }
  function isFormTarget(target) {
    return !!(target && (target.closest && target.closest('input,textarea,select,[contenteditable="true"]')));
  }

  function mount(root, options) {
    if (!root || root.nodeType !== 1) throw new Error('LifeGames.mount 需要有效的根元素');
    options = options || {};
    var kind = options.kind;
    if (kind !== 'mole' && kind !== 'blocks') throw new Error("kind 必须是 'mole' 或 'blocks'");
    if (root.__lifeGame && root.__lifeGame.destroy) root.__lifeGame.destroy();

    var destroyed = false, closed = false, externalPaused = false, localPaused = false;
    var finishGate = createFinishGate(options.onFinish);
    root.replaceChildren();
    root.classList.add('life-game-host');
    root.dataset.kind = kind; root.dataset.status = 'playing'; root.dataset.score = '0';
    root.dataset.lines = '0'; root.dataset.time = kind === 'mole' ? '20' : '60';

    var shell = el('section', 'life-game life-game--' + kind);
    shell.tabIndex = 0;
    shell.setAttribute('aria-label', kind === 'mole' ? '星讯打地鼠游戏' : '星格方块游戏');
    var marquee = el('div', 'life-game__marquee');
    marquee.append(el('span', 'life-game__lights', '● ● ●'), el('div', '', kind === 'mole' ? '星讯打地鼠' : '星格方块'), el('span', 'life-game__lights', '● ● ●'));
    var close = button('life-game__close', '关闭游戏', '×');
    var body = el('div', 'life-game__body');
    marquee.append(close); shell.append(marquee, body); root.append(shell);

    var model = kind === 'mole' ? createMoleModel() : createBlocksModel();
    var renderGame, keyHandler;

    function setModelPause() {
      var paused = externalPaused || localPaused;
      model.setPaused(paused);
      root.dataset.status = model.ended ? 'finished' : (paused ? 'paused' : 'playing');
      shell.classList.toggle('is-paused', paused);
      if (renderGame) renderGame();
    }
    function resultCard(metrics) {
      var reward = kind === 'mole' ? Math.min(48, 8 + metrics.hits * 2) : Math.min(56, 8 + metrics.lines * 8);
      var badge = kind === 'mole' ? metrics.hits >= 10 : metrics.lines >= 2;
      var title = badge ? '徽章挑战达标！' : '本局完成';
      var card = el('div', 'life-game__result');
      card.setAttribute('role', 'status');
      card.innerHTML = '<div class="life-game__result-star">' + (badge ? '★' : '✦') + '</div><h3>' + title + '</h3>' +
        '<p>' + (kind === 'mole' ? ('命中 <b>' + metrics.hits + '</b> 次 · ' + metrics.score + ' 分') : ('消除 <b>' + metrics.lines + '</b> 行 · ' + metrics.score + ' 分')) + '</p>' +
        '<div class="life-game__reward">预计奖励 <strong>+' + reward + '</strong> 星币</div><small>收获会记入背包与收支手账</small>';
      var done = button('life-game__result-close', '关闭结算', '收下结果');
      done.addEventListener('click', requestClose); card.append(done); shell.append(card); done.focus();
    }
    function finish(reason) {
      if (destroyed || closed || finishGate.isFired()) return;
      model.ended = true;
      var metrics = kind === 'mole'
        ? { hits: model.hits, score: model.score, elapsed: model.timer.elapsed, reason: 'time' }
        : { lines: model.lines, score: model.score, elapsed: model.timer.elapsed, reason: reason || model.reason || 'time' };
      root.dataset.status = 'finished'; root.dataset.score = String(model.score); root.dataset.lines = String(model.lines || 0);
      finishGate.fire(metrics); resultCard(metrics);
    }
    function requestClose() {
      if (closed || destroyed) return;
      if (typeof options.onClose === 'function' && options.onClose() === false) return;
      closed = true; model.setPaused(true); if (!destroyed) root.dataset.status = 'closed';
    }
    close.addEventListener('click', requestClose);

    if (kind === 'mole') {
      var hud = el('div', 'life-game__hud');
      var timeVal = el('strong', '', '00:20'), scoreVal = el('strong', '', '0'), comboVal = el('strong', '', '×0');
      [['剩余时间',timeVal],['得分',scoreVal],['连击',comboVal]].forEach(function (item) { var stat=el('div','life-game__stat'); stat.append(el('span','',item[0]),item[1]); hud.append(stat); });
      var tip = el('p', 'life-game__tip', '点亮就敲！键盘 1—9 也能出手');
      var grid = el('div', 'mole-grid'); var holes = [];
      for (var i = 0; i < 9; i++) {
        var h = button('mole-hole', '击打地鼠' + (i + 1), ''); h.dataset.index = String(i); h.dataset.active = 'false';
        h.innerHTML = '<span class="mole-hole__number">' + (i + 1) + '</span><span class="mole"><i class="mole__ear mole__ear--l"></i><i class="mole__ear mole__ear--r"></i><i class="mole__face"><b></b><b></b><em></em><small></small></i></span><span class="mole-hole__rim"></span>';
        (function (index, node) { node.addEventListener('click', function () {
          if (model.hit(index)) {
            node.classList.remove('is-hit'); void node.offsetWidth; node.classList.add('is-hit');
            var particle = el('span', 'mole-hit', '+10'); node.append(particle);
            particle.addEventListener('animationend', function () { particle.remove(); }, { once: true }); renderGame();
          }
        }); })(i, h);
        grid.append(h); holes.push(h);
      }
      var pause = button('life-game__pause', '暂停或继续', 'Ⅱ 暂停');
      pause.addEventListener('click', function () { if (!model.ended) { localPaused = !localPaused; setModelPause(); } });
      body.append(hud, tip, grid, pause);
      renderGame = function () {
        timeVal.textContent = formatTime(model.timer.remaining); scoreVal.textContent = String(model.score); comboVal.textContent = '×' + model.combo;
        root.dataset.score = String(model.score); root.dataset.time = String(Math.ceil(model.timer.remaining));
        for (var n = 0; n < holes.length; n++) {
          var active = !!model.holes[n].active; holes[n].dataset.active = active ? 'true' : 'false';
          holes[n].classList.toggle('is-active', active); holes[n].setAttribute('aria-pressed', active ? 'true' : 'false');
          holes[n].disabled = model.ended || externalPaused || localPaused;
        }
        pause.textContent = model.paused ? '▶ 继续' : 'Ⅱ 暂停'; pause.setAttribute('aria-pressed', model.paused ? 'true' : 'false');
      };
      keyHandler = function (event) {
        if (isFormTarget(event.target) || model.ended || model.paused) return;
        if (/^[1-9]$/.test(event.key)) { event.preventDefault(); holes[Number(event.key)-1].click(); }
        else if (event.key === 'Escape') requestClose();
      };
    } else {
      var blockHud = el('div', 'life-game__hud life-game__hud--blocks');
      var bTime = el('strong', '', '01:00'), bScore = el('strong', '', '0'), bLines = el('strong', '', '0');
      [['时间',bTime],['得分',bScore],['消行',bLines]].forEach(function (item) { var stat=el('div','life-game__stat'); stat.append(el('span','',item[0]),item[1]); blockHud.append(stat); });
      var play = el('div', 'blocks-play');
      var canvasWrap = el('div', 'blocks-board'); var canvas = el('canvas', '', ''); canvas.width=300; canvas.height=480; canvas.setAttribute('aria-label','10列16行星格方块棋盘'); canvasWrap.append(canvas);
      var side = el('aside', 'blocks-side'); side.append(el('span','blocks-side__label','下一个'));
      var nextCanvas = el('canvas','blocks-next',''); nextCanvas.width=112; nextCanvas.height=84; nextCanvas.setAttribute('aria-label','下一个方块'); side.append(nextCanvas);
      var rule = el('p','blocks-rule','消除 2 行拿徽章\n每行奖励 +8 星币'); side.append(rule); play.append(canvasWrap,side);
      var controls = el('div','blocks-controls');
      var actions = [
        ['left','左移','←'],['rotate','旋转','↻'],['right','右移','→'],['down','下降','↓'],['drop','落到底','⇊']
      ];
      var controlButtons = {};
      actions.forEach(function (item) { var b=button('blocks-control blocks-control--'+item[0],item[1],item[2]+' '+item[1]); b.dataset.action=item[0]; controls.append(b); controlButtons[item[0]]=b; });
      var bPause = button('life-game__pause','暂停或继续','Ⅱ 暂停');
      controls.addEventListener('click', function (event) {
        var a=event.target.closest('[data-action]'); if(!a || model.ended || model.paused) return;
        if(a.dataset.action==='left')model.move(-1); else if(a.dataset.action==='right')model.move(1); else if(a.dataset.action==='rotate')model.rotate(1); else if(a.dataset.action==='down')model.stepDown(true); else model.hardDrop(); renderGame(); if(model.ended)finish(model.reason);
      });
      bPause.addEventListener('click',function(){ if(!model.ended){localPaused=!localPaused;setModelPause();} });
      body.append(blockHud,play,controls,bPause);
      function drawBlock(ctx,x,y,size,color,alpha){
        ctx.globalAlpha=alpha==null?1:alpha; ctx.fillStyle=color; ctx.fillRect(x+1,y+1,size-2,size-2);
        ctx.fillStyle='rgba(255,255,255,.24)';ctx.fillRect(x+3,y+3,size-6,3);ctx.fillRect(x+3,y+3,3,size-6);
        ctx.fillStyle='rgba(12,31,58,.25)';ctx.fillRect(x+3,y+size-6,size-6,3);ctx.fillRect(x+size-6,y+3,3,size-6);ctx.globalAlpha=1;
      }
      function drawBoard(){
        var ctx=canvas.getContext('2d'), size=30;ctx.clearRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#0c2342';ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.strokeStyle='rgba(103,200,240,.10)';ctx.lineWidth=1;for(var x=0;x<=model.cols;x++){ctx.beginPath();ctx.moveTo(x*size+.5,0);ctx.lineTo(x*size+.5,canvas.height);ctx.stroke();}for(var y=0;y<=model.rows;y++){ctx.beginPath();ctx.moveTo(0,y*size+.5);ctx.lineTo(canvas.width,y*size+.5);ctx.stroke();}
        for(var r=0;r<model.rows;r++)for(var c=0;c<model.cols;c++)if(model.board[r][c])drawBlock(ctx,c*size,r*size,size,PIECES[model.board[r][c]].color);
        if(model.active){var gy=model.ghostY();model.active.cells.forEach(function(p){var yy=gy+p[1];if(yy>=0)drawBlock(ctx,(model.active.x+p[0])*size,yy*size,size,PIECES[model.active.type].color,.2);});model.active.cells.forEach(function(p){var yy=model.active.y+p[1];if(yy>=0)drawBlock(ctx,(model.active.x+p[0])*size,yy*size,size,PIECES[model.active.type].color,1);});}
        var nx=nextCanvas.getContext('2d');nx.clearRect(0,0,nextCanvas.width,nextCanvas.height);nx.fillStyle='#102c50';nx.fillRect(0,0,nextCanvas.width,nextCanvas.height);var cells=PIECES[model.nextType].cells,w=Math.max.apply(null,cells.map(function(p){return p[0];}))+1,h=Math.max.apply(null,cells.map(function(p){return p[1];}))+1,s=22,ox=(112-w*s)/2,oy=(84-h*s)/2;cells.forEach(function(p){drawBlock(nx,ox+p[0]*s,oy+p[1]*s,s,PIECES[model.nextType].color);});
      }
      renderGame = function(){
        bTime.textContent=formatTime(model.timer.remaining);bScore.textContent=String(model.score);bLines.textContent=String(model.lines);root.dataset.score=String(model.score);root.dataset.lines=String(model.lines);root.dataset.time=String(Math.ceil(model.timer.remaining));
        Object.keys(controlButtons).forEach(function(k){controlButtons[k].disabled=model.ended||model.paused;});bPause.textContent=model.paused?'▶ 继续':'Ⅱ 暂停';bPause.setAttribute('aria-pressed',model.paused?'true':'false');drawBoard();
      };
      keyHandler = function(event){
        if(isFormTarget(event.target))return;if(event.key==='Escape'){requestClose();return;}if(model.ended||model.paused)return;
        var handled=true;if(event.key==='ArrowLeft')model.move(-1);else if(event.key==='ArrowRight')model.move(1);else if(event.key==='ArrowUp')model.rotate(1);else if(event.key==='ArrowDown')model.stepDown(true);else if(event.code==='Space')model.hardDrop();else handled=false;
        if(handled){event.preventDefault();renderGame();if(model.ended)finish(model.reason);}
      };
    }
    shell.addEventListener('keydown', keyHandler);
    renderGame();
    try { shell.focus({ preventScroll: true }); } catch (_) { shell.focus(); }

    var api = {
      destroy: function () {
        if (destroyed) return; destroyed = true;
        shell.removeEventListener('keydown', keyHandler); root.replaceChildren(); root.classList.remove('life-game-host');
        ['kind','status','score','lines','time'].forEach(function (key) { delete root.dataset[key]; });
        if (root.__lifeGame === api) delete root.__lifeGame;
      },
      setPaused: function (value) { if (!destroyed && !closed && !model.ended) { externalPaused=!!value; setModelPause(); } },
      update: function (dt) {
        if (destroyed || closed || model.ended || externalPaused || localPaused) return;
        dt = clamp(Number(dt) || 0, 0, 0.05); if (!dt) return;
        model.update(dt); renderGame(); if (model.ended) finish(model.reason || 'time');
      }
    };
    root.__lifeGame = api; return api;
  }

  var LifeGames = {
    version: VERSION,
    mount: mount,
    models: {
      PIECES: PIECES,
      createTimer: createTimer,
      advanceTimer: advanceTimer,
      createFinishGate: createFinishGate,
      createMoleModel: createMoleModel,
      createBlocksModel: createBlocksModel,
      rotateCells: rotateCells
    }
  };
  global.LifeGames = LifeGames;
  if (typeof module !== 'undefined' && module.exports) module.exports = LifeGames;
})(typeof window !== 'undefined' ? window : globalThis);
