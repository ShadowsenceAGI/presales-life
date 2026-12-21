// Build the same small game icons for the HUD, dialogue and clothes picker.
// Local files can be drawn on a canvas but most browsers prohibit reading it back.
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { paintInput } from './paint-input.mjs';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const window = {};
for (const script of ['star-rig', 'team-art'])
  vm.runInNewContext(readFileSync('source/' + script + '.js', 'utf8'), { window });
const { StarRig, TeamArt } = window;
const folder = 'assets/v17/portraits/game/';
mkdirSync(folder, { recursive: true });
const sheets = new Map();

async function render(name, url, { x, y, size }, accent) {
  if (!sheets.has(url)) sheets.set(url, await loadImage(paintInput(url)));
  const image = sheets.get(url);
  const cv = createCanvas(192, 192);
  const c = cv.getContext('2d');
  const g = accent ? c.createLinearGradient(0, 0, 160, 192) : c.createLinearGradient(12, 12, 115, 192);
  g.addColorStop(0, accent || '#79bdf8');
  if (!accent) g.addColorStop(0.76, '#d0f5fa');
  g.addColorStop(1, accent ? '#13253a' : '#71d4d0');
  c.fillStyle = g;
  c.fillRect(0, 0, 192, 192);
  c.imageSmoothingQuality = 'high';
  c.drawImage(image, x - size / 2, y, size, size, 0, accent ? 5 : 0, 192, 192);
  writeFileSync(folder + name + '.png', cv.toBuffer('image/png'));
}
for (const id of StarRig.ids) {
  const { url, portrait } = StarRig.profile(id);
  await render('xingche-' + id, url, portrait);
}
for (const { id, sheet, portrait, accent } of Object.values(TeamArt.profiles))
  await render(id, 'assets/v17/chars/team-' + sheet + '.png', portrait, accent);
console.log('Rendered ' + (StarRig.ids.length + Object.keys(TeamArt.profiles).length) + ' game portraits.');
