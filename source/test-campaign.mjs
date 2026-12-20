import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const completionKey = 'xingxun-presales-minigames-v1';
const claimKey = 'xingxun-presales-jackpot-v1';
const ids = ['intel', 'tender', 'solution', 'demo', 'handoff', 'library'];
const events = [];
let time = 1000;
class Storage {
  data = new Map();
  getItem(key) {
    return this.data.get(key) ?? null;
  }
  setItem(key, value) {
    if (this.blocked === key) throw new Error('quota');
    this.data.set(key, String(value));
  }
  removeItem(key) {
    this.data.delete(key);
  }
}
const localStorage = new Storage(),
  sessionStorage = new Storage();
function load() {
  const box = vm.createContext({
    localStorage,
    sessionStorage,
    Date: { now: () => time },
    CustomEvent: class {
      constructor(type, options) {
        this.type = type;
        this.detail = options.detail;
      }
    },
    dispatchEvent(event) {
      events.push(event);
    },
  });
  for (const file of ['life-store.js', 'presales-games.js']) {
    vm.runInContext(readFileSync(new URL(file, import.meta.url), 'utf8'), box, { filename: file });
  }
  return box;
}
const { PresalesGames: game, LifeStore } = load();
const wallet = () => LifeStore.create().getState().coins;
const start = wallet();
assert.equal(game.campaignStatus().next.id, 'intel');
assert.equal(game.claimJackpot().ok, false);
for (const bad of ['null', 'corrupt', '{"unknown":1,"intel":-1,"tender":true,"demo":"2"}']) {
  localStorage.setItem(completionKey, bad);
  assert.equal(game.campaignStatus().doneCount, 0, 'ignore malformed or unrelated progress');
}
const saved = {};
for (const [i, id] of ids.entries()) {
  assert.equal(game.campaignStatus().next.id, id);
  saved[id] = i + 1;
  localStorage.setItem(completionKey, JSON.stringify(saved));
  assert.equal(game.campaignStatus().doneCount, i + 1);
}
assert.equal(game.campaignStatus().next, null);
for (const key of [claimKey, LifeStore.key]) {
  localStorage.blocked = key;
  assert.equal(game.claimJackpot().ok, false);
  assert.equal(game.campaignStatus().jackpotClaimed, false);
  assert.equal(wallet(), start);
  assert.equal(events.length, 0);
}
localStorage.blocked = null;
assert.equal(game.claimJackpot().ok, true);
assert.equal(wallet(), start + 120);
assert.equal(events.length, 1);
assert.equal(events[0].detail.coins, 120);
assert.equal(load().PresalesGames.claimJackpot().ok, false);
assert.equal(wallet(), start + 120);
assert.equal(game.isAiBoostActive(), false);
game.activateAiBoost(60);
time += 59999;
assert.equal(load().PresalesGames.isAiBoostActive(), true);
time += 1;
assert.equal(game.isAiBoostActive(), false);
console.log('Six-stage campaign, v1 saves, failed writes, one-time reward and boost expiry passed');
