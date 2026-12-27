/**
 * docs/scenario/script.md(원본)를 읽어 게임이 쓰는 src/game/script.ts를 만든다. 글은 script.md에서 고친다.
 *   node tools/story/build.mjs            만들기 (npm run build가 알아서 돌린다)
 *   node tools/story/build.mjs --check    게임에서 쓰지 않는 줄이 있는지도 본다
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../', import.meta.url)), md = readFileSync(join(root, 'docs/scenario/script.md'), 'utf8'), L = new Map(), bad = [];
const WHO = ['자막', '해설', '안내', '로자', '안톤', '페터', '미나', '오토', '리즐', '카를', '그레타', '한스', '엘자', '산왕', '오딜', '발키리', '대침묵', '브루노', '클라라', '프리츠', '마르타'], KEYS = ['jump', 'roll', 'attack', 'guard', 'shoot', 'tutti', 'use', 'map', 'book', 'move', 'look', 'sprint', 'heavy', 'lock'];
for (const row of md.split(/\r?\n/)) {
  if (!row.startsWith('|')) continue; const c = row.split('|').slice(1, -1).map((s) => s.trim()), id = c[0].replace(/`/g, ''); if (!/^(ch\d_\w+_\d\d|ch2_valk_elsa_frz|race_\w+_\d\d|tower_\w+_\d\d|dacapo_\d\d|camp_clear_\d\d|page_\d\d|(?:q|boat|fer|atta)_\w+_\d\d|box_\w+|codex_\w+)$/.test(id)) continue;
  if (/^\d \/ /.test(c[1])) continue; /* 장면 목록 */ if (L.has(id)) bad.push(`같은 줄ID가 둘: ${id}`); const page = id.startsWith('page_'), who = (page ? c[2] : c[1]).replace(/\*\*/g, ''), text = page ? c[3] : c[2]; if (!who || !text) bad.push(`빈칸: ${id}`); if (!/^(page|box|codex)_/.test(id) && !WHO.includes(who)) bad.push(`모르는 화자 ${who}: ${id}`);
  for (const [, k] of text.matchAll(/\{(\w+)\}/g)) if (!KEYS.includes(k)) bad.push(`모르는 단추 {${k}}: ${id}`); L.set(id, [who, text]);
}
if (L.size < 300) bad.push(`줄이 ${L.size}개뿐입니다. 표의 모양이 바뀌었는지 보세요`); if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
const q = (s) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`, out = join(root, 'src/game/script.ts'), src = `// tools/story/build.mjs가 docs/scenario/script.md로 만든 파일. 여기를 고치지 말고 script.md를 고친다\n/** 줄ID: [화자나 제목, 글] */\nexport const SCRIPT = {\n${[...L].map(([k, [w, t]]) => `  ${k}: [${q(w)}, ${q(t)}],`).join('\n')}\n} as const;\n`;
if (existsSync(out) && readFileSync(out, 'utf8') === src) console.log('대본은 그대로입니다', L.size, '줄'); else { writeFileSync(out, src); console.log('대본', L.size, '줄'); }
if (process.argv.includes('--check')) {
  let code = ''; const walk = (d) => { for (const f of readdirSync(d, { withFileTypes: true })) { const p = join(d, f.name); if (f.isDirectory()) walk(p); else if (/\.ts$/.test(f.name) && p !== out) code += readFileSync(p, 'utf8') + '\n'; } }; walk(join(root, 'src'));
  const used = new Set(); for (const id of L.keys()) if (new RegExp(`['"\`]${id}['"\`]`).test(code)) used.add(id);
  // seq('머리', 1, 5)처럼 묶어 쓴 것과, 이름을 붙여 만드는 것(`tower_${id}`)
  for (const [, h, a, b] of code.matchAll(/\b(?:seq|say|ids)\('(\w+_)', (\d+), (\d+)\)/g)) for (let i = +a; i <= +b; i++) { const id = h + String(i).padStart(2, '0'); if (L.has(id)) used.add(id); else { console.error('대본에 없는 줄을 씁니다:', id); process.exitCode = 1; } }
  // 외침 표의 L(A, 1, 3)과, 사람마다의 뒷이야기 after('mina')
  const head = Object.fromEntries([...code.matchAll(/\b([A-D]\d?) = '(ch\d_\w+_)'/g)].map((m) => [m[1], m[2]])), two = (n) => String(n).padStart(2, '0'); for (const [, k, n] of code.matchAll(/\bL\(([A-D]\d?|'\w+'), ([\d, ]+)\)/g)) for (const i of n.split(',')) { const id = (head[k] ?? k.replace(/'/g, '')) + two(i.trim()); if (L.has(id)) used.add(id); else { console.error('대본에 없는 줄을 씁니다:', id); process.exitCode = 1; } }
  for (const [, p] of code.matchAll(/\bafter\('(\w+)'/g)) for (let i = 1; i <= 3; i++) used.add(`ch5_${p}_${two(i)}`);
  for (const [, h] of code.matchAll(/`(tower_|page_|codex_|race_|dacapo_|camp_clear_|q_|boat_|fer_|atta_)\$\{/g)) for (const id of L.keys()) if (id.startsWith(h)) used.add(id); if (/SCRIPT\[id as BoxLine\]/.test(code)) for (const id of L.keys()) if (id.startsWith('box_')) used.add(id);
  const same = new Set([...used].map((id) => L.get(id).join('|'))), left = [...L.keys()].filter((id) => !used.has(id) && !same.has(L.get(id).join('|'))), twin = [...L.keys()].filter((id) => !used.has(id) && same.has(L.get(id).join('|')));
  console.log(`게임에서 쓰는 줄 ${used.size} / ${L.size}${twin.length ? ` · 똑같은 글이 다른 줄로 나오는 것 ${twin.length}: ${twin.join(', ')}` : ''}`); if (left.length) { console.error(`쓰지 않는 줄 ${left.length}:\n${left.map((id) => `  ${id} ${L.get(id).join(' | ')}`).join('\n')}`); process.exitCode = 1; }
}
