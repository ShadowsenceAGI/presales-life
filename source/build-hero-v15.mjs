import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const read = name => fs.readFileSync(path.join(dir, name), 'utf8').replace(/\r\n/g, '\n');
const {transform} = await import('./build-hero-v15-acting.mjs');
const renderer = transform(read('hero-v15-renderer.js'));
const built = read('rig-base.js').replace('/* HERO_RENDERER */', () =>
  read('hero-v15-gait.js') + '\n' + renderer);
const fingerprint = createHash('sha256').update(built).update(read('../assets/manifest.js')).digest('hex').slice(0,16);
const rig = built + "\nObject.defineProperty(window.HeroRig,'renderFingerprint',{value:'" + fingerprint + "'});\n";
const output = path.join(dir, 'rig.js');
if (process.argv.includes('--check')) {
  if (fs.readFileSync(output, 'utf8') !== rig) throw Error('The running rig is out of date.');
} else {
  fs.writeFileSync(output, rig);
}
