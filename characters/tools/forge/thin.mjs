/**
 * 법선의 결을 지키며 면을 줄인다 (머리카락의 겉면): 결을 따라서는 길쭉하고 결을 가로질러서는 촘촘한 삼각형이 남는다.
 *   node tools/forge/thin.mjs <파일> <면 수> [법선의 무게 0.35]
 * 파일: 정점 수·면 수(u4 둘), 자리(f4 ×3), 법선(f4 ×3), 번호(u4 ×3). 줄인 번호를 <파일>.out에 쓴다 (정점은 그대로).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier } from 'meshoptimizer';

await MeshoptSimplifier.ready;
const [file, goal, w = '0.35'] = process.argv.slice(2), b = readFileSync(file), a = b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
const [n, f] = new Uint32Array(a, 0, 2), pos = new Float32Array(a, 8, n * 3), nrm = new Float32Array(a, 8 + n * 12, n * 3), idx = new Uint32Array(a, 8 + n * 24, f * 3);
const [r, e] = MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, nrm, 3, [+w, +w, +w], null, goal * 3, 0.5, []);
writeFileSync(file + '.out', Buffer.from(r.buffer, r.byteOffset, r.byteLength));
console.log(`${f} → ${r.length / 3}, 오차 ${e.toFixed(4)}`);
