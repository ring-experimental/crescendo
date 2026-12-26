/** dist/의 파일 가운데 게임(public/models/char)에 아직 없거나 내용이 다른 것을 알려 준다. 읽기만 한다.  node tools/changed.mjs */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
const root = resolve(import.meta.dirname, '..'), to = resolve(root, '../public/models/char'), h = (p) => createHash('md5').update(readFileSync(p)).digest('hex');
const L = readdirSync(`${root}/dist`).filter((f) => /\.(glb|json)$/.test(f)), miss = L.filter((f) => !existsSync(`${to}/${f}`)), diff = L.filter((f) => !miss.includes(f) && h(`${root}/dist/${f}`) !== h(`${to}/${f}`));
console.log('게임에 아직 없는 것:', miss.join(' ') || '없음'); console.log('내용이 바뀐 것:', diff.join(' ') || '없음');
