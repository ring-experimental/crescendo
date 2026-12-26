/** 덧동작과 전용 동작의 표를 NOTES.md의 <!-- clips --> 자리에 채우고, 공유 메모 폴더의 사본도 고친다.  node tools/notes-clips.mjs [사본 경로] */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const root = resolve(import.meta.dirname, '..'), J = (p) => JSON.parse(readFileSync(`${root}/${p}`, 'utf8')), row = (c) => `| \`${c.name}\` | ${c.dur} | ${Object.entries(c.marks ?? {}).map(([k, v]) => `${k.replace(/_$/, '')} ${v}`).join(', ') || '–'} | ${(c.note ?? '').replaceAll('|', '/')} |`;
const head = '| 동작 | 길이(초) | 때(초) | 쓰임 |\n| --- | --- | --- | --- |\n', a = J('work/out/anims_extra.json'), out = ['### `dist/anims_extra.glb`\n\n' + head + (a.clips ?? a).map(row).join('\n')];
for (const id of ['metronome', 'crow']) if (existsSync(`${root}/work/out/${id}_anim.json`)) out.push(`### \`dist/${id}.glb\` 안의 동작\n\n` + head + J(`work/out/${id}_anim.json`).map(row).join('\n'));
let s = readFileSync(`${root}/NOTES.md`, 'utf8').replace(/<!-- clips -->[\s\S]*<!-- \/clips -->/, () => `<!-- clips -->\n\n${out.join('\n\n')}\n\n<!-- /clips -->`); writeFileSync(`${root}/NOTES.md`, s);
if (process.argv[2]) writeFileSync(process.argv[2], s); console.log('NOTES.md', s.length, '자');
