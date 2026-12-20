import http from 'node:http';
import { createReadStream } from 'node:fs';
import { readFile, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';

const root = await realpath(fileURLToPath(new URL('../', import.meta.url)));
const { version } = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
const identity = createHash('sha256').update(root).digest('hex');
const args = process.argv.slice(2);
const explicitPort = args.indexOf('--port');
const initialPort = explicitPort < 0 ? 18796 : Number(args[explicitPort + 1]);
if (!Number.isInteger(initialPort) || initialPort < 0 || initialPort > 65535) {
  throw new Error('端口应为 0 至 65535 之间的整数。');
}
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
};
function finish(res, status, headers = {}) {
  res.writeHead(status, headers);
  res.end();
}
function inside(file) {
  const relative = path.relative(root, file);
  return relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative);
}
function byteRange(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!m || (!m[1] && !m[2]) || !size) return null;
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(size - 1, Number(m[2])) : size - 1;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start > end || start >= size)
    return null;
  return { start, end };
}
async function respond(req, res) {
  if (!['GET', 'HEAD'].includes(req.method)) return finish(res, 405, { Allow: 'GET, HEAD' });
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
  } catch {
    return finish(res, 400);
  }
  if (pathname === '/__package_identity') {
    res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' });
    return res.end(req.method === 'HEAD' ? '' : identity);
  }
  if (pathname === '/favicon.ico') return finish(res, 204);
  if (pathname === '/') pathname = '/index.html';
  if (pathname.includes('\\') || pathname.includes(':') || pathname.includes('\0')) return finish(res, 400);
  const filename = path.resolve(root, '.' + pathname);
  if (!inside(filename)) return finish(res, 403);
  const type = types[path.extname(filename).toLowerCase()];
  if (!type) return finish(res, 404);
  let file, info;
  try {
    file = await realpath(filename);
    if (!inside(file)) return finish(res, 403);
    info = await stat(file);
  } catch {
    return finish(res, 404);
  }
  if (!info.isFile()) return finish(res, 404);
  const headers = {
    'Content-Type': type,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  };
  let range;
  if (req.headers.range) {
    range = byteRange(req.headers.range, info.size);
    if (!range) return finish(res, 416, { 'Content-Range': 'bytes */' + info.size });
    headers['Content-Range'] = 'bytes ' + range.start + '-' + range.end + '/' + info.size;
  }
  headers['Content-Length'] = range ? range.end - range.start + 1 : info.size;
  res.writeHead(range ? 206 : 200, headers);
  if (req.method === 'HEAD' || !info.size) return res.end();
  const stream = createReadStream(file, range || {});
  stream.on('error', () => res.destroy());
  res.on('close', () => stream.destroy());
  stream.pipe(res);
}
async function start(port) {
  const server = http.createServer((req, res) =>
    respond(req, res).catch(() => {
      if (res.headersSent) res.destroy();
      else finish(res, 500);
    })
  );
  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(port, '127.0.0.1', resolve);
    });
  } catch (err) {
    if (err.code !== 'EADDRINUSE') throw err;
    try {
      const prior = await fetch('http://127.0.0.1:' + port + '/__package_identity', {
        signal: AbortSignal.timeout(600),
      });
      if (prior.ok && (await prior.text()) === identity) return { port, existing: true };
    } catch {}
    return null;
  }
  return { port: server.address().port, existing: false };
}
let service;
for (let offset = 0; offset < 32 && !service; offset++) {
  const port = initialPort + offset;
  if (port > 65535) break;
  service = await start(port);
}
if (!service) throw new Error('暂未找到空闲端口。可使用 --port 0 自动分配。');
const address = 'http://127.0.0.1:' + service.port + '/index.html';
console.log('售前人生 · 星讯未来街 v' + version + '\n' + address + '#town');
console.log('动作预览 ' + new URL('motion-preview.html', address));
if (!args.includes('--no-open')) {
  const [opener, ...flags] =
    process.platform === 'win32'
      ? [process.env.ComSpec || 'cmd.exe', '/d', '/c', 'start', '']
      : [process.platform === 'darwin' ? 'open' : 'xdg-open'];
  const child = spawn(opener, [...flags, address + '#town'], { windowsHide: true, stdio: 'ignore' });
  child.on('error', () => console.log('请在浏览器中打开上方地址。'));
  child.unref();
}
if (service.existing) console.log('已找到这份工程的本地服务。');
else console.log('游戏运行期间请保留此窗口，关闭窗口即可停止本次服务。');
