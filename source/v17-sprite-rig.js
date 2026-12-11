// Painted frames use the same travelled-distance clock as the scene rigs.
(function (root) {
  'use strict';

  const core = ['hero', 'xiaolan', 'guyan', 'xiaomai', 'ahe'];
  const neighbors = ['mom', 'luo', 'linche', 'granny', 'atuo', 'suke', 'xuan', 'tang'];
  const ids = [...core, ...neighbors];
  const views = ['S', 'SE', 'E', 'NE', 'N'];
  const castViews = ['S', 'SE', 'E', 'N'];
  const phases = ['walk1', 'down1', 'pass1', 'up1', 'walk2', 'down2', 'pass2', 'up2'];
  const walkPoses = views.flatMap(view => [view, ...phases.map(step => view + '_' + step)]);
  const heroPoses = new Set([...walkPoses, 'S_wave', 'SE_wave', 'E_wave', 'SE_read', 'SE_carry']);
  const npcPoses = new Set([...walkPoses, 'SE_wave']);
  const mirrored = { SW: 'SE', W: 'E', NW: 'NE' };
  const actors = new Map();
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
      for (const name of entry.poses) {
        if (!supported.has(name)) continue;
        const build = root.document?.body?.dataset.previewBuild;
        const revision = build && (name === 'NE' || phases.includes(name.split('_')[1])) ? '?v=' + encodeURIComponent(build) : '';
        frames.set(name, { url: 'assets/v17/chars/' + id + '/' + name + '.png' + revision, face: entry.faces?.[name] });
      }
      const portrait = entry.portrait === true ? { url: 'assets/v17/portraits/' + id + '_SE.png' } : null;
      const cycles = new Map();
      for (const view of views) {
        const eight = phases.map(phase => frames.get(view + '_' + phase));
        cycles.set(view, { eight, four: [eight[0], eight[2], eight[4], eight[6]] });
      }
      actors.set(id, { frames, cycles, portrait });
    }
  }

  function initManifest() {
    if (manifestRequest) return manifestRequest;
    // The delivery stamp advertises this URL only when the file actually exists.
    const url = root.document?.body?.dataset.v17CharManifest;
    if (root.V17_CHAR_MANIFEST) {
      register(root.V17_CHAR_MANIFEST);
      manifestRequest = Promise.resolve();
    } else if (url && root.fetch) {
      manifestRequest = root.fetch(url, { cache: 'no-cache' })
        .then(response => response.ok ? response.json() : null)
        .then(register).catch(() => {});
    } else {
      manifestRequest = Promise.resolve();
    }
    return manifestRequest;
  }

  function load(slot) {
    if (!slot.promise) {
      // A settled failure stays cached, including a decode failure after a successful GET.
      slot.promise = new Promise(resolve => {
        const image = new root.Image();
        image.decoding = 'async';
        image.onerror = () => resolve(null);
        image.onload = async () => {
          try {
            if (image.decode) await image.decode();
            resolve(image.naturalWidth && image.naturalHeight ? image : null);
          } catch { resolve(null); }
        };
        image.src = slot.url;
      }).catch(() => null).then(image => {
        slot.image = image;
      });
    }
    return slot.promise;
  }

  function hasCast(id) {
    const actor = actors.get(id);
    return neighbors.includes(id) && !!actor && castViews.every(view => actor.frames.has(view));
  }

  function loadActor(id) {
    const actor = actors.get(id);
    if (!actor || !root.Image) return;
    if (!actor.loading) {
      const slots = [...actor.frames.values()];
      if (actor.portrait) slots.push(actor.portrait);
      actor.loading = Promise.all(slots.map(load)).then(() => {
        if (hasCast(id) && castViews.every(view => actor.frames.get(view).image)) readyCast.add(id);
      });
    }
    return actor.loading;
  }

  function preload(requested = ids) {
    return initManifest().then(() => Promise.all((Array.isArray(requested) ? requested : [requested]).map(loadActor)));
  }

  function portraitUrl(id) {
    const slot = actors.get(id)?.portrait;
    return slot?.image ? slot.url : '';
  }

  // Register the split at the ankles in the oblique plates. The painted toes
  // extend toward screen-right below the ankle; keep them on their own boot.
  const ankleSplitSE = { ahe: 132, atuo: 127, granny: 128, guyan: 132, linche: 145,
    luo: 129, mom: 132, suke: 137, tang: 134, xiaolan: 137, xiaomai: 135, xuan: 136 };
  const ankleCenterE = { ahe: 130, atuo: 125, granny: 140, guyan: 131, linche: 148,
    luo: 132, mom: 135, suke: 135, tang: 135, xiaolan: 138, xiaomai: 134, xuan: 132 };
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
      const ankle = view === 'SE' ? ankleSplitSE[id] ?? 135 : 128;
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
        const toe = view === 'SE' ? 16 : 0;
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
    return { upper: upper.plate, legs: legs.map(layer => layer.plate), axis: axis ?? 128 };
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
    const beat = age > .2 && noise(seed ^ 65537, index) < .22 ? age - .235 : age;
    return beat < 0 || beat >= .14 ? 0 : Math.min(smooth(beat/.052), smooth((.14-beat)/.069));
  }
  function drawExpression(c, face, seed, time, joyful, speaking, envelope) {
    if (!face) return;
    const phase = time * 4.2 + noise(seed, 577) * tau;
    const joy = joyful ? smooth((.65 + .55 * Math.sin(phase)) * (envelope ?? 1)) : 0;
    const closure = Math.max(joy, blinkAt(time, seed));
    if (closure > .002) for (const eye of face.eyes) {
      const {x,y,w,h} = eye;
      const left=x-.8, right=x+w+.8, mid=x+w*.5;
      const cover=smooth(closure*1.22), end=y+h*cover;
      c.save();
      c.beginPath();
      c.moveTo(left, y+h*.40); c.quadraticCurveTo(mid-w*.08,y-h*.31,right,y+h*.28);
      c.quadraticCurveTo(right+w*.02,y+h*.94,mid+w*.06,y+h+.5);
      c.quadraticCurveTo(left+w*.04,y+h*1.06,left,y+h*.40); c.clip();
      const lid=c.createLinearGradient(x,y,x+w*.16,y+h);
      lid.addColorStop(0,face.lidLight||face.skinColor); lid.addColorStop(.6,face.lidLight||face.skinColor);
      lid.addColorStop(1,face.skinColor);
      c.fillStyle=lid; c.fillRect(left,y-h*.25,w+2,end-y+h*.25+1);
      c.restore();
      c.save(); c.globalAlpha*=smooth(closure*2); c.strokeStyle=face.lashColor; c.lineCap='round';
      c.lineWidth=Math.max(1.4,h*.092); c.beginPath();
      const edge=end-h*.23*smooth((closure-.78)/.22), curve=h*((1-cover)*-.36+cover*(.24-.90*joy));
      c.moveTo(left+w*.06,edge); c.quadraticCurveTo(mid,edge+curve,right-w*.08,edge-h*.035); c.stroke(); c.restore();
    }
    if ((joyful || speaking) && face.mouth) {
      const {x,y,w,h}=face.mouth, pulse=.5+.5*Math.sin(phase*(speaking?2.6:1.4));
      if (pulse<.06) return;
      c.save(); c.globalAlpha*=pulse*(speaking?.86:.66);
      const mid=x+w*.5, top=y+h*.4, width=Math.min(18,w)*(.29+.12*pulse), depth=Math.min(6,1.5+h*.19+2.4*pulse);
      c.fillStyle='#884951'; c.beginPath(); c.moveTo(mid-width,top);
      c.quadraticCurveTo(mid,top+1,mid+width,top-.5); c.quadraticCurveTo(mid,top+depth*1.8,mid-width,top); c.fill(); c.restore();
    }
  }

  function drawSplitStride(c, frame, view, dir, id, u, expression) {
    const slices = frame.stride || (frame.stride = prepareStride(frame, view, id));
    const swing = Math.cos(u * tau);
    // A three-quarter rear step still travels diagonally when only N art exists.
    const angle = view === 'E' ? 14 : dir.length === 2 ? 10 : 0;
    const depth = view === 'E' ? 3 : dir.length === 2 ? 6 : 11;
    c.save();
    c.translate(0, -90); // Hip at source y=266, foot origin at y=356.
    slices.legs.forEach((leg, i) => {
      const side = i ? 1 : -1;
      const hipX = slices.axis + (view === 'E' ? 0 : -side * 12);
      c.save();
      c.translate(hipX - 128, 0);
      c.rotate(side * angle * swing * radians);
      c.translate(0, -depth * Math.max(0, side * Math.sin(u * tau)));
      c.drawImage(leg, -hipX, -8);
      c.restore();
    });
    c.rotate(-1.2 * swing * radians);
    c.drawImage(slices.upper, -128, -266);
    if (expression) { c.translate(-128,-266); expression(); }
    c.restore();
  }

  function paint(c, id, p, pass) {
    const actor = actors.get(id);
    if (!actor || !p || (pass && pass !== 'all')) return false;
    const options = p.options || {};
    const g = p.gait3d;
    const dir = g?.dir || options.direction;
    if (!dir || !Number.isFinite(p.h) || p.h <= 0) return false;
    const flip = mirrored[dir] ? -1 : 1;
    let view = mirrored[dir] || dir;
    if (!actor.cycles.has(view)) return false;
    const frames = actor.frames;
    if (view === 'NE' && !frames.has(view)) view = 'N';

    const action = p.job?.action || options.action || options.mode || p.mode || 'idle';
    // A stopped route retains the previous running gait during its 240 ms settle.
    const walking = options.walk || action === 'walk' || action === 'run' ||
      (g?.running && !(options.route && options.walk === false));
    const running = walking && (g?.running || options.gait === 'run' || action === 'run');
    const t = p.t || 0;
    const route = options.route;
    // A patrol supplies the painted contact clock for both travel directions.
    // The procedural rig's half-cycle mirror offset belongs to its leg solver.
    const phase = options.phase ?? g?.phase ?? t * (running ? 2.4 : 1.52);
    // The mover boosts travel speed per scene. Retain acceleration and phase
    // continuity on redirects while keeping a full painted cycle readable.
    const cycle = route?.pace ? phase * 1.2 / route.pace : phase;
    const u = cycle - Math.floor(cycle);
    let frame = frames.get(view);
    let acting = false;
    let split = false;
    if (walking) {
      const { eight, four } = actor.cycles.get(view);
      const first = four[0], second = four[2];
      if (eight.every(slot => slot?.image)) {
        frame = eight[Math.floor(u * 8)];
      } else if (four.every(slot => slot?.image)) {
        frame = four[Math.floor(u * 4)];
      } else if (first?.image && second?.image) {
        if (u < .35) frame = first;
        else if (u >= .5 && u < .85) frame = second;
      } else {
        const contact = u < .5 ? first : second;
        if (contact?.image) frame = contact;
        else split = true;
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
    if (!frame?.image) return false;

    const unit = p.h / 305;
    const breath = walking ? 0 : Math.sin(t * tau / 3.2);
    // The painted down and up poses straddle the two extrema on each step.
    const rise = .5 - .5 * Math.cos((u - .18) * 2 * tau);
    const lift = walking ? rise * (running ? 7 : 4.4) : 0;
    const swayX = walking ? Math.cos(u * tau) * 1.1 : 0;
    const forward = dir === 'N' || dir === 'S' ? 0 : dir.length === 2 ? Math.SQRT1_2 : 1;
    const tilt = walking ? forward * (running ? 2.6 : 1.4) + Math.sin(u * tau)
      : acting ? Math.sin(t * 3.3) * 1.1 : 0;
    c.save();
    c.globalAlpha *= options.alpha ?? 1;
    c.translate(p.x, p.y);
    c.scale(unit, unit);
    // Tight contact inside the existing scene's soft ambient ground shadow.
    c.fillStyle = 'rgba(24, 31, 52, ' + (.17 - lift * .006) + ')';
    c.beginPath();
    c.ellipse(0, 0, 34 - lift * .85, 4.2, 0, 0, tau);
    c.fill();
    c.translate(swayX * flip, -lift);
    c.scale(flip, 1);
    c.rotate(tilt * radians);
    if (!walking) c.scale(1 - breath * .006, 1 + breath * .012);
    const expression = frame.face && (() => drawExpression(c, frame.face, faceSeed(id,p),options.faceTime ?? t,
      ['wave','celebrate','greet'].includes(action),options.speaking || action === 'talk', options.envelope));
    if (split) drawSplitStride(c, frame, view, dir, id, u, expression);
    else { c.translate(-128,-356); c.drawImage(frame.image, 0, 0, 256, 384); if (expression) expression(); }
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

  const npcId = pose => pose?.options?.npc || pose?.npc?.cfg?.id;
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
    }
  };
  if (!root.CastBRig) root.CastBRig = castRig;
  root.V17SpriteRig = { initManifest, preload, portraitUrl, castRig, hasCast,
    isCastReady: id => id === undefined ? readyCast.size > 0 : readyCast.has(id) };
  preload(core);
})(window);
