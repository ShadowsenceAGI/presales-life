// This test also runs from an unpacked ZIP with no Git checkout or node_modules.
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';

const root = fileURLToPath(new URL('../', import.meta.url));
const seen = new Set();
function local(file) {
  const absolute = path.resolve(root, file);
  const relative = path.relative(root, absolute);
  assert(relative && !relative.startsWith('..') && !path.isAbsolute(relative), file);
  const stat = statSync(absolute, { throwIfNoEntry: false });
  assert(stat?.isFile() && stat.size > 0, 'Missing delivery file ' + file);
  seen.add(relative);
  return absolute;
}
const text = (name) => readFileSync(local(name), 'utf8');
const json = (name) => JSON.parse(text(name));
const pkg = json('package.json');
const lock = json('package-lock.json');
assert.equal(lock.version, pkg.version);
assert.equal(lock.packages[''].version, pkg.version);
assert.deepEqual(lock.packages[''].devDependencies, pkg.devDependencies);

const pages = ['index', 'life', 'motion-preview', 'character-lab', 'hero-lab', 'cast-b-lab', 'npc-lab', '步态校准'];
const docker = text('Dockerfile');
for (const entry of pages) {
  const name = entry + '.html';
  assert.ok(docker.includes(name), 'Docker entry ' + name);
  const html = text(name);
  for (const [, link] of html.matchAll(/\b(?:src|href|data-v17-char-manifest)="([^"]+)"/gi)) {
    if (/^(?:data:|https?:|#)/.test(link)) continue;
    const target = decodeURIComponent(link.split(/[?#]/)[0]);
    assert(!/^(?:exports|work|assets\/character-study)\//.test(target), 'Private preview in ' + name);
    local(target);
  }
  if (['index', 'life', 'motion-preview'].includes(entry)) {
    assert(html.includes('data-v17-char-manifest="assets/v17/chars/manifest.json"'), name + ' character data');
    for (const script of ['star-rig', 'actor-motion', 'consultant', 'team-art', 'v17-sprite-rig']) {
      assert(html.includes('source/' + script + '.js?v=motion-'), name + ' should load ' + script);
    }
  }
}
for (const file of ['README.md', 'README.en.md', 'README.ja.md', 'CONTRIBUTING.md', 'DESIGN.md']) {
  const md = text(file);
  if (file.startsWith('README')) {
    const tag = 'v' + pkg.version;
    const download = pkg.homepage.split('#')[0] + '/releases/download/' + tag + '/';
    for (const asset of [
      'presales-life-' + tag + '.zip',
      'presales-life-' + tag + '.zip.sha256',
      'presales-life-tour.mp4',
    ])
      assert(md.includes('](' + download + asset + ')'), file + ' should link to ' + asset);
    assert(md.includes('/releases/tag/' + tag + ')'), 'Release notes in ' + file);
  }
  for (const [, link] of md.matchAll(/(?:\]\(|<img\b[^>]*?src=")([^)"\s]+)/gi)) {
    if (/^(?:https?:|mailto:|#)/.test(link)) continue;
    local(decodeURIComponent(link.split(/[?#]/)[0]));
  }
}
for (const file of [
  '先读我.txt',
  '启动游戏.cmd',
  '启动游戏.command',
  '启动预览.ps1',
  '重建并校验.cmd',
  'tools/serve.mjs',
  'tools/rebuild.mjs',
  'tools/paint-input.mjs',
  'tools/render-portraits.mjs',
  'tools/pack.mjs',
  'tools/capture-motion.mjs',
])
  local(file);

// The historical Cast B study uses the public base atlases. Its optional
// research overlays are absent from a fresh checkout and must not be fetched.
const legacy = {};
vm.runInNewContext(text('assets/cast-b/base.js'), { window: legacy });
const { images, characters } = legacy.CAST_B;
assert.equal(Object.keys(characters).length, 8);
for (const { src } of Object.values(images)) {
  assert(src.startsWith('assets/cast-b/'), src);
  local(src);
}
for (const { assets } of Object.values(characters)) {
  for (const view of ['S', 'SE', 'E', 'NE', 'N']) {
    const pieces = [
      assets.head[view],
      assets.body[view],
      ...assets.arms.relaxed[view],
      ...assets.arms.bent[view],
      assets.pants[view],
      assets.shoes[view].flat,
    ];
    for (const piece of pieces) {
      assert(images[piece.key] && piece.crop[2] > 0 && piece.crop[3] > 0, 'Unregistered part ' + piece.key);
    }
  }
}
const actors = json('assets/v17/chars/manifest.json');
assert.equal(Object.keys(actors).length, 13);
let frames = 0;
for (const [id, data] of Object.entries(actors)) {
  for (const v of ['S', 'SE', 'E', 'N']) assert(data.poses.includes(v), 'Local file view ' + id + '/' + v);
  for (const pose of data.poses) {
    local('assets/v17/chars/' + id + '/' + pose + '.png');
    frames++;
  }
  if (data.portrait) local('assets/v17/portraits/' + (id === 'hero' ? 'hero-v110' : id + '_SE') + '.png');
}
const window = {};
for (const f of ['star-rig', 'team-art']) vm.runInNewContext(text('source/' + f + '.js'), { window });
const { StarRig, TeamArt } = window;
const atlases = new Set();
function atlas(file, width, height) {
  if (atlases.has(file)) return;
  const data = readFileSync(local(file));
  assert.equal(data.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', file);
  assert.deepEqual([data.readUInt32BE(16), data.readUInt32BE(20), data[25]], [width, height, 6], file);
  atlases.add(file);
}
function gamePortrait(name) {
  const data = readFileSync(local('assets/v17/portraits/game/' + name + '.png'));
  assert.deepEqual([data.readUInt32BE(16), data.readUInt32BE(20)], [192, 192], name);
}
for (const style of StarRig.ids) {
  atlas(StarRig.profile(style).url, 2172, 724);
  gamePortrait('xingche-' + style);
}
for (const id of Object.keys(actors).filter((id) => id !== 'hero')) {
  const d = TeamArt.profiles[id];
  gamePortrait(id);
  assert(d?.label, 'No painted profile for ' + id);
  atlas('assets/v17/chars/team-' + d.sheet + '.png', 1536, 1024);
  const { x, y, size } = d.portrait;
  assert(
    x - size / 2 > d.centres[0] && x + size / 2 < d.centres[2] && y + size < d.sole,
    'Portrait bounds for ' + id
  );
}
assert.equal(atlases.size, 8);
// A double-clicked HTML file cannot fetch the JSON pose list. All current
// characters must still load from their registered sheets. Check the actual
// runtime URLs against the files in an extracted build, including the HUD.
for (const protocol of ['file:', 'http:']) {
  let requests = 0;
  const loaded = new Set();
  const page = {
    StarRig,
    TeamArt,
    location: { protocol },
    document: { body: { dataset: { v17CharManifest: 'assets/v17/chars/manifest.json' } } },
    async fetch() {
      requests++;
      throw new Error('Manifest unavailable');
    },
    Image: class {
      set src(url) {
        loaded.add(url);
        this.naturalWidth = this.naturalHeight = 1;
        this.onload();
      }
    },
  };
  for (const script of ['consultant', 'v17-sprite-rig'])
    vm.runInNewContext(text('source/' + script + '.js'), { window: page, Path2D: class {} });
  const rig = page.V17SpriteRig;
  await rig.preloadPlayer();
  assert(rig.isAtlasReady('hero', 'classic'));
  assert.equal(rig.portraitUrl('hero'), 'assets/v17/portraits/game/xingche-classic.png');
  await rig.preload();
  assert.equal(requests, protocol === 'file:' ? 0 : 1);
  assert.deepEqual(loaded, atlases);
  for (const id of Object.keys(actors)) {
    assert(rig.isAtlasReady(id), id + ' missing from ' + protocol);
    local(rig.portraitUrl(id));
  }
}
// The legacy player still needs its original action files. The new player
// should only stream the next room after the active map and hero are ready.
for (const painted of [true, false]) {
  const loaded = [];
  const page = {
    V17SpriteRig: { isConsultantReady: () => painted },
  };
  class Image {
    set src(url) {
      loaded.push(url);
      queueMicrotask(() => this.onload());
    }
  }
  vm.runInNewContext(text('source/cozy-loader.js'), { window: page, Image });
  const entries = [
    ['town', 'street'],
    ['room_demo', 'stage'],
    ['rig_hero16_task_SE_wave_base', 'wave'],
    ['rig_hero16_task_SE_reach_base', 'reach'],
  ];
  await page.CozyLoader.loadProgressive(entries, {}, { activeKeys: ['town'] });
  assert.deepEqual(loaded, painted ? ['street', 'stage'] : ['street', 'wave', 'stage', 'reach']);
  if (painted) {
    await page.CozyLoader.prioritize(['rig_hero16_task_SE_wave_base']);
    assert.equal(loaded.at(-1), 'wave', 'An explicit fallback request still works');
  }
}
for (const scene of [
  'town.png',
  'promenade.jpg',
  'life/home.png',
  'life/street.png',
  'life/cafe-v110.png',
  'life/treasures-v110.png',
])
  local('assets/v17/' + scene);
const movie = readFileSync(local('docs/images/v110-motion.webp'));
assert.equal(movie.toString('ascii', 0, 4), 'RIFF');
assert.equal(movie.readUInt32LE(4) + 8, movie.length);
assert.equal(movie.toString('ascii', 8, 12), 'WEBP');
assert(movie.includes(Buffer.from('ANIM')) && movie.includes(Buffer.from('ANMF')));
console.log('Delivery verified', {
  version: pkg.version,
  pages: pages.length,
  files: seen.size,
  atlases: atlases.size,
  frames,
});
