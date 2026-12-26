/** 규격 검사: dist의 GLB가 docs/CHARACTER_SPEC.md를 지키는지 본다.  node tools/check.mjs [id ...] */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { exposed } from './exposed.mjs';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }); await MeshoptDecoder.ready;
const ual = JSON.parse(readFileSync('tools/ual2.json', 'utf8')).bones, own = new Set(['metronome', 'crow']);
const LIM = { hero: 45000, boss: 60000, small: 15000 }, want = process.argv.slice(2), roster = JSON.parse(readFileSync('tools/roster.json', 'utf8'));
const qd = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]))) * 180 / Math.PI;
let bad = 0;
for (const f of readdirSync('dist').filter((f) => f.endsWith('.glb') && f !== 'anims_extra.glb')) {
  const id = f.replace('.glb', ''); if (want.length && !want.includes(id)) continue;
  const doc = await io.read('dist/' + f), r = doc.getRoot(), e = [], nodes = new Map(r.listNodes().map((n) => [n.getName(), n])), mb = statSync('dist/' + f).size / 1048576, weapon = id.endsWith('_weapon'), base = id.replace('_weapon', '');
  if (mb > 2.5) e.push(`용량 ${mb.toFixed(2)}MB`);
  let tri = 0, lod = 0, mn = 1e9, mx = -1e9; const mats = new Set();
  for (const n of r.listNodes()) { const m = n.getMesh(); if (!m) continue; for (const p of m.listPrimitives()) { const c = p.getIndices().getCount() / 3; if (/_lod1$/.test(n.getName()) || /_lod1$/.test(m.getName())) lod += c; else tri += c; mats.add(p.getMaterial()?.getName()); const a = p.getAttribute('POSITION'), lo = a.getMin([]), hi = a.getMax([]); mn = Math.min(mn, lo[1]); mx = Math.max(mx, hi[1]); } }
  // 이웃한 면끼리 감긴 방향이 어긋난 모서리 (뒤집힌 면은 게임에서 구멍으로 보인다)
  const wind = [];
  for (const m of r.listMeshes()) for (const p of m.listPrimitives()) {
    const P = p.getAttribute('POSITION'), ix = p.getIndices(), key = new Map(), id_ = new Int32Array(P.getCount()), v = [0, 0, 0], E = new Map(); for (let i = 0; i < id_.length; i++) { P.getElement(i, v); const k = v.map((x) => Math.round(x * 2e4)).join(); if (!key.has(k)) key.set(k, key.size); id_[i] = key.get(k); }
    let b = 0; for (let i = 0; i < ix.getCount(); i += 3) { const t = [0, 1, 2].map((j) => id_[ix.getScalar(i + j)]); if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) continue; for (let j = 0; j < 3; j++) { const k = t[j] * 1e6 + t[(j + 1) % 3]; if (E.has(k)) b++; else E.set(k, 1); } } if (b > 6) wind.push(`${m.getName()} ${b}/${E.size}`);
  }
  if (wind.length) console.log('  감김', id, wind.join(', '));
  const ex = exposed(doc); if (ex > 3) e.push(`입속 색 면 ${ex}개가 밖에서 보임 (귀 뒤·목)`);
  const lim = weapon ? 6000 : base === 'hero' ? LIM.hero : base.startsWith('boss') ? LIM.boss : LIM.small; if (tri > lim) e.push(`면 ${tri} > ${lim}`); if (!lod) e.push('_lod1 없음'); else if (lod > tri * 0.4) e.push(`lod1이 많음 ${lod}`);
  for (const t of r.listTextures()) { const s = t.getSize(), L = weapon || !(base === 'hero' || base.startsWith('boss')) ? 1024 : 2048; if (s && Math.max(...s) > L) e.push(`그림 ${s}`); }
  if (!weapon && !own.has(id)) {
    let q = 0;
    for (const b of ual) { const n = nodes.get(b.name); if (!n) { e.push('뼈 없음 ' + b.name); continue; } const p = n.getParentNode()?.getName(); if (b.parent && p !== b.parent) e.push(`${b.name}의 어미 ${p}`); q = Math.max(q, qd(n.getRotation(), b.r ?? b.q ?? b.rotation)); }
    if (q > 0.1) e.push(`기준 회전 차이 ${q.toFixed(2)}°`);
    for (const g of ['x_grip_r', 'x_grip_l']) if (!nodes.get(g)) e.push(g + ' 없음'); else if (nodes.get(g).getParentNode().getName() !== 'hand_' + g.at(-1)) e.push(g + '의 어미');
    for (const n of nodes.keys()) if (r.listSkins()[0]?.listJoints().some((j) => j.getName() === n) && !ual.some((b) => b.name === n) && !n.startsWith('x_')) e.push('이름 규칙 ' + n);
    const ro = roster.find((x) => x.id === id), h = ro?.height, tp = ro?.top ?? h; if (h && Math.abs(mx - tp) > h * 0.12) e.push(`키 ${mx.toFixed(2)} (약속 ${h})`); if (Math.abs(mn) > 0.03 * (h ?? 1.8)) e.push(`바닥 ${mn.toFixed(3)}`);
  }
  if (own.has(id)) { // 전용 뼈대: 약속한 뼈와 동작, 키
    const W = { metronome: [['pendulum', ...['fl', 'fr', 'bl', 'br'].flatMap((l) => [`leg_${l}_01`, `leg_${l}_02`])], ['idle', 'walk', 'attack', 'stagger', 'death']], crow: [[], ['fly', 'glide', 'attack', 'hurt', 'death']] }[id], an = r.listAnimations().map((a) => a.getName());
    for (const b of W[0]) if (!nodes.get(b)) e.push('뼈 없음 ' + b); for (const a of W[1]) if (!an.includes(a)) e.push('동작 없음 ' + a);
  }
  bad += e.length; console.log(e.length ? '✗' : '✓', id, `면 ${tri}/${lod}, ${mb.toFixed(2)}MB, 높이 ${mn.toFixed(2)}..${mx.toFixed(2)}, 재질 ${[...mats].join(' ')}, 동작 ${r.listAnimations().map((a) => a.getName()).join(' ') || '-'}`, e.join(' | '));
}
process.exit(bad ? 1 : 0);
