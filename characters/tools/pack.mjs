/**
 * Blender 쪽(tools/forge/rig.py의 write)이 쓴 중간 파일을 게임이 읽는 GLB로 묶는다.
 *   node tools/pack.mjs <이름> [--tris 45000] [--lod 0.25] [--q 88] [--status done]
 * work/out/<이름>.json·.bin·_map.png(·_glow.png) → dist/<이름>.glb, 그리고 dist/manifest.json의 그 줄을 고친다.
 *  - 자리는 m 그대로(배율 없음), 법선 8비트, uv 16비트, 무게 8비트. meshopt와 WebP로 압축한다.
 *  - 면은 정한 수까지 겉모습을 재며 줄이고, 이름이 _lod1로 끝나는 성긴 메시를 함께 둔다 (정점은 나눠 쓴다).
 *  - 재질: main → <이름>, ds → ds_<이름>(양면), glow_*·tint_*는 이름 그대로.
 */
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization } from '@gltf-transform/extensions';
import { resample } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

const root = resolve(import.meta.dirname, '..');
const [name, ...rest] = process.argv.slice(2);
const dir = `${root}/work/out`, OUT = `${root}/dist`;
mkdirSync(OUT, { recursive: true });
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready, MeshoptDecoder.ready]);
const H = JSON.parse(readFileSync(`${dir}/${name}.json`, 'utf8')), I = H.info;
const opt = (k, d) => (rest.includes('--' + k) ? rest[rest.indexOf('--' + k) + 1] : d);
const FACE = I.face ?? 0.8, TRIS = Number(opt('tris', I.tris)), LOD = Number(opt('lod', I.lod)), Q = Number(opt('q', I.quality ?? 88));
const bin = readFileSync(`${dir}/${name}.bin`);
const TY = { f4: Float32Array, u2: Uint16Array, u4: Uint32Array };
const arr = ([off, n, , t]) => new TY[t](bin.buffer.slice(bin.byteOffset + off, bin.byteOffset + off + n * TY[t].BYTES_PER_ELEMENT));
const morphs = (m) => Object.keys(m).filter((k) => k.startsWith('m_'));

/** 법선과 uv까지 재면서 줄인다 */
function simplify(m, idx, target, err, flags = []) {
  if (idx.length / 3 <= target) return idx;
  const n = m.pos.length / 3, A = new Float32Array(n * 5);
  for (let i = 0; i < n; i++) A.set([m.nrm[i * 3], m.nrm[i * 3 + 1], m.nrm[i * 3 + 2], m.uv[i * 2] * 6, m.uv[i * 2 + 1] * 6], i * 5);
  const [r, e] = MeshoptSimplifier.simplifyWithAttributes(idx, m.pos, 3, A, 5, [0.25, 0.25, 0.25, 0.5, 0.5], null, Math.round(target) * 3, err, flags);
  console.log(`  면 ${idx.length / 3} → ${r.length / 3} (목표 ${Math.round(target)}, 오차 ${(e * MeshoptSimplifier.getScale(m.pos, 3) * 1000).toFixed(1)}mm)`);
  return r;
}
/** 캐시에 맞게 차례를 바꾸고 안 쓰는 정점을 버린다. 나눠 쓰는 성긴 면의 번호도 함께 고친다 */
function compact(m, idx, lod) {
  const [remap, unique] = MeshoptEncoder.reorderMesh(idx, true, true);
  const pick = (a, c) => { const r = new a.constructor(unique * c); for (let i = 0; i < remap.length; i++) if (remap[i] !== 0xffffffff) for (let k = 0; k < c; k++) r[remap[i] * c + k] = a[i * c + k]; return r; };
  const o = { idx, lod: lod?.map((i) => remap[i]) };
  for (const [k, c] of [['pos', 3], ['nrm', 3], ['uv', 2], ['j', 4], ['w', 4], ...morphs(m).map((k) => [k, 3])]) if (m[k]) o[k] = pick(m[k], c);
  if (o.lod) { // 성긴 면은 차례만 바꾸고 번호는 그대로
    const [to] = MeshoptEncoder.reorderMesh(o.lod, true, true), back = new Uint32Array(to.length);
    to.forEach((x, i) => x !== 0xffffffff && (back[x] = i));
    o.lod.forEach((x, i) => (o.lod[i] = back[x]));
  }
  return o;
}

const doc = new Document();
doc.getRoot().getAsset().generator = 'crescendo characters/tools/pack.mjs';
doc.createExtension(KHRMeshQuantization).setRequired(true);
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
doc.createExtension(EXTTextureWebP).setRequired(true);
const buf = doc.createBuffer();
const scene = doc.createScene(name).setExtras({ id: I.id, height: I.height, ...(H.springs.length ? { springs: H.springs } : {}), ...(I.extras ?? {}) });

