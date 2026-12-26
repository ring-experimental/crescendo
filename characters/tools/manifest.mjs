/** dist/manifest.json을 명단(tools/roster.json)과 dist의 실제 파일로 다시 쓴다.  node tools/manifest.mjs [id=done ...] */
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
const roster = JSON.parse(readFileSync('tools/roster.json', 'utf8')), F = 'tools/status.json';
const st = existsSync(F) ? JSON.parse(readFileSync(F, 'utf8')) : {};
for (const a of process.argv.slice(2)) { const [k, v] = a.split('='); st[k] = v; }
writeFileSync(F, JSON.stringify(st, null, 1));
const stat = (n) => { try { const s = JSON.parse(readFileSync(`work/out/${n}.stat.json`, 'utf8')); return `면 ${s.tris}(lod1 ${s.lod1}), ${s.mb}MB`; } catch { return ''; } };
const out = roster.map((r) => { const has = existsSync(`dist/${r.id}.glb`), w = r.weapon && existsSync(`dist/${r.weapon}`) ? r.weapon : null; return { id: r.id, file: has ? `${r.id}.glb` : null, weapon: w, height: r.height, extraClips: r.extraClips ?? [], status: has ? st[r.id] ?? 'wip' : 'wip', notes: [r.notes, has ? stat(r.id) : '아직 없음'].filter(Boolean).join(' · ') }; });
if (existsSync('dist/anims_extra.glb')) out.push({ id: 'anims_extra', file: 'anims_extra.glb', weapon: null, height: null, extraClips: JSON.parse(readFileSync('tools/extra_clips.json', 'utf8')), status: st.anims_extra ?? 'wip', notes: `공용 뼈대의 추가 동작, 30fps, ${(statSync('dist/anims_extra.glb').size / 1048576).toFixed(2)}MB` });
writeFileSync('dist/manifest.json', JSON.stringify(out, null, 1));
console.log(out.map((e) => `${e.id}:${e.file ? e.status : '-'}`).join(' '));
