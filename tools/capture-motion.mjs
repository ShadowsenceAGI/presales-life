// Render the very same pose samples used in the interactive studio.
// npm ci, then node tools/capture-motion.mjs [--video | --compare].
import { createCanvas, Image, Path2D, loadImage } from '@napi-rs/canvas';
import { paintInput } from './paint-input.mjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import assert from 'node:assert/strict';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
class LocalImage extends Image {
  set src(url) {
    super.src = paintInput(url);
  }
  get src() {
    return super.src;
  }
}

const compare = process.argv.includes('--compare');
const video = compare || process.argv.includes('--video');
const variant = process.argv.includes('--sky') ? 'sky' : process.argv.includes('--classic') ? 'classic' : '';
const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
async function init(style) {
  const runtime = vm.createContext({
    HeroRig: {},
    NPCRig: {},
    Image: LocalImage,
    Path2D,
    V17_CHAR_MANIFEST: JSON.parse(readFileSync('assets/v17/chars/manifest.json', 'utf8')),
  });
  runtime.window = runtime;
  for (const module of ['star-rig', 'consultant', 'team-art', 'actor-motion', 'promenade', 'v17-sprite-rig'])
    vm.runInContext(readFileSync('source/' + module + '.js', 'utf8'), runtime, { filename: module + '.js' });
  const { Promenade, V17SpriteRig, HeroRig } = runtime;
  if (style) runtime.StarRig.choose(style, false);
  await V17SpriteRig.preload(['hero']);
  assert.ok(V17SpriteRig.isAtlasReady('hero'), 'Missing hero artwork');
  return { Promenade, HeroRig };
}
const tracks = await Promise.all((compare ? ['classic', 'sky'] : [variant]).map(init));
const { duration, ground, height } = tracks[0].Promenade;
const background = await loadImage('assets/v17/promenade.jpg');
const w = compare ? 1620 : video ? 1920 : 864,
  row = w / 3,
  h = row * tracks.length,
  rate = video ? 60 : 24;
const canvas = createCanvas(w, h),
  c = canvas.getContext('2d');
const scale = w / 2172;
const bg = createCanvas(w, h),
  back = bg.getContext('2d');
for (const i of tracks.keys()) {
  back.drawImage(background, 0, i * row, w, row);
  if (compare) {
    back.save();
    back.translate(24, i * row + 22);
    back.fillStyle = '#132d4edb';
    back.beginPath();
    back.roundRect(0, 0, 185, 46, 23);
    back.fill();
    back.fillStyle = '#7eeee3';
    back.font = 'bold 19px sans-serif';
    back.fillText(i ? '02' : '01', 20, 30);
    back.fillStyle = '#f4fcff';
    back.fillText(i ? 'SKY' : 'CLASSIC', 62, 30);
    back.restore();
  }
}
if (compare) {
  back.fillStyle = '#0c2446';
  back.fillRect(0, row - 2, w, 4);
}
function draw(frame) {
  const t = frame / rate;
  c.drawImage(bg, 0, 0);
  let center;
  for (const [i, { Promenade, HeroRig }] of tracks.entries()) {
    const { x, study } = Promenade.at(t);

    c.save();
    c.translate(0, row * i);
    c.scale(scale, scale);
    c.beginPath();
    c.fillStyle = '#18375f24';
    c.ellipse(x, ground + (height / 305) * 2, (52 * height) / 305, (9 * height) / 305, 0, 0, 2 * Math.PI);
    c.fill();
    const p = {
      x,
      y: ground,
      h: height,
      t,
      options: {
        direction: study.dir,
        walk: study.walking,
        phase: study.u,
        mode: study.action,
        gait: study.run ? 'run' : 'walk',
        envelope: study.envelope,
        inspect: true,
        study: { ...study, character: 'hero' },
      },
    };
    HeroRig.draw(c, {}, p);
    assert.ok(p.consultantHead);
    c.restore();
    center = x * scale;
  }
  return center;
}
if (video) {
  mkdirSync('dist', { recursive: true });
  const output = 'dist/presales-life-v' + version + '-' + (compare ? 'compare' : variant || 'motion') + '.mp4';
  const proc = spawn(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgba',
      '-s',
      w + 'x' + h,
      '-r',
      String(rate),
      '-i',
      'pipe:0',
      '-an',
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-crf',
      '15',
      '-preset',
      'fast',
      '-movflags',
      '+faststart',
      output,
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] }
  );
  const closed = once(proc, 'close');
  for (let frame = 0; frame < duration * rate; frame++) {
    draw(frame);
    if (!proc.stdin.write(canvas.data())) await once(proc.stdin, 'drain');
  }
  proc.stdin.end();
  const [code] = await closed;
  assert.equal(code, 0);
  console.log(output);
} else {
  // Each opaque frame replaces the union of the old and new actor bounds.
  // Keep the rest of the painted panorama in place between frames.
  const u24 = (n) => {
    const b = Buffer.alloc(3);
    b.writeUIntLE(n, 0, 3);
    return b;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32LE(data.length);
    return Buffer.concat([Buffer.from(type), len, data, Buffer.alloc(data.length % 2)]);
  };
  const parts = [
    Buffer.from('WEBP'),
    chunk('VP8X', Buffer.concat([Buffer.from([2, 0, 0, 0]), u24(w - 1), u24(h - 1)])),
    chunk('ANIM', Buffer.alloc(6)),
  ];
  let last = 0;
  for (let frame = 0; frame < duration * rate; frame++) {
    const x = draw(frame),
      radius = 96;
    const left = frame ? Math.max(0, Math.floor((Math.min(last, x) - radius) / 16) * 16) : 0;
    const width = frame ? Math.min(w - left, Math.ceil((Math.max(last, x) + radius - left) / 16) * 16) : w;
    const top = frame ? 16 : 0;
    const height = h - top;
    const tile = createCanvas(width, height);
    tile.getContext('2d').drawImage(canvas, -left, -top);
    // Align boundaries to codec blocks to keep the static background stable.
    const image = tile.toBuffer('image/webp', 86);
    // Some Skia builds add VP8X + ICCP even for an opaque sRGB image.
    // Those are file-level chunks. Only the bitstream belongs in ANMF.
    let bitstream;
    for (let pos = 12; pos + 8 <= image.length;) {
      const type = image.toString('ascii', pos, pos + 4);
      const size = image.readUInt32LE(pos + 4);
      const next = pos + 8 + size + (size % 2);
      if (type === 'VP8 ' || type === 'VP8L') {
        bitstream = image.subarray(pos, next);
        break;
      }
      pos = next;
    }
    assert.ok(bitstream, 'No WebP bitstream for frame ' + frame);
    const ms = Math.round(((frame + 1) * 1000) / rate) - Math.round((frame * 1000) / rate);
    const header = Buffer.concat([
      u24(left / 2),
      u24(top / 2),
      u24(width - 1),
      u24(height - 1),
      u24(ms),
      Buffer.from([2]),
    ]);
    parts.push(chunk('ANMF', Buffer.concat([header, bitstream])));
    last = x;
  }
  const output = 'docs/images/v' + version.replaceAll('.', '') + '-' + (variant || 'motion') + '.webp';
  mkdirSync('docs/images', { recursive: true });
  writeFileSync(output, chunk('RIFF', Buffer.concat(parts)));
  console.log(output);
}
