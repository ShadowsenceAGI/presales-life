// Painted frames use the same travelled-distance clock as the scene rigs.
(function (root) {
  'use strict';

  const core = ['hero', 'xiaolan', 'guyan', 'xiaomai', 'ahe'];
  const neighbors = ['mom', 'luo', 'linche', 'granny', 'atuo', 'suke', 'xuan', 'tang'];
  const ids = [...core, ...neighbors];
  const views = ['S', 'SE', 'E', 'NE', 'N'];
  const castViews = ['S', 'SE', 'E', 'N'];
  const phases = ['walk1', 'down1', 'pass1', 'up1', 'walk2', 'down2', 'pass2', 'up2'];
  const walkPoses = views.flatMap((view) => [view, ...phases.map((step) => view + '_' + step)]);
  const heroPoses = new Set([...walkPoses, 'S_wave', 'SE_wave', 'E_wave', 'SE_read', 'SE_carry']);
  const npcPoses = new Set([...walkPoses, 'SE_wave']);
  const mirrored = { SW: 'SE', W: 'E', NW: 'NE' };
  const actors = new Map();
  const sheets = new Map();
  const readyCast = new Set();
  const tau = Math.PI * 2;
  const radians = Math.PI / 180;
  let manifestRequest;

  function register(manifest) {
    for (const id of ids) {
      const entry = manifest?.[id];
      if (!entry || !Array.isArray(entry.poses)) continue;
      const supported = id === 'hero' ? heroPoses : npcPoses;
      const frames = new Map();
      if (id === 'hero' && root.StarRig) {
        for (const key of root.StarRig.ids) frames.set(key, { url: root.StarRig.profile(key).url });
        frames.set('atlas', frames.get(root.StarRig.style));
      }
      const profile = root.TeamArt?.profiles[id];
      if (profile && root.Consultant) {
        if (!sheets.has(profile.sheet))
          sheets.set(profile.sheet, { url: 'assets/v17/chars/team-' + profile.sheet + '.png' });
        frames.set('atlas', sheets.get(profile.sheet));
      }
      for (const name of entry.poses) {
        if (!supported.has(name)) continue;
        const build = root.document?.body?.dataset.previewBuild;
        const revision =
          build && (name === 'NE' || phases.includes(name.split('_')[1])) ? '?v=' + encodeURIComponent(build) : '';
        frames.set(name, {
          url: 'assets/v17/chars/' + id + '/' + name + '.png' + revision,
          face: entry.faces?.[name],
        });
      }
      const portrait =
        entry.portrait === true
          ? { url: id === 'hero' ? 'assets/v17/portraits/hero-v110.png' : 'assets/v17/portraits/' + id + '_SE.png' }
          : null;
      const cycles = new Map();
      for (const view of views) {
        const eight = phases.map((phase) => frames.get(view + '_' + phase));
        cycles.set(view, { eight, four: [eight[0], eight[2], eight[4], eight[6]] });
      }
      actors.set(id, { frames, cycles, portrait, profile });
    }
  }

  root.addEventListener?.('star:style', () => {
    const hero = actors.get('hero');
    if (!hero) return;
    hero.frames.set('atlas', hero.frames.get(root.StarRig.style));
  });
  function initManifest() {
    if (manifestRequest) return manifestRequest;
    // The delivery stamp advertises this URL only when the file actually exists.
    const url = root.document?.body?.dataset.v17CharManifest;
    if (root.V17_CHAR_MANIFEST) {
      register(root.V17_CHAR_MANIFEST);
      manifestRequest = Promise.resolve();
    } else if (url && root.fetch) {
      manifestRequest = root
        .fetch(url, { cache: 'no-cache' })
        .then((response) => (response.ok ? response.json() : null))
        .then(register)
        .catch(() => {});
    } else {
      manifestRequest = Promise.resolve();
    }
    return manifestRequest;
  }

  function load(slot) {
    if (!slot.promise) {
      // A settled failure stays cached, including a decode failure after a successful GET.
      slot.promise = new Promise((resolve) => {
        const image = new root.Image();
        image.decoding = 'async';
        image.onerror = () => resolve(null);
        image.onload = () => {
          Promise.resolve()
            .then(() => image.decode?.())
            .then(
              () => resolve(image.naturalWidth && image.naturalHeight ? image : null),
              () => resolve(null)
            );
        };
        image.src = slot.url;
      })
        .catch(() => null)
        .then((image) => {
          slot.image = image;
        });
    }
    return slot.promise;
  }

  function hasCast(id) {
    const actor = actors.get(id);
    return neighbors.includes(id) && !!actor && castViews.every((view) => actor.frames.has(view));
  }

  function loadActor(id) {
    const actor = actors.get(id);
    if (!actor || !root.Image) return;
    if (!actor.loading) {
      const atlas = actor.frames.get('atlas');
      const supported =
        atlas &&
        typeof Path2D === 'function' &&
        (root.CanvasRenderingContext2D?.prototype.roundRect || !root.CanvasRenderingContext2D);
      const slots = supported
        ? id === 'hero'
          ? root.StarRig.ids.map((key) => actor.frames.get(key))
          : [atlas]
        : [...actor.frames.values()];
      if (actor.portrait && !(supported && actor.profile)) slots.push(actor.portrait);
      actor.loading = Promise.all(slots.map(load)).then(async () => {
        if (supported && slots.some((slot) => !slot.image)) await Promise.all([...actor.frames.values()].map(load));
        if (hasCast(id) && (atlas?.image || castViews.every((view) => actor.frames.get(view).image)))
          readyCast.add(id);
      });
    }
    return actor.loading;
  }

  function preload(requested = ids) {
    return initManifest().then(() =>
      Promise.all((Array.isArray(requested) ? requested : [requested]).map(loadActor))
    );
  }

  function portraitUrl(id, style = root.StarRig?.style) {
    const actor = actors.get(id);
    if (id === 'hero' && actor?.frames.get(style)?.image && root.document) {
      const slot = actor.frames.get(style);
      if (slot.avatar) return slot.avatar;
      const cv = root.document.createElement('canvas');
      cv.width = cv.height = 192;
      const c = cv.getContext('2d');
      const g = c.createLinearGradient(12, 12, 115, 192);
      g.addColorStop(0, '#79bdf8');
      g.addColorStop(0.76, '#d0f5fa');
      g.addColorStop(1, '#71d4d0');
      c.fillStyle = g;
      c.fillRect(0, 0, 192, 192);
      const size = style === 'sky' ? 260 : 365;
      c.drawImage(slot.image, 660 - size / 2, 0, size, size, 0, 0, 192, 192);
      slot.avatar = cv.toDataURL('image/png');
      return slot.avatar;
    }
    const image = actor?.frames.get('atlas')?.image;
    if (image && actor.profile && root.document) {
      if (actor.avatar) return actor.avatar;
      const cv = root.document.createElement('canvas');
      cv.width = cv.height = 192;
      const c = cv.getContext('2d'),
        d = actor.profile;
      const { x, y, size } = d.portrait;
      const g = c.createLinearGradient(0, 0, 160, 192);
      g.addColorStop(0, d.accent);
      g.addColorStop(1, '#13253a');
      c.fillStyle = g;
      c.fillRect(0, 0, 192, 192);
      c.drawImage(image, x - size * 0.5, y, size, size, 0, 5, 192, 192);
      actor.avatar = cv.toDataURL('image/png');
      return actor.avatar;
    }
    const slot = actor?.portrait;
    return slot?.image ? slot.url : '';
  }

  // Register the split at the ankles in the oblique plates. The painted toes
  // extend toward screen-right below the ankle; keep them on their own boot.
  const ankleSplitSE = {
    ahe: 132,
    atuo: 127,
    granny: 128,
    guyan: 132,
    linche: 145,
    luo: 129,
    mom: 132,
    suke: 137,
    tang: 134,
    xiaolan: 135,
    xiaomai: 136,
    xuan: 136,
  };
  const ankleCenterE = {
    ahe: 130,
    atuo: 125,
    granny: 140,
    guyan: 131,
    linche: 148,
    luo: 132,
    mom: 135,
    suke: 135,
    tang: 135,
    xiaolan: 138,
    xiaomai: 134,
    xuan: 132,
  };
  function makeSlice(image, y, height) {
    const plate = root.document.createElement('canvas');
    plate.width = 256;
    plate.height = height;
    const ctx = plate.getContext('2d');
    ctx.drawImage(image, 0, y, 256, height, 0, 0, 256, height);
    return { plate, ctx };
  }

  function prepareStride(frame, view, id) {
    const upper = makeSlice(frame.image, 0, 274);
    const fade = upper.ctx.createLinearGradient(0, 266, 0, 274);
    fade.addColorStop(0, 'white');
    fade.addColorStop(1, 'transparent');
    upper.ctx.globalCompositeOperation = 'destination-in';
    upper.ctx.fillStyle = fade;
    upper.ctx.fillRect(0, 0, 256, 274);

    const legs = [makeSlice(frame.image, 258, 126), makeSlice(frame.image, 258, 126)];
    if (view !== 'E') {
      const ankle = view === 'SE' ? (ankleSplitSE[id] ?? 135) : 128;
      legs.forEach(({ ctx }, index) => {
        ctx.globalCompositeOperation = 'destination-in';
        // Feather six pixels across the split and follow the toes in oblique art.
        function maskBand(y, height, seam, slope) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, y, 256, height);
          ctx.clip();
          ctx.transform(1, 0, slope, 1, seam, y);
          const edge = ctx.createLinearGradient(-3, 0, 3, 0);
          edge.addColorStop(0, index ? 'white' : 'transparent');
          edge.addColorStop(1, index ? 'transparent' : 'white');
          ctx.fillStyle = edge;
          ctx.fillRect(-256, 0, 512, height);
          ctx.restore();
        }
        const toe = view === 'SE' ? ({ xiaolan: 11, xiaomai: 5, ahe: 10, mom: 13 }[id] ?? 14) : 0;
        maskBand(0, 72, ankle, 0);
        maskBand(72, 20, ankle, toe / 20);
        maskBand(92, 34, ankle + toe, 0);
      });
    } else {
      // The side plate shows one complete boot in profile. Reuse that silhouette
      // for the occluded leg so separating the feet never bisects a shoe.
      legs[0].ctx.globalCompositeOperation = 'source-atop';
      legs[0].ctx.fillStyle = 'rgba(27,26,64,.24)';
      legs[0].ctx.fillRect(0, 0, 256, 126);
    }
    // The upper plate owns belts and hanging accessories at the hip. Taper the
    // leg roots underneath it so they cannot duplicate those details in motion.
    for (const { ctx } of legs) {
      const rootFade = ctx.createLinearGradient(0, 0, 0, 8);
      rootFade.addColorStop(0, 'transparent');
      rootFade.addColorStop(1, 'white');
      ctx.globalCompositeOperation = 'destination-in';
      ctx.fillStyle = rootFade;
      ctx.fillRect(0, 0, 256, 126);
    }
    const axis = view === 'E' ? ankleCenterE[id] : view === 'SE' ? ankleSplitSE[id] : 128;
    return { upper: upper.plate, legs: legs.map((layer) => layer.plate), axis: axis ?? 128 };
  }

  const faceSeeds = new Map();
  function noise(seed, index) {
    let bits = Math.imul(seed ^ index, 0x45d9f3b);
    bits = Math.imul(bits ^ (bits >>> 16), 0x45d9f3b);
    return ((bits ^ (bits >>> 16)) >>> 0) / 4294967296;
  }
  function faceSeed(id, pose) {
    const key = pose.options?.actorKey || id;
    if (!faceSeeds.has(key)) {
      let hash = Math.imul(Math.round(pose.x), 73856093) ^ Math.imul(Math.round(pose.y), 19349663);
      for (const letter of key) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619);
      faceSeeds.set(key, hash);
    }
    return faceSeeds.get(key);
  }
  function smooth(value) {
    const unit = Math.max(0, Math.min(1, value));
    return unit * unit * (3 - 2 * unit);
  }
  function blinkAt(time, seed) {
    const shifted = time + 4 * noise(seed, 7919);
    const index = Math.floor(shifted / 4);
    const age = shifted - index * 4 - 1.3 * noise(seed, index);
    const beat = age > 0.2 && noise(seed ^ 65537, index) < 0.22 ? age - 0.235 : age;
    return beat < 0 || beat >= 0.14 ? 0 : Math.min(smooth(beat / 0.052), smooth((0.14 - beat) / 0.069));
  }
  function eyelids(c, eye, face, closure, joy) {
    const { x, y, w, h } = eye;
    // Follow the painted upper lash on the way down. The lower lash rises
    // to meet it when smiling, instead of erasing the eye with a flat disk.
    const close = smooth(closure * 1.16);
    const left = x - w * 0.038,
      right = x + w * 1.04,
      mid = x + w * 0.5;
    const meet = 0.685 - 0.115 * joy;
    const middle = y + h * (0.02 + close * meet);
    const tip = y + h * (0.32 + close * (meet - 0.32));
    const curve = h * ((1 - close) * -0.35 + close * (0.255 - 0.82 * joy));
    c.save();
    c.globalAlpha *= smooth(closure * 4);
    c.beginPath();
    c.moveTo(left, y + h * 0.36);
    c.bezierCurveTo(x + w * 0.06, y - h * 0.15, x + w * 0.86, y - h * 0.22, right, y + h * 0.3);
    c.quadraticCurveTo(right - w * 0.012, y + h * 0.99, mid, y + h * 1.015);
    c.quadraticCurveTo(left - w * 0.04, y + h * 1.04, left, y + h * 0.36);
    c.clip();
    const skin = c.createLinearGradient(x, y - h * 0.03, x, y + h * 1.01);
    skin.addColorStop(0, face.shadow || '#efac90');
    skin.addColorStop(0.24, face.skinColor);
    skin.addColorStop(0.56, face.lidLight);
    skin.addColorStop(1, face.blush || '#ffceb8');
    c.fillStyle = skin;
    c.beginPath();
    c.moveTo(left - 1, y - h * 0.32);
    c.lineTo(right + 1, y - h * 0.32);
    c.lineTo(right + 1, tip);
    c.quadraticCurveTo(mid, middle + curve, left - 1, tip);
    c.fill();
    if (close > 0.3) {
      const lower = smooth((close - 0.3) / 0.68);
      c.beginPath();
      c.moveTo(left - 1, y + 1.2 * h);
      c.lineTo(right + 1, y + 1.2 * h);
      c.lineTo(right + 1, (y + h) * (1 - lower) + lower * tip);
      c.quadraticCurveTo(
        mid,
        (y + h) * (1 - lower) + lower * (middle + curve) - 1,
        left - 1,
        (y + h) * (1 - lower) + lower * tip
      );
      c.fill();
    }
    c.restore();
    c.save();
    c.globalAlpha *= smooth(closure * 2.6);
    c.lineCap = c.lineJoin = 'round';
    const dx = w * 0.04;
    c.strokeStyle = face.lashColor;
    c.lineWidth = Math.max(1.4, h * 0.081);
    c.beginPath();
    c.moveTo(x + dx, tip);
    c.quadraticCurveTo(mid, middle + curve, right - dx, tip - h * 0.024);
    c.stroke();
    c.globalAlpha *= close * 0.58;
    c.strokeStyle = '#ac564d';
    c.lineWidth = Math.max(0.6, h * 0.026);
    c.beginPath();
    c.moveTo(x + w * 0.28, tip - h * 0.28);
    c.quadraticCurveTo(mid, tip - h * 0.36 - joy * h * 0.17, x + w * 0.71, tip - h * 0.29);
    c.stroke();
    c.restore();
  }
  function smile(c, face, amount, joy) {
    const { x, y, w, h } = face.mouth;
    const mid = x + w * 0.5;
    const width = w * (0.26 + 0.108 * amount);
    const top = y + h * 0.43;
    const depth = h * amount * (0.98 + 0.32 * joy);
    c.save();
    c.globalAlpha *= smooth(amount * 3.8);
    c.beginPath();
    c.moveTo(mid - width, top);
    c.quadraticCurveTo(mid, top + depth * 0.27, mid + width, top - 0.5);
    c.bezierCurveTo(
      mid + width * 0.62,
      top + depth * 1.42,
      mid - width * 0.59,
      top + depth * 1.45,
      mid - width,
      top
    );
    c.fillStyle = '#763553';
    c.fill();
    c.strokeStyle = '#7e374a';
    c.lineWidth = Math.max(0.9, w * 0.039);
    c.stroke();
    c.clip();
    c.fillStyle = '#ff8d91';
    c.beginPath();
    c.ellipse(mid, top + depth * 0.95, width * 0.82, Math.max(0.3, depth * 0.44), 0, 0, tau);
    c.fill();
    c.fillStyle = '#fff7f2';
    c.fillRect(mid - width, top - 1, 2 * width, depth * 0.24);
    c.restore();
  }
  function drawExpression(c, face, seed, time, joyful, speaking, envelope, sleep = 0) {
    if (!face) return;
    const phase = time * 4.2 + noise(seed, 577) * tau;
    const joy = joyful ? smooth((0.65 + 0.55 * Math.sin(phase)) * (envelope ?? 1)) : 0;
    const closure = Math.max(joy, blinkAt(time, seed), sleep);
    if (face.painted) {
      if (closure > 0.002) for (const eye of face.eyes) eyelids(c, eye, face, closure, joy);
      if ((joyful || speaking) && face.mouth) {
        const pulse = 0.5 + 0.5 * Math.sin(phase * 2.6 + 0.21 * Math.sin(phase));
        const amount = speaking ? 0.08 + 0.9 * pulse : joy * 0.9;
        if (amount > 0.035) smile(c, face, amount, joy);
      }
      return;
    }
    if (closure > 0.002)
      for (const eye of face.eyes) {
        const { x, y, w, h } = eye;
        const left = x - 0.8,
          right = x + w + 0.8,
          mid = x + w * 0.5;
        const cover = smooth(closure * 1.22),
          end = y + h * cover;
        c.save();
        c.beginPath();
        c.moveTo(left, y + h * 0.4);
        c.quadraticCurveTo(mid - w * 0.08, y - h * 0.31, right, y + h * 0.28);
        c.quadraticCurveTo(right + w * 0.02, y + h * 0.94, mid + w * 0.06, y + h + 0.5);
        c.quadraticCurveTo(left + w * 0.04, y + h * 1.06, left, y + h * 0.4);
        c.clip();
        const lid = c.createLinearGradient(x, y, x + w * 0.16, y + h);
        lid.addColorStop(0, face.lidLight || face.skinColor);
        lid.addColorStop(0.6, face.lidLight || face.skinColor);
        lid.addColorStop(1, face.skinColor);
        c.fillStyle = lid;
        c.fillRect(left, y - h * 0.25, w + 2, end - y + h * 0.25 + 1);
        c.restore();
        c.save();
        c.globalAlpha *= smooth(closure * 2);
        c.strokeStyle = face.lashColor;
        c.lineCap = 'round';
        c.lineWidth = Math.max(1.4, h * 0.092);
        c.beginPath();
        const edge = end - h * 0.23 * smooth((closure - 0.78) / 0.22),
          curve = h * ((1 - cover) * -0.36 + cover * (0.24 - 0.9 * joy));
        c.moveTo(left + w * 0.06, edge);
        c.quadraticCurveTo(mid, edge + curve, right - w * 0.08, edge - h * 0.035);
        c.stroke();
        c.restore();
      }
    if ((joyful || speaking) && face.mouth) {
      const { x, y, w, h } = face.mouth,
        pulse = 0.5 + 0.5 * Math.sin(phase * (speaking ? 2.6 : 1.4));
      if (pulse < 0.06) return;
      c.save();
      c.globalAlpha *= pulse * (speaking ? 0.86 : 0.66);
      const mid = x + w * 0.5,
        top = y + h * 0.4,
        width = Math.min(18, w) * (0.29 + 0.12 * pulse),
        depth = Math.min(6, 1.5 + h * 0.19 + 2.4 * pulse);
      c.fillStyle = '#884951';
      c.beginPath();
      c.moveTo(mid - width, top);
      c.quadraticCurveTo(mid, top + 1, mid + width, top - 0.5);
      c.quadraticCurveTo(mid, top + depth * 1.8, mid - width, top);
      c.fill();
      c.restore();
    }
  }

  function drawSplitStride(c, frame, view, dir, id, u, expression, weight) {
    const slices = frame.stride || (frame.stride = prepareStride(frame, view, id));
    const swing = Math.cos(u * tau) * weight;
    // A three-quarter rear step still travels diagonally when only N art exists.
    const angle = view === 'E' ? 21 : dir.length === 2 ? 15 : 0;
    const depth = view === 'E' ? 3 : dir.length === 2 ? 6 : 11;
    c.save();
    c.translate(0, -90); // Hip at source y=266, foot origin at y=356.
    slices.legs.forEach((leg, i) => {
      const side = i ? 1 : -1;
      const hipX = slices.axis + (view === 'E' ? 0 : -side * 12);
      c.save();
      c.translate(hipX - 128, 0);
      c.rotate(side * angle * swing * radians);
      c.translate(0, -depth * weight * Math.max(0, side * Math.sin(u * tau)));
      c.drawImage(leg, -hipX, -8);
      c.restore();
    });
    c.rotate(-1.2 * swing * radians);
    c.drawImage(slices.upper, -128, -266);
    if (expression) {
      c.translate(-128, -266);
      expression();
    }
    c.restore();
  }

  function paint(c, id, p, pass) {
    const actor = actors.get(id);
    if (!actor || !p || (pass && pass !== 'all')) return false;
    const options = p.options || {};
    const g = p.gait3d;
    const dir = g?.dir || options.direction;
    if (!dir || !Number.isFinite(p.h) || p.h <= 0) return false;
    let flip = mirrored[dir] ? -1 : 1;
    let view = mirrored[dir] || dir;
    if (!actor.cycles.has(view)) return false;
    const frames = actor.frames;
    if (view === 'NE' && !frames.has(view)) view = 'N';

    const action = options.paintedAction || p.job?.action || options.action || options.mode || p.mode || 'idle';
    // A stopped route retains the previous running gait during its 240 ms settle.
    const walking =
      options.walk ||
      action === 'walk' ||
      action === 'run' ||
      (g?.running && !(options.route && options.walk === false));
    const running = walking && (g?.running || options.gait === 'run' || action === 'run');
    const t = p.t || 0;
    const route = options.route;
    // A patrol supplies the painted contact clock for both travel directions.
    // The procedural rig's half-cycle mirror offset belongs to its leg solver.
    const phase = options.phase ?? g?.phase ?? t * (running ? 2.4 : 1.52);
    // The mover boosts travel speed per scene. Retain acceleration and phase
    // continuity on redirects while keeping a full painted cycle readable.
    const cadence = id === 'hero' ? (root.Consultant?.cadence ?? 1.2) : 1.2;
    const cycle = route?.pace ? (phase * cadence) / route.pace : phase;
    const u = cycle - Math.floor(cycle);
    let frame = frames.get(view);
    let acting = false;
    let split = false;
    const consultant =
      root.Consultant &&
      frames.get('atlas')?.image &&
      typeof c.roundRect === 'function' &&
      typeof Path2D === 'function';
    const weight = consultant
      ? root.Consultant.motionWeight(route, walking)
      : walking
        ? smooth((route?.startAge ?? 1) / 0.14)
        : route
          ? 1 - smooth(route.stopAge / 0.22)
          : 0;
    let motion;
    if (consultant) {
      const stride = route?.pace && g?.stride ? (((g.stride * 305) / 185) * route.pace) / cadence : undefined;
      motion = {
        dir,
        action,
        character: id,
        t: options.faceTime ?? t,
        u,
        weight,
        walking,
        run: !!(running || options.gait === 'run'),
        item: options.heldItem,
        cushion: options.cushion,
        envelope: options.envelope,
        elapsed: options.actionElapsed,
        stride,
        heading: route?.heading,
      };
      if (options.inspect && options.study) Object.assign(motion, options.study);
      else root.ActorMotion?.sample(id, p, motion);
      view = mirrored[motion.dir] || motion.dir;
      flip = mirrored[motion.dir] ? -1 : 1;
      acting = motion.action !== 'idle';
    } else if (walking || weight > 0) {
      const { eight, four } = actor.cycles.get(view);
      const first = four[0],
        second = four[2];
      if (eight.every((slot) => slot?.image)) {
        frame = eight[Math.floor(u * 8)];
      } else if (four.every((slot) => slot?.image)) {
        frame = four[Math.floor(u * 4)];
      } else if (frame?.image && root.document) {
        split = true;
      } else {
        frame = u < 0.5 ? first : second;
      }
    } else if (action === 'wave' || action === 'celebrate' || action === 'greet') {
      const wave = frames.get(view + '_wave');
      if (wave?.image) frame = wave;
      acting = true;
    } else if (action === 'read' || action === 'tablet' || action === 'scan' || action === 'check') {
      const readPose = frames.get('SE_read');
      if (view === 'SE' && readPose?.image) frame = readPose;
      acting = true;
    } else if (action === 'carry' || action === 'carrybox' || action === 'offerplan' || action === 'offerbook') {
      const carryPose = frames.get('SE_carry');
      if (view === 'SE' && carryPose?.image) frame = carryPose;
      acting = true;
    } else if (action === 'reach' || action === 'point') {
      const reachPose = frames.get(view + '_wave');
      if (reachPose?.image) frame = reachPose;
      acting = true;
    } else if (action !== 'idle' && action !== 'walk' && action !== 'run') {
      acting = true; // Keep the V17 painted futuristic character consistent with subtle expressive motion.
    }
    if (!consultant && !frame?.image) return false;

    const unit = p.h / 305;
    const breath = walking ? 0 : Math.sin((t * tau) / 3.2 + noise(faceSeed(id, p), 47) * tau);
    // The painted down and up poses straddle the two extrema on each step.
    const rise = 0.5 - 0.5 * Math.cos((u - 0.18) * 2 * tau);
    const lift = weight * rise * (running ? 5 : 2.6);
    const swayX = weight * Math.cos(u * tau) * 1.1;
    const forward = dir === 'N' || dir === 'S' ? 0 : dir.length === 2 ? Math.SQRT1_2 : 1;
    const tilt = walking
      ? forward * (running ? 2.6 : 1.4) + Math.sin(u * tau)
      : acting
        ? Math.sin(t * 3.3) * 1.1
        : 0;
    c.save();
    c.globalAlpha *= options.alpha ?? 1;
    let dx = 0,
      dy = 0;
    if (motion?.action === 'sit' && motion.cushion) {
      const build = root.StarRig.profile();
      const settle = smooth((motion.envelope || 0) * 1.25) * (1 - motion.weight);
      const { x, y } = motion.cushion;
      const side = Math.SQRT1_2;
      const depth = build.thigh * 0.88 * side;
      const height = build.stand - build.thigh * 0.86 + 0.5 * depth;
      // Keep the seam in room space. This is a presentation offset and
      // never inserts a waypoint inside the obstacle or changes a save.
      dx = (x - p.x + depth * unit) * settle;
      dy = (y - p.y + height * unit) * settle;
      c.save();
      c.globalAlpha *= 0.31 * smooth((settle - 0.55) / 0.45);
      c.fillStyle = '#612938';
      c.beginPath();
      c.ellipse(x, y + 10, 37, 13, -0.24, 0, tau);
      c.fill();
      c.restore();
    }
    c.translate(p.x + dx, p.y + dy);
    c.scale(unit, unit);
    // Tight contact inside the existing scene's soft ambient ground shadow.
    c.fillStyle = 'rgba(24, 31, 52, ' + (0.17 - lift * 0.006) + ')';
    c.beginPath();
    c.ellipse(0, 0, 34 - lift * 0.85, 4.2, 0, 0, tau);
    c.fill();
    if (!consultant) c.translate(swayX * flip, -lift);
    c.scale(flip, 1);

    const expression =
      (consultant || frame.face) &&
      ((face = frame?.face) =>
        drawExpression(
          c,
          face,
          faceSeed(id, p),
          options.faceTime ?? t,
          ['wave', 'celebrate', 'greet'].includes(action),
          options.speaking || action === 'talk',
          options.envelope,
          action === 'sit' ? smooth(options.envelope || 0) : 0
        ));
    if (consultant) {
      const { u, weight, run, t, action, envelope, stride, elapsed, heading } = motion;
      let body;
      if (actor.profile) {
        body = root.Consultant.posture(view, u, weight, run, t, action, envelope, elapsed, motion);
        body.gloves = actor.profile.gloves;
        root.TeamArt.paint(c, frames.get('atlas').image, actor.profile, view, body, motion, expression);
      } else {
        body = root.Consultant.draw(
          c,
          view,
          u,
          weight,
          run,
          t,
          action,
          expression,
          envelope,
          frames,
          stride,
          elapsed,
          heading,
          motion
        );
      }
      const crown = body.body.crown;
      p.consultantHead = {
        x: p.x + dx + (body.neckX + 0.48 * crown * Math.sin(body.headTilt)) * unit * flip,
        y: p.y + dy + (body.neckY - 0.48 * crown * Math.cos(body.headTilt)) * unit,
        h: crown * unit,
        view,
        flip,
      };
      options.onConsultantPose?.(body, unit, flip);
      c.restore();
      return true;
    }
    c.rotate(tilt * radians * (walking ? weight : 1));
    if (!walking) c.scale(1 - breath * 0.003, 1 + breath * 0.006);
    if (split) drawSplitStride(c, frame, view, dir, id, u, expression, weight);
    else {
      c.translate(-128, -356);
      c.drawImage(frame.image, 0, 0, 256, 384);
      if (expression) expression();
    }
    c.restore();
    return true;
  }

  function hook(rig, character, returnsPose) {
    if (!rig) return;
    const original = rig.draw;
    rig.draw = function (c, assets, pose, pass) {
      if (paint(c, character(pose), pose, pass)) return returnsPose ? pose : undefined;
      return original.apply(this, arguments);
    };
  }

  const npcId = (pose) => pose?.options?.npc || pose?.npc?.cfg?.id;
  hook(root.HeroRig, () => 'hero', true);
  hook(root.NPCRig, npcId, true);
  hook(root.NPCMotion, npcId, false);

  const castRig = {
    pose(x, y, h, t, options = {}) {
      const legacy = root.CastBRig;
      if (legacy && legacy !== castRig) return legacy.pose(x, y, h, t, options);
      // This renderer can run before the optional legacy Cast-B scripts are requested.
      return { kind: 'painted-cast', x, y, h, t, options };
    },
    draw(c, assets, pose, pass) {
      if (paint(c, npcId(pose), pose, pass)) return pose;
      const legacy = root.CastBRig;
      if (legacy && legacy !== castRig) {
        if (pose?.kind === 'painted-cast') pose = legacy.pose(pose.x, pose.y, pose.h, pose.t, pose.options);
        return legacy.draw(c, assets, pose, pass);
      }
      return pose;
    },
  };
  if (!root.CastBRig) root.CastBRig = castRig;
  root.V17SpriteRig = {
    initManifest,
    preload,
    portraitUrl,
    castRig,
    hasCast,
    isAtlasReady: (id, key = 'atlas') => !!actors.get(id)?.frames.get(key)?.image,
    isConsultantReady: () =>
      !!actors.get('hero')?.frames.get('atlas')?.image &&
      typeof Path2D === 'function' &&
      !!root.CanvasRenderingContext2D?.prototype.roundRect,
    isCastReady: (id) => (id === undefined ? readyCast.size > 0 : readyCast.has(id)),
  };
  preload(core);
})(window);
