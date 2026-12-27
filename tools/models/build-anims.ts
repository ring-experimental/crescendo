/**
 * Quaternius의 CC0 동작 라이브러리 1·2를 한 뼈대(언리얼 이름 65관절)로 합친다.
 * NVIDIA Kimodo와 ProtoMotions로 새로 만든 동작(assets-src/motion/clips.bin, anims.bin과 같은 형식)이 있으면 같은 이름의 원래 동작을 대신한다.
 *   node tools/models/build-anims.ts
 * 주인공의 달리기와 질주는 hero-run.ts가 짓는다.
 * 결과: public/models/anims.bin (게임용: 30fps로 뜬 회전값), public/models/anims.glb (캐릭터 작업용: 이름만 맞춘 전체 동작)
 */
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { NodeIO, type Document, type Node } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { mergeDocuments, prune, dedup, resample, unpartition, weld } from '@gltf-transform/functions';
import { heroRuns } from './hero-run.ts';

const Q = 'assets-src/quaternius';
const F1 = `${Q}/universal_animation_librarystandard/x/Animation Library[Standard]/Godot/AnimationLibrary_Godot_Standard.glb`;
const F2 = `${Q}/universal_animation_library_2standard/x/Universal Animation Library 2 [Standard]/Unreal-Godot/UAL2_Standard.glb`;
const NEW = 'assets-src/motion/clips.bin';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const [d1, d2] = [await io.read(F1), await io.read(F2)];
const rename = (n: string) => {
  const m: Record<string, string> = { 'DEF-hips': 'pelvis', 'DEF-spine.001': 'spine_01', 'DEF-spine.002': 'spine_02', 'DEF-spine.003': 'spine_03', 'DEF-neck': 'neck_01', 'DEF-head': 'Head' };
  if (m[n]) return m[n];
  const q = n.match(/^DEF-(.+?)(?:\.(\d\d))?\.([LR])$/); if (!q) return n;
  const [, base, num, s] = q, b: Record<string, string> = { shoulder: 'clavicle', upper_arm: 'upperarm', forearm: 'lowerarm', hand: 'hand', thigh: 'thigh', shin: 'calf', foot: 'foot', toe: 'ball', f_index: 'index', f_middle: 'middle', f_ring: 'ring', f_pinky: 'pinky', thumb: 'thumb' };
  if (!b[base]) return n; return b[base] + (num ? '_' + num : '') + '_' + s.toLowerCase();
};
for (const n of d1.getRoot().listNodes()) n.setName(rename(n.getName()));

// 기준 뼈대는 2번 라이브러리
const joints = d2.getRoot().listSkins()[0].listJoints(), names = joints.map((j) => j.getName()), ix = new Map(names.map((n, i) => [n, i]));
const parent = joints.map((j) => { const p = j.getParentNode(); return p ? ix.get((p as Node).getName()) ?? -1 : -1; });
const rest = joints.map((j) => ({ t: j.getTranslation(), r: j.getRotation() }));
console.log('관절', names.length, '뿌리', names.filter((_, i) => parent[i] < 0).join());

