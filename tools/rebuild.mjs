import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const node = process.execPath;
function run(program, args) {
  console.log('\n> ' + path.basename(program) + ' ' + args.join(' '));
  const result = spawnSync(program, args, { cwd: root, stdio: 'inherit', windowsHide: true });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}

run(node, ['source/build-hero-v16.mjs']);
if (process.argv.includes('--legacy-atlas')) {
  const python = path.join(root, 'tools/python/python.exe');
  run(existsSync(python) ? python : process.platform === 'win32' ? 'python' : 'python3', [
    '-B',
    '-X',
    'utf8',
    'source/build-hero-lab-atlas.py',
  ]);
}
run(node, ['source/stamp-assets.mjs']);
for (const script of ['source/build-hero-v16.mjs', 'source/stamp-assets.mjs']) run(node, [script, '--check']);
for (const script of [
  'validate.mjs',
  'interaction.test.mjs',
  'test-life-store.cjs',
  'test-life-games.cjs',
  'test-life-navigation.mjs',
  'test-campaign.mjs',
  'test-journey.mjs',
  'test-consultant.mjs',
  'test-locomotion.mjs',
  'test-scene-locomotion.mjs',
  'test-patrol.mjs',
  'test-delivery.mjs',
])
  run(node, ['source/' + script]);
console.log('\n重建与检查完成。');
