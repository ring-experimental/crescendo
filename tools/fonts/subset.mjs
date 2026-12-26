/** 게임 글에 나오는 글자만 담은 고운바탕을 만든다. 글을 고쳤으면 다시 돌린다 (npm run build가 알아서 돌린다) */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import subset from 'subset-font';
const root = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..'), set = new Set();
const walk = (d) => { for (const f of readdirSync(d, { withFileTypes: true })) { const p = join(d, f.name); if (f.isDirectory()) walk(p); else if (/\.(ts|css|html|json)$/.test(f.name)) for (const c of readFileSync(p, 'utf8')) set.add(c); } };
walk(join(root, 'src')); for (const c of readFileSync(join(root, 'index.html'), 'utf8')) set.add(c); for (let i = 0x20; i < 0x17f; i++) set.add(String.fromCodePoint(i)); for (const c of '·…—–‘’“”《》〈〉「」『』♩♪♫♬♭♮♯×→←↑↓•°№') set.add(c);
const text = [...set].filter((c) => c >= ' ').sort().join(''), stamp = join(root, 'tools', 'fonts', 'glyphs.txt'), out = (n) => join(root, 'public', 'fonts', n), done = existsSync(stamp) && existsSync(out('gowun-400.woff2')) && existsSync(out('gowun-700.woff2')) && readFileSync(stamp, 'utf8') === text;
if (done) console.log('글꼴은 그대로입니다', text.length, '자');
else { for (const [n, f] of [['gowun-400.woff2', 'GowunBatang-Regular.ttf'], ['gowun-700.woff2', 'GowunBatang-Bold.ttf']]) { const b = await subset(readFileSync(join(root, 'assets-src', 'fonts', f)), text, { targetFormat: 'woff2' }); writeFileSync(out(n), b); console.log(n, (statSync(out(n)).size / 1024).toFixed(0) + 'KB'); } writeFileSync(stamp, text); console.log('글자', text.length); }
