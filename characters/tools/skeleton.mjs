/**
 * 규격 뼈대(UAL2_Standard.glb)의 뼈 65개를 tools/ual2.json으로 뽑고, 두 동작 라이브러리를 규격 이름으로 합쳐 work/anims.glb를 만든다(확인용).
 *   node tools/skeleton.mjs
 */
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, mergeDocuments, prune, resample } from '@gltf-transform/functions';

const Q = '../assets-src/quaternius';
const UAL2 = `${Q}/universal_animation_library_2standard/x/Universal Animation Library 2 [Standard]/Unreal-Godot/UAL2_Standard.glb`;
const UAL1 = `${Q}/universal_animation_librarystandard/x/Animation Library[Standard]/Godot/AnimationLibrary_Godot_Standard.glb`;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const two = await io.read(UAL2), one = await io.read(UAL1);

const parent = (n) => n.listParents().find((p) => p.propertyType === 'Node');
const joints = two.getRoot().listSkins()[0].listJoints();
const bones = joints.map((n) => ({ name: n.getName(), parent: joints.includes(parent(n)) ? parent(n).getName() : null, t: n.getTranslation(), r: n.getRotation() }));
const arm = parent(joints[0]);
writeFileSync('tools/ual2.json', JSON.stringify({ source: 'UAL2_Standard.glb (Quaternius, CC0)', armature: { t: arm.getTranslation(), r: arm.getRotation(), s: arm.getScale() }, bones }, null, 0));
console.log('뼈', bones.length, '아마추어', arm.getName(), arm.getTranslation(), arm.getRotation(), arm.getScale());

// UAL1의 DEF-이름을 규격 이름으로
const fix = (n) => {
  const side = /\.L$/.test(n) ? '_l' : /\.R$/.test(n) ? '_r' : '';
  const b = n.replace(/^DEF-/, '').replace(/\.[LR]$/, '');
  const map = { hips: 'pelvis', 'spine.001': 'spine_01', 'spine.002': 'spine_02', 'spine.003': 'spine_03', neck: 'neck_01', head: 'Head', shoulder: 'clavicle', upper_arm: 'upperarm', forearm: 'lowerarm', hand: 'hand', thigh: 'thigh', shin: 'calf', foot: 'foot', toe: 'ball' };
  const f = b.match(/^(?:f_)?(index|middle|ring|pinky|thumb)\.(\d\d)$/);
  return (f ? `${f[1]}_${f[2]}` : (map[b] ?? b)) + side;
};
const names = new Set(bones.map((b) => b.name));
for (const n of one.getRoot().listNodes()) if (n.getName().startsWith('DEF-')) { const x = fix(n.getName()); if (!names.has(x)) console.log('모르는 뼈', n.getName()); n.setName(x); }
// 기준 자세가 정말 같은지
let worst = 0;
for (const n of one.getRoot().listSkins()[0].listJoints()) { const b = bones.find((b) => b.name === n.getName()); if (b) { const r = n.getRotation(); worst = Math.max(worst, 1 - Math.abs(r.reduce((s, v, i) => s + v * b.r[i], 0))); } }
console.log('UAL1과 기준 회전의 차이', worst.toExponential(1));

// 한 뼈대로 합친다: UAL1의 채널을 UAL2의 뼈로 돌린다
const seen = new Set(two.getRoot().listAnimations().map((a) => a.getName()));
mergeDocuments(two, one);
const R = two.getRoot();
const byName = new Map(joints.map((n) => [n.getName(), n]));
for (const a of R.listAnimations()) for (const c of a.listChannels()) { const t = c.getTargetNode(); const to = byName.get(t?.getName()); if (to) c.setTargetNode(to); else c.dispose(); }
for (const a of R.listAnimations()) if (a.getName() === 'A_TPose' && a !== R.listAnimations().find((x) => x.getName() === 'A_TPose')) a.dispose();
const keep = R.listScenes()[0];
for (const s of R.listScenes().slice(1)) { s.listChildren().forEach((n) => { s.removeChild(n); n.dispose(); }); s.dispose(); }
R.setDefaultScene(keep);
const b0 = R.listBuffers()[0];
R.listAccessors().forEach((a) => a.setBuffer(b0));
R.listBuffers().slice(1).forEach((b) => b.dispose());
await two.transform(prune({ keepLeaves: true }), dedup(), resample());
mkdirSync('work', { recursive: true });
await io.write('work/anims.glb', two);
console.log('동작', R.listAnimations().length, (statSync('work/anims.glb').size / 1048576).toFixed(1) + 'MB');
