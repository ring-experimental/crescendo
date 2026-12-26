/** 악보 점검: 마디 길이, 음역, 부딪히는 소리.   node tools/audio/check-scores.ts [곡...] */
import { readFileSync } from 'node:fs';
import { INST } from '../../src/audio/inst.ts';
import { PIECES } from '../../src/audio/scores/index.ts';
import { compile, isPerc, parse } from '../../src/audio/score.ts';
const only = process.argv.slice(2), smp = JSON.parse(readFileSync('public/audio/orchestra.json', 'utf8')) as Record<string, number[][]>, NM = 'C C# D Eb E F F# G Ab A Bb B'.split(' '), nm = (k: number) => NM[k % 12] + (Math.floor(k / 12) - 1); let bad = 0;
for (const p of PIECES) {
  if (only.length && !only.includes(p.id)) continue; const out: string[] = []; let notes = 0;
  for (const s of p.sections) for (const id in s.p) {
    const d = p.parts[id]; if (!d) { out.push(`${s.n}/${id}: 악기 없음`); continue; } const r = parse(s.p[id], p.bar); notes += r.notes.length; for (const e of r.errs.slice(0, 3)) out.push(`${s.n}/${id}: ${e}`); if (Math.abs(r.len - s.bars * p.bar) > 1e-3) out.push(`${s.n}/${id}: 길이 ${(r.len / p.bar).toFixed(3)}마디 ≠ ${s.bars}`);
    if (!isPerc(d.i)) { const I = INST[d.i], ks = [I.sus, I.stac, I.spic].filter(Boolean).flatMap((x) => (smp[x!] ?? []).map((e) => e[0])), lo = Math.min(...ks) - (d.i === 'cb' || d.i === 'timp' ? 3 : 1), hi = Math.max(...ks) + 4, o = r.notes.filter((n) => n.k < lo || n.k > hi); if (o.length) out.push(`${s.n}/${id}: 음역 밖 ${o.length}개 (${[...new Set(o.map((n) => nm(n.k)))].slice(0, 6).join(' ')})`); }
  }
  if (!out.length) for (const [n, sec] of compile(p).secs) {
    // 길게 울리는 음끼리의 반음 충돌
    const bump: [number, string][] = []; for (let i = 0; i * 0.5 < sec.len; i++) { const at: { k: number; id: string }[] = []; for (const t of sec.tracks) if (!isPerc(t.def.i) && t.def.i !== 'timp') for (const q of t.notes) if (q.d >= 0.49 && q.t < i * 0.5 + 0.49 && q.t + q.d > i * 0.5 + 0.01) at.push({ k: q.k, id: t.id }); let c = 0; const ex = new Set<string>(); for (let a = 0; a < at.length; a++) for (let b = a + 1; b < at.length; b++) { const iv = Math.abs(at[a].k - at[b].k) % 12; if (iv === 1 || iv === 11) { c++; ex.add(`${at[a].id}:${nm(at[a].k)}×${at[b].id}:${nm(at[b].k)}`); } } if (c >= 2) bump.push([c, `${Math.floor((i * 0.5) / p.bar) + 1}마디 ${(((i * 0.5) % p.bar) / 1 + 1).toFixed(1)}박 ${[...ex].slice(0, 3).join(' ')}`]); }
    bump.sort((a, b) => b[0] - a[0]); if (bump.length) out.push(`  부딪힘 ${n}: ${bump.length}곳  ` + bump.slice(0, 5).map((x) => x[1]).join(' / '));
  }
  bad += out.filter((x) => !x.startsWith('  ')).length; console.log(`${p.id.padEnd(11)} ${p.title}  구간 ${p.sections.map((s) => s.n + s.bars).join(' ')}  음 ${notes}`); for (const x of out.slice(0, 40)) console.log('   ' + x);
}
console.log(bad ? `고칠 곳 ${bad}` : '이상 없음');
