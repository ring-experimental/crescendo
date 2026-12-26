/**
 * 글자로 적은 악보를 읽는다.
 *   o4        기준 옥타브     c# d- e=   올림·내림·제자리     c' c,    그 음만 한 옥타브 위·아래
 *   c4 d8. e2^8   길이(점, 붙임). 안 적으면 앞 길이(붙임이면 마지막 조각)를 잇는다. 12·24는 셋잇단      r4 쉼표   R3 세 마디 쉼
 *   [c e g]4  화음      c8* 끊어서   c4> 세게   c2t2 두 반음 위로 떨기      @pizz @spic @trem @leg @sus 주법
 *   pp..fff   셈여림    <f  앞의 셈여림에서 여기까지 점점      { … }4  네 번 되풀이      |  마디 확인
 */
export type Note = { t: number; d: number; k: number; v: number; m: string; a: boolean };
export type PartDef = { /** 악기 */ i: string; /** 들어오는 크레셴도 단계 0..1 */ lv?: number; g?: number; /** 이 단계를 넘으면 빠진다 */ hi?: number };
export type Section = { n: string; bars: number; p: Record<string, string>; /** 이 구간의 빠르기 배율 */ tempo?: number };
export type Piece = { id: string; title: string; work: string; by: string; years: string; /** 마디의 길이 (4분음표 수) */ bar: number; /** 한 박의 길이 (4분음표 수) */ beat: number; bpm: number; parts: Record<string, PartDef>; sections: Section[]; order: string[]; /** 되돌아갈 자리 */ loop?: number; /** 도감의 그림: 장, 칸 */ art?: [string, number]; note?: string };
const ST: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }, DY: Record<string, number> = { ppp: 0.13, pp: 0.22, p: 0.34, mp: 0.46, mf: 0.58, f: 0.74, ff: 0.9, fff: 1 };
const dur = (s: string) => s.split('^').reduce((a, x) => { const m = x.match(/^(\d+)(\.*)$/); if (!m) return NaN; let d = 4 / +m[1], e = d; for (let i = 0; i < m[2].length; i++) d += e /= 2; return a + d; }, 0);
export function parse(src: string, bar: number): { notes: Note[]; len: number; errs: string[] } {
  const errs: string[] = [], notes: Note[] = [], tk = src.match(/\[[^\]]*\]\S*|\S+/g) ?? [], flat: string[] = [], st: number[] = [];
  for (const x of tk) { if (x === '{') st.push(flat.length); else if (/^\}\d+$/.test(x)) { const a = st.pop(); if (a === undefined) { errs.push('짝 없는 }'); continue; } const g = flat.slice(a); for (let i = 1; i < +x.slice(1); i++) flat.push(...g); } else flat.push(x); }
  let t = 0, o = 4, d = 1, v = DY.mf, m = 'sus', bn = 0, vt = 0, vi = 0; const key = (s: string) => { const q = s.match(/^([a-g])(#|-|=)?([',]*)$/); if (!q) return NaN; let k = 12 * (o + 1) + ST[q[1]] + (q[2] === '#' ? 1 : q[2] === '-' ? -1 : 0); for (const c of q[3]) k += c === "'" ? 12 : -12; return k; };
  for (const x of flat) {
    if (x === '|') { bn++; if (Math.abs(t / bar - Math.round(t / bar)) > 1e-4) errs.push(`마디 ${bn}: 길이가 ${(t - Math.floor(t / bar + 1e-6) * bar).toFixed(3)}/${bar}`); t = Math.round(t * 960) / 960; continue; }
    if (/^o\d$/.test(x)) { o = +x[1]; continue; } if (x[0] === '@') { m = x.slice(1); continue; } if (DY[x] !== undefined) { v = DY[x]; vt = t; vi = notes.length; continue; }
    if (x[0] === '<') { const w = DY[x.slice(1)]; if (w === undefined) { errs.push('모르는 셈여림 ' + x); continue; } for (let i = vi; i < notes.length; i++) notes[i].v += (w - v) * ((notes[i].t - vt) / Math.max(1e-6, t - vt)); v = w; vt = t; vi = notes.length; continue; }
    if (/^R\d*$/.test(x)) { t += bar * (+x.slice(1) || 1); continue; }
    const q = x[0] === '[' ? x.match(/^\[([^\]]*)\]([\d.^]*)([*>_]*)(t\d)?$/) : x.match(/^(r|x|[a-g][#=-]?[',]*)([\d.^]*)([*>_]*)(t\d)?$/); if (!q) { errs.push('못 읽음 ' + x); continue; }
    let D = d; if (q[2]) { D = q[2][0] === '^' ? d + dur(q[2].slice(1)) : dur(q[2]); d = dur(q[2].split('^').pop()!); } if (!(D > 0) || !(d > 0)) { errs.push('길이 ' + x); D = d = 1; } if (q[1] === 'r') { t += D; continue; } const ks = q[1] === 'x' ? [60] : q[1].trim().split(/\s+/).map(key); if (ks.some(Number.isNaN)) { errs.push('음 ' + x); t += D; continue; }
    const ac = q[3].includes('>'), md = q[3].includes('*') ? 'stac' : q[3].includes('_') ? 'leg' : m, vv = Math.min(1, v + (ac ? 0.16 : 0));
    if (q[4]) { const n = Math.max(2, Math.round(D / 0.125)), s = +q[4][1]; for (let i = 0; i < n; i++) notes.push({ t: t + (i * D) / n, d: D / n, k: ks[0] + (i % 2 ? s : 0), v: vv * (i % 2 ? 0.86 : 1), m: 'leg', a: false }); } else for (const k of ks) notes.push({ t, d: D, k, v: vv, m: md, a: ac }); t += D;
  }
  if (st.length) errs.push('안 닫힌 {'); return { notes, len: t, errs };
}
export type Track = { id: string; def: PartDef; notes: Note[] };
export type Sec = { n: string; bars: number; len: number; tempo: number; tracks: Track[]; /** 반 박마다 울리는 화음 (음이름별 무게) */ harm: number[][] };
export type Score = { piece: Piece; secs: Map<string, Sec>; ids: Set<string> };
const PERC = /^(bd|sn|crash|sus|tri|tamb|gong|anvil|belltree|claves|sleigh)/; export const isPerc = (i: string) => PERC.test(i);
const cache = new Map<string, Score>();
export function compile(p: Piece): Score {
  const c = cache.get(p.id); if (c) return c; const secs = new Map<string, Sec>(), ids = new Set<string>();
  for (const s of p.sections) {
    const tracks: Track[] = [], len = s.bars * p.bar; for (const id in s.p) { const def = p.parts[id]; if (!def) throw new Error(`${p.id}/${s.n}: 악기 없는 줄 ${id}`); const r = parse(s.p[id], p.bar); tracks.push({ id, def, notes: r.notes }); ids.add(def.i); }
    const n = Math.ceil(len / 0.5), harm = Array.from({ length: n }, () => new Array(12).fill(0) as number[]); for (const t of tracks) if (!isPerc(t.def.i) && t.def.i !== 'timp') for (const q of t.notes) { const a = Math.floor(q.t / 0.5 + 1e-6), b = Math.max(a + 1, Math.ceil((q.t + q.d) / 0.5 - 1e-6)); for (let i = a; i < b && i < n; i++) { const ov = Math.min((i + 1) * 0.5, q.t + q.d) - Math.max(i * 0.5, q.t); if (ov > 0) harm[i][q.k % 12] += ov * (q.k < 52 ? 1.5 : 1); } }
    secs.set(s.n, { n: s.n, bars: s.bars, len, tempo: s.tempo ?? 1, tracks, harm });
  }
  const r = { piece: p, secs, ids }; cache.set(p.id, r); return r;
}
