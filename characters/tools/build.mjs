/**
 * 인물을 다시 구워 dist/에 넣고, 규격을 검사하고, manifest.json의 수치를 고친다.
 *   node tools/build.mjs hero npc_bell      고른 것만 (npm run build -- hero)
 *   명단에 from이 있는 인물(마을 여인 넷)은 그 바탕 GLB에서 얼굴만 바꿔 내므로, 바탕을 구우면 함께 나온다.
 *   node tools/build.mjs                    명단 전부 (세 개씩 나란히, 10분 안팎)
 * 필요한 것: Blender 5.2, work/src/mpfb(인체 자료), work/pylib(SciPy·OpenCV). 기록은 work/log_x_<id>.txt에 남는다.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
process.chdir(resolve(import.meta.dirname, '..'));
const BASH = ['C:/Program Files/Git/bin/bash.exe', 'C:/Program Files/Git/usr/bin/bash.exe'].find(existsSync) ?? 'bash';
const roster = JSON.parse(readFileSync('tools/roster.json', 'utf8')), all = [...roster.flatMap((r) => [r.id, ...(r.weapon ? [r.weapon.replace('.glb', '')] : [])]), 'anims_extra'];
const kin = (i) => roster.filter((r) => r.from === i).map((r) => r.id), from = (i) => roster.find((r) => r.id === i)?.from;
const want = process.argv.slice(2), ids = want.length ? [...new Set(want.flatMap((i) => [i, ...kin(i)]))] : all, odd = ids.filter((i) => !all.includes(i));
if (odd.length) { console.error('명단에 없습니다:', odd.join(' '), '\n쓸 수 있는 것:', all.join(' ')); process.exit(1); }
const run = (cmd, args, log) => new Promise((done) => { const p = spawn(cmd, args); let s = ''; p.stdout.on('data', (d) => (s += d)); p.stderr.on('data', (d) => (s += d)); p.on('error', (e) => { s += e.message; done(1); }); p.on('close', (c) => { writeFileSync(log, s); done(c); }); });
const one = async (id) => {
  const t = Date.now(), log = `work/log_x_${id}.txt`; let c;
  if (id === 'anims_extra') { c = await run(BASH, ['tools/py.sh', 'tools/forge/clips.py'], log); c ||= await run('node', ['tools/pack-anims.mjs'], log); }
  else c = await run(BASH, ['tools/bl.sh', ...(from(id) ? ['tools/forge/townswomen.py', id] : [`tools/forge/${id}.py`, 'export'])], log);
  console.log(c ? '✗' : '✓', id, ((Date.now() - t) / 1000).toFixed(0) + '초', c ? `실패. ${log}를 보세요` : ''); return c ? id : null;
};
const fail = [], work = (queue) => Promise.all(Array.from({ length: 3 }, async () => { while (queue.length) { const r = await one(queue.shift()); if (r) fail.push(r); } })); await work(ids.filter((i) => !from(i))); await work(ids.filter((i) => from(i) && !fail.includes(from(i))));
const glb = ids.filter((i) => i !== 'anims_extra' && !fail.includes(i)); if (glb.length) { const r = spawnSync('node', ['tools/check.mjs', ...glb], { encoding: 'utf8' }); console.log(r.stdout.trim(), r.stderr.trim()); if (r.status) fail.push('check'); }
console.log(spawnSync('node', ['tools/manifest.mjs'], { encoding: 'utf8' }).stdout.trim()); process.exit(fail.length ? 1 : 0);
