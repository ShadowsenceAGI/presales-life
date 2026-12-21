import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const events = [];
const window = {
  CustomEvent: class {
    constructor(type, { detail }) {
      this.type = type;
      this.detail = detail;
    }
  },
  dispatchEvent: (e) => events.push(e),
};
const starSource = fs.readFileSync(new URL('star-rig.js', import.meta.url), 'utf8');
vm.runInNewContext(starSource, { window });
vm.runInNewContext(fs.readFileSync(new URL('consultant.js', import.meta.url), 'utf8'), { window });
const { posture, foot } = window.Consultant;

const { StarRig, Consultant } = window;
assert.equal(StarRig.style, 'classic');
assert.equal(StarRig.profile().id, 'classic');
assert.equal(StarRig.choose('unknown'), false);
assert.equal(StarRig.style, 'classic');
// First visit, an existing manual preference and an explicit style link must
// work independently of the career save and the scene in the fragment.
{
  const key = 'presales-life:player-style:v1';
  const store = new Map([['career', 'saved']]);
  const localStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, value) => store.set(k, value),
  };
  function boot(query = '', blocked = false) {
    const listeners = {};
    const page = {
      ...window,
      location: new URL('http://localhost/index.html' + query + '#demo'),
      history: { replaceState: (_, __, url) => (page.location = new URL(url)) },
      addEventListener: (type, fn) => (listeners[type] = fn),
      dispatchEvent: () => {},
      get localStorage() {
        if (blocked) throw new Error('Storage unavailable');
        return localStorage;
      },
    };
    vm.runInNewContext(starSource, { window: page, URL });
    return { rig: page.StarRig, listeners, location: page.location };
  }
  assert.equal(boot().rig.style, 'classic');
  assert.equal(store.size, 1, 'The default must not create a preference');
  store.set(key, 'retired');
  assert.equal(boot().rig.style, 'classic');
  store.set(key, 'sky');
  assert.equal(boot().rig.style, 'sky');
  assert.equal(boot('?look=cast').rig.style, 'sky');
  const { rig, listeners, location } = boot('?look=classic&play=1');
  assert.equal(rig.style, 'classic');
  assert.equal(location.search + location.hash, '?play=1#demo');
  assert.equal(store.get(key), 'classic');
  rig.choose('sky');
  assert.equal(boot(location.search).rig.style, 'sky');
  listeners.storage({ key: 'career', newValue: 'safe' });
  assert.equal(rig.style, 'sky');
  listeners.storage({ key, newValue: null });
  assert.equal(rig.style, 'classic');
  listeners.pageshow({ persisted: true });
  assert.equal(rig.style, 'sky');
  listeners.storage({ key: null, newValue: null });
  assert.equal(rig.style, 'classic');
  assert.equal(boot('', true).rig.style, 'classic');
  assert.equal(boot('?look=sky', true).rig.style, 'sky');
  assert.deepEqual(
    [...store],
    [
      ['career', 'saved'],
      [key, 'sky'],
    ]
  );
}
function length(ends, i = 0) {
  const a = ends[i],
    b = ends[i + 1];
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}
let samples = 0,
  contacts = 0;
