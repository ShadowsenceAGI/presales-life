// Use an ephemeral loopback port so this smoke test leaves running games alone.
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const root = new URL('../', import.meta.url);
const server = fileURLToPath(new URL('tools/serve.mjs', root));
const command = ['--no-open', '--port'];
const child = spawn(process.execPath, [server, ...command, '0'], { stdio: ['ignore', 'pipe', 'inherit'] });
const stopped = once(child, 'exit');
const lines = createInterface({ input: child.stdout });
const timer = setTimeout(() => child.kill(), 20000);
let checked = 0;
try {
  let address;
  for await (const line of lines) {
    if (/^http:\/\/127\.0\.0\.1:\d+\/index\.html#town$/.test(line)) {
      address = new URL(line);
      break;
    }
  }
  assert(address, 'Server closed before printing a local address.');
  const request = async (path, status, opts = {}) => {
    const response = await fetch(new URL(path, address), { ...opts, signal: AbortSignal.timeout(5000) });
    assert.equal(response.status, status, path);
    checked++;
    return response;
  };
  const home = await request('/', 200);
  assert.match(home.headers.get('Content-Type'), /^text\/html/);
  assert.equal(await home.text(), await readFile(new URL('index.html', root), 'utf8'));
  for (const [path, mime] of [
    ['index.html?look=classic#town', 'text/html'],
    ['life.html#home', 'text/html'],
    ['motion-preview.html?mode=duo', 'text/html'],
    ['character-lab.html', 'text/html'],
    ['步态校准.html', 'text/html'],
    ['source/star-rig.js?v=test', 'text/javascript'],
    ['source/play-shell.css', 'text/css'],
    ['assets/v17/chars/manifest.json', 'application/json'],
    ['assets/v17/chars/xingche-classic.png', 'image/png'],
    ['assets/v17/portraits/game/xingche-classic.png', 'image/png'],
    ['assets/v17/promenade.jpg', 'image/jpeg'],
    ['docs/images/v110-motion.webp', 'image/webp'],
  ]) {
    const response = await request(path, 200, { method: 'HEAD' });
    assert.equal(response.headers.get('Content-Type').split(';')[0], mime);
    assert.ok(Number(response.headers.get('Content-Length')) > 0);
    assert.equal(await response.text(), '');
  }
  const file = 'docs/images/v110-motion.webp';
  const bytes = await readFile(new URL(file, root));
  for (const [range, start, end] of [
    ['0-15', 0, 15],
    ['-13', bytes.length - 13, bytes.length - 1],
    [bytes.length - 5 + '-', bytes.length - 5, bytes.length - 1],
  ]) {
    const r = await request(file, 206, { headers: { Range: 'bytes=' + range } });
    assert.equal(r.headers.get('Content-Range'), 'bytes ' + start + '-' + end + '/' + bytes.length);
    assert.deepEqual(Buffer.from(await r.arrayBuffer()), bytes.subarray(start, end + 1));
  }
  await request(file, 416, { headers: { Range: 'bytes=' + bytes.length + '-' } });
  await request('missing.png', 404);
  await request('index.html', 405, { method: 'POST' });
  const again = await promisify(execFile)(process.execPath, [server, ...command, address.port], { timeout: 4000 });
  assert(again.stdout.includes(address.href));
  assert(again.stdout.includes('已找到'));
  console.log('Local startup, duplicate launch and HTTP checks passed', { checked });
} finally {
  clearTimeout(timer);
  lines.close();
  child.kill();
  await stopped;
}
