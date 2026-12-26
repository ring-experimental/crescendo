import { clamp, damp, sat, smooth } from '../core/math.ts';
import { Engine, INST } from './engine.ts';
import { compile, isPerc, type Piece, type Score, type Sec } from './score.ts';

type Seg = { q0: number; sec: Sec; i: number }; type Anchor = { t: number; q: number; s: number };
/** 한 곡의 연주. 빠르기와 셈여림이 놀이에 따라 바뀐다 */
export class Take {
  sc: Score; e: Engine; bus: GainNode; private seats = new Map<string, { bus: GainNode; wet: GainNode; end: () => void; g: number; lv: number; hi: number }>(); private wetBus: GainNode; segs: Seg[] = []; private anc: Anchor[] = []; private head = 0; private ptr = new Map<string, number>(); level: number; private lvNow: number; bpm: number; private want: number; next: string | null = null; ended = false; stopAt = Infinity; private once = false; gain: number;
  constructor(e: Engine, p: Piece, t: number, o: { section?: string; level?: number; bpm?: number; gain?: number; fade?: number; once?: boolean } = {}) {
    this.e = e; this.sc = compile(p); const c = e.ctx; this.gain = o.gain ?? 1; this.bus = c.createGain(); this.wetBus = c.createGain(); this.bus.connect(e.music); this.wetBus.connect(e.verb); for (const b of [this.bus, this.wetBus]) if (o.fade) { b.gain.setValueAtTime(0, t); b.gain.linearRampToValueAtTime(this.gain, t + o.fade); } else b.gain.value = this.gain;
    this.level = this.lvNow = o.level ?? 0.5; this.bpm = this.want = o.bpm ?? p.bpm; this.once = !!o.once; const i = Math.max(0, o.section ? p.order.indexOf(o.section) : 0), sec = this.sc.secs.get(p.order[i])!; this.segs.push({ q0: 0, sec, i }); this.anc.push({ t, q: 0, s: 60 / (this.bpm * p.beat * sec.tempo) });
    for (const id in p.parts) { const d = p.parts[id], s = e.seat(d.i, this.bus, 0); s.wet.connect(this.wetBus); this.seats.set(id, { ...s, g: d.g ?? 1, lv: d.lv ?? 0, hi: d.hi ?? 9 }); } this.gates(true);
  }
  get piece() { return this.sc.piece; }
  private gate(s: { lv: number; hi: number }, l: number) { return (s.lv <= 0 ? 1 : smooth(s.lv - 0.05, s.lv + 0.05, l)) * (s.hi > 1 ? 1 : 1 - smooth(s.hi - 0.05, s.hi + 0.05, l)); }
  private gates(now = false) { const t = this.e.ctx.currentTime, l = this.lvNow, dy = 0.62 + 0.38 * l; for (const s of this.seats.values()) { const g = this.gate(s, l) * s.g * dy; if (now) s.bus.gain.setValueAtTime(g, 0); else s.bus.gain.setTargetAtTime(g, t, 0.12); } }
  /** 4분음표 자리 → 시각 */
  timeOf(q: number) { let a = this.anc[0]; for (const x of this.anc) if (x.q <= q + 1e-9) a = x; return a.t + (q - a.q) * a.s; }
  /** 시각 → 4분음표 자리 */
  at(t: number) { let a = this.anc[0]; for (const x of this.anc) if (x.t <= t) a = x; return a.q + (t - a.t) / a.s; }
  /** 한 박(칠 자리)의 길이: 4분음표 수. 너무 빠르면 두 박을 하나로 */
  get grid() { const b = this.piece.beat, s = this.anc[this.anc.length - 1].s * b; return s < 0.36 ? b * 2 : b; }
  setTempo(bpm: number) { this.want = bpm; }
  segAt(q: number) { let s = this.segs[0]; for (const x of this.segs) if (x.q0 <= q + 1e-6) s = x; return s; }
  /** 다음 구간. 되풀이할 자리로 돌아간다 */
  private advance(s: Seg): Seg | null { const p = this.piece; let i = s.i + 1; if (this.next) { const j = p.order.indexOf(this.next); if (j >= 0) i = j; this.next = null; } if (i >= p.order.length) { if (this.once) return null; i = p.loop ?? 0; } return { q0: s.q0 + s.sec.len, sec: this.sc.secs.get(p.order[i])!, i }; }
  /** 앞으로 ahead초까지의 음을 예약한다 */
  pump(dt: number, ahead = 0.22) {
    if (this.ended) return; const now = this.e.ctx.currentTime; if (now > this.stopAt) { this.end(); return; } this.lvNow = damp(this.lvNow, this.level, this.level > this.lvNow ? 5 : 1.6, dt); this.gates(); const p = this.piece, lim = now + ahead;
    for (let guard = 0; guard < 64; guard++) {
      const sg = this.segs[this.segs.length - 1], a = this.anc[this.anc.length - 1], step = p.beat / 2, q1 = this.head + step; if (this.timeOf(this.head) >= lim || this.timeOf(this.head) >= this.stopAt) break;
      // 반 박씩 나아가며 예약한다
      const l0 = this.head - sg.q0, l1 = q1 - sg.q0; for (const tr of sg.sec.tracks) { const st = this.seats.get(tr.id)!; let i = l0 < 1e-6 ? 0 : (this.ptr.get(tr.id) ?? 0); const on = this.gate(st, this.level) > 0.02 || this.gate(st, this.lvNow) > 0.02; for (; i < tr.notes.length && tr.notes[i].t < l1 - 1e-6; i++) if (on) { const n = tr.notes[i], h = human(n.t, tr.id); this.e.play(tr.def.i, n.k, this.timeOf(sg.q0 + n.t) + h * 0.007, n.d * a.s, clamp(n.v * (0.94 + 0.06 * h), 0.05, 1), st.bus, n.m, n.a, isPerc(tr.def.i)); } this.ptr.set(tr.id, i); }
      this.head = q1; if (l1 >= sg.sec.len - 1e-6) { const nx = this.advance(sg); if (!nx) { this.stopAt = this.timeOf(this.head) + 3; this.ended = false; this.head = 1e9; break; } this.head = nx.q0; this.segs.push(nx); if (this.segs.length > 6) this.segs.shift(); this.ptr.clear(); }
      const tp = this.segs[this.segs.length - 1].sec.tempo; this.bpm += clamp(this.want - this.bpm, -this.bpm * 0.02, this.bpm * 0.02); const s = 60 / (this.bpm * p.beat * tp); if (Math.abs(s - a.s) > 1e-5) { this.anc.push({ t: this.timeOf(this.head), q: this.head, s }); if (this.anc.length > 24) this.anc.shift(); }
    }
  }
  /** 그 자리에서 울리는 화음의 음들 (lo..hi 사이) */
  chord(q: number, lo: number, hi: number, n = 4) {
    const s = this.segAt(q), H = s.sec.harm, i = clamp(Math.floor((q - s.q0) / 0.5 + 1e-4), 0, H.length - 1), per = Math.max(1, Math.round(this.piece.bar / 0.5)), b0 = Math.floor(i / per) * per, w = new Array(12).fill(0) as number[]; for (let j = b0; j < Math.min(H.length, b0 + per); j++) for (let k = 0; k < 12; k++) w[k] += H[j][k] * (j === i ? 4 : j === i - 1 || j === i + 1 ? 1.4 : 0.6);
    const ord = w.map((x, k) => [x, k]).filter((x) => x[0] > 0.05).sort((x, y) => y[0] - x[0]).map((x) => x[1]), pc: number[] = []; for (const k of ord) { if (pc.length >= 3) break; if (!pc.some((x) => { const d = Math.abs(x - k) % 12; return d === 1 || d === 11 || (pc.length === 1 && (d === 2 || d === 10)); })) pc.push(k); } if (!pc.length) pc.push(2, 6, 9);
    const o: number[] = []; for (let k = lo; k <= hi && o.length < n; k++) if (pc.includes(k % 12)) o.push(k); return o;
  }
  fade(sec: number, at = this.e.ctx.currentTime) { this.stopAt = Math.min(this.stopAt, at + sec); for (const b of [this.bus, this.wetBus]) { b.gain.cancelScheduledValues(at); b.gain.setTargetAtTime(0, at, sec / 3.2); } }
  end() { this.ended = true; setTimeout(() => { for (const s of this.seats.values()) s.end(); this.bus.disconnect(); this.wetBus.disconnect(); }, 3500); }
}
const human = (t: number, id: string) => { const x = Math.sin(t * 91.7 + id.charCodeAt(0) * 13.1 + id.length * 7.7) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
export type Judged = 0 | 1 | 2;
/** 지휘자: 무엇을 연주할지, 지금 몇 박인지 */
export class Conductor {
  e: Engine; pieces = new Map<string, Piece>(); cur: Take | null = null; old: Take[] = []; /** 사용자가 맞춘 지연 (초) */ offset = 0; /** 판정의 너그러움 */ ease = 1; vol = 1; private lat = 0; onPiece: ((p: Piece) => void) | null = null; private want = ''; private lastT = 0; private lastP = 0;
  constructor(e: Engine) { this.e = e; }
  add(...p: Piece[]) { for (const x of p) this.pieces.set(x.id, x); }
  get id() { return this.cur?.piece.id ?? ''; }
  prepare(id: string) { const p = this.pieces.get(id); return p ? this.e.load(new Set(Object.values(p.parts).map((d) => d.i))) : Promise.resolve([]); }
  /** 곡을 바꾼다. when: 바로(now), 다음 박(beat), 다음 마디(bar) */
  async play(id: string, o: ConstructorParameters<typeof Take>[3] & { when?: 'now' | 'beat' | 'bar'; out?: number; quiet?: boolean } = {}) {
    if (this.want === id && !o.once && !o.section) { if (this.cur && o.level !== undefined) this.cur.level = o.level; return; } this.want = id; const p = this.pieces.get(id); if (!p) return; await this.prepare(id); if (this.want !== id) return; const c = this.e.ctx, now = c.currentTime; let t = now + 0.12; const k = this.cur; if (k && !k.ended && o.when !== 'now' && k.stopAt === Infinity) { const g = o.when === 'bar' ? k.piece.bar : k.piece.beat, q = Math.ceil(k.at(now + 0.1) / g) * g; t = Math.min(now + 2.6, Math.max(now + 0.08, k.timeOf(q))); }
    if (k) { k.fade(o.out ?? 1.4, t); this.old.push(k); } this.cur = new Take(this.e, p, t, o); if (!o.quiet) this.onPiece?.(p);
  }
  stop(sec = 1.6) { this.want = ''; if (this.cur) { this.cur.fade(sec); this.old.push(this.cur); this.cur = null; } }
  /** 들리는 소리의 시각: 화면 시계(performance.now)를 소리 시계로 옮긴다 */
  heard(perf = performance.now()) { const c = this.e.ctx as AudioContext; const ts = c.getOutputTimestamp?.(); if (ts?.performanceTime && ts.contextTime) { const v = ts.contextTime + (perf - ts.performanceTime) / 1000; if (Math.abs(v - c.currentTime) < 0.6) { this.lat = c.currentTime - (ts.contextTime + (performance.now() - ts.performanceTime) / 1000); return v - this.offset; } } this.lat = c.outputLatency ?? 0.02; return c.currentTime - this.lat + (perf - performance.now()) / 1000 - this.offset; }
  /** 지금 예약하면 들리기까지 걸리는 시간 (사용자 보정 포함) */
  get lag() { return this.e.ctx.currentTime - this.heard(); }
  get playing() { return !!this.cur && !this.cur.ended && this.cur.stopAt === Infinity; }
  /** 지금 몇 번째 박인가 (소수까지) */
  beat(perf?: number) { const k = this.cur; return k ? k.at(this.heard(perf)) / k.grid : performance.now() / 600; }
  /** 한 박의 길이 (초) */
  get spb() { const k = this.cur; if (!k) return 0.6; const q = k.at(this.heard()); return Math.max(0.2, k.timeOf(q + k.grid) - k.timeOf(q)); }
  /** 마디 안에서 몇 번째 박인지, 마디의 박 수 */
  get inBar() { const k = this.cur; if (!k) return { i: 0, n: 4, f: 0 }; const q = k.at(this.heard()), s = k.segAt(q), b = (((q - s.q0) % k.piece.bar) + k.piece.bar) % k.piece.bar, n = Math.max(1, Math.round(k.piece.bar / k.grid)); return { i: Math.floor(b / k.grid), n, f: (b / k.grid) % 1 }; }
  /** 박에 얼마나 맞았나: 2 정박, 1 근접, 0 어긋남. 반박도 half면 인정 */
  judge(perf: number, half = false): Judged { return this.off(perf, half).j; }
  off(perf: number, half = false): { j: Judged; d: number } { if (!this.playing) return { j: 0, d: 1 }; const b = this.beat(perf), g = half ? 0.5 : 1, d = (b / g - Math.round(b / g)) * g * this.spb, a = Math.abs(d), k = this.ease * Math.min(1, this.spb / 0.5); return { j: a <= 0.095 * k ? 2 : a <= 0.17 * k ? 1 : 0, d }; }
  /** 지금 울리는 화음 */
  chord(lo: number, hi: number, n = 4) { return this.cur ? this.cur.chord(this.cur.at(this.heard()), lo, hi, n) : [50, 57, 62, 66].filter((k) => k >= lo && k <= hi); }
  set level(v: number) { if (this.cur) this.cur.level = sat(v); }
  get level() { return this.cur?.level ?? 0; }
  update(dt: number) { this.cur?.pump(dt); for (const o of this.old) o.pump(dt); if (this.old.length) this.old = this.old.filter((o) => !o.ended); void this.lastT; void this.lastP; }
}
export const known = (i: string) => !!INST[i];