for (const style of [...StarRig.ids, 'cast']) {
  const body = StarRig.profile(style);
  if (style !== 'cast') {
    assert.equal(StarRig.choose(style), true);
    assert.equal(Consultant.cadence, body.cadence);
    const sheet = fs.readFileSync(new URL('../' + body.url, import.meta.url));
    assert.deepEqual(
      [sheet.readUInt32BE(16), sheet.readUInt32BE(20)],
      [2172, 724],
      'Check registration of ' + style
    );
  }
  for (const run of [false, true]) {
    const stride = run ? body.sprint : body.stride;
    const stance = run ? 0.365 : 0.575;
    const anchor = foot(0, run, stride, body).x;
    for (let k = 0; k <= 100; k++) {
      const u = (k * stance) / 100;
      assert.ok(Math.abs(foot(u, run, stride, body).x + stride * u - anchor) < 1e-6);
    }
  }
  // SW, W, NW share their joints with the horizontal mirror of SE, E, NE.
  for (const view of ['S', 'SE', 'E', 'NE', 'N']) {
    for (const action of [
      'idle',
      'walk',
      'run',
      'wave',
      'celebrate',
      'read',
      'carry',
      'reach',
      'tablet',
      'scan',
      'type',
      'check',
      'write',
      'blueprint',
      'carrybox',
      'repair',
      'snack',
      'display',
      'sit',
      'relax',
    ]) {
      const moving = action === 'walk' || action === 'run';
      const run = action === 'run';
      for (const strength of moving ? [0.25, 0.5, 0.75, 1] : [0]) {
        let previous;
        for (let k = 0; k <= 240; k++) {
          const t = k / 60;
          const edge = Math.min(1, t / 0.52, (4 - t) / 0.52);
          const pose = posture(
            view,
            (t * (run ? 1.92 : 1.4) * body.cadence) % 1,
            strength,
            run,
            t,
            action,
            edge * edge * (3 - 2 * edge),
            t,
            { body, item: 'riceball' }
          );
          for (const [i, p] of pose.arms.entries()) {
            const at = [style, view, action, strength, k, i].join('/');
            const leg = pose.legs[i];
            // The camera can point squarely into a bent limb, making it
            // appear short. Test the actual bones before camera projection.
            for (const [ends, upper, lower] of [
              [p.bones, body.upper, body.lower],
              [leg.bones, body.thigh, body.shin],
            ]) {
              assert.ok(Math.abs(length(ends) - upper) < 1e-6, 'upper link ' + at);
              assert.ok(Math.abs(length(ends, 1) - lower) < 1e-6, 'lower link ' + at);
            }
            assert.ok([leg.ax, leg.ay, p.tx, p.ty, pose.spine, pose.neckY].every(Number.isFinite), at);
            if (action === 'idle' && (view === 'S' || view === 'N')) {
              assert.ok((p.tx - pose.rock) * p.out > body.shoulder + 6, 'hand hidden by jacket ' + at);
            }
            if (previous) {
              const q = previous.arms[i];
              assert.ok(Math.acos(Math.cos(p.wrist - q.wrist)) < 0.55, 'wrist flip ' + at);
              assert.ok(Math.hypot(p.tx - q.tx, p.ty - q.ty) < 16, 'wrist jump ' + at);
              const old = previous.legs[i];
              assert.ok(Math.hypot(leg.ax - old.ax, leg.ay - old.ay) < 13, 'ankle jump ' + at);
              assert.ok(Math.hypot(leg.kx - old.kx, leg.ky - old.ky) < 13, 'knee jump ' + at);
              assert.ok(Math.hypot(p.ex - q.ex, p.ey - q.ey) < 8, 'elbow jump ' + at);
            }
          }
          previous = pose;
          samples++;
        }
      }
    }
  }

  // Check ground contact in scene coordinates, including headings between the
  // painted views. A planted sole must cancel the root's projected travel.

  for (const run of [false, true]) {
    const stride = run ? body.sprint : body.stride;
    const end = run ? 0.365 : 0.575;
    for (let k = 0; k <= 16; k++) {
      const heading = (Math.PI * k) / 16;
      const view = ['S', 'SE', 'E', 'NE', 'N'][Math.round(k / 4)];
      let first;
      for (let j = 0; j <= 60; j++) {
        const u = (end * j) / 60;
        const pose = posture(view, u, 1, run, u, 'idle', 0, u, { body, heading, stride });
        const leg = pose.legs[0];
        const { pivotX: px, pivotY: py, pitch } = leg;
        const x = leg.ax + px * (Math.cos(pitch) - 1) - py * Math.sin(pitch) + stride * u * Math.sin(heading);
        const y = leg.ay + px * Math.sin(pitch) + py * (Math.cos(pitch) - 1) + stride * u * Math.cos(heading) * 0.5;
        first ??= { x, y };
        assert.ok(Math.hypot(x - first.x, y - first.y) < 1e-6, 'sliding stance');
        contacts++;
      }
    }
    for (const boundary of [end, 1]) {
      const eps = 1e-5;
      const before = foot(boundary - eps, run, stride, body);
      const after = foot((boundary + eps) % 1, run, stride, body);
      assert.ok(Math.abs((after.x - before.x) / (2 * eps) + stride) < 0.05, 'foot velocity discontinuity');
      assert.ok(Math.abs((after.lift - before.lift) / (2 * eps)) < 0.05, 'vertical contact spike');
    }
  }
}
console.log({ samples, contacts, styles: StarRig.ids.length });
assert.ok(events.some((e) => e.type === 'star:style' && e.detail === 'sky'));
StarRig.choose('sky');
const { motionWeight, projectedBalance } = StarRig;
for (const name of ['rig-v32-reference', 'rig', 'locomotion']) {
  if (name === 'rig') window.PreviousRig = window.HeroRig;
  vm.runInNewContext(fs.readFileSync(new URL(name + '.js', import.meta.url), 'utf8'), { window });
}
const mover = window.Locomotion.create({ pace: 2.35, height: 136 });
const move = () =>
  mover.move(
    [
      { x: mover.state.x, y: 0 },
      { x: 600, y: 0 },
    ],
    'run'
  );
