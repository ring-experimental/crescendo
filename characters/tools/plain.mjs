/**
 * 다른 3D 프로그램에서 열어 볼 GLB: 줄이지 않은 면, 압축 없음, PNG 그림. 게임은 쓰지 않는다 (게임용은 tools/pack.mjs).
 *   node tools/plain.mjs <이름> [나올 파일]
 * work/out/<이름>.json·.bin·_map.png(pack.mjs가 읽는 것과 같다) → work/<이름>/<이름>_plain.glb
 */
import { mkdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { Document, NodeIO } from '@gltf-transform/core';

const root = resolve(import.meta.dirname, '..'), [name, out = `${root}/work/${name}/${name}_plain.glb`] = process.argv.slice(2), dir = `${root}/work/out`;
const H = JSON.parse(readFileSync(`${dir}/${name}.json`, 'utf8')), bin = readFileSync(`${dir}/${name}.bin`), TY = { f4: Float32Array, u2: Uint16Array, u4: Uint32Array };
const arr = ([off, n, , t]) => new TY[t](bin.buffer.slice(bin.byteOffset + off, bin.byteOffset + off + n * TY[t].BYTES_PER_ELEMENT));
const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene(name), acc = (type, a) => doc.createAccessor().setType(type).setArray(a).setBuffer(buf);
doc.getRoot().getAsset().generator = 'crescendo characters/tools/plain.mjs';
const map = doc.createTexture(name).setImage(new Uint8Array(readFileSync(`${dir}/${name}_map.png`))).setMimeType('image/png');
const mat = doc.createMaterial(name).setBaseColorTexture(map).setRoughnessFactor(0.95).setMetallicFactor(0);

// 뼈대: 역행렬은 쉬는 자세의 세계 행렬에서 얻는다
const node = new Map(), skin = doc.createSkin(name), ibm = [];
for (const b of H.bones) { const n = doc.createNode(b.name).setTranslation(b.t).setRotation(b.q); node.set(b.name, n); if (b.parent) node.get(b.parent).addChild(n); else { scene.addChild(n); skin.setSkeleton(n); } skin.addJoint(n); }
const inv = (m) => { const r = [m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0, 0, 0, 0, 1]; for (let i = 0; i < 3; i++) r[12 + i] = -(r[i] * m[12] + r[4 + i] * m[13] + r[8 + i] * m[14]); return r; };
for (const n of skin.listJoints()) ibm.push(...inv(n.getWorldMatrix()));
skin.setInverseBindMatrices(acc('MAT4', new Float32Array(ibm)));

let tris = 0;
for (const e of H.meshes) {
  const m = Object.fromEntries(Object.entries(e.at).map(([k, v]) => [k, arr(v)])), n = m.pos.length / 3, w = Float32Array.from(m.w), j = Uint16Array.from(m.j);
  for (let i = 0; i < n; i++) { const s = w[i * 4] + w[i * 4 + 1] + w[i * 4 + 2] + w[i * 4 + 3]; for (let k = 0; k < 4; k++) { w[i * 4 + k] /= s; if (!w[i * 4 + k]) j[i * 4 + k] = 0; } const l = Math.hypot(m.nrm[i * 3], m.nrm[i * 3 + 1], m.nrm[i * 3 + 2]) || 1; for (let k = 0; k < 3; k++) m.nrm[i * 3 + k] /= l; }
  const p = doc.createPrimitive().setMaterial(mat).setIndices(acc('SCALAR', Uint32Array.from(m.idx))).setAttribute('POSITION', acc('VEC3', m.pos)).setAttribute('NORMAL', acc('VEC3', m.nrm)).setAttribute('TEXCOORD_0', acc('VEC2', m.uv)).setAttribute('JOINTS_0', acc('VEC4', j)).setAttribute('WEIGHTS_0', acc('VEC4', w));
  const names = Object.keys(m).filter((k) => k.startsWith('m_')); for (const k of names) p.addTarget(doc.createPrimitiveTarget(k.slice(2)).setAttribute('POSITION', acc('VEC3', m[k])));
  const me = doc.createMesh(e.name).addPrimitive(p); if (names.length) me.setExtras({ targetNames: names.map((k) => k.slice(2)) }).setWeights(names.map(() => 0));
  scene.addChild(doc.createNode(e.name).setMesh(me).setSkin(skin)); tris += m.idx.length / 3;
}
mkdirSync(dirname(out), { recursive: true }); await new NodeIO().write(out, doc);
console.log(`${out} ${(statSync(out).size / 1048576).toFixed(1)}MB, 면 ${tris}, 뼈 ${H.bones.length}`);
