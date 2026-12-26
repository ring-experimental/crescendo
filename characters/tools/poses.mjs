/**
 * 라이브러리 동작에서 몇 순간의 뼈 회전을 뽑아 tools/poses.json에 둔다 (Blender 안에서 자세를 잡아 보는 용도).
 *   node tools/poses.mjs [--list]
 */
import { writeFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read('work/anims.glb');
const A = doc.getRoot().listAnimations();
const end = (a) => Math.max(...a.listSamplers().map((s) => s.getInput().getArray().at(-1)));
if (process.argv.includes('--list')) { console.log(A.map((a) => `${a.getName()} ${end(a).toFixed(2)}`).join('\n')); process.exit(); }
const WANT = { idle: ['Idle_Loop', 0], jog1: ['Jog_Fwd_Loop', .08], jog2: ['Jog_Fwd_Loop', .4], sprint1: ['Sprint_Loop', .05], sprint2: ['Sprint_Loop', .3], roll1: ['Roll', .25], roll2: ['Roll', .5], sword1: ['Sword_Regular_Combo', .35], sword2: ['Sword_Regular_Combo', .8], sword3: ['Sword_Regular_Combo', 1.4], sword4: ['Sword_Regular_Combo', 1.9], swordidle: ['Sword_Idle', 0], crouch: ['Crouch_Idle_Loop', 0], jump: ['Jump_Loop', .2], sit: ['Sitting_Idle_Loop', .1], walk: ['Walk_Loop', .2], talk: ['Idle_Talking_Loop', .8] };
const slerp = (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1; if (d < 0) { d = -d; s = -1; } const q = a.map((v, i) => v * (1 - t) + b[i] * s * t), l = Math.hypot(...q); return q.map((v) => v / l); };
const out = {};
for (const [k, [clip, time]] of Object.entries(WANT)) {
  const a = A.find((x) => x.getName() === clip);
  if (!a) { console.log('없는 동작', clip); continue; }
  const p = { clip, time, r: {}, t: {} };
  for (const c of a.listChannels()) {
    const n = c.getTargetNode().getName(), path = c.getTargetPath(), s = c.getSampler(), T = s.getInput().getArray(), V = s.getOutput();
    if (path === 'scale' || (path === 'translation' && !['root', 'pelvis'].includes(n))) continue;
    const t = Math.min(time, T.at(-1)); let i = 0; while (i < T.length - 2 && T[i + 1] < t) i++;
    const f = T.length < 2 ? 0 : Math.max(0, Math.min(1, (t - T[i]) / Math.max(1e-6, T[i + 1] - T[i])));
    const x = V.getElement(i, []), y = T.length < 2 ? x : V.getElement(i + 1, []);
    if (path === 'rotation') p.r[n] = slerp(x, y, f).map((v) => +v.toFixed(6)); else p.t[n] = x.map((v, j) => +(v + (y[j] - v) * f).toFixed(5));
  }
  out[k] = p;
}
writeFileSync('tools/poses.json', JSON.stringify(out));
console.log(Object.keys(out).join(' '));