move();
const intensity = () => motionWeight(mover.state.route, mover.state.walking);
for (const duration of [0.016, 0.048, 0.09, 0.16, 0.3]) {
  mover.advance(duration);
  const atStop = intensity();
  mover.halt();
  assert.equal(intensity(), atStop, 'release must not reset the stride');
  mover.advance(0.08);
  const atRestart = intensity();
  move();
  assert.equal(intensity(), atRestart, 'resume from partial stop');
}
mover.halt();
mover.advance(0.25);
assert.equal(intensity(), 0);
console.log({ contacts, quickPress: 'passed' });

// At mid-support the projected body should pass over the weight-bearing
// foot, further forward when running. Do not apply a static rule in flight.
for (const style of [...StarRig.ids, 'cast']) {
  const body = StarRig.profile(style);
  const midpoints = { idle: [], walk: [], run: [] };
  for (const mode of Object.keys(midpoints)) {
    const run = mode === 'run',
      weight = mode === 'idle' ? 0 : 1;
    const mid = run ? 0.365 / 2 : 0.575 / 2;
    for (const i of [0, 1]) {
      for (const pace of [1.85, 2.15, 2.35]) {
        const stride = ((((run ? 68 : 42) * 305) / 185) * pace * StarRig.travelScale) / body.cadence;
        const u = mid + i * 0.5;
        const p = posture('E', u, weight, run, i, 'idle', 0, i, { stride, body });
        const footX = weight ? p.legs[i].plantX : (p.legs[0].plantX + p.legs[1].plantX) / 2;
        const lead = projectedBalance(p) - footX;
        assert.equal(p.legs[i].rise, 0);
        assert.ok(lead > 5 && lead < 26, mode + ' support lead ' + lead);
        midpoints[mode].push(lead);
        assert.ok(p.neckX > p.rock, mode + ' torso leaning back');
        assert.ok(p.spine > (run ? 0.2 : weight ? 0.09 : 0));
      }
    }
  }
  const average = (values) => values.reduce((a, b) => a + b, 0) / values.length;
  assert.ok(average(midpoints.run) > average(midpoints.walk));
  assert.ok(average(midpoints.walk) > average(midpoints.idle));
  console.log(
    style,
    'Mid-stance lead',
    Object.fromEntries(Object.entries(midpoints).map(([mode, values]) => [mode, average(values).toFixed(1)]))
  );
}
StarRig.choose('sky');
// Test the stateful path separately from the pose sampler. A character can
// turn, reverse a run, stop mid-step and start a new gesture in one session.
for (const file of ['actor-motion', 'promenade']) {
  vm.runInNewContext(fs.readFileSync(new URL(file + '.js', import.meta.url), 'utf8'), { window });
}
const { ActorMotion, Promenade } = window;
const hero = { h: 188, x: 0, y: 0, options: { actorKey: 'stress' } };
const sample = (t, dir, run, other = {}) =>
  ActorMotion.sample('hero', hero, {
    t,
    dir,
    run,
    walking: true,
    u: (t * 1.6) % 1,
    action: 'idle',
    weight: 1,
    ...other,
  });
