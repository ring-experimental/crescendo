/**
 * Quaternius의 CC0 키트(마을·소품·자연)에서 쓸 부품만 골라 한 묶음으로 만든다.
 *   node tools/models/build-kits.ts
 * 결과: public/models/kits.bin (gzip), public/models/tex/*.webp
 * 정점: 위치 int16(mm) 3, 법선 int8 3, uv float32 2, 층 uint8, 색 uint8 3 / 색인 uint32
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import sharp from 'sharp';
import { MeshoptSimplifier } from 'meshoptimizer';
import { KIT_LAYERS, LEAF_LAYERS } from '../../src/gfx/layers.ts';

const Q = 'assets-src/quaternius';
const SRC = {
  v: `${Q}/medieval_village_megakitstandard/x/glTF`,
  p: `${Q}/fantasy_props_megakitstandard/x/Exports/glTF`,
  n: `${Q}/stylized_nature_megakitstandard/x/glTF`,
};
const PICK: Record<keyof typeof SRC, RegExp> = {
  v: /^(Wall_|Roof_(RoundTiles|Front_Brick[468]$|Front_Brick2|Dormer|Tower|2x4|Wooden_2x1$|Wooden_2x1_Center$|Support2)|Corner_Exterior_Wood|Corner_ExteriorWide_Wood|Floor_WoodDark$|Floor_WoodLight$|Door_[148]_|DoorFrame_Round_|Balcony_Cross|Overhang_(Plaster|UnevenBrick)_(Long|Short)$|Stairs_Exterior_(Straight$|Platform$|Sides$|SingleSide$)|Prop_|Window)/,
  p: /^(Anvil_Log|Bag|Banner_1$|Banner_2$|Barrel$|Barrel_Apples|Barrel_Holder|Bench|Bucket_Wooden_1|Crate_Wooden|Chest_Wood|FarmCrate_(Apple|Carrot)|Lantern_Wall|Rope_1|Stall_|Stool|Chair_1|Table_Large|Torch_Metal|Vase_|Workbench$|Cauldron|BookStand|CandleStick_Stand|Mug|WeaponStand|Dummy|Shield_Wooden)/,
  n: /^(CommonTree|Pine|TwistedTree|DeadTree_[123]|Bush|Fern|Flower_|Rock_Medium|RockPath_(Round|Square)_Wide|Pebble_Round_1|Mushroom_Common|Plant_1$|Plant_1_Big|Clover_1|Grass_Wispy_Tall)/,
};
const SKIP = /^(Prop_MetalFence|Prop_ExteriorBorder)/;
const layerOf = (m: string, tex: string | undefined) => {
  const k = KIT_LAYERS.findIndex((l) => l.mat.test(m)); if (k >= 0) return { set: 0, layer: k };
  const f = LEAF_LAYERS.findIndex((l) => l.mat.test(m)); if (f >= 0) return { set: 1, layer: f };
  throw new Error('모르는 재질 ' + m + ' ' + tex);
};
type V3 = [number, number, number];
const qrot = (q: number[], v: V3): V3 => { const [x, y, z, w] = q, t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]]; };

const pos: number[] = [], nor: number[] = [], uv: number[] = [], lay: number[] = [], col: number[] = [], idx: number[] = [];
type Part = { set: number; v0: number; vc: number; i0: number; ic: number };
const pieces: Record<string, { parts: Part[]; min: V3; max: V3 }> = {};
let tris = 0;
for (const k of Object.keys(SRC) as (keyof typeof SRC)[]) for (const f of readdirSync(SRC[k]).filter((f) => f.endsWith('.gltf'))) {
  const name = f.slice(0, -5); if (!PICK[k].test(name) || SKIP.test(name)) continue;
  const g = JSON.parse(readFileSync(join(SRC[k], f), 'utf8'));
  const bufs = g.buffers.map((b: { uri: string }) => readFileSync(join(SRC[k], decodeURIComponent(b.uri))));
  const read = (a: number): { d: Float64Array; n: number } => {
    const A = g.accessors[a], B = g.bufferViews[A.bufferView], n = ({ SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 } as Record<string, number>)[A.type];
    const S = ({ 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 } as Record<number, number>)[A.componentType], st = B.byteStride ?? n * S, o = (B.byteOffset ?? 0) + (A.byteOffset ?? 0), b: Buffer = bufs[B.buffer];
    const d = new Float64Array(A.count * n), nm = A.normalized ? ({ 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 } as Record<number, number>)[A.componentType] ?? 1 : 1;
    for (let i = 0; i < A.count; i++) for (let c = 0; c < n; c++) { const q = o + i * st + c * S; d[i * n + c] = (A.componentType === 5126 ? b.readFloatLE(q) : A.componentType === 5125 ? b.readUInt32LE(q) : A.componentType === 5123 ? b.readUInt16LE(q) : A.componentType === 5122 ? b.readInt16LE(q) : A.componentType === 5121 ? b.readUInt8(q) : b.readInt8(q)) / nm; }
    return { d, n };
  };
  const piece = (pieces[name] = { parts: [], min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] });
  const bySet: Record<number, { m: typeof g; prim: typeof g; node: typeof g; layer: number }[]> = {};
  for (const node of g.nodes) if (node.mesh != null) for (const prim of g.meshes[node.mesh].primitives) {
    const m = g.materials[prim.material]; if (/WindowGlass/.test(m.name) && !KIT_LAYERS.some((l) => l.mat.test(m.name))) continue;
    const l = layerOf(m.name, undefined); (bySet[l.set] ??= []).push({ m, prim, node, layer: l.layer });
  }
  for (const [set, list] of Object.entries(bySet)) {
    const part: Part = { set: +set, v0: pos.length / 3, vc: 0, i0: idx.length, ic: 0 };
    for (const { prim, node, layer, m } of list) {
      const P = read(prim.attributes.POSITION).d, N = read(prim.attributes.NORMAL).d, U = prim.attributes.TEXCOORD_0 != null ? read(prim.attributes.TEXCOORD_0).d : null, K = prim.attributes.COLOR_0 != null ? read(prim.attributes.COLOR_0) : null;
      const base = part.vc, n = P.length / 3, t = node.translation ?? [0, 0, 0], q = node.rotation ?? [0, 0, 0, 1], s = node.scale ?? [1, 1, 1];
      const useCol = /_Vertex/.test(m.name) && K;
      for (let i = 0; i < n; i++) {
        const v = qrot(q, [P[i * 3] * s[0], P[i * 3 + 1] * s[1], P[i * 3 + 2] * s[2]]).map((x, c) => x + t[c]), w = qrot(q, [N[i * 3] / s[0], N[i * 3 + 1] / s[1], N[i * 3 + 2] / s[2]]), l = Math.hypot(...w) || 1;
        for (let c = 0; c < 3; c++) { pos.push(Math.round(v[c] * 1000)); nor.push(Math.round((w[c] / l) * 127)); piece.min[c] = Math.min(piece.min[c], v[c]); piece.max[c] = Math.max(piece.max[c], v[c]); col.push(useCol ? Math.round(Math.min(1, K!.d[i * K!.n + c]) * 255) : 255); }
        uv.push(U ? U[i * 2] : 0, U ? U[i * 2 + 1] : 0); lay.push(layer);
      }
      const I = prim.indices != null ? read(prim.indices).d : Float64Array.from({ length: n }, (_, i) => i);
      for (const i of I) idx.push(base + i);
      part.vc += n; part.ic += I.length; tris += I.length / 3;
    }
    piece.parts.push(part);
  }
}
// 나무마다 멀리서 쓸 가벼운 것: 가지는 단순화하고, 잎은 솎아 내면서 키운다
await MeshoptSimplifier.ready;
for (const name of Object.keys(pieces).filter((n) => /^(CommonTree|Pine|TwistedTree|DeadTree)_\d$/.test(n))) {
  const P = pieces[name].parts[0], v0 = pos.length / 3, i0 = idx.length, map = new Map<number, number>();
  const put = (i: number, cx = 0, cy = 0, cz = 0, k = 1) => { const o = P.v0 + i; for (let c = 0; c < 3; c++) { const q = [cx, cy, cz][c]; pos.push(Math.round(q + (pos[o * 3 + c] - q) * k)); nor.push(nor[o * 3 + c]); col.push(col[o * 3 + c]); } uv.push(uv[o * 2], uv[o * 2 + 1]); lay.push(lay[o]); return pos.length / 3 - 1 - v0; };
  const bark: number[] = [], leaf: number[] = []; for (let i = P.i0; i < P.i0 + P.ic; i += 3) (lay[P.v0 + idx[i]] < 3 ? bark : leaf).push(idx[i], idx[i + 1], idx[i + 2]);
  // 가지
  const par = Int32Array.from({ length: P.vc }, (_, i) => i), f = (x: number) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; }; for (const L of [bark, leaf]) for (let i = 0; i < L.length; i += 3) { const a = f(L[i]); par[f(L[i + 1])] = a; par[f(L[i + 2])] = a; }
  const size = new Map<number, [number[], number[]]>(); for (const i of [...bark, ...leaf]) { const r = f(i), b = size.get(r) ?? [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]]; for (let c = 0; c < 3; c++) { const v = pos[(P.v0 + i) * 3 + c]; b[0][c] = Math.min(b[0][c], v); b[1][c] = Math.max(b[1][c], v); } size.set(r, b); }
  const ext = (r: number) => { const b = size.get(r)!; return Math.hypot(b[1][0] - b[0][0], b[1][1] - b[0][1], b[1][2] - b[0][2]); };
  const big: number[] = []; const dead = /Dead/.test(name); for (let i = 0; i < bark.length; i += 3) if (ext(f(bark[i])) > (dead ? 700 : 1300)) big.push(bark[i], bark[i + 1], bark[i + 2]);
  const vp = new Float32Array(P.vc * 3); for (let i = 0; i < P.vc * 3; i++) vp[i] = pos[P.v0 * 3 + i] / 1000;
  const [si] = MeshoptSimplifier.simplifySloppy(new Uint32Array(big), vp, 3, null, Math.max(150, Math.floor((big.length * (dead ? 0.2 : 0.13)) / 3) * 3), 0.6);
  for (const i of si) { if (!map.has(i)) map.set(i, put(i)); idx.push(map.get(i)!); }
  // 잎
  const roots = [...new Set(leaf.map(f))], keep = new Map<number, Map<number, number>>(), ratio = /Pine/.test(name) ? 0.62 : 0.36, grow = /Pine/.test(name) ? 1.22 : 1.62; let acc = 0; for (const r of roots) { acc += ratio; if (acc >= 1) { acc -= 1; keep.set(r, new Map()); } }
  for (let i = 0; i < leaf.length; i++) { const r = f(leaf[i]), m = keep.get(r); if (!m) continue; if (!m.has(leaf[i])) { const b = size.get(r)!; m.set(leaf[i], put(leaf[i], (b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2, (b[0][2] + b[1][2]) / 2, grow)); } idx.push(m.get(leaf[i])!); }
  pieces[name + '_lod'] = { parts: [{ set: 1, v0, vc: pos.length / 3 - v0, i0, ic: idx.length - i0 }], min: pieces[name].min, max: pieces[name].max };
}
const nv = pos.length / 3;
const over = pos.some((v) => Math.abs(v) > 32767); if (over) throw new Error('범위를 넘는 위치');
const head = Buffer.from(JSON.stringify({ nv, ni: idx.length, pieces: Object.fromEntries(Object.entries(pieces).map(([k, p]) => [k, { p: p.parts.map((q) => [q.set, q.v0, q.vc, q.i0, q.ic]), a: p.min.map((x) => +x.toFixed(3)), b: p.max.map((x) => +x.toFixed(3)) }])) }));
const len = Buffer.alloc(4); len.writeUInt32LE(head.length);
const B = (a: ArrayBufferView) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
const raw = Buffer.concat([len, head, B(new Int16Array(pos)), B(new Int8Array(nor)), B(new Float32Array(uv)), B(new Uint8Array(lay)), B(new Uint8Array(col)), B(new Uint32Array(idx))]);
mkdirSync('public/models/tex', { recursive: true });
const gz = gzipSync(raw, { level: 9 }); writeFileSync('public/models/kits.bin', gz);
console.log('부품', Object.keys(pieces).length, '정점', nv, '삼각형', tris, (gz.length / 1e6).toFixed(2) + 'MB');

// 질감: 층마다 1024 정사각
await Promise.all([...KIT_LAYERS, ...LEAF_LAYERS].map(async (l) => {
  const src = [SRC.v, `${Q}/fantasy_props_megakitstandard/x/Textures`, SRC.n, 'art-src'].map((d) => join(d, l.src)).find(existsSync);
  if (!src) { console.log('질감 없음', l.src); return; }
  let im = sharp(src).resize(1024, 1024, { fit: 'fill' });
  if (l.cut) im = im.ensureAlpha(); else im = im.flatten({ background: '#777' });
  await im.webp({ quality: l.cut ? 90 : 84, alphaQuality: 90 }).toFile(`public/models/tex/${l.id}.webp`);
}));
console.log('질감', KIT_LAYERS.length + LEAF_LAYERS.length);
