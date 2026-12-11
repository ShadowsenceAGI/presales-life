const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const source = fs.readFileSync(path.join(__dirname, 'life-games.js'), 'utf8');
const sandbox = { console, module: { exports: {} }, exports: {}, globalThis: {} };
vm.runInNewContext(source, sandbox, { filename: 'life-games.js' });
const LifeGames = sandbox.module.exports;
const M = LifeGames.models;
let passed = 0;
function test(name, fn) { fn(); passed += 1; console.log('✓', name); }
function seq(values) { let i = 0; return () => values[i++ % values.length]; }

test('timer advances only while unpaused and stops at duration', () => {
  const t = M.createTimer(2);
  assert.equal(M.advanceTimer(t, .7, true), false); assert.equal(t.elapsed, 0);
  assert.equal(M.advanceTimer(t, .7, false), false); assert.equal(t.elapsed, .7);
  assert.equal(M.advanceTimer(t, 2, false), true); assert.equal(t.elapsed, 2); assert.equal(t.remaining, 0);
});

test('finish gate invokes callback once', () => {
  let calls = 0; const gate = M.createFinishGate(() => calls++);
  assert.equal(gate.fire({}), true); assert.equal(gate.fire({}), false); assert.equal(calls, 1);
});

test('mole appearance scores only one hit and pause freezes timer', () => {
  const m = M.createMoleModel({ rng: seq([0, 0]), duration: 20, firstSpawn: 0 });
  m.update(.01); const index = m.holes.findIndex(h => h.active); assert.ok(index >= 0);
  assert.equal(m.hit(index), true); assert.equal(m.hit(index), false); assert.equal(m.score, 10); assert.equal(m.hits, 1);
  const before = m.timer.elapsed; m.setPaused(true); m.update(1); assert.equal(m.timer.elapsed, before);
});

test('blocks move respects left wall', () => {
  const b = M.createBlocksModel({ rng: () => .1 }); b.active = b.makePiece('T'); b.active.x = 0;
  assert.equal(b.move(-1), false); assert.equal(b.active.x, 0); assert.equal(b.move(1), true); assert.equal(b.active.x, 1);
});

test('seven-bag emits every tetromino exactly once per bag', () => {
  const b = M.createBlocksModel({ rng: seq([.03,.17,.31,.46,.62,.78,.94]) });
  const seen = [b.active.type, b.nextType];
  while (seen.length < 7) seen.push(b.takeType());
  assert.deepEqual([...new Set(seen)].sort(), ['I','J','L','O','S','T','Z']);
});

test('rotation uses a small wall kick when rotation would cross wall', () => {
  const b = M.createBlocksModel({ rng: () => .2 }); b.active = b.makePiece('I');
  b.active.cells = [[0,0],[0,1],[0,2],[0,3]]; b.active.x = 8; b.active.y = 2;
  assert.equal(b.rotate(1), true); assert.ok(b.active.x <= 6); assert.equal(b.active.rotation, 1);
});

test('hard drop lands, adds distance score and spawns next piece', () => {
  const b = M.createBlocksModel({ rng: () => .3 }); b.active = b.makePiece('O'); b.active.y = 0;
  const before = b.score, old = b.active; const distance = b.hardDrop();
  assert.equal(distance, 14); assert.equal(b.score, before + 28); assert.notEqual(b.active, old);
  assert.ok(b.board[14][4] && b.board[15][5]);
});

test('line clear compacts board and awards 100 points', () => {
  const b = M.createBlocksModel({ rng: () => .4 }); b.board[15].fill('J'); b.board[14][0] = 'T';
  assert.equal(b.clearLines(), 1); assert.equal(b.lines, 1); assert.equal(b.score, 100); assert.equal(b.board[15][0], 'T');
});

test('line scoring follows 100, 300, 500, 800 table', () => {
  for (const [count, expected] of [[1,100],[2,300],[3,500],[4,800]]) {
    const b = M.createBlocksModel({ rng: () => .4 });
    for (let row = b.rows - count; row < b.rows; row++) b.board[row].fill('S');
    assert.equal(b.clearLines(), count); assert.equal(b.score, expected);
  }
});

test('locking above the board produces topout', () => {
  const b = M.createBlocksModel({ rng: () => .5 }); b.active = b.makePiece('O'); b.active.y = -1;
  b.board[1][4] = 'Z'; b.board[1][5] = 'Z'; b.lock();
  assert.equal(b.ended, true); assert.equal(b.reason, 'topout');
});

test('block timer pause is accurate and time finish is stable', () => {
  const b = M.createBlocksModel({ rng: () => .6, duration: 1 }); b.setPaused(true); b.update(.8); assert.equal(b.timer.elapsed, 0);
  b.setPaused(false); b.update(.6); b.update(.4); assert.equal(b.ended, true); assert.equal(b.reason, 'time'); assert.equal(b.timer.elapsed, 1);
  assert.equal(b.finish('topout'), false); assert.equal(b.reason, 'time');
});

console.log(`\n${passed} life-game model checks passed.`);
