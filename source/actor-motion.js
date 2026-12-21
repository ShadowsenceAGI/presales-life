// A short-lived performance for each actor, independent of the scene clock.
// The simulation owns the route. The renderer reads the actual distance
// and manages the turn, weight transfer and release of the previous gesture.
(function (root) {
  'use strict';
  const states = new Map(),
    dirs = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'];
  const turn = Math.PI / 4;
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const smooth = (x) => x * x * (3 - 2 * x);
  function sample(id, p, input) {
    const opts = p.options || {};
    input.character = id;
    if (opts.inspect || !Number.isFinite(input.t)) return input;
    const key = opts.actorKey || id;
    const { t, walking, run } = input,
      unit = p.h / 305;
    const route = opts.route;
    const angle = Number.isFinite(input.heading) ? input.heading : dirs.indexOf(input.dir) * turn;
    let s = states.get(key);
    const dx = p.x - (s?.x ?? p.x),
      dy = 2 * (p.y - (s?.y ?? p.y));
    const distance = Math.hypot(dx, dy);
    if (!s || t < s.t || t - s.t > 0.36 || distance > p.h * 0.55 || s.height !== p.h) {
      s = {
        x: p.x,
        y: p.y,
        t,
        angle,
        step: input.u,
        height: p.h,
        action: input.action,
        strength: walking ? 1 : 0,
        acting: input.action === 'idle' ? 0 : 1,
        age: 0,
        omega: 0,
        previousSpeed: 0,
        lean: 0,
        run,
        travel: 0,
        baseAngle: angle,
        jog: +run,
      };
      states.set(key, s);
    }
    const dt = Math.max(0, t - s.t);
    const delta = Math.atan2(Math.sin(angle - s.angle), Math.cos(angle - s.angle));
    // An about-face should pass through profile before the back plate.
    // Player routes already smooth corners. Only catch discontinuous turns.
    const stillTurn = !walking && !route;
    const desired = clamp(delta * 17, -8.8, 8.8);
    s.turnRate = stillTurn ? (s.turnRate || 0) + (desired - (s.turnRate || 0)) * (1 - Math.exp(-32 * dt)) : 0;
    const reach = (walking ? 15.8 : 12.5) * dt;
    // Lead a standing turn in, then brake as the chest meets its target.
    const bounded = stillTurn
      ? Math.sign(delta) * Math.min(Math.abs(delta), Math.max(0, Math.sign(delta) * s.turnRate * dt))
      : clamp(delta, -reach, reach);
    const yaw = clamp(delta / 1.05, -1, 1);
    s.angle += bounded;
    s.omega += (yaw - s.omega) * (1 - Math.exp(-dt * 19));
    const dir = dirs[((Math.round(s.angle / turn) % 8) + 8) % 8];
    // A camera-facing flip swaps which painted shoe is on the left.
    // Keep the anatomical feet in phase across that cut.
    const flip = dir.includes('W') ? -1 : 1;
    if (s.flip !== undefined && s.flip !== flip && input.weight > 0.005) s.travel = (s.travel + 0.5) % 1;
    if (!input.weight) s.travel = 0;
    s.flip = flip;
    const speed = dt > 0 ? distance / (dt * unit) : s.previousSpeed;
    const acceleration = clamp((speed - s.previousSpeed) / 165, -1, 1);
    s.lean = clamp(s.lean * Math.exp(-9 * dt) + acceleration * 0.024, -0.055, 0.06);
    s.previousSpeed = speed;
    if (id !== 'hero' && !route) {
      // The old patrol clock ran at the same cadence for all heights.
      // Track real floor travel, including the quiet end of each patrol.
      const length = id === 'linche' ? 140 : id === 'granny' ? 104 : 127;
      s.step += distance / (length * unit);
      s.strength = clamp(s.strength + (walking ? dt / 0.2 : -dt / 0.26), 0, 1);
      input.u = s.step % 1;
      input.weight = smooth(s.strength);
      input.stride = length;
    }
    if (walking || !input.weight) s.run = run;
    input.run = s.run;
    // Accelerating across the walk/run threshold retains the support clock.
    // Morph joint angles and the toe-off point over a fraction of a step.
    if (!input.weight) s.jog = +s.run;
    s.jog = clamp(s.jog + Math.sign(+s.run - s.jog) * Math.min(dt / 0.235, Math.abs(+s.run - s.jog)), 0, 1);
    input.jog = smooth(s.jog);
    if (id === 'hero' && route && input.stride) {
      const gaits = root.HeroRig?.gaitsFor?.('hero');
      if (gaits) {
        const ratio = gaits.run.stride / gaits.walk.stride;
        input.stride = (input.stride / (run ? ratio : 1)) * (1 + (ratio - 1) * input.jog);
      }
    }
    // Retain the current support phase when the skeleton or gait changes.
    // Only the distance covered since the last draw uses the new stride.
    // A route may be replaced mid-corner and its distance restarts at zero.
    if (id === 'hero' && route?.pace && input.stride > 0) {
      if (s.floorStride) input.u = (s.floorPhase + (2 * distance) / (unit * (s.floorStride + input.stride))) % 1;
      s.floorPhase = input.u;
      s.floorStride = input.stride;
    } else s.floorStride = 0;
    input.u = (input.u + s.travel) % 1;
    const target = walking ? 'idle' : input.action;
    // An authored greeting can be interrupted by a click or a new action.
    // Remember its current envelope and unwind it before starting the next.
    const scripted = opts.envelope !== undefined;
    if (target !== s.action && s.acting > 0) {
      s.acting = Math.max(0, s.acting - dt / (s.action === 'sit' ? 0.38 : 0.21));
    } else {
      if (s.action !== target) {
        s.action = target;
        s.age = 0;
        s.item = null;
      }
      if (target === 'idle') s.acting = 0;
      else if (scripted) {
        s.acting = clamp(opts.envelope, 0, 1);
        s.age = input.elapsed ?? s.age;
      } else s.acting = Math.min(1, s.acting + dt / 0.38);
    }
    if (target === s.action) {
      s.item = input.item;
      s.cushion = input.cushion;
    }
    input.cushion = s.cushion;
    input.item = s.item;
    // A wave can begin facing right and end facing left. Keep the same
    // anatomical arm across the mirror cut until the greeting winds down.
    if (s.action !== s.gesture) {
      s.gesture = s.action;
      s.handedness = flip;
    }
    input.gestureSide = -s.handedness * flip;
    input.action = s.action;
    input.elapsed = s.age;
    input.envelope = scripted && s.action === target ? s.acting : smooth(s.acting);
    s.age += dt;
    if (route && input.weight > 0) {
      // Keep one shoe under load as the free foot comes home. The final
      // fraction of the stop is a much smaller adjustment of the other foot.
      const stop = clamp((route.stopAge || 0) / 0.23, 0, 1);
      if (stop > 0) {
        const stance = 0.575 - input.jog * 0.21;
        const score = (phase) => Math.abs(((phase + 1.5 - stance * 0.5) % 1) - 0.5);
        const planted = score(input.u) <= score((input.u + 0.5) % 1) ? -1 : 1;
        const strength = input.weight / (1 - smooth(stop));
        if (Number.isFinite(strength)) input.settle = { planted, stop, strength };
      }
    }
    if (s.justStopped && walking) {
      s.release = s.lastFoot;
      s.releaseAt = t;
    }
    // No teleport when a second tap interrupts the two-part landing.
    const release = s.release ? clamp((t - s.releaseAt) / 0.13, 0, 1) : 1;
    if (walking && release < 1) input.release = { feet: s.release, blend: smooth(release) };
    else s.release = null;
    s.justStopped = !!input.settle;
    if (input.settle)
      s.lastFoot = [-1, 1].map((side) => root.Consultant.stepWeight(side, input.weight, input.settle));
    else s.lastFoot = null;
    // Avoid a sideways stride during an about-face. The camera projection
    // changes continuously while the painter switches between eight plates.
    input.heading = s.angle;
    if (!route && walking && distance > 0.001 && id !== 'hero') {
      const target = Math.atan2(dx, dy);
      s.baseAngle +=
        Math.atan2(Math.sin(target - s.baseAngle), Math.cos(target - s.baseAngle)) * (1 - Math.exp(-dt * 20));
      input.heading = s.baseAngle;
    }
    input.dir = dir;
    input.turn = s.omega * flip;
    input.lean = s.lean;
    input.facing = s.angle;
    s.t = t;
    s.x = p.x;
    s.y = p.y;
    return input;
  }
  root.ActorMotion = { sample, clear: () => states.clear() };
})(window);
