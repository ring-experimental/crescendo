/**
 * 이미 구운 인물에서 얼굴만 다른 사람을 낸다: 정점의 자리·법선·표정과 그림만 바꾸고 면·뼈대·무게·uv·재질은 그대로 둔다.
 *   node tools/variant.mjs dump <바탕 id> <폴더>           dist/<바탕>.glb → <폴더>/base.json, base.png
 *   node tools/variant.mjs put <바탕 id> <폴더> <새 id>    <폴더>/<새 id>.json·.png → dist/<새 id>.glb, work/out/<새 id>.stat.json
 * 바꿀 값은 tools/forge/townswomen.py가 만든다.
 */
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const root = resolve(import.meta.dirname, '..'), [mode, base, dir, id] = process.argv.slice(2);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(`${root}/dist/${base}.glb`), r = doc.getRoot(), prim = (m) => m.listPrimitives()[0], names = (m) => m.getExtras().targetNames ?? [];
if (mode === 'dump') {
  mkdirSync(dir, { recursive: true });
  const all = (a) => { const v = [], o = []; for (let i = 0; i < a.getCount(); i++) o.push(...a.getElement(i, v)); return o; }, o = { joints: r.listSkins()[0].listJoints().map((n) => n.getName()), mesh: {} };
  for (const m of r.listMeshes()) if (!/_lod1$/.test(m.getName())) { const p = prim(m), g = (k) => all(p.getAttribute(k)); o.mesh[m.getName()] = { pos: g('POSITION'), nrm: g('NORMAL'), uv: g('TEXCOORD_0'), j: g('JOINTS_0'), w: g('WEIGHTS_0'), idx: [...p.getIndices().getArray()], morph: Object.fromEntries(p.listTargets().map((t, i) => [names(m)[i], all(t.getAttribute('POSITION'))])) }; }
  writeFileSync(`${dir}/base.json`, JSON.stringify(o)); await sharp(r.listTextures()[0].getImage()).png().toFile(`${dir}/base.png`);
} else {
  const q = JSON.parse(readFileSync(`${dir}/${id}.json`, 'utf8')), snap = (a) => Float32Array.from(a, (x) => Math.round(x * 20000) / 20000);
  // 성긴 메시(_lod1)는 정점을 나눠 쓰므로 함께 바뀐다
  for (const m of r.listMeshes()) {
    const e = q[m.getName()], p = prim(m); if (!e) continue; if (e.pos.length / 3 !== p.getAttribute('POSITION').getCount()) throw new Error(`${m.getName()}의 정점 수가 바탕과 다르다`);
    p.getAttribute('POSITION').setArray(snap(e.pos)); p.getAttribute('NORMAL').setArray(Int8Array.from(e.nrm, (v) => Math.round(Math.max(-1, Math.min(1, v)) * 127)));
    if (e.morph) p.listTargets().forEach((t, i) => t.getAttribute('POSITION').setArray(snap(e.morph[names(m)[i]])));
  }
  r.listTextures()[0].setImage(new Uint8Array(await sharp(`${dir}/${id}.png`).webp({ quality: 88, smartSubsample: true, effort: 6 }).toBuffer()));
  const s = r.listScenes()[0]; s.setName(id).setExtras({ ...s.getExtras(), id }); for (const m of r.listMaterials()) if (m.getName() === base) m.setName(id);
  const out = `${root}/dist/${id}.glb`; await io.write(out, doc);
  let tris = 0, lod1 = 0, verts = 0; for (const m of r.listMeshes()) { const n = prim(m).getIndices().getCount() / 3; if (/_lod1$/.test(m.getName())) lod1 += n; else { tris += n; verts += prim(m).getAttribute('POSITION').getCount(); } }
  const mb = statSync(out).size / 1048576; mkdirSync(`${root}/work/out`, { recursive: true });
  writeFileSync(`${root}/work/out/${id}.stat.json`, JSON.stringify({ id, mb: +mb.toFixed(2), tris, lod1, verts, bones: r.listSkins()[0].listJoints().length, tex: r.listTextures()[0].getSize()[0], springs: 0 })); console.log(`dist/${id}.glb ${mb.toFixed(2)}MB`);
}
