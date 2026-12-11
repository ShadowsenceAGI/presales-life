const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function memory(seed) { const data = new Map(Object.entries(seed || {})); return { getItem: k => data.has(k) ? data.get(k) : null, setItem(k, v) { data.set(k, String(v)); }, data }; }
function load(storage, rng = () => 0, now = () => 1000, options = {}) { const ctx = { console, globalThis: null }; ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(fs.readFileSync(__dirname + '/life-store.js', 'utf8'), ctx); return ctx.LifeStore.create({ storage, rng, now, ...options }); }
let s = memory(), store = load(s);
assert.equal(store.buy('nope').error, 'invalid_item');
assert.equal(store.buy('water', 0).error, 'invalid_quantity');
assert.equal(store.buy('ramen', 99).error, 'insufficient_coins');
assert.equal(store.buy('water', 2).ok, true);
assert.equal(store.move('water', 'bag', 'fridge', 2).ok, true);
assert.equal(store.move('water', 'fridge', 'cabinet').error, 'invalid_destination');
store.buy('ramen'); store.use('ramen');
let state = store.getState(); assert.equal(state.energy, 90);
store.buy('ramen'); store.use('ramen'); assert.equal(store.getState().energy, 100);
store = load(memory(), () => 0.599999); let draw = store.drawGacha(); assert.equal(draw.rarity, 'common'); assert.equal(store.getState().inventory.bag[draw.item], 1); assert.equal(store.move(draw.item, 'bag', 'cabinet').ok, true);
store = load(memory(), () => 0.6); assert.equal(store.drawGacha().rarity, 'rare');
store = load(memory(), () => 0.9); assert.equal(store.drawGacha().rarity, 'epic');
const badSave = { getItem: () => null, setItem() { throw Error('full'); } }; store = load(badSave); state = store.getState(); assert.equal(store.buy('water').error, 'save_failed'); assert.deepEqual(store.getState(), state);
s = memory(); store = load(s); store.buy('water'); store = load(s); assert.equal(store.getState().inventory.bag.water, 1);
const malformed = '{bad json'; s = memory({ 'xingxun-life-v4': malformed }); store = load(s); assert.equal(store.getState().coins, 160); assert.match(store.getState().loadWarning, /备份/); assert.equal(s.data.get('xingxun-life-v4.corrupt.1000'), malformed); assert.equal(store.buy('water').ok, true);
const outOfBounds = JSON.stringify({ schema: 1, coins: 12, energy: 101, mood: 50, inventory: { bag: {}, fridge: {}, cabinet: {} }, discovered: [], best: { mole: 0, blocks: 0 }, transactions: [] }); s = memory({ 'xingxun-life-v4': outOfBounds }); store = load(s); assert.equal(store.getState().coins, 160); assert.equal(s.data.get('xingxun-life-v4.corrupt.1000'), outOfBounds); assert.equal(store.buy('water').ok, true);
const recoveryWriteFailure = memory({ 'xingxun-life-v4': malformed }); const regularSet = recoveryWriteFailure.setItem.bind(recoveryWriteFailure); recoveryWriteFailure.setItem = (key, value) => { if (key === 'xingxun-life-v4') throw Error('main save blocked'); regularSet(key, value); }; store = load(recoveryWriteFailure); assert.equal(recoveryWriteFailure.data.get('xingxun-life-v4'), malformed); assert.equal(recoveryWriteFailure.data.get('xingxun-life-v4.corrupt.1000'), malformed); assert.match(store.getState().loadWarning, /原存档未改动/); assert.equal(store.buy('water').error, 'invalid_save');
const readFailure = { getItem() { throw Error('read blocked'); }, setItem() {} }; store = load(readFailure); assert.equal(store.refresh().error, 'storage_read_failed'); assert.equal(store.buy('water').error, 'storage_read_failed');
s = memory(); store = load(s); let game = store.beginGame('mole'); assert.equal(game.ok, true); assert.equal(store.getState().coins, 157); let end = store.finishGame(game.gameId, { hits: 10, score: 42 }); assert.equal(end.reward, 28); assert.equal(store.finishGame(game.gameId, { hits: 10 }).error, 'invalid_game_session'); assert.equal(store.getState().inventory.bag.moleBadge, 1); assert.equal(store.move('moleBadge', 'bag', 'cabinet').ok, true);
game = store.beginGame('blocks'); store.cancelGame(game.gameId); assert.equal(store.getState().coins, 182);
s = memory(); store = load(s); game = store.beginGame('mole'); store = load(s); assert.equal(store.getState().activeGame, null); assert.equal(store.getState().coins, 157);
// A mutation reads the shared save first, so two open instances retain both purchases.
s = memory(); const first = load(s), second = load(s); assert.equal(first.buy('water').ok, true); assert.equal(second.buy('soda').ok, true); state = load(s).getState(); assert.equal(state.inventory.bag.water, 1); assert.equal(state.inventory.bag.soda, 1);
const stale = load(s); let refreshEvents = 0; stale.subscribe(() => refreshEvents++); first.buy('milk'); assert.equal(stale.refresh().ok, true); assert.equal(refreshEvents, 1); stale.refresh(); assert.equal(refreshEvents, 1);
// Storage-event consumers may retain a valid active session; bad finish IDs never award it.
s = memory(); store = load(s); game = store.beginGame('mole'); const watcher = load(s, () => 0, () => 1000, { preserveActiveGame: true }); assert.equal(watcher.getState().activeGame.id, game.gameId); const coinsBeforeBadFinish = watcher.getState().coins; assert.equal(watcher.finishGame('another-game', { hits: 99 }).error, 'invalid_game_session'); assert.equal(watcher.getState().coins, coinsBeforeBadFinish);
s = memory(); store = load(s); assert.equal(store.earn(0).error, 'invalid_amount'); assert.equal(store.earn(20, { id: 'q1', mood: 5 }).ok, true); assert.equal(store.getState().coins, 180); assert.equal(store.getState().mood, 60);
console.log('life-store tests passed');
