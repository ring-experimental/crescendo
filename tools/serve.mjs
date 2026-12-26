/** 빌드한 게임을 여는 작은 서버. node tools/serve.mjs [폴더] [--open | --no-open] [--port=5190] [--base=/경로/] [--strict]
 *  --strict 는 외부 접근을 막아 둔 웹페이지(CSP)를 흉내 낸다. 그런 곳에 올리기 전에 이것으로 켜 본다 */
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const arg = process.argv.slice(2), opt = (k, d) => arg.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d, root = resolve(arg.find((a) => !a.startsWith('--')) ?? join(fileURLToPath(new URL('.', import.meta.url)), '..', 'dist')), base = opt('base', '/');
const CSP = arg.includes('--strict') ? { 'content-security-policy': "default-src 'none'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; media-src 'self' data: blob:; worker-src 'self' blob:" } : {};
if (!existsSync(join(root, 'index.html'))) { console.error('게임 파일이 없습니다. 먼저 npm run build 를 실행하세요:', root); process.exit(1); }
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.opus': 'audio/ogg', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wasm': 'application/wasm' };
const s = createServer((q, r) => { let u = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (!u.startsWith(base)) { r.writeHead(u === '/' ? 302 : 404, { location: base }); r.end(); return; } u = u.slice(base.length) || 'index.html'; const f = normalize(join(root, u)); if (!f.startsWith(root) || !existsSync(f) || !statSync(f).isFile()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TYPE[extname(f)] ?? 'application/octet-stream', 'content-length': statSync(f).size, 'cache-control': 'no-cache', ...CSP }); createReadStream(f).pipe(r); });
let port = +opt('port', 5190); s.on('error', (e) => { if (e.code === 'EADDRINUSE' && port < 5210) s.listen(++port, '127.0.0.1'); else throw e; });
s.on('listening', () => { const url = `http://localhost:${port}${base}`; console.log(`\n  CRESCENDO 가 열렸습니다: ${url}\n  이 창을 닫으면 게임 서버도 꺼집니다.\n`); if (arg.includes('--open') && !arg.includes('--no-open')) spawn('cmd', ['/c', 'start', '', url], { stdio: 'ignore' }); });
s.listen(port, '127.0.0.1');
