// Run against the same registered layouts, stage directions and storage
// adapters that the browser uses. No fixture from an earlier build is needed.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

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
const runtime = vm.createContext({ localStorage, sessionStorage });
runtime.window = runtime;
for (const module of [
  'rooms',
  'layouts',
  'navigation',
  'life-layouts',
  'life-scene',
  'prop-interactions',
  'interaction-state',
  'room-scene',
  'life-store',
  'cozy-quest',
  'project-notes',
  'workbench',
  'presales-games',
]) {
  vm.runInContext(readFileSync(new URL(module + '.js', import.meta.url), 'utf8'), runtime, {
    filename: module + '.js',
  });
}
const {
  RoomData,
  LifeLayouts,
  LifeScene,
  RoomScene,
  Navigation,
  ProjectNotes,
  LifeStore,
  CozyQuest,
  InteractionState,
} = runtime;
const painted = Object.values(LifeLayouts).map((scene) =>
  LifeScene.paintedLayout(scene, { src: 'assets/v17/life/' + scene.id + '.png' })
);
let routes = 0,
  visits = 0;
function checkRoute(result, nav, key) {
  assert.ok(result?.points.length, key + ' missing');
  for (const [i, p] of result.points.entries()) {
    assert.ok(Navigation.isWalkable(p, nav), key + ' position');
    if (i > 0) assert.ok(Navigation.segmentVisible(result.points[i - 1], p, nav), key + ' crosses furniture');
  }
  routes++;
}
const work = RoomData.rooms.flatMap((room) => room.stations);
assert.equal(work.length, 34);
assert.deepEqual(Object.keys(ProjectNotes.examples).sort(), Array.from(work, (s) => s.id).sort());
for (const scene of [...RoomData.rooms, ...painted]) {
  const { entrance, navigation: nav } = scene;
  const spots = [entrance, ...(scene.stations || scene.points).map((s) => s.spot)];
  if (scene.id === 'home') spots.push([356, 732]);
  for (const a of spots) {
    const floor = Navigation.floorPoint(a, nav);
    assert.ok(floor && floor.x === a[0] && floor.y === a[1], scene.id + ' floor ' + a);
    for (const b of spots) if (a !== b) checkRoute(Navigation.route(a, b, nav), nav, scene.id + ':' + a + '>' + b);
  }
  for (const npc of scene.npcPos ? [scene.npcPos, scene.guest.at] : scene.npcs.map((n) => n.at)) {
    if (scene.npcPos) {
      assert.equal(Navigation.isWalkable(npc, nav), false, scene.id + ' collides with a guest');
      // An operating player must not stand on another figure's head.
      for (const [x, y] of spots) {
        assert.ok(
          Math.hypot((x - npc[0]) / 95, (y - npc[1]) / 198) >= 1,
          scene.id + ' crowded station ' + x + ',' + y
        );
      }
    }
    const approach = Navigation.approach(entrance, npc, nav, {
      preferred: scene.guest?.at === npc ? scene.guest.talk : undefined,
    });
    assert.ok(approach, scene.id + ' approach');
    checkRoute(approach.route, nav, scene.id + ' talk');
    const { x, y } = approach.target;
    assert.ok(Math.hypot(x - npc[0], y - npc[1]) >= 68, scene.id + ' overlap');
    visits++;
  }
  assert.equal(Navigation.floorPoint([-200, -200], nav), null);
  for (const station of scene.stations || []) {
    const interaction = InteractionState.create();
    interaction.select(station.id);
    interaction.cancel();
    assert.equal(interaction.arrive(station.id), false);
    interaction.select(station.id);
    assert.ok(interaction.arrive(station.id));
    const sample = () => RoomScene.performance(scene, station, interaction.state, 188);
    assert.equal(sample().active, false);
    interaction.update(1.6);
    const step = sample();
    assert.ok(step.active && step.action, station.id + ' performance');
    assert.ok(['S', 'SE', 'SW'].includes(step.dir), station.id + ' faces away during demonstration');
    interaction.update(3);
    assert.equal(sample().active, false);
    assert.equal(sample().dir, step.dir, station.id + ' pops back');
    interaction.replay(station.id);
    assert.equal(sample().active, false);
  }
}
const quest = (id) => CozyQuest.summary().quests.find((q) => q.id === id);
const first = 'q_first_visit';
const wallet = () => LifeStore.create().getState().coins;
const before = wallet();
assert.equal(CozyQuest.claim(first).error, 'not_complete');
localStorage.blocked = CozyQuest.key;
assert.equal(CozyQuest.recordStation('intel-demand').ok, false);
assert.equal(CozyQuest.hasStamp('intel-demand'), false);
localStorage.blocked = null;
assert.equal(quest('q_intel_tender').go.hash, '#intel/intel-research');
assert.ok(CozyQuest.recordStation('intel-demand').newlyStamped);
assert.equal(quest('q_intel_tender').go.hash, '#tender/tender-project');
assert.equal(CozyQuest.recordStation('intel-demand').newlyStamped, false);
for (const key of [CozyQuest.key, LifeStore.key]) {
  localStorage.blocked = key;
  assert.equal(CozyQuest.claim(first).ok, false);
  assert.equal(quest(first).claimable, true);
  assert.equal(wallet(), before);
}
localStorage.blocked = null;
assert.equal(CozyQuest.claim(first).ok, true);
assert.equal(CozyQuest.claim(first).error, 'already_claimed');
assert.equal(wallet(), before + quest(first).coins);
sessionStorage.setItem('xingxun-workbench-session:intel-demand', JSON.stringify({ memo: '还没保存' }));
assert.equal(ProjectNotes.board().total, 0);
for (const s of work) localStorage.setItem('xingxun-workbench:' + s.id, JSON.stringify({ memo: '笔记 ' + s.id }));
const report = ProjectNotes.board(),
  markdown = ProjectNotes.markdown(report);
assert.equal(report.total, work.length);
assert.ok(!markdown.includes('还没保存'));
for (const station of work) assert.ok(markdown.includes('笔记 ' + station.id), station.id + ' in exported notes');
console.log({ routes, visits, performances: work.length, notes: report.total, questRollback: true });
