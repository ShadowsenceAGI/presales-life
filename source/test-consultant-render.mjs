// Optional pixel checks for the actual character painter. npm ci first.
import { createCanvas, loadImage, Path2D } from '@napi-rs/canvas';
import fs from 'node:fs';
import { paintInput } from '../tools/paint-input.mjs';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const window = {};
vm.runInNewContext(fs.readFileSync(new URL('star-rig.js', import.meta.url), 'utf8'), { window });
vm.runInNewContext(fs.readFileSync(new URL('consultant.js', import.meta.url), 'utf8'), { window, Path2D });
const rig = window.Consultant;
const plates = new Map();
for (const id of rig.ids) {
  const url = new URL('../' + rig.profile(id).url, import.meta.url);
  const image = await loadImage(paintInput(url));
  assert.deepEqual([image.width, image.height], [2172, 724]);
  plates.set(id, { image });
}
const width = 280,
  height = 384;
const ctx = createCanvas(width, height).getContext('2d');
const n = width * height;
const stack = new Int32Array(n);
let samples = 0,
  maxDelta = 0,
  maxIsland = 0,
  worst = '';
function inspect(data, previous, label, kind = 'gait') {
  const mask = new Uint8Array(n);
  let changed = 0,
    area = 0;
  for (let i = 0; i < n; i++) {
    // Ignore translucent floor shadows and antialiased pixels.
    if (data[4 * i + 3] > 110) {
      mask[i] = 1;
      area++;
    }
    if (previous && data[4 * i + 3] > 110 !== previous[4 * i + 3] > 110) changed++;
  }
  // The upright side profile is narrower than a front-facing pose.
  const [lo, hi] = kind === 'team' ? [12000, 38000] : rig.style === 'sky' ? [14500, 32500] : [21300, 37600];
  assert.ok(area > lo && area < hi, label + ' silhouette area ' + area);
  const delta = changed / area;
  if (delta > maxDelta) {
    maxDelta = delta;
    worst = label;
  }
  let largest = 0;
  for (let i = 0; i < n; i++) {
    if (!mask[i]) continue;
    let size = 0,
      ptr = 1;
    stack[0] = i;
    mask[i] = 0;
    while (ptr) {
      const px = stack[--ptr];
      size++;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const q = px + dy * width + dx;
          if (mask[q]) {
            mask[q] = 0;
            stack[ptr++] = q;
          }
        }
    }
    largest = Math.max(largest, size);
  }
  maxIsland = Math.max(maxIsland, area - largest);
  assert.ok(area - largest < 30, label + ' detached pixels ' + (area - largest));
  samples++;
}
for (const style of rig.ids) {
  rig.choose(style);
  maxDelta = 0;
  for (const view of ['S', 'SE', 'E', 'NE', 'N'])
    for (const run of [false, true]) {
      // Sample each physique at a fixed time interval, including the
      // fastest change of the outline as the swinging foot passes the shin.
      const count = Math.round(120 / ((run ? 1.92 : 1.4) * rig.cadence));
      let previous;
      for (let k = 0; k <= count; k++) {
        ctx.clearRect(0, 0, width, height);
        ctx.save();
        ctx.translate(140, 335);
        rig.draw(ctx, view, (k % count) / count, 1, run, k / 120, 'idle', null, 0, plates);
        ctx.restore();
        const data = ctx.getImageData(0, 0, width, height).data;
        inspect(data, previous, [view, run ? 'run' : 'walk', k].join('/'));
        previous = data;
      }
    }
  console.log({ style, samples, maxIsland, maxDelta, worst });
  assert.ok(maxDelta < 0.16, 'abrupt silhouette change ' + worst);

  // Check the three-quarter presentations at their actual interaction speed.
  // A wrist can disappear behind a notebook. A floating notebook is a failure.
  vm.runInNewContext(fs.readFileSync(new URL('life-icons.js', import.meta.url), 'utf8'), { window });
  await window.LifeIcons.load((url) => loadImage(paintInput(new URL('../' + url, import.meta.url))));
  assert.ok(window.LifeIcons.has('soup') && window.LifeIcons.has('riceball'));
  for (const action of [
    'snack',
    'display',
    'read',
    'tablet',
    'write',
    'blueprint',
    'carrybox',
    'scan',
    'carry',
    'wave',
    'celebrate',
    'reach',
    'sit',
  ]) {
    let previous;
    for (let k = 0; k <= 205; k++) {
      const time = k / 60;
      const f = Math.max(0, Math.min(1, time / 0.52, (3.42 - time) / 0.52));
      ctx.clearRect(0, 0, width, height);
      ctx.save();
      ctx.translate(140, 335);
      rig.draw(
        ctx,
        'SE',
        0,
        0,
        false,
        time,
        action,
        null,
        f * f * (3 - 2 * f),
        plates,
        undefined,
        time,
        undefined,
        { item: action === 'snack' ? 'soup' : 'mooncat' }
      );
      ctx.restore();
      const data = ctx.getImageData(0, 0, width, height).data;
      inspect(data, previous, action + '/' + k, 'presentation');
      previous = data;
    }
  }
  console.log({ samples, maxIsland, maxDelta, worst });

  assert.ok(maxDelta < 0.19, 'abrupt gesture change ' + worst);
}
// Exercise the individual turnarounds at native scale. Silhouettes differ
// considerably between the patrol jacket, long coat, apron and dress.
vm.runInNewContext(fs.readFileSync(new URL('team-art.js', import.meta.url), 'utf8'), { window, Path2D });
const sheets = new Map();
const profiles = Object.values(window.TeamArt.profiles);
assert.equal(profiles.length, 12);
for (const profile of profiles) {
  if (!sheets.has(profile.sheet)) {
    const url = new URL('../assets/v17/chars/team-' + profile.sheet + '.png', import.meta.url);
    const sheet = await loadImage(paintInput(url));
    assert.deepEqual([sheet.width, sheet.height], [1536, 1024], profile.sheet + ' registration');
    sheets.set(profile.sheet, sheet);
  }
  const sheet = sheets.get(profile.sheet);
  for (const view of ['S', 'SE', 'E', 'NE', 'N']) {
    for (const mode of ['idle', 'walk', 'run', 'read', 'wave', 'carrybox', 'tablet']) {
      const run = mode === 'run',
        moving = mode === 'walk' || run,
        weight = +moving;
      const count = moving ? 12 : 1;
      for (let k = 0; k < count; k++) {
        const u = (k + 0.5) / count,
          t = 1 + u;
        const motion = { t, u, weight, run, character: profile.id };
        const body = rig.posture(view, u, weight, run, t, mode, 1, t, motion);
        ctx.clearRect(0, 0, width, height);
        ctx.save();
        ctx.translate(140, 335);
        window.TeamArt.paint(ctx, sheet, profile, view, body, motion, null);
        ctx.restore();
        inspect(ctx.getImageData(0, 0, width, height).data, null, [profile.id, view, mode, k].join('/'), 'team');
      }
    }
  }
}
console.log({ samples, atlasCount: sheets.size, people: profiles.length + 1, maxIsland });