const delta = (a) => Math.acos(Math.cos(a));
let last;
for (let i = 0; i < 300; i++) {
  const t = i / 60;
  const walking = i < 175;
  if (walking) hero.x += i < 78 ? 2 : -2;
  const m = sample(t, i < 78 ? 'E' : 'W', i >= 34 && i < 136, {
    walking,
    weight: walking ? 1 : 0,
    action: i >= 190 && i < 230 ? 'read' : i >= 230 ? 'wave' : 'idle',
  });
  if (last) {
    assert.ok(delta(m.facing - last.facing) < 0.27, 'instant reversal');
    assert.ok(Math.abs(m.jog - last.jog) < 0.12, 'gait popped');
    assert.ok(Math.abs(m.envelope - last.envelope) < 0.14, 'arm snapped during interruption');
  }
  if (i === 124) assert.equal(m.dir, 'W');
  if (i === 220) assert.equal(m.action, 'read');
  last = m;
}
assert.equal(last.action, 'wave');
assert.equal(last.envelope, 1);
ActorMotion.clear();

// Check both directions of the reversible studio route using pixels on
// the painted ground. The stance phase must match signed root travel.
for (const style of [...StarRig.ids, 'cast']) {
  StarRig.choose(style);
  let prev,
    locked = 0,
    drift = 0;
  for (let k = 0; k <= Promenade.duration * Promenade.rate; k++) {
    const { x, study: m } = Promenade.at(k / Promenade.rate, style === 'cast' ? 'xiaolan' : 'hero');
    const flip = m.dir === 'W' ? -1 : 1;
    assert.ok(x > 180 && x < 2172 - 180);
    assert.ok([x, m.u, m.weight, m.jog, m.facing].every(Number.isFinite));
    if (prev && m.dir === prev.dir && m.weight === 1 && prev.weight === 1 && m.jog === prev.jog) {
      const phase = (m.u - prev.u + 1) % 1;
      const frameError = Math.abs((x - prev.x) * flip - (phase * m.stride * Promenade.height) / 305);
      drift = Math.max(drift, frameError);
      locked++;
    }
    prev = { ...m, x };
  }
  assert.ok(locked > 480 && drift < 1e-6, 'studio ground motion ' + JSON.stringify({ locked, drift }));
  assert.equal(Promenade.at(0).x, Promenade.at(12).x);
  console.log({ style, reversalFrames: 300, locked, drift });
}

// Both visible tracks must keep their own stride even on a backwards seek.
// Loading a new track must not change the player's saved wardrobe choice.
StarRig.choose('sky');
const savedEvents = events.length;
const pair = StarRig.ids.map((id) => Promenade.at(2.34, 'hero', id));
assert.notEqual(pair[0].study.stride, pair[1].study.stride);
assert.equal(StarRig.style, 'sky');
StarRig.choose('classic');
assert.equal(events.length, savedEvents + 1);
Promenade.at(9.3);
for (const [index, id] of StarRig.ids.entries()) {
  assert.deepEqual(Promenade.at(2.34, 'hero', id), pair[index]);
}
assert.equal(StarRig.style, 'classic');
assert.equal(Promenade.at(2.34).study.stride, pair[StarRig.ids.indexOf(StarRig.style)].study.stride);

