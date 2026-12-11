import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';

let canvasModule;
let canvasRuntime;
let canvasPackagePath;
try {
  canvasModule = createRequire(import.meta.url)('@napi-rs/canvas');
  canvasRuntime = 'project dependency';
  canvasPackagePath = 'node_modules/@napi-rs/canvas/package.json';
} catch {
  canvasModule = createRequire(import.meta.url)('@napi-rs/canvas');
  canvasRuntime = 'Codex bundled dependency fallback';
  canvasPackagePath = 'C:/Users/13267/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas/package.json';
}
const canvasVersion = JSON.parse(fs.readFileSync(canvasPackagePath, 'utf8')).version;
if (canvasVersion !== '0.1.100') throw new Error(`Expected @napi-rs/canvas 0.1.100, found ${canvasVersion}`);
const { createCanvas, Image, GlobalFonts } = canvasModule;
GlobalFonts.registerFromPath('C:/Windows/Fonts/msyh.ttc', 'Microsoft YaHei');

const box = { window: {}, console };
vm.createContext(box);
for (const file of ['assets/manifest.js', 'source/rig-v32-reference.js']) {
  vm.runInContext(fs.readFileSync(file, 'utf8'), box, { filename: file });
}
box.window.PreviousRig = box.window.HeroRig;
for (const name of ['rig', 'npc-rig', 'motion', 'navigation', 'locomotion', 'room-scene', 'life-icons', 'life-store', 'life-layouts', 'life-scene']) {
  const file = `source/${name}.js`;
  vm.runInContext(fs.readFileSync(file, 'utf8'), box, { filename: file });
}

const { LifeScene, LifeLayouts, LifeIcons, LifeCatalog, ASSET_MANIFEST } = box.window;
const W = 1536, H = 1024;
const assets = {};
const losslessConversions = [];
fs.mkdirSync('exports', { recursive: true });
fs.mkdirSync('work/qa', { recursive: true });

async function decodeImage(data, label) {
  const image = new Image();
  try {
    image.src = data;
    await image.decode();
    return image;
  } catch (error) {
    throw new Error(`Unable to decode ${label}: ${error.message}`);
  }
}

async function decodeFile(file, key) {
  try {
    return await decodeImage(fs.readFileSync(file), file);
  } catch (originalError) {
    if (!/\.png$/i.test(file)) throw originalError;
    const output = `work/qa/${key}-rgba-lossless.png`;
    const conversion = spawnSync('ffmpeg', [
      '-y', '-v', 'error', '-i', file, '-vf', 'format=rgba', '-compression_level', '9', output
    ], { encoding: 'utf8' });
    if (conversion.status !== 0) {
      throw new Error(`${originalError.message}; ffmpeg fallback failed: ${conversion.stderr.trim()}`);
    }
    const image = await decodeImage(fs.readFileSync(output), output);
    losslessConversions.push({ source: file, output, method: 'ffmpeg RGBA PNG pixel-preserving re-encode; source unchanged' });
    return image;
  }
}

for (const [key, value] of Object.entries(ASSET_MANIFEST)) {
  assets[key] = await decodeFile(value.src, `decoded-${key}`);
}
assets.life_street = await decodeFile('assets/life/street.png', 'decoded-life-street');
assets.life_home = await decodeFile('assets/life/home.png', 'decoded-life-home');

for (const item of LifeCatalog) {
  const svg = LifeIcons.svg(item.icon, 96);
  assets[`item_${item.id}`] = await decodeImage(Buffer.from(svg), `LifeIcons.svg(${item.icon})`);
}

// Deliberately isolated art-preview state. No LifeStore instance and no browser save are read.
const sampleState = {
  schema: 1,
  coins: 160,
  energy: 74,
  mood: 82,
  inventory: {
    bag: {},
    cabinet: {
      starbot: 1, mooncat: 1, capsuleduck: 1, bookfox: 1,
      cloudtrain: 1, streetlamp: 1, hologram: 1, miniStreet: 1
    },
    fridge: { riceball: 1, soda: 2, milk: 1, bento: 1, pudding: 2, juice: 1 }
  },
  discovered: ['starbot','mooncat','capsuleduck','bookfox','cloudtrain','streetlamp','hologram','miniStreet'],
  best: { mole: 0, blocks: 0 },
  transactions: [],
  activeGame: null
};

function drawPointLabels(context, layout) {
  context.save();
  context.font = 'bold 18px "Microsoft YaHei"';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  for (const point of layout.points) {
    const [x, y] = point.pin;
    const width = context.measureText(point.short).width + 28;
    context.fillStyle = '#fff8e8ed';
    context.strokeStyle = point.color;
    context.lineWidth = 3;
    context.beginPath();
    context.roundRect(x - width / 2, y - 18, width, 36, 9);
    context.fill();
    context.stroke();
    context.fillStyle = '#18365d';
    context.fillText(point.short, x, y + 1);
  }
  context.restore();
}

function drawPreviewNote(context, text, detail) {
  context.save();
  context.fillStyle = '#173d5be8';
  context.beginPath();
  context.roundRect(972, 38, 520, 76, 13);
  context.fill();
  context.fillStyle = '#ffd369';
  context.font = 'bold 23px "Microsoft YaHei"';
  context.fillText(text, 995, 69);
  context.fillStyle = '#d6eee9';
  context.font = '15px "Microsoft YaHei"';
  context.fillText(detail, 995, 96);
  context.restore();
}