const tex = async (file, size, q) => {
  const p = `${dir}/${name}_${file}.png`;
  if (!existsSync(p)) return null;
  let s = sharp(p); const { width } = await s.metadata();
  if (size < width) s = s.resize(size, size, { kernel: 'lanczos3', fit: 'fill' });
  const b = await s.webp({ quality: q, smartSubsample: true, effort: 6 }).toBuffer();
  console.log(`  그림 ${file} ${Math.min(size, width)} ${(b.length / 1024).toFixed(0)}KB`);
  return doc.createTexture(file).setImage(new Uint8Array(b)).setMimeType('image/webp');
};
const map = await tex('map', I.tex, Q);
const mats = new Map();
const rgb = (h) => [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const material = (k) => {
  if (mats.has(k)) return mats.get(k);
  const o = H.mats[k] ?? {}, m = doc.createMaterial(k === 'main' ? name : k === 'ds' ? `ds_${name}` : k).setRoughnessFactor(o.rough ?? 0.95).setMetallicFactor(o.metal ?? 0);
  if (map) m.setBaseColorTexture(map);
  if (o.color) m.setBaseColorFactor([...rgb(o.color), 1]);
  if (k === 'ds' || k.startsWith('ds_') || o.ds) m.setDoubleSided(true);
  if (o.emissive) { m.setEmissiveFactor(rgb(o.emissive).map((x) => Math.min(1, x))); if (o.etex !== false && map) m.setEmissiveTexture(map); }
  mats.set(k, m);
  return m;
};

const i8 = (a) => { const r = new Int8Array((a.length / 3) * 3); for (let i = 0; i < a.length; i++) r[i] = Math.round(Math.max(-1, Math.min(1, a[i])) * 127); return r; };
const acc = (type, a, norm = false) => doc.createAccessor().setType(type).setArray(a).setNormalized(norm).setBuffer(buf);
// 자리: 0.05mm 단위로 다듬어 압축이 잘 되게 한다
const snap = (a, s = 20000) => Float32Array.from(a, (x) => Math.round(x * s) / s);

// 뼈대
const skin = H.bones.length ? doc.createSkin(name) : null;
if (skin) {
  const at = new Map(), ibm = [];
  const M = (t, q) => { const [x, y, z, w] = q; return [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0, 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0, 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0, ...t, 1]; };
  const mul = (a, b) => Array.from({ length: 16 }, (_, i) => [0, 1, 2, 3].reduce((s, k) => s + a[k * 4 + (i % 4)] * b[(i >> 2) * 4 + k], 0));
  const inv = (m) => { const r = [m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0, 0, 0, 0, 1]; for (let i = 0; i < 3; i++) r[12 + i] = -(r[i] * m[12] + r[4 + i] * m[13] + r[8 + i] * m[14]); return r; };
  for (const b of H.bones) {
    const n = doc.createNode(b.name).setTranslation(b.t).setRotation(b.q);
    if (b.extras) n.setExtras(b.extras);
    const w = b.parent ? mul(at.get(b.parent).w, M(b.t, b.q)) : M(b.t, b.q);
    at.set(b.name, { n, w });
    if (b.parent) at.get(b.parent).n.addChild(n); else { scene.addChild(n); skin.setSkeleton(n); }
    skin.addJoint(n); ibm.push(...inv(w));
  }
  skin.setInverseBindMatrices(acc('MAT4', new Float32Array(ibm)));
}

const src = H.meshes.map((e) => ({ name: e.name, mat: e.mat, m: Object.fromEntries(Object.entries(e.at).map(([k, v]) => [k, arr(v)])) }));
const total = src.reduce((s, e) => s + e.m.idx.length / 3, 0), fixed = src.filter((e) => morphs(e.m).length).reduce((s, e) => s + e.m.idx.length / 3, 0);
let n0 = 0, n1 = 0, nv = 0;
for (const e of src) {
  const m = e.m, face = morphs(m).length > 0, t = m.idx.length / 3;
  console.log(`${e.name}/${e.mat} 면 ${t}`);
  // 표정이 있는 얼굴도 줄이되 덜 줄인다
  const share = total <= TRIS ? t : face ? t * FACE : (TRIS - fixed * FACE) * (t / (total - fixed));
  const near = simplify(m, m.idx, share, 0.004);
  let far = null;
  if (LOD > 0) {
    // 단추·술처럼 작은 것은 멀리서 버린다
    const keep = []; for (let i = 0; i < near.length; i += 3) if (Math.max(m.lod[near[i]], m.lod[near[i + 1]], m.lod[near[i + 2]]) > 0.35) keep.push(near[i], near[i + 1], near[i + 2]);
    const goal = near.length / 3 * LOD;
    far = simplify(m, Uint32Array.from(keep), goal, 0.05, ['Prune']);
    if (far.length / 3 > goal * 1.25) far = simplify(m, far, goal, 0.08, ['Prune', 'Permissive']);
  }
  const c = compact(m, Uint32Array.from(near), far && Uint32Array.from(far)), nn = c.pos.length / 3;
  const ix = (a) => acc('SCALAR', nn > 65535 ? a : Uint16Array.from(a));
  const p = doc.createPrimitive().setMaterial(material(e.mat)).setIndices(ix(c.idx))
    .setAttribute('POSITION', acc('VEC3', snap(c.pos))).setAttribute('NORMAL', acc('VEC3', i8(c.nrm), true))
    .setAttribute('TEXCOORD_0', acc('VEC2', Uint16Array.from(c.uv, (x) => Math.round(Math.max(0, Math.min(1, x)) * 65535)), true));
  if (c.j) {
    const w = new Uint8Array(c.w.length); // 합이 꼭 255가 되게
    for (let i = 0; i < c.w.length; i += 4) { let sum = 0, big = i; for (let k = 0; k < 4; k++) { w[i + k] = Math.round(c.w[i + k] * 255); sum += w[i + k]; if (c.w[i + k] > c.w[big]) big = i + k; } w[big] += 255 - sum; }
    const j = Uint8Array.from(c.j); for (let i = 0; i < j.length; i++) if (!w[i]) j[i] = 0;
    p.setAttribute('JOINTS_0', acc('VEC4', j)).setAttribute('WEIGHTS_0', acc('VEC4', w, true));
  }
  const names = morphs(c), label = e.mat === 'main' ? e.name : `${e.name}_${e.mat}`;
  for (const k of names) p.addTarget(doc.createPrimitiveTarget(k.slice(2)).setAttribute('POSITION', acc('VEC3', snap(c[k].map((x) => (Math.abs(x) < 5e-5 ? 0 : x))))));
  const add = (nm, prim) => { const me = doc.createMesh(nm).addPrimitive(prim); if (names.length) me.setExtras({ targetNames: names.map((k) => k.slice(2)) }).setWeights(names.map(() => 0)); const nd = doc.createNode(nm).setMesh(me); if (c.j) nd.setSkin(skin); scene.addChild(nd); };
  add(label, p); n0 += c.idx.length / 3; nv += nn;
  if (c.lod?.length) {
    const q = doc.createPrimitive().setMaterial(material(e.mat)).setIndices(ix(c.lod));
    for (const s of p.listSemantics()) q.setAttribute(s, p.getAttribute(s));
    for (const t of p.listTargets()) q.addTarget(t);
    add(label + '_lod1', q); n1 += c.lod.length / 3;
  }
}
// 전용 동작 (tools/forge/ownrig.py가 구운 것)
let clips = [];
if (existsSync(`${dir}/${name}_anim.json`)) {
  clips = JSON.parse(readFileSync(`${dir}/${name}_anim.json`, 'utf8')); const ab = readFileSync(`${dir}/${name}_anim.bin`), node = new Map(skin.listJoints().map((n) => [n.getName(), n]));
  for (const c of clips) {
    const an = doc.createAnimation(c.name).setExtras({ loop: c.loop, ...(Object.keys(c.marks).length ? { marks: Object.fromEntries(Object.entries(c.marks).map(([k, v]) => [k.replace(/_$/, ''), v])) } : {}) }), time = acc('SCALAR', Float32Array.from({ length: c.n }, (_, i) => (i / (c.n - 1)) * c.dur));
    for (const [b, path, off, k] of c.tracks) { const v = new Float32Array(ab.buffer.slice(ab.byteOffset + off, ab.byteOffset + off + c.n * k * 4)), s = doc.createAnimationSampler().setInput(time).setOutput(acc(k === 4 ? 'VEC4' : 'VEC3', v)).setInterpolation('LINEAR'); an.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(node.get(b)).setTargetPath(path).setSampler(s)); }
  }
  await doc.transform(resample({ tolerance: 0.0003 })); console.log('  동작', clips.map((c) => c.name).join(' '));
}
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
await io.write(`${OUT}/${name}.glb`, doc);
const mb = statSync(`${OUT}/${name}.glb`).size / 1048576;
console.log(`dist/${name}.glb ${mb.toFixed(2)}MB, 면 ${n0} (성긴 ${n1}), 정점 ${nv}, 뼈 ${H.bones.length}${mb > 2.5 ? '  ← 2.5MB를 넘었습니다' : ''}`);
writeFileSync(`${dir}/${name}.stat.json`, JSON.stringify({ id: name, mb: +mb.toFixed(2), tris: n0, lod1: n1, verts: nv, bones: H.bones.length, tex: I.tex, springs: H.springs.length }));