// Cross-fade walk → run → walk while moving on the street. A change of
// wardrobe in a second tab must not remap the whole journey onto a new
// cadence. Measure the actual phase advance against each frame's distance.
function testGroundPhase() {
  ActorMotion.clear();
  StarRig.choose('sky');
  const h = 162,
    runner = window.Locomotion.create({ pace: 2.35, height: h, dir: 'E' });
  const key = 'street-integration';
  const go = (gait) =>
    runner.move(
      [
        { x: runner.state.x, y: 0 },
        { x: 2900, y: 0 },
      ],
      gait
    );
  let previous,
    maxPhaseError = 0,
    maxPhaseJump = 0,
    maxStanceError = 0;
  go('walk');
  for (let k = 0; k < 365; k++) {
    if (k === 84 || k === 292) go('run');
    if (k === 225) go('walk');
    if (k === 143) StarRig.choose('classic');
    if (k === 259) StarRig.choose('sky');
    const a = runner.advance(1 / 60),
      route = a.route,
      dt = k / 60;
    const options = { ...window.Locomotion.poseOptions(a), actorKey: key };
    const pose = window.HeroRig.pose(a.x, a.y, h, dt, options);
    const cycle = (options.phase * StarRig.cadence) / route.pace;
    const m = ActorMotion.sample('hero', pose, {
      t: dt,
      dir: 'E',
      run: a.gait === 'run',
      action: 'idle',
      walking: a.walking,
      weight: motionWeight(route, a.walking),
      stride: (((pose.gait3d.stride * 305) / 185) * route.pace) / StarRig.cadence,
      heading: route.heading,
      u: cycle % 1,
    });
    const projected = posture('E', m.u, m.weight, m.run, m.t, 'idle', 0, dt, m);
    if (previous) {
      const travelled = ((a.x - previous.x) * 305) / h;
      const delta = (m.u - previous.u + 1) % 1;
      const error = Math.abs(delta - (travelled * 2) / (previous.stride + m.stride));
      maxPhaseError = Math.max(error, maxPhaseError);
      maxPhaseJump = Math.max(delta, maxPhaseJump);
      if (m.weight === 1 && previous.weight === 1 && previous.stride === m.stride && previous.jog === m.jog) {
        for (const [i, l] of projected.legs.entries()) {
          const old = previous.legs[i];
          if (old.contact && l.contact)
            maxStanceError = Math.max(maxStanceError, Math.abs(l.plantX - old.plantX + travelled));
        }
      }
    }
    previous = { x: a.x, u: m.u, stride: m.stride, jog: m.jog, weight: m.weight, legs: projected.legs };
  }
  console.log('Scene phase continuity', { maxPhaseError, maxPhaseJump, maxStanceError });
  assert(maxPhaseError < 1e-6 && maxPhaseJump < 0.05 && maxStanceError < 1e-5);
}
testGroundPhase();

// Across the two west-facing mirror cuts, compare anatomical feet and
// wrists in screen space. Rendering one side swaps both limbs and phase.
for (const style of [...StarRig.ids, 'cast']) {
  const body = StarRig.profile(style);
  for (const heading of [-Math.PI / 8, (-Math.PI * 7) / 8]) {
    const back = heading < -2;
    for (let n = 0; n < 128; n++) {
      const u = n / 128;
      const p = posture(back ? 'N' : 'S', u, 1, true, 1, 'idle', 0, 0, { body, heading });
      const m = posture(back ? 'NE' : 'SE', (u + 0.5) % 1, 1, true, 1, 'idle', 0, 0, { body, heading });
      for (let i = 0; i < 2; i++) {
        const a = p.legs[i],
          b = m.legs[1 - i];
        assert(Math.hypot(a.ax + b.ax, a.ay - b.ay) < 1e-6, style + ' foot changed sides');
        const x = p.arms[i],
          y = m.arms[1 - i];
        assert(Math.hypot(x.tx + y.tx, x.ty - y.ty) < 0.1, style + ' wrist changed sides');
      }
    }
  }
  const directions = new Set();
  let previous,
    peak = 0,
    hand,
    raisedFoot = false;
  for (let k = 260; k < 383; k++) {
    const { study: m } = Promenade.at(k / 60, style === 'cast' ? 'xiaolan' : 'hero', style);
    if (m.action !== 'wave') continue;
    const flip = m.dir.includes('W') ? -1 : 1;
    const view = m.dir.replace('SW', 'SE').replace('W', 'E');
    const p = posture(view, m.u, m.weight, m.run, m.t, m.action, m.envelope, m.elapsed, { ...m, body });
    const j = p.arms[m.gestureSide === 1 ? 1 : 0];
    const which = m.gestureSide * flip;
    hand ??= which;
    assert.equal(which, hand, 'waving hand switched during the turn');
    const point = { x: j.tx * flip, y: j.ty };
    if (previous) peak = Math.max(peak, Math.hypot(point.x - previous.x, point.y - previous.y));
    previous = point;
    directions.add(m.dir);
    if (p.legs.filter((l) => l.rise > 1).length === 1) raisedFoot = true;
  }
  assert.deepEqual([...directions], ['SE', 'S', 'SW']);
  assert(raisedFoot && peak < 16, style + ' standing turn ' + peak);
  console.log('Turning greeting', { style, peak });
}