type Clip = { name: string; dur: number; frames: number; rot: Int16Array; root: Float32Array };
const clips: Clip[] = [], FPS = 30;
const slerp = (a: ArrayLike<number>, ao: number, b: ArrayLike<number>, bo: number, t: number) => {
  let c = a[ao] * b[bo] + a[ao + 1] * b[bo + 1] + a[ao + 2] * b[bo + 2] + a[ao + 3] * b[bo + 3]; const s = c < 0 ? -1 : 1; c *= s; let p = 1 - t, q = t; if (c < 0.9995) { const w = Math.acos(c), k = Math.sin(w); p = Math.sin((1 - t) * w) / k; q = Math.sin(t * w) / k; } q *= s;
  const o = [0, 1, 2, 3].map((i) => a[ao + i] * p + b[bo + i] * q), l = Math.hypot(...o); return o.map((v) => v / l);
};
function bake(doc: Document) {
  for (const an of doc.getRoot().listAnimations()) {
    const nm = an.getName(); if (/^(A_TPose|TPose|RESET|Pistol|Driving|Idle_TalkingPhone)/.test(nm)) continue;
    let dur = 0; for (const s of an.listSamplers()) { const a = s.getInput()!.getArray()!; dur = Math.max(dur, a[a.length - 1]); }
    const frames = Math.max(2, Math.round(dur * FPS) + 1), J = names.length, rot = new Int16Array(frames * J * 4), root = new Float32Array(frames * 6);
    const q = new Float64Array(J * 4), tr = [rest[ix.get('root')!].t, rest[ix.get('pelvis')!].t];
    const chR = new Map<number, { i: ArrayLike<number>; o: ArrayLike<number>; step: boolean }>(), chT = new Map<number, { i: ArrayLike<number>; o: ArrayLike<number> }>();
    for (const c of an.listChannels()) { const j = ix.get(c.getTargetNode()?.getName() ?? ''); if (j == null) continue; const s = c.getSampler()!, v = { i: s.getInput()!.getArray()!, o: s.getOutput()!.getArray()!, step: s.getInterpolation() === 'STEP' }; if (c.getTargetPath() === 'rotation') chR.set(j, v); else if (c.getTargetPath() === 'translation') chT.set(j, v); }
    const find = (i: ArrayLike<number>, t: number) => { let a = 0, b = i.length - 1; if (t <= i[0]) return [0, 0, 0]; if (t >= i[b]) return [b, b, 0]; while (b - a > 1) { const m = (a + b) >> 1; if (i[m] <= t) a = m; else b = m; } return [a, b, (t - i[a]) / (i[b] - i[a])]; };
    for (let f = 0; f < frames; f++) {
      const t = (f / (frames - 1)) * dur;
      for (let j = 0; j < J; j++) { const c = chR.get(j); let v: ArrayLike<number> = rest[j].r; if (c) { const [a, b, u] = find(c.i, t); v = slerp(c.o, a * 4, c.o, b * 4, c.step ? 0 : u); }
        // 이웃 프레임과 같은 반구
        if (f) { const d = q[j * 4] * v[0] + q[j * 4 + 1] * v[1] + q[j * 4 + 2] * v[2] + q[j * 4 + 3] * v[3]; if (d < 0) v = [-v[0], -v[1], -v[2], -v[3]]; }
        for (let k = 0; k < 4; k++) { q[j * 4 + k] = v[k]; rot[(f * J + j) * 4 + k] = Math.round(v[k] * 32767); } }
      ['root', 'pelvis'].forEach((n, w) => { const c = chT.get(ix.get(n)!); let v: number[] = [...tr[w]]; if (c) { const [a, b, u] = find(c.i, t); v = [0, 1, 2].map((k) => c.o[a * 3 + k] * (1 - u) + c.o[b * 3 + k] * u); } for (let k = 0; k < 3; k++) root[f * 6 + w * 3 + k] = v[k]; });
    }
    clips.push({ name: nm, dur, frames, rot, root });
  }
}
bake(d1); const n1 = clips.length; bake(d2);
const seen = new Set<string>(), uniq = clips.filter((c) => !seen.has(c.name) && seen.add(c.name));
/** 새로 만든 동작을 푼다. 눌러 담는 방식은 아래와 같다 */
function made(): Clip[] {
  if (!existsSync(NEW)) { console.warn('!', NEW, '이 없어 새 동작 없이 굽는다'); return []; }
  const b = gunzipSync(readFileSync(NEW)), n = b.readUInt32LE(0), h = JSON.parse(b.toString('utf8', 4, 4 + n)) as { names: string[]; clips: [string, number, number][] }, S = names.length * 4, N = h.clips.reduce((s, c) => s + c[2], 0) * S; if (h.names.join() !== names.join()) throw new Error(NEW + '의 뼈대가 다르다');
  let o = 4 + n, r = o + N * 2; r += (4 - (r % 4)) % 4; return h.clips.map(([name, dur, frames]) => { const rot = new Int16Array(frames * S), root = new Float32Array(frames * 6); for (let i = 0; i < rot.length; i++) rot[i] = ((b[o + i] << 8) | b[o + N + i]) + (i < S ? 0 : rot[i - S]); for (let i = 0; i < root.length; i++) root[i] = b.readFloatLE(r + i * 4); o += rot.length; r += root.length * 4; return { name, dur, frames, rot, root }; });
}
const fresh = made(); for (const c of fresh) { const i = uniq.findIndex((u) => u.name === c.name); if (i < 0) throw new Error('대신할 동작이 없다: ' + c.name); uniq[i] = c; }
for (const c of heroRuns(names, parent, rest, uniq)) { uniq.push(c); fresh.push(c); }
console.log('동작', n1, '+', clips.length - n1, '=', uniq.length, '새로 바꾼 것', fresh.length, '프레임', uniq.reduce((s, c) => s + c.frames, 0));

