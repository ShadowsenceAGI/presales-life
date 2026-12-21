// Export the selected files from one local commit. No network or publishing.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('../', import.meta.url));
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', windowsHide: true });
const revision = git('rev-parse', '--verify', 'HEAD').trim();
const readmes = ['README.md', 'README.en.md', 'README.ja.md'];
const pictures = new Set();
for (const name of readmes) {
  const contents = await readFile(join(root, name), 'utf8');
  for (const [link] of contents.matchAll(/docs\/images\/[\w.-]+\.(?:jpe?g|webp|png|gif)/gi)) pictures.add(link);
}
const files = [
  'index.html',
  'life.html',
  'motion-preview.html',
  'hero-lab.html',
  'cast-b-lab.html',
  'character-lab.html',
  'npc-lab.html',
  '步态校准.html',
  'assets',
  'source',
  'tools/serve.mjs',
  'tools/rebuild.mjs',
  'tools/pack.mjs',
  'tools/capture-motion.mjs',
  'tools/paint-input.mjs',
  'tools/render-portraits.mjs',
  'package.json',
  'package-lock.json',
  'LICENSE',
  ...readmes,
  'CHANGELOG.md',
  'CONTRIBUTING.md',
  'CODE_OF_CONDUCT.md',
  'SECURITY.md',
  'DESIGN.md',
  ...pictures,
  'Dockerfile',
  '.dockerignore',
  '启动游戏.cmd',
  '启动预览.ps1',
  '启动游戏.command',
  '重建并校验.cmd',
  '先读我.txt',
];
const status = git('-c', 'core.quotepath=false', 'status', '--porcelain', '--untracked-files=all', '--', ...files);
if (status.trim()) throw new Error('下列交付文件与本地提交不一致。请先检查并提交要打包的更改。\n' + status);
const { version } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
assert.match(version, /^\d+\.\d+\.\d+$/);
execFileSync(process.execPath, ['source/stamp-assets.mjs', '--check'], { cwd: root, stdio: 'inherit' });
execFileSync(process.execPath, ['source/test-delivery.mjs'], { cwd: root, stdio: 'inherit' });
const name = 'presales-life-v' + version;
const dist = join(root, 'dist');
await mkdir(dist, { recursive: true });
const target = join(dist, name + '.zip');
const staging = target + '.' + process.pid + '.tmp';
git('archive', '--format=zip', '-6', '--prefix=' + name + '/', '--output=' + staging, revision, '--', ...files);
const hash = createHash('sha256');
for await (const bytes of createReadStream(staging)) hash.update(bytes);
const digest = hash.digest('hex');
await rename(staging, target);
await writeFile(target + '.sha256', digest + '  ' + name + '.zip\n');
const size = (await stat(target)).size;
console.log({ archive: target, commit: revision, bytes: size, sha256: digest });
