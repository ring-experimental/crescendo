/**
 * VSCO 2 Community Edition (CC0, Versilian Studios)에서 게임에 쓸 악기 샘플만 골라 받는다.
 * 음높이는 라이브러리의 SFZ 매핑(pitch_keycenter)을 그대로 쓴다.
 *   node tools/audio/fetch-samples.mjs
 * 결과: assets-src/vsco2ce/wav/*.wav, assets-src/vsco2ce/plan.json
 */
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OUT = 'assets-src/vsco2ce';
const UA = { 'User-Agent': 'asset-fetch/1.0' };
const RAW = 'https://raw.githubusercontent.com/sgossner/VSCO-2-CE';

/**
 * 악기 하나 = SFZ 하나에서 고른 층.
 *  layer: 파일 이름이 만족해야 하는 조건, gap: 남길 건반 사이의 최소 간격(반음), sec: 최대 길이
 */
const P = [
  // 현악
  ['vln_sus', 'ViolinEnsSusVib', /_v2/, 3, 5.5], ['vln_sus_p', 'ViolinEnsSusVib', /_v1/, 4, 5.5],
  ['vln_spic', 'ViolinEnsSpic', /_v2_rr1/, 3, 1], ['vln_spic_b', 'ViolinEnsSpic', /_v2_rr2/, 3, 1],
  ['vln_pizz', 'ViolinEnsPizz', /_v2_rr1/, 3, 1.4], ['vln_trem', 'ViolinEnsTrem', /_v2/, 4, 4],
  ['vla_sus', 'ViolaEnsSusVib', /_v2/, 4, 5.5], ['vla_spic', 'ViolaEnsSpic', /_v2_rr1/, 3, 1],
  ['vla_pizz', 'ViolaEnsPizz', /_v2_rr1/, 4, 1.4], ['vla_trem', 'ViolaEnsTrem', /_v2/, 4, 4],
  ['vcl_sus', 'CelloEnsSusVib', /_v3/, 3, 5.5], ['vcl_sus_p', 'CelloEnsSusVib', /_v1/, 4, 5.5],
  ['vcl_spic', 'CelloEnsSpic', /_v2_RR1/, 3, 1.1], ['vcl_spic_b', 'CelloEnsSpic', /_v2_RR2/, 3, 1.1],
  ['vcl_pizz', 'CelloEnsPizz', /_v2_RR1/, 3, 1.8], ['vcl_trem', 'CelloEnsTrem', /_v2/, 4, 4],
  ['cb_sus', 'ContrabassSusVB', /_v3/, 4, 5.5], ['cb_spic', 'ContrabassSpic', /_v1_rr1|_v3_rr1/, 4, 1.1],
  ['cb_pizz', 'ContrabassPizz', /_v1_rr1/, 4, 2], ['cb_trem', 'ContrabassTrem', /_v2/, 4, 4],
  ['solo_vln', 'SViolinVib', /_f/, 3, 5.5],
  ['harp', 'Harp', /./, 4, 4],
  // 목관
  ['fl_sus', 'FluteSusVib', /_v1_1/, 3, 5], ['fl_stac', 'FluteStac', /_v2_rr1/, 3, 0.8],
  ['picc_sus', 'PiccoloSus', /./, 3, 4], ['picc_stac', 'PiccoloStac', /./, 3, 0.8],
  ['ob_sus', 'OboeSusVib', /_v1/, 3, 5], ['ob_stac', 'OboeStac', /_v2_rr1|_v3_rr1/, 3, 0.8],
  ['cl_sus', 'ClarinetSus', /_v2/, 3, 5], ['cl_stac', 'ClarinetStac', /_v2_rr1/, 3, 0.8],
  ['bn_sus', 'BassoonVib', /_v2_1|_v1_1/, 3, 5], ['bn_stac', 'BassoonStac', /_v2_rr1/, 3, 0.9],
  // 금관
  ['hn_sus', 'FHornSus', /_v3/, 3, 5], ['hn_sus_p', 'FHornSus', /_v1/, 4, 5], ['hn_stac', 'FHornStac', /_v3_rr1|_v2_rr1/, 3, 1],
  ['tpt_sus', 'TrumpetSus', /_v3/, 3, 4.5], ['tpt_stac', 'TrumpetStac', /_v3_rr1/, 3, 0.9],
  ['tbn_sus', 'TromboneSus', /_v3/, 3, 4.5], ['tbn_stac', 'TromboneStac', /_v3_rr1/, 4, 1],
  ['tuba_sus', 'TubaSus', /_v2|_v3/, 4, 4.5], ['tuba_stac', 'TubaStac', /_v2_rr1/, 4, 1],
  // 건반과 타악
  ['piano', 'VSUpright1', /_mf_RR1|_mf_RR2/, 5, 7], ['piano_p', 'VSUpright1', /_pp_/, 5, 7],
  ['organ', 'OrganLoud', /./, 5, 5],
  ['timp', 'Timpani', /_v3_rr1|_v4_rr1/, 2, 3.2], ['timp_p', 'Timpani', /_v1_rr1/, 2, 2.4], ['timp_roll', 'TimpaniRolls', /_v3|_v5|_v4/, 2, 5],
  ['glock', 'Glockenspiel', /./, 4, 2.6], ['xylo', 'Xylophone', /./, 4, 0.9], ['bells', 'TubularBells', /./, 1, 6],
];
/** 음높이가 없는 타악기: 이름 → 저장소 경로, 최대 길이 */
const ONE = {
  bd_f: ['Percussion/BDrumNewhit_v6_rr1_Sum.wav', 2.2], bd_p: ['Percussion/BDrumNewhit_v3_rr1_Sum.wav', 1.4],
  sn_f: ['Percussion/Snare2-HitSN_v7_rr1_Sum.wav', 0.9], sn_f2: ['Percussion/Snare2-HitSN_v7_rr2_Sum.wav', 0.9], sn_p: ['Percussion/Snare2-HitSN_v3_rr1_Sum.wav', 0.8],
  sn_roll: ['Percussion/Snare2-rollSN_v3_rr1_Sum.wav', 4],
  crash: ['Percussion/cymbal-crash1_ff_rr1.wav', 4], crash_p: ['Percussion/cymbal-crash1_mp_rr1.wav', 3],
  sus_roll: ['Percussion/susCymb1-cresc-Median_v1.wav', 5], sus_roll_s: ['Percussion/susCymb1-cresc-Short_v1.wav', 4], sus_hit: ['Percussion/susCymb1-hit_mp_rr1.wav', 3],
  tri: ['Percussion/Triangle3-Hit_v2_rr1_Sum.wav', 2.5], tri_m: ['Percussion/Triangle3-HitM_v2_rr1_Sum.wav', 0.5],
  tamb: ['Percussion/Tamb1-Hit_v2_rr1_Sum.wav', 0.8], gong: ['Percussion/gongHit_f.wav', 7], anvil: ['Percussion/Anvil_Hit1_v3_Sum.wav', 1.4],
  belltree: ['Percussion/BellTree_Stroke2_v1_Sum.wav', 3], claves: ['Percussion/Claves1_Hit_v2_rr1_Sum.wav', 0.5], sleigh: ['Percussion/Sleighbells_Hit_v1_rr1_Mid.wav', 1.2],
};

