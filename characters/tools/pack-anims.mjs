/**
 * tools/forge/clips.py가 구운 덧동작을 규격 뼈대의 GLB로 묶는다.
 *   node tools/pack-anims.mjs   → dist/anims_extra.glb, tools/extra_clips.json
 * 뼈 65개의 이름·부모·기준 자세는 tools/ual2.json 그대로. 회전은 모든 뼈, 이동은 pelvis만. 30fps로 구운 것을 어긋나지 않는 만큼만 솎는다.
 */
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { Document, NodeIO } from '@gltf-transform/core';
import { prune, resample } from '@gltf-transform/functions';

const { armature, bones } = JSON.parse(readFileSync('tools/ual2.json', 'utf8'));
const H = JSON.parse(readFileSync('work/out/anims_extra.json', 'utf8')), bin = readFileSync('work/out/anims_extra.bin');
const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene('anims_extra');
doc.getRoot().getAsset().generator = 'crescendo characters/tools/pack-anims.mjs'; doc.getRoot().setDefaultScene(scene);
const arm = doc.createNode('Armature').setTranslation(armature.t).setRotation(armature.r).setScale(armature.s); scene.addChild(arm);
const N = new Map(); for (const b of bones) { const n = doc.createNode(b.name).setTranslation(b.t).setRotation(b.r); N.set(b.name, n); (b.parent ? N.get(b.parent) : arm).addChild(n); }
const skin = doc.createSkin('Armature'); for (const b of bones) skin.addJoint(N.get(b.name)); skin.setSkeleton(N.get('root')); arm.setSkin(skin);
const B = H.bones.length;
for (const c of H.clips) {
  const f = new Float32Array(bin.buffer.slice(bin.byteOffset + c.off, bin.byteOffset + c.off + c.n * (B * 4 + 3) * 4)), an = doc.createAnimation(c.name).setExtras({ loop: c.loop, ...(Object.keys(c.marks).length ? { marks: Object.fromEntries(Object.entries(c.marks).map(([k, v]) => [k.replace(/_$/, ''), v])) } : {}) });
  const time = doc.createAccessor().setType('SCALAR').setArray(Float32Array.from({ length: c.n }, (_, i) => (i / (c.n - 1)) * c.dur)).setBuffer(buf);
  H.bones.forEach((name, j) => {
    const v = new Float32Array(c.n * 4); for (let i = 0; i < c.n; i++) v.set(f.subarray((i * B + j) * 4, (i * B + j) * 4 + 4), i * 4);
    const s = doc.createAnimationSampler().setInput(time).setOutput(doc.createAccessor().setType('VEC4').setArray(v).setBuffer(buf)).setInterpolation('LINEAR'); an.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(N.get(name)).setTargetPath('rotation').setSampler(s));
  });
  const s = doc.createAnimationSampler().setInput(time).setOutput(doc.createAccessor().setType('VEC3').setArray(f.slice(c.n * B * 4)).setBuffer(buf)).setInterpolation('LINEAR'); an.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(N.get('pelvis')).setTargetPath('translation').setSampler(s));
}
await doc.transform(resample({ tolerance: 0.0003 }), prune({ keepLeaves: true }));
await new NodeIO().write('dist/anims_extra.glb', doc);
writeFileSync('tools/extra_clips.json', JSON.stringify(H.clips.map((c) => c.name)));
console.log('anims_extra.glb', H.clips.length, '동작', (statSync('dist/anims_extra.glb').size / 1048576).toFixed(2) + 'MB');
