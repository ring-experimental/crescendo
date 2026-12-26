import { mkdirSync, writeFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// 뷰어가 찍은 화면을 work/shots에 저장한다 (POST /__shot?name=...)
const shots = { name: 'shots', configureServer(s) {
  s.middlewares.use('/__shot', (req, res) => {
    const name = new URL(req.url, 'http://x').searchParams.get('name').replace(/[^\w-]/g, '_'), b = [];
    req.on('data', (c) => b.push(c)); req.on('end', () => { mkdirSync('work/shots', { recursive: true }); writeFileSync(`work/shots/${name}.png`, Buffer.from(Buffer.concat(b).toString().split(',')[1], 'base64')); res.end('ok'); });
  });
} };
export default defineConfig({ root: '.', publicDir: false, plugins: [shots], server: { port: 5181, strictPort: true, watch: { ignored: ['**/work/**', '**/art-src/**', '**/dist/**', '**/tools/**'] } }, optimizeDeps: { entries: ['viewer.html'] } });
