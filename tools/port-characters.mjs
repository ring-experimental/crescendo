/** 캐릭터 세션의 결과물(characters/dist)을 게임이 읽는 곳(public/models/char)으로 옮긴다 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync, readFileSync } from 'node:fs';
const A = 'characters/dist', B = 'public/models/char'; mkdirSync(B, { recursive: true });
let n = 0, z = 0; for (const f of readdirSync(A)) if (/\.(glb|bin)$/.test(f)) { copyFileSync(`${A}/${f}`, `${B}/${f}`); n++; z += statSync(`${B}/${f}`).size; }
if (existsSync(`${A}/manifest.json`)) {
  const L = JSON.parse(readFileSync(`${A}/manifest.json`, 'utf8')).filter((e) => e.id !== 'anims_extra').map(({ id, file, weapon, height, extraClips, status }) => ({ id, file, weapon, height, extraClips, status }));
  if (existsSync(`${A}/anims_extra.glb`)) L.push({ id: 'anims_extra', file: 'anims_extra.glb', weapon: null, height: 0, extraClips: [], status: 'done' });
  writeFileSync(`${B}/manifest.json`, JSON.stringify(L));
}
console.log('옮긴 파일', n, (z / 1e6).toFixed(1) + 'MB');