const text = async (u) => { const r = await fetch(u, { headers: UA }); if (!r.ok) throw new Error(r.status + ' ' + u); return r.text(); };
const tree = JSON.parse(await text('https://api.github.com/repos/sgossner/VSCO-2-CE/git/trees/master?recursive=1')).tree.filter((e) => e.type === 'blob').map((e) => e.path);
const byName = new Map();
for (const p of tree) { const n = p.split('/').pop().toLowerCase(); if (!byName.has(n)) byName.set(n, []); byName.get(n).push(p); }
const find = (dir, name) => {
  const c = byName.get(name.toLowerCase()) ?? [];
  const d = dir.replace(/\\/g, '/').toLowerCase();
  return c.find((p) => p.toLowerCase().startsWith(d)) ?? c[0];
};

const plan = [];
await Promise.all(P.map(async ([id, sfz, layer, gap, sec]) => {
  const s = await text(`${RAW}/SFZ/${sfz}.sfz`);
  const dir = /default_path=(.*)/.exec(s)?.[1].trim() ?? '';
  const regions = s.split('<region>').slice(1).map((r) => ({ sample: /sample=(.+?\.wav)/i.exec(r)?.[1].trim(), key: +(/pitch_keycenter=(-?\d+)/.exec(r)?.[1] ?? NaN), tune: +(/tune=(-?\d+)/.exec(r)?.[1] ?? 0) }))
    .filter((r) => r.sample && layer.test(r.sample) && Number.isFinite(r.key));
  regions.sort((a, b) => a.key - b.key || a.sample.localeCompare(b.sample));
  let last = -99, n = 0;
  regions.forEach((r, i) => {
    // 가장 낮은 건반과 가장 높은 건반은 간격과 상관없이 남긴다
    if (r.key === last || (r.key - last < gap && i !== regions.length - 1)) return;
    const path = find(dir, r.sample.split(/[\\/]/).pop());
    if (!path) { console.log('없음', id, r.sample); return; }
    last = r.key; n++;
    plan.push({ id, key: r.key, tune: r.tune, sec, path });
  });
  if (!n) console.log('고른 샘플이 없음', id, sfz, regions.length);
}));
for (const [id, [path, sec]] of Object.entries(ONE)) { if (!tree.includes(path)) console.log('없음', path); else plan.push({ id, key: null, tune: 0, sec, path }); }

mkdirSync(join(OUT, 'wav'), { recursive: true });
plan.sort((a, b) => a.id.localeCompare(b.id) || (a.key ?? 0) - (b.key ?? 0));
for (const p of plan) p.file = `${p.id}${p.key == null ? '' : '_' + p.key}.wav`;
writeFileSync(join(OUT, 'plan.json'), JSON.stringify(plan, null, 1));
console.log('샘플', plan.length, '악기', new Set(plan.map((p) => p.id)).size);

let k = 0, bytes = 0, done = 0;
const bad = [];
await Promise.all(Array.from({ length: 16 }, async () => {
  while (k < plan.length) {
    const p = plan[k++], f = join(OUT, 'wav', p.file);
    if (existsSync(f) && statSync(f).size > 1000) { done++; continue; }
    for (let t = 1; ; t++) {
      try {
        const r = await fetch(`${RAW}/master/${p.path.split('/').map(encodeURIComponent).join('/')}`, { headers: UA, signal: AbortSignal.timeout(120000) });
        if (!r.ok) throw new Error(String(r.status));
        const b = Buffer.from(await r.arrayBuffer());
        writeFileSync(f, b); bytes += b.length; done++;
        break;
      } catch (e) { if (t >= 4) { bad.push(p.path + ' ' + e.message); break; } }
    }
    if (done % 50 === 0) console.log(done + '/' + plan.length, (bytes / 1e6).toFixed(0) + 'MB');
  }
}));
console.log('끝', done + '/' + plan.length, (bytes / 1e6).toFixed(0) + 'MB', bad.length ? '실패: ' + bad.join(', ') : '실패 없음');
