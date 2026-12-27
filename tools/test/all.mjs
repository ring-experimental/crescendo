/**
 * 자동 플레이 시험을 한꺼번에 돌린다 (npm test). npm test -- voices story 처럼 이름을 주면 그것만. 개발 서버와 시험용 크롬이 꺼져 있으면 켰다가 끝나면 끈다.
 */
import { spawn } from 'node:child_process';
const GAME = process.env.GAME ?? 'http://localhost:5180', PORT = process.env.CDP_PORT ?? 9377, mine = [], up = (u) => fetch(u).then(() => true, () => false), zz = (ms) => new Promise((r) => setTimeout(r, ms));
const need = async (u, args) => { if (await up(u)) return; mine.push(spawn(process.execPath, args, { stdio: 'ignore' })); for (let i = 0; i < 100 && !await up(u); i++) await zz(200); };
await need(GAME, ['node_modules/vite/bin/vite.js']); await need(`http://127.0.0.1:${PORT}/json/version`, ['tools/test/chrome.mjs', 'start']);
const JOBS = [['roofs', '6'], ['roads', ''], ['climb', ''], ...['0', '1', '2'].map((k) => ['cling', '24', '60', k]), ['open', '12'], ['pads'], ['story', 'a'], ['story', 'b'], ['story', 'end'], ...['troll', 'odile', 'valkyrie', 'silence'].map((b) => ['voices', 'barks', b]), ['voices', 'world'], ['voices', 'ending'], ['race', 'roofs'], ['race', 'arches'], ['race', 'stars'], ...['bruno', 'clara', 'fritz', 'marta', 'liesl'].map((k) => ['quests', 'mates', k]), ['quests', 'seats'], ['quests', 'errand'], ['quests', 'lamps'], ['quests', 'ferry'], ...['0', '1', '2'].map((k) => ['quests', 'sky', k]), ['quests', 'fermata']].filter(([f]) => process.argv.length < 3 || process.argv.includes(f)); let bad = 0;
const one = ([f, ...a], tab) => new Promise((r) => { const c = spawn(process.execPath, ['tools/test/chrome.mjs', 'run', `tools/test/${f}.mjs`, ...a], { env: { ...process.env, TAB: String(tab) } }); let o = ''; c.stdout.on('data', (d) => (o += d)); c.stderr.on('data', (d) => (o += d)); const k = setTimeout(() => c.kill(), 170000); c.on('close', () => { clearTimeout(k); const L = o.split('\n').filter((l) => /^(PASS|FAIL|실패|막힘)/.test(l)).map((l) => l.slice(0, 260)), no = !L.some((l) => l.startsWith('PASS')) || L.some((l) => !l.startsWith('PASS')); if (no) bad++; console.log(`── ${f} ${a.join(' ')}\n${(no ? o : L.join('\n')) || '결과 없음'}`); r(); }); });
// 창 세 개까지만 나란히 (더 열면 그림이 느려져 박자 시험이 흔들린다)
await Promise.all([1, 2, 3].map(async (tab) => { for (let j; (j = JOBS.shift());) await one(j, tab); }));
for (const c of mine) c.kill(); console.log(bad ? `실패 ${bad}` : '모두 통과'); process.exit(bad ? 1 : 0);