const J = names.length; let ro = 0, to = 0;
const head = Buffer.from(JSON.stringify({ fps: FPS, names, parent, rest: rest.map((r) => [...r.t, ...r.r].map((x) => +x.toFixed(6))), clips: uniq.map((c) => { const e = [c.name, +c.dur.toFixed(4), c.frames, ro, to]; ro += c.frames * J * 4; to += c.frames * 6; return e; }) }));
const R = new Int16Array(ro), T = new Float32Array(to); { let a = 0, b = 0; for (const c of uniq) { R.set(c.rot, a); a += c.rot.length; T.set(c.root, b); b += c.root.length; } }
// 이전 프레임과의 차이로 바꿔 눌러 담는다
{ let a = 0; for (const c of uniq) { const n = c.frames * J * 4; for (let i = a + n - 1; i >= a + J * 4; i--) R[i] = R[i] - R[i - J * 4]; a += n; } }
const lo = new Uint8Array(ro), hi = new Uint8Array(ro); for (let i = 0; i < ro; i++) { lo[i] = R[i] & 255; hi[i] = (R[i] >> 8) & 255; }
const pad = Buffer.alloc((4 - ((4 + head.length + ro * 2) % 4)) % 4), len = Buffer.alloc(4); len.writeUInt32LE(head.length);
mkdirSync('public/models', { recursive: true });
const gz = gzipSync(Buffer.concat([len, head, hi, lo, pad, Buffer.from(T.buffer)]), { level: 9 }); writeFileSync('public/models/anims.bin', gz);
console.log('anims.bin', (gz.length / 1e6).toFixed(2) + 'MB');

// 캐릭터 작업용 GLB: 뼈대와 동작 전체
{
  const a1 = d1.getRoot().listAnimations(); const have = new Set(d2.getRoot().listAnimations().map((a) => a.getName()));
  const map = mergeDocuments(d2, d1); const byName = new Map(joints.map((j) => [j.getName(), j]));
  for (const a of a1) { const m = map.get(a) as ReturnType<Document['createAnimation']>; if (have.has(a.getName())) { m.dispose(); continue; } for (const c of m.listChannels()) { const t = byName.get(c.getTargetNode()?.getName() ?? ''); if (t) c.setTargetNode(t); else c.dispose(); } }
  const buf = d2.getRoot().listBuffers()[0]; for (const c of fresh) { const a = d2.getRoot().listAnimations().find((q) => q.getName() === c.name) ?? d2.createAnimation(c.name); for (const x of a.listChannels()) x.dispose(); for (const x of a.listSamplers()) x.dispose(); const J = names.length, time = d2.createAccessor().setType('SCALAR').setArray(Float32Array.from({ length: c.frames }, (_, f) => (f / (c.frames - 1)) * c.dur)).setBuffer(buf), put = (j: number, path: 'rotation' | 'translation', v: Float32Array<ArrayBuffer>) => { const s = d2.createAnimationSampler().setInput(time).setOutput(d2.createAccessor().setType(path === 'rotation' ? 'VEC4' : 'VEC3').setArray(v).setBuffer(buf)).setInterpolation('LINEAR'); a.addSampler(s).addChannel(d2.createAnimationChannel().setTargetNode(joints[j]).setTargetPath(path).setSampler(s)); };
    for (let j = 0; j < J; j++) { const v = new Float32Array(c.frames * 4); for (let f = 0; f < c.frames; f++) { const q = [0, 1, 2, 3].map((k) => c.rot[(f * J + j) * 4 + k]), l = Math.hypot(...q); q.forEach((x, k) => (v[f * 4 + k] = x / l)); } put(j, 'rotation', v); } ['root', 'pelvis'].forEach((n, w) => put(ix.get(n)!, 'translation', Float32Array.from({ length: c.frames * 3 }, (_, i) => c.root[Math.floor(i / 3) * 6 + w * 3 + (i % 3)]))); }
  const scenes = d2.getRoot().listScenes(); for (const s of scenes.slice(1)) { for (const n of s.listChildren()) n.dispose(); s.dispose(); } d2.getRoot().setDefaultScene(scenes[0]);
  await d2.transform(resample({ tolerance: 0.0004 }), dedup(), prune(), weld(), unpartition());
  await io.write('public/models/anims.glb', d2); console.log('anims.glb', (statSync('public/models/anims.glb').size / 1e6).toFixed(2) + 'MB', d2.getRoot().listAnimations().length, '동작');
}
