// Star street articulated skeleton. Positions use (right, forward, up) on
// the same ground plane as navigation. Draw coordinates are projected once
// at the end. Both wrists and both ankles are end effectors of rigid chains.
(function (root) {
  'use strict';
  const tau = Math.PI * 2,
    sin = Math.sin,
    cos = Math.cos;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(x, b));
  const mix = (a, b, k) => a + (b - a) * k;
  const ease = (x) => {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  };
  const add = (a, b, k = 1) => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]];
  const sub = (a, b) => add(a, b, -1);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const length = (a) => Math.hypot(...a);
  const unit = (v) => {
    const n = length(v) || 1;
    return [v[0] / n, v[1] / n, v[2] / n];
  };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const perpendicular = (u, pole) => {
    let p = add(pole, u, -dot(pole, u));
    if (length(p) < 1e-6) p = cross(u, Math.abs(u[0]) < 0.88 ? [1, 0, 0] : [0, 1, 0]);
    return unit(p);
  };
  // Spherical interpolation avoids a vanishing forearm when the hand moves
  // from a relaxed hang to a wave or to the upper edge of a slate.
  function arc(from, to, t) {
    if (t <= 0) return unit(from);
    if (t >= 1) return unit(to);
    const a = unit(from),
      b = unit(to);
    const theta = Math.acos(clamp(dot(a, b), -1, 1));
    if (theta < 0.00001) return a;
    const normal = perpendicular(a, b);
    return add([a[0] * cos(t * theta), a[1] * cos(t * theta), a[2] * cos(t * theta)], normal, sin(t * theta));
  }
  function solve(a, target, L, R, pole) {
    const span = sub(target, a),
      dir = length(span) < 1e-7 ? [0, 0, -1] : unit(span);
    const d = clamp(length(span), Math.abs(L - R) + 0.02, L + R - 0.045);
    const projection = (L * L - R * R + d * d) / (2 * d);
    const elbow = add(
      add(a, dir, projection),
      perpendicular(dir, pole),
      Math.sqrt(Math.max(0, L * L - projection * projection))
    );
    return [elbow, add(a, dir, d)];
  }

  // All dimensions are measured on the two independent 305-unit turnarounds.
  // The small character has larger shoes, a shorter shin and a lower neck.
  const builds = {
    sky: {
      name: '轻盈 Q 版',
      url: 'assets/v17/chars/xingche-sky.png',
      portrait: { x: 660, y: 0, size: 260 },
      crown: 90,
      neck: 17,
      back: 65,
      shoulder: 24.1,
      hip: 13.9,
      stand: 136.6,
      heel: 30.2,
      thigh: 54.3,
      shin: 53.2,
      upper: 32.5,
      lower: 31.5,
      hand: 1.08,
      shoe: 1,
      spread: 23.8,
      stride: 142,
      sprint: 234,
      cadence: 0.96,
      soleFront: 38,
      soleBack: -14,
      prop: 1,
    },
    classic: {
      name: '经典 Q 版',
      url: 'assets/v17/chars/xingche-classic.png',
      portrait: { x: 660, y: 0, size: 365 },
      crown: 133,
      neck: 14,
      back: 51.5,
      shoulder: 24,
      hip: 14,
      stand: 108.8,
      heel: 33.4,
      thigh: 38.6,
      shin: 37.7,
      upper: 26.6,
      lower: 23.5,
      hand: 0.98,
      shoe: 1.02,
      spread: 25,
      stride: 110,
      sprint: 173,
      cadence: 1.23,
      soleFront: 32,
      soleBack: -14,
      prop: 0.86,
    },
    cast: {
      name: '街区伙伴',
      crown: 102,
      neck: 17.5,
      back: 59,
      shoulder: 26,
      hip: 14,
      stand: 124.5,
      heel: 30,
      thigh: 49.3,
      shin: 46.3,
      upper: 29.3,
      lower: 29,
      hand: 1.06,
      shoe: 1,
      spread: 24,
      stride: 127,
      sprint: 212,
      cadence: 1.07,
      soleFront: 33,
      soleBack: -13,
      prop: 0.94,
    },
  };
  for (const [key, b] of Object.entries(builds)) {
    b.id = key;
    Object.freeze(b);
  }
  const ids = Object.freeze(['classic', 'sky']);
  const defaultStyle = ids[0];
  const storageKey = 'presales-life:player-style:v1';
  const resolveStyle = (id) => (ids.includes(id) ? id : defaultStyle);
  function savedStyle() {
    try {
      return resolveStyle(root.localStorage?.getItem(storageKey));
    } catch {
      return defaultStyle;
    }
  }
  let style = savedStyle();
  const profile = (id = style) => (Object.hasOwn(builds, id) ? builds[id] : builds[defaultStyle]);
  function choose(id, save = true) {
    if (!ids.includes(id)) return false;
    if (save)
      try {
        root.localStorage?.setItem(storageKey, id);
      } catch {}
    if (id === style) return true;
    style = id;
    if (typeof root.CustomEvent === 'function')
      root.dispatchEvent(new root.CustomEvent('star:style', { detail: id }));
    return true;
  }
  // Apply an explicit wardrobe link before the renderer registers any sheets.
  // Consume just this parameter so a subsequent manual change survives reload.
  if (root.location?.search) {
    try {
      const url = new URL(root.location.href);
      const look = url.searchParams.get('look');
      if (look && choose(look)) {
        url.searchParams.delete('look');
        root.history.replaceState(root.history.state, '', url.href);
      }
    } catch {}
  }
  root.addEventListener?.('storage', (e) => {
    if (e.key === storageKey || e.key === null) choose(resolveStyle(e.newValue), false);
  });
  root.addEventListener?.('pageshow', (e) => {
    if (e.persisted) choose(savedStyle(), false);
  });
  // Both districts and the rehearsal room expose the same wardrobe.
  function wardrobe(host, onSelect) {
    host.classList.add('star-wardrobe');
    host.setAttribute('role', 'group');
    host.setAttribute('aria-label', '星澈的形象');
    for (const key of ids) {
      const b = root.document.createElement('button');
      b.type = 'button';
      b.dataset.look = key;
      b.textContent = profile(key).name;
      b.onclick = () => {
        choose(key);
        onSelect?.(key);
      };
      host.append(b);
    }
    function sync() {
      for (const b of host.querySelectorAll('button')) {
        b.setAttribute('aria-pressed', String(b.dataset.look === style));
      }
      const avatar = root.V17SpriteRig?.portraitUrl('hero');
      if (avatar) for (const image of root.document.querySelectorAll('[data-star-portrait]')) image.src = avatar;
    }
    root.addEventListener('star:style', sync);
    sync();
    root.V17SpriteRig?.preload('hero').then(() => {
      for (const b of host.querySelectorAll('button')) {
        const url = root.V17SpriteRig.portraitUrl('hero', b.dataset.look);
        if (!url) continue;
        const im = new root.Image();
        im.alt = '';
        im.src = url;
        b.prepend(im);
      }
      sync();
    });
  }
  // The navigation clock drives distance, including a redirect mid step.
  function motionWeight(route, walking) {
    if (!route) return walking ? 1 : 0;
    const launch = mix(route.entryWeight ?? 0, 1, ease((route.motionAge ?? route.startAge ?? 1) / 0.19));
    return launch * (1 - ease((route.stopAge ?? 0) / 0.23));
  }
  function stepWeight(i, weight, settle, release) {
    if (release?.feet) return mix(release.feet[i < 0 ? 0 : 1], weight, release.blend);
    if (!settle) return weight;
    const { planted, stop, strength } = settle;
    const p = i === planted ? (stop - 0.43) / 0.57 : stop / 0.53;
    return strength * (1 - ease(p));
  }
  function foot(u, run, cycleLength, body = profile()) {
    const jog = +run;
    const stance = mix(0.575, 0.365, jog);
    const stride = cycleLength || mix(body.stride, body.sprint, jog);
    const reach = stride * stance * 0.5,
      landing = mix(-0.165, -0.046, jog),
      toe = mix(0.43, 0.64, jog);
    if (u <= stance) {
      // Heel loads, sole flattens, then the forefoot becomes the pivot.
      const p = u / stance;
      return {
        x: reach - stride * u,
        lift: 0,
        pitch: landing * (1 - ease(p / 0.245)) + toe * ease((p - 0.64) / 0.36),
        pivot: 1,
        contact: true,
      };
    }
    const v = (u - stance) / (1 - stance);
    const height = body.thigh + body.shin;
    // Third-order Hermite return has the same velocity at both contacts.
    const x = reach - stride * (u - ease(v));
    const lift = height * mix(0.133, 0.38, jog) * sin(Math.PI * v) ** 2 * (1 + 0.42 * cos(Math.PI * v));
    const curl = mix(0.195, 0.38, jog);
    const pitch = toe + curl * ease(v / 0.265) - (toe + curl - landing) * ease((v - 0.265) / 0.642);
    return { x, lift, pitch, pivot: 1 - ease(v / 0.51) + ease((v - 0.59) / 0.41), contact: false };
  }
  function posture(view, u, weight, run, time, action, envelope, elapsed = time, motion = {}) {
    const hero = !motion.character || motion.character === 'hero';
    const body = motion.body || profile(hero ? motion.style || style : 'cast');
    // Forward can point left while the nearest painting is still front
    // or back. Only the mirror cut at the next 45° view changes the sign.
    const angle = Number.isFinite(motion.heading)
      ? motion.heading
      : { S: 0, SE: Math.PI / 4, E: Math.PI / 2, NE: Math.PI * 0.75, N: Math.PI }[view];
    const side = view === 'S' || view === 'N' ? sin(angle) : Math.abs(sin(angle)),
      depth = cos(angle);
    const rear = view === 'N' || view === 'NE',
      profileView = view === 'E';
    const proj = (a) => ({ x: a[0] * depth + a[1] * side, y: -a[2] + 0.5 * (a[1] * depth - a[0] * side) });
    const toWorld = (x, y, d) => [x * depth - d * side, x * side + d * depth, 0.5 * d - y];
    const jog = motion.jog ?? +run;
    const lin = weight,
      still = 1 - lin,
      phase = tau * u,
      double = 2 * phase;
    const seed = hero ? 0 : motion.character.charCodeAt(0) * 0.37;
    const t = time + seed;
    const inhale = still * (sin(2.1 * t) + 0.13 * sin(4.2 * t - 0.54));
    const shift = still * (sin(t * 1.13 - 0.34) + 0.21 * sin(t * 0.49 + 0.83));
    const intensity = still * clamp(envelope ?? 1);
    const wave = ['wave', 'greet', 'celebrate', 'point', 'reach'].includes(action);
    const pointing = action === 'reach' || action === 'point',
      cheer = action === 'celebrate';
    const carrying = ['carry', 'carrybox', 'carrybook', 'offerplan', 'offerbook'].includes(action);
    const book = ['read', 'carrybook', 'offerbook', 'blueprint'].includes(action);
    const editing = ['tablet', 'scan', 'check', 'type', 'write', 'repair'].includes(action);
    const item = ['snack', 'display'].includes(action) ? motion.item : null;
    const hold = !!(book || editing || carrying || item);
    const gesture = hold || wave || action === 'sit' || action === 'relax' ? intensity : 0;
    const seat = action === 'sit' ? gesture : 0;
    const raise = wave ? gesture : 0;
    const leadArm = motion.gestureSide ?? -1;
    const bias = -leadArm;
    const lift = hold ? gesture : 0;
    const sip = action === 'snack' ? lift * ease(Math.min((elapsed - 0.65) / 0.58, (2.45 - elapsed) / 0.56)) : 0;
    const relax = action === 'relax' ? intensity * sin(Math.PI * ease(elapsed / 2.6)) : 0;
    const rhythm = elapsed * 8.15;
    const pageClock = (elapsed * 0.52 + 0.48) % 1;
    const page = book && pageClock < 0.31 ? sin((tau * pageClock) / 0.62) : 0;
    const step = mix(1, 0.82, jog) * sin(phase + 0.17);
    const bend = sin(Math.PI * seat);
    const gaitScale = (body.thigh + body.shin) / 108;
    const turn = motion.turn || 0;
    const sideLoad = -step * lin * mix(5.4, 3.7, jog) + shift * 3.2 + bias * raise * (cheer ? 0 : 2.3);
    const forward = lin * mix(1.1, 2.2, jog) + 0.65 * shift;
    const drift = -body.thigh * 0.88 * seat;
    const pivot = still * (1 - seat) * ease(Math.abs(turn) * 1.85);
    const lateralHip = sideLoad - 3.6 * pivot * Math.sign(turn);
    const forwardHip = forward + drift;
    // Project the foot pivot into floor space before solving the leg.
    // This keeps the contact point stationary even on diagonal paths.
    const feet = [-1, 1].map((i) => {
      const strength = stepWeight(i, lin, motion.settle, motion.release);
      const phase = (u + (i > 0 ? 0.5 : 0)) % 1;
      const f = foot(phase, jog, motion.stride, body);
      const width = mix(mix(body.spread, 14.7, side * side), mix(11.6, 9.8, jog), strength);
      const x = i * width;
      const neutral = -body.soleFront * 0.155 - i * side * 6.6;
      const anchor = mix(neutral, mix(-5.7, -2.3, jog), strength);
      const z = f.x * strength + anchor;
      // A standing turn transfers weight first. Let one sole clear the
      // ground instead of rotating two flat shoes around a fixed root.
      let rise = f.lift * strength + (turn * i > 0 ? 6.4 * pivot : 0);
      if (motion.settle) {
        const { planted, stop, strength: brake } = motion.settle;
        const interval = i === planted ? (stop - 0.43) / 0.57 : stop / 0.53;
        if (interval > 0 && interval < 1) rise += brake * sin(interval * Math.PI) ** 2 * (i === planted ? 4 : 7);
      }
      const pitch = f.pitch * strength * side;
      const heel = body.heel;
      const pivotX = (f.pitch > 0 ? body.soleFront : body.soleBack) * side;
      const roll = f.pivot * (pivotX * sin(pitch) - heel * (1 - cos(pitch)));
      const offset = f.pivot * (pivotX * (1 - cos(pitch)) + heel * sin(pitch));
      const base = proj([x, z, heel]);
      // A small depth offset between idle shoes, without pitching the hips.
      const floor = base.y;
      const ax = base.x + offset,
        ay = floor - rise - roll;
      const ankle = toWorld(ax, ay, z * depth - x * side);
      return {
        i,
        strength,
        phase,
        ankle,
        pitch,
        rise,
        ax,
        ay,
        plantX: base.x,
        floor,
        pivotX,
        pivotY: heel,
        contact: f.contact || !strength,
        anchor,
      };
    });
    // Mid-stance absorbs the impact, followed by extension before toe-off.
    const impact = double - mix(3.94, 5.12, jog);
    const compression = gaitScale * lin * (mix(2.7, 6.8, jog) * cos(impact) + mix(2.35, 4.5, jog));
    // The hair tuft trails vertical impact and the short turn of the head.
    const crestTilt =
      -lin * mix(0.055, 0.091, jog) * cos(impact - 0.73) +
      0.015 * inhale +
      0.037 * turn +
      0.024 * raise * sin(rhythm - 1.27);
    const pelvicYaw = lin * mix(0.105, 0.15, jog) * cos(phase - 0.25) + 0.032 * shift;
    const roll = lin * 0.051 * sin(phase - 0.58) - shift * 0.027;
    const hipOffset = (i) => [
      lateralHip + i * body.hip * cos(pelvicYaw),
      forwardHip + i * body.hip * sin(pelvicYaw),
      i * body.hip * roll,
    ];
    const ceiling = feet.map((f) => {
      const [x, y, z] = hipOffset(f.i);
      return (
        f.ankle[2] -
        z +
        Math.sqrt(Math.max(0, (body.thigh + body.shin - 0.25) ** 2 - (x - f.ankle[0]) ** 2 - (y - f.ankle[1]) ** 2))
      );
    });
    let hipHeight =
      body.stand -
      compression +
      inhale * 0.36 +
      raise * (cheer ? 2.4 * sin(rhythm - 0.8) : 0) -
      lift * 1.5 -
      seat * body.thigh * 0.86;
    for (const h of ceiling) hipHeight = 0.5 * (hipHeight + h - Math.hypot(hipHeight - h, 0.86 + 0.77 * lin));
    const pelvis = [lateralHip, forwardHip, hipHeight];
    const legs = feet.map((f) => {
      const socket = hipOffset(f.i);
      socket[2] += hipHeight;
      const [knee, ankle] = solve(socket, f.ankle, body.thigh, body.shin, [
        f.i * (0.22 - 0.16 * f.strength),
        1,
        0.05,
      ]);
      const a = proj(socket),
        k = proj(knee),
        b = proj(ankle);
      const lateral = f.i * (rear ? -1 : 1);
      return { ...f, hx: a.x, hip: a.y, kx: k.x, ky: k.y, ax: b.x, ay: b.y, lateral, bones: [socket, knee, ankle] };
    });
    const hip = proj(pelvis);
    const breath = inhale + relax * 2.4;
    const tilt =
      0.043 +
      0.02 * inhale +
      lin * (mix(0.071, 0.195, jog) + 0.017 * sin(double - 0.38)) +
      (0.092 + 0.021 * sin(elapsed * 3.5)) * lift +
      0.31 * bend -
      0.102 * seat -
      0.06 * relax +
      (motion.lean || 0) +
      0.016 * (motion.character === 'granny');
    const balance =
      shift * 0.018 +
      lin * 0.047 * sin(phase - 0.6) +
      0.027 * turn +
      bias * raise * (cheer ? 0.043 * sin(rhythm) : 0.058);
    const waist = add(pelvis, [sin(balance * 0.66), sin(tilt * 0.65), cos(tilt * 0.65)], body.back * 0.43);
    const chest = add(
      waist,
      [sin(balance * 1.19), sin(tilt * 1.23), cos(tilt * 1.23)],
      body.back * 0.57 + breath * 1.18 + raise * 1.4
    );
    const sternum = proj(chest);
    const spine = Math.atan2(sternum.x - hip.x, hip.y - sternum.y);
    const yaw =
      -pelvicYaw * 1.19 + sin(phase - 0.11) * lin * 0.052 + shift * 0.049 - 0.16 * raise * bias + 0.09 * turn;
    const neck = proj(add(chest, [sin(balance), sin(tilt * 0.78), cos(tilt * 0.78)], body.neck));
    const headTilt =
      spine * 0.29 +
      side *
        (0.013 * breath -
          0.095 * relax +
          0.025 * lin * sin(phase - 0.94) +
          lift * (0.116 + 0.043 * sin(elapsed * 3 - 0.8) + 0.016 * page) +
          0.059 * sip) +
      0.02 * shift +
      raise * bias * (0.034 * sin(rhythm - 0.68) - 0.046) +
      0.1 * seat;
    const propScale = body.prop;
    const propAngle = -0.104 + 0.032 * inhale + 0.05 * sin(elapsed * 2.8 - 0.33) * lift;
    const propX = sternum.x + side * propScale * ((item ? 29 : 34) + 1.9 * sin(elapsed * 3.3) - 2 * sip);
    const propY = sternum.y + propScale * ((carrying ? 39 : 34) + 2.6 * sin(elapsed * 3) - 2 * page - 35 * sip);
    function arm(i) {
      const out = i * (rear ? -1 : 1);
      const lead = i === leadArm || cheer ? raise : 0;
      const drive = i * cos(phase + 0.135),
        lag = i * cos(phase - 0.24);
      const reach = body.shoulder;
      const socket = add(chest, [
        i * reach * cos(yaw),
        i * reach * sin(yaw),
        -i * reach * (balance * 0.6 + roll * 0.56) + i * lin * sin(phase - 0.2) * 1.1 + lead * 4 - i * 1.4 * shift,
      ]);
      const amplitude = mix(0.53, 0.82, jog);
      const a = mix(
        -0.092 + 0.047 * sin(t * 2.1 + i * 0.49) + i * shift * 0.041,
        mix(-0.155, -0.37, jog) + amplitude * drive,
        lin
      );
      const b = mix(
        0.196 + 0.05 * sin(t * 2.1 + i * 0.49 - 0.44) + i * shift * 0.042,
        mix(0.255, 1.095, jog) + mix(0.52, 0.84, jog) * lag,
        lin
      );
      const outAngle = mix(0.376 + 0.022 * inhale, 0.201 + 0.064 * drive, lin) + 0.045 * relax;
      let upper = [i * sin(outAngle), cos(outAngle) * sin(a), -cos(outAngle) * cos(a)];
      let fore = [i * (0.156 - 0.12 * lin - 0.39 * lin * lag - 0.1 * jog * lin), sin(b), -cos(b)];
      const leading = ease(lead * 1.2);
      const follow = ease((lead - 0.065) / 0.935);
      if (lead > 0) {
        const f = pointing
          ? 1.12 + 0.065 * sin(elapsed * 4.6)
          : cheer
            ? 2.03 + 0.14 * sin(rhythm)
            : 1.18 + 0.15 * sin(rhythm);
        const j = pointing
          ? 1.9 + 0.075 * sin(elapsed * 4.6 - 0.45)
          : (cheer ? 2.78 : 2.92) + 0.44 * sin(rhythm - 0.32);
        const lateral = pointing ? i * 0.58 : i;
        upper = arc(upper, [lateral * sin(f), pointing ? 1.02 : 0.235 + 0.44 * side ** 4, -cos(f)], leading);
        const target = [lateral * sin(j), pointing ? 1.45 : 0.185 + 0.37 * side ** 4 + 0.11 * cos(rhythm), -cos(j)];
        if (pointing) fore = arc(fore, target, follow);
        else {
          // Open the forearm away from the cheek before the palm turns.
          // Take a controlled arc outside the elbow rather than flipping
          // through the view axis on the shortest route to the wave.
          const right = [depth, side, 0];
          const down = unit([-0.5 * side, 0.5 * depth, -1]);
          const normal = cross(right, down);
          const screen = profileView ? 1 : out;
          const angle = (v) => Math.atan2(dot(v, right) * screen, dot(v, down));
          const from = unit(fore),
            to = unit(target);
          const alpha = mix(angle(from), angle(to) + (angle(to) < 0 ? tau : 0), follow);
          const beta = mix(Math.asin(dot(from, normal)), Math.asin(dot(to, normal)), follow);
          const radial = add([right[0] * screen * sin(alpha), right[1] * screen * sin(alpha), 0], down, cos(alpha));
          fore = add([normal[0] * sin(beta), normal[1] * sin(beta), normal[2] * sin(beta)], radial, cos(beta));
        }
      }
      if (lift > 0 || seat > 0) {
        let target;
        const active = i < 0;
        if (seat) {
          target = add(socket, [i * 1.5, body.upper * 0.82, -body.lower * 1.35]);
        } else {
          const tap = active && editing;
          const slide = tap ? 5 * sin(elapsed * 5.7) + 2 * sin(elapsed * 12) : active && book ? 6 * page : 0;
          const dx =
            propScale * (out * (item ? 19 : carrying ? 28 : book ? 27 : 25) * (1 - 0.18 * side ** 3) + slide);
          const dy =
            propScale *
            ((item ? 15 : carrying ? 12 : book ? 10 : 9) -
              (tap ? 11 + 4 * sin(elapsed * 4.6) : 0) -
              (active && book ? 13 * page : 0) -
              (i > 0 ? side * 5 : 0));
          const aimX = propX + dx * cos(propAngle) - dy * sin(propAngle);
          const aimY = propY + dy * cos(propAngle) + dx * sin(propAngle);
          const deep = socket[1] * depth - socket[0] * side;
          target = toWorld(aimX, aimY, deep + propScale * (19 * depth - i * side * 8));
        }
        const [elbow, wrist] = solve(socket, target, body.upper, body.lower, [i, -0.74, -0.77]);
        const k = Math.max(lift, seat);
        upper = arc(upper, sub(elbow, socket), ease(1.1 * k));
        fore = arc(fore, sub(wrist, elbow), ease(k));
      }
      const elbow = add(socket, unit(upper), body.upper),
        wrist = add(elbow, unit(fore), body.lower);
      const s = proj(socket),
        e = proj(elbow),
        w = proj(wrist);
      const support = hold && side > 0.28 && !rear && i > 0;
      const travelWrist = -Math.atan2(w.x - e.x, w.y - e.y);
      const line = lin * jog;
      // When an approaching fist points into the camera, the knuckles
      // follow the forearm twist instead of spinning around a short line.
      const fistAngle = -side * b + out * 0.32 * lag;
      const angle =
        mix(travelWrist, fistAngle, (1 - side ** 2) * line) +
        0.068 * lin * lag +
        0.049 * breath +
        0.04 * still * out -
        i * follow * (pointing ? -0.17 : 0.34 * sin(rhythm - 1));
      return {
        sx: s.x,
        sy: s.y,
        ex: e.x,
        ey: e.y,
        tx: w.x,
        ty: w.y,
        out,
        raised: lead,
        open: ease((lead - 0.24) / 0.55),
        wrist: support ? mix(angle, 0.85, ease(lift * 1.4)) : angle,
        support,
        bones: [socket, elbow, wrist],
      };
    }
    return {
      body,
      view,
      rear,
      profile: profileView,
      side,
      depth,
      jog,
      breath,
      pointing,
      carrying,
      wave,
      hold,
      gesture,
      seat,
      action,
      item,
      book,
      editing,
      elapsed,
      propAngle,
      propScale,
      hip: hip.y,
      rock: hip.x,
      spine,
      shoulder: sternum.y,
      chestX: sternum.x,
      neckX: neck.x,
      neckY: neck.y,
      headTilt,
      propX,
      propY,
      crestTilt,
      packLag: lin * mix(1.2, 2.6, jog) * sin(double - 0.11) + 0.4 * breath,
      badgeSwing: lin * mix(0.16, 0.28, jog) * sin(phase - 0.36) + 0.031 * inhale,
      arms: [arm(-1), arm(1)],
      legs,
      pelvis,
      waist,
      chest,
      settle: motion.settle,
      release: motion.release,
    };
  }
  // Estimate the projected centre from the segmented pose. The larger head
  // in classic mode has a longer lever and more weight than its backpack.
  function projectedBalance(p) {
    const head = p.body.id === 'classic' ? 0.31 : p.body.id === 'sky' ? 0.24 : 0.17;
    let x = (0.52 - head) * p.rock + 0.18 * p.chestX + head * (p.neckX + sin(p.headTilt) * p.body.crown * 0.46);
    for (const a of p.arms) x += 0.05 * (a.sx * 0.42 + a.ex * 0.35 + a.tx * 0.23);
    for (const l of p.legs) x += 0.1 * (l.hx * 0.5 + l.kx * 0.35 + l.ax * 0.15);
    return x;
  }
  root.StarRig = {
    profile,
    choose,
    wardrobe,
    get style() {
      return style;
    },
    ids,
    posture,
    foot,
    projectedBalance,
    solve,
    stepWeight,
    motionWeight,
    travelScale: 0.84,
    get cadence() {
      return profile().cadence;
    },
  };
})(window);
