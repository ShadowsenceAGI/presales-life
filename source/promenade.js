// Reversible performance for the movement studio. Integrate a small route
// once so a backwards seek has the same velocity history as live playback.
(function (root) {
  'use strict';
  const { motionWeight } = root.StarRig;
  const rate = 120,
    duration = 12,
    travel = 3.2,
    height = 504,
    ground = 650;
  const mix = (a, b, v) => a + (b - a) * v;
  const ease = (x) => {
    x = Math.max(0, Math.min(1, x));
    return x * x * (3 - 2 * x);
  };
  function build(body) {
    const { cadence, stride, sprint } = body;
    const steps = [{ x: 0, phase: 0, jog: 0 }];
    for (let k = 1; k <= travel * rate; k++) {
      const t = (k - 0.5) / rate;
      const jog = ease((t - 1.5) / 0.36);
      const cycles = mix(1.4, 1.92, jog) * cadence * ease(t / 0.18) * ease((travel - t) / 0.2);
      const advance = cycles / rate;
      const prev = steps[k - 1];
      steps.push({
        x: prev.x + (advance * mix(stride, sprint, jog) * height) / 305,
        phase: prev.phase + advance,
        jog: ease((k / rate - 1.5) / 0.36),
      });
    }
    const end = steps.at(-1);
    const offset = (2172 - end.x) / 2;
    function practice() {
      const samples = [];
      for (let k = 0; k <= duration * rate; k++) {
        const t = k / rate,
          back = t >= 6.45;
        const elapsed = t - (back ? 6.75 : 0.5);
        const ix = Math.min(steps.length - 1, Math.max(0, Math.round(elapsed * rate)));
        const { x, phase, jog } = steps[back ? steps.length - 1 - ix : ix];
        const pos = offset + x,
          stopAge = Math.max(0, elapsed - travel);
        const walking = elapsed >= 0 && elapsed < travel;
        const route = elapsed >= 0 && stopAge < 0.24 ? { motionAge: elapsed, stopAge } : null;
        const run = back ? elapsed < 1.4 : elapsed > 1.63;
        const mark =
          t < 0.28
            ? 'SE'
            : t < 4.03
              ? 'E'
              : t < 5.12
                ? 'SE'
                : t < 5.57
                  ? 'S'
                  : t < 6.53
                    ? 'SW'
                    : t < 10.28
                      ? 'W'
                      : t < 10.55
                        ? 'SW'
                        : t < 10.8
                          ? 'S'
                          : 'SE';
        const action = t >= 4.35 && t < 6.35 ? 'wave' : t >= 10.85 && t < 11.95 ? 'read' : 'idle';
        const age = t - (action === 'wave' ? 4.35 : 10.85);
        const envelope =
          action === 'idle' ? undefined : ease(Math.min(age, action === 'wave' ? 6.35 - t : 11.95 - t) / 0.42);
        const input = {
          dir: mark,
          action,
          walking,
          t,
          elapsed: age,
          envelope,
          u: ((back ? end.phase - phase : phase) + 0.29) % 1,
          weight: motionWeight(route, walking),
          run,
        };
        const p = { x: pos, y: ground, h: height, options: { route, envelope, actorKey: 'studio-performance' } };
        root.ActorMotion.sample('hero', p, input);
        // Reuse the very same ramp for the duration of stance and the
        // length of each step. A second blend here causes foot sliding.
        input.jog = jog;
        input.stride = mix(stride, sprint, jog);
        const label = route
          ? stopAge > 0
            ? '收步'
            : elapsed < 0.24
              ? '起步'
              : input.jog > 0 && input.jog < 1
                ? back
                  ? '减速'
                  : '加速'
                : run
                  ? '跑步'
                  : '行走'
          : action === 'wave'
            ? '挥手'
            : action === 'read'
              ? '查看手账'
              : mark === 'S'
                ? '转身'
                : '站立';
        samples.push({ x: pos, study: input, label });
      }
      return samples;
    }
    return practice();
  }
  const tracks = new Map();
  function at(time, actor = 'hero', style = root.StarRig.style) {
    const body = root.StarRig.profile(actor === 'hero' ? style : 'cast');
    if (!tracks.has(body.id)) tracks.set(body.id, build(body));
    const frames = tracks.get(body.id);
    const index = Math.max(0, Math.min(frames.length - 1, Math.round(time * rate)));
    return frames[index];
  }
  root.Promenade = { at, duration, height, ground, rate };
})(window);