function heroOnRoute(layout, from, to, fraction) {
  const route = box.window.Navigation.route(from, to, layout.navigation);
  let remaining = route.length * fraction;
  for (let index = 1; index < route.points.length; index += 1) {
    const a = route.points[index - 1], b = route.points[index];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (remaining <= length) {
      const u = length ? remaining / length : 0;
      return {
        hero: {
          x: a.x + (b.x - a.x) * u,
          y: a.y + (b.y - a.y) * u,
          walking: true,
          dir: box.window.RoomScene.direction(b.x - a.x, b.y - a.y),
          segment: index
        },
        route
      };
    }
    remaining -= length;
  }
  const end = route.points.at(-1);
  return { hero: { ...end, walking: false, dir: 'NW', segment: route.points.length }, route };
}

const street = LifeLayouts.street;
const gacha = street.points.find(point => point.id === 'gacha');
const streetTravel = heroOnRoute(street, { x: street.entrance[0], y: street.entrance[1] }, { x: gacha.spot[0], y: gacha.spot[1] }, .43);
const streetCanvas = createCanvas(W, H);
const streetContext = streetCanvas.getContext('2d');
LifeScene.draw(streetContext, assets, street, 9.6, streetTravel.hero, gacha, sampleState, {
  route: streetTravel.route.points,
  title: true,
  fx: { type: 'gacha', age: 1.6 }
});
drawPointLabels(streetContext, street);
drawPreviewNote(streetContext, '互动全景 · 样例状态', '街区入口、伙伴、6 个生活点与步行路线');
fs.writeFileSync('exports/生活街_互动全景.png', streetCanvas.toBuffer('image/png'));

const home = LifeLayouts.home;
const cabinet = home.points.find(point => point.id === 'cabinet');
const homeTravel = heroOnRoute(home, { x: home.entrance[0], y: home.entrance[1] }, { x: cabinet.spot[0], y: cabinet.spot[1] }, .16);
const homeCanvas = createCanvas(W, H);
const homeContext = homeCanvas.getContext('2d');
LifeScene.draw(homeContext, assets, home, 10.4, homeTravel.hero, cabinet, sampleState, {
  title: true,
  route: homeTravel.route.points
});
drawPointLabels(homeContext, home);
drawPreviewNote(homeContext, '收藏陈列示意', '美术预览样例 · 8 件藏品 · 6 种食物 · 非真实存档');
fs.writeFileSync('exports/我的小家_收藏示意.png', homeCanvas.toBuffer('image/png'));

const frameTimes = [0, .8, 1.6, 2.4];
const regions = {
  gachaCrank: { x: 270, y: 278, width: 98, height: 177 },
  arcadeMoles: { x: 1198, y: 262, width: 108, height: 93 }
};
const frames = [];
for (let index = 0; index < frameTimes.length; index += 1) {
  const age = frameTimes[index];
  const canvas = createCanvas(W, H);
  const context = canvas.getContext('2d');
  LifeScene.draw(context, assets, street, 8 + age, {
    x: 372, y: 540, walking: false, dir: 'NW', segment: 0
  }, gacha, sampleState, { fx: { type: 'gacha', age }, title: false });
  const path = `work/qa/life-motion-frame-${index}.png`;
  fs.writeFileSync(path, canvas.toBuffer('image/png'));
  frames.push({ age, path, canvas });
}

function changedPixels(firstCanvas, secondCanvas, region) {
  const first = firstCanvas.getContext('2d').getImageData(region.x, region.y, region.width, region.height).data;
  const second = secondCanvas.getContext('2d').getImageData(region.x, region.y, region.width, region.height).data;
  let changed = 0;
  for (let index = 0; index < first.length; index += 4) {
    const delta = Math.abs(first[index] - second[index]) + Math.abs(first[index + 1] - second[index + 1]) + Math.abs(first[index + 2] - second[index + 2]);
    if (delta > 24) changed += 1;
  }
  return changed;
}

const comparisons = [];
for (const [name, region] of Object.entries(regions)) {
  for (let index = 1; index < frames.length; index += 1) {
    comparisons.push({
      region: name,
      fromAge: frames[index - 1].age,
      toAge: frames[index].age,
      changedPixels: changedPixels(frames[index - 1].canvas, frames[index].canvas, region),
      bounds: region
    });
  }
}
for (const comparison of comparisons) {
  if (comparison.changedPixels < 10) throw new Error(`No bounded visible motion in ${comparison.region} at ${comparison.toAge}s`);
}

const evidence = {
  passed: true,
  renderer: { name: '@napi-rs/canvas', version: canvasVersion, runtime: canvasRuntime },
  losslessConversions,
  stateSource: 'isolated sample object; browser storage was not read',
  sceneContract: { width: W, height: H, heroHeight: { street: LifeLayouts.street.heroHeight || 150, home: LifeLayouts.home.heroHeight || 150 }, npcHeight: 148 },
  previews: [
    { path: 'exports/生活街_互动全景.png', layout: 'street', labels: street.points.length },
    { path: 'exports/我的小家_收藏示意.png', layout: 'home', labels: home.points.length, cabinetCollectibles: 8, fridgeFoods: 6, markedAsSample: true }
  ],
  motion: {
    durationSeconds: 2.4,
    frameAges: frameTimes,
    frames: frames.map(frame => frame.path),
    comparisons,
    method: 'Adjacent rendered frames compared inside fixed object-local pixel bounds; RGB delta greater than 24 counts as changed.'
  },
  failures: 0
};
fs.writeFileSync('work/qa/life-render-evidence.json', JSON.stringify(evidence, null, 2));
console.log(JSON.stringify({
  passed: true,
  previews: evidence.previews.map(item => item.path),
  motionFrames: frames.length,
  motionComparisons: comparisons.map(item => ({ region: item.region, toAge: item.toAge, changedPixels: item.changedPixels })),
  evidence: 'work/qa/life-render-evidence.json'
}, null, 2));

