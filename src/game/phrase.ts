import { clamp, sat } from '../core/math.ts';
import { COL } from '../gfx/vfx.ts';
import { el } from '../ui/ui.ts';
import type { App } from './app.ts';
import type { Live } from './folk.ts';
import { by, T } from './lines.ts';

/** 악구 하나. notes는 [몇 번째 박, 음], bed는 상대가 받쳐 주는 음 [박, 악기, 음, 세기] */
type Score = { name: string; sub: string; inst: string; mode?: string; len?: number; bpm: number; /** 한 바퀴의 박 */ beats: number; bar: number; notes: [number, number][]; /** 따라 하는 바퀴 수 */ reps: number; /** 바퀴마다의 빠르기 */ tempo?: number[]; /** 바퀴마다 눈금이 보이는 정도 */ show?: number[]; bed?: [number, string, number, number][]; /** 상대가 일부러 틀리는 바퀴 */ slip?: number; tip: string };
export const SCORES = {
  bruno: { name: '비워 둔 넷째 박', sub: 'Timpani · ritenuto', inst: 'timp', len: 0.5, bpm: 108, beats: 4, bar: 4, notes: [[0, 50], [1, 50], [2, 45]], reps: 4, tempo: [1, 0.94, 0.86, 0.77, 0.67], bed: [[0, 'cb', 38, 0.4]], tip: '넷째 박은 누르지 않습니다. 마디마다 느려집니다' },
  clara: { name: '반 박 늦은 셋째 음', sub: 'Violino II · rubato', inst: 'vn2', len: 0.7, bpm: 92, beats: 4, bar: 4, notes: [[0, 69], [1, 74], [2.5, 73]], reps: 4, bed: [[0, 'vc', 50, 0.4], [2, 'va', 57, 0.34]], tip: '셋째 음은 반 박 늦게 떨어집니다' },
  fritz: { name: '두 박을 쉬는 바닥 음', sub: 'Corno · pesante', inst: 'hn', len: 0.8, bpm: 96, beats: 6, bar: 6, notes: [[0, 50], [0.5, 57], [1, 62], [4, 38]], reps: 4, bed: [[4, 'timp', 38, 0.4]], tip: '셋이 치솟고, 두 박을 쉬고, 낮은 음 하나' },
  marta: { name: '온쉼표 뒤의 라', sub: 'Oboe · tacet', inst: 'ob', len: 1.7, bpm: 100, beats: 8, bar: 4, notes: [[4, 69]], reps: 4, show: [1, 1, 0.55, 0.22, 0], bed: [[0, 'vc', 45, 0.22]], tip: '한 마디를 통째로 쉬고, 다음 첫 박에 한 번. 눈금은 점점 사라집니다' },
  liesl: { name: '셋을 세는 춤', sub: 'Tempo di valse', inst: 'fl', len: 0.4, bpm: 150, beats: 12, bar: 3, notes: [[0, 74], [1, 78], [2, 81], [3, 79], [6, 73], [7, 76], [8, 79], [9, 78]], reps: 3, slip: 2, bed: [[0, 'vc', 50, 0.5], [1, 'va', 62, 0.26], [2, 'va', 62, 0.26], [3, 'vc', 45, 0.5], [4, 'va', 61, 0.26], [5, 'va', 61, 0.26], [6, 'vc', 45, 0.5], [7, 'va', 61, 0.26], [8, 'va', 61, 0.26], [9, 'vc', 50, 0.5], [10, 'va', 62, 0.26], [11, 'va', 62, 0.26]], tip: '한 마디는 세 박을 모두, 다음 마디는 첫 박만' },
} satisfies Record<string, Score>;
export type PhraseId = keyof typeof SCORES;
/** 띠 위의 음 하나. st: 0 기다림, 1 스침, 2 정박, 3 놓침 */
type Ev = { t: number; k: number; mine: boolean; st: 0 | 1 | 2 | 3; at: number; rep: number; rang: boolean };
type Tick = { t: number; b: number; rep: number; rest: boolean };
const PASS = 0.6;

/** 악구: 한 사람과 마주 서서 짧은 마디를 주고받는다. 누르는 박만큼 비우는 박이 중요하다 */
export class Phrase {
  private a: App; private box: HTMLElement; private c: HTMLCanvasElement; private g: CanvasRenderingContext2D; private head: HTMLElement; private tip: HTMLElement; private S: Score | null = null; private ev: Ev[] = []; private ticks: Tick[] = []; private bed: { t: number; i: string; k: number; v: number; rang: boolean }[] = []; private end = 0; private from = 0; private slipAt = 0; private wrong = 0; private loose = 1; private bad: number[] = []; private done: ((r: number | null) => void) | null = null; private live: Live | null = null; private word = { s: '', t: 0 }; on = false;
  constructor(a: App) { this.a = a; this.box = el('div', 'phrase', '<h3></h3><canvas></canvas><p></p>', a.ui.root); this.head = this.box.querySelector('h3')!; this.tip = this.box.querySelector('p')!; this.c = this.box.querySelector('canvas')!; this.g = this.c.getContext('2d')!; }
  /** 함께 맞춰 본다. 끝까지 맞으면 참, 물러나면 거짓 */
  async play(id: PhraseId, l: Live): Promise<boolean> {
    const a = this.a, g = a.game, pl = g.pl, S: Score = SCORES[id]; if (this.on) return false; this.on = true; this.live = l; this.S = S; a.scene(true); a.ui.talking = true; a.music.hold = 'phrase'; g.k.stop(0.6); pl.go('scene'); pl.sceneClip = g.db.has('Conduct_Loop') ? 'Conduct_Loop' : 'Idle_Loop'; a.folk.frame(l); await g.eng.load(new Set([S.inst, ...(S.bed ?? []).map((b) => b[1])])); let ok = false;
    for (let n = 0; this.on; n++) {
      this.head.innerHTML = `${S.name}<i>${S.sub}</i>`; this.tip.innerHTML = a.ui.tx(`${S.tip}<br><small>{use} 짚기 &nbsp; {roll} 그만두기</small>`); this.box.classList.add('on'); this.lay(S, 1 + Math.min(n, 3) * 0.3); const r = await new Promise<number | null>((q) => (this.done = q)); this.done = null; if (!this.on || r === null) break; if (r >= PASS) { ok = true; await a.wait(0.9); break; }
      this.box.classList.remove('on'); a.ui.talking = false; const again = await a.ui.ask(S.name, 'ancora una volta', `<p>${this.wrong > 2 ? '쉬는 박에 손이 먼저 나갔습니다.' : '아직 숨이 맞지 않습니다.'}<br>조금 더 너그럽게 기다려 줍니다.</p>`, '한 번 더 맞춘다', '다음에'); g.inp.on = false; if (!this.on || !again) break; a.ui.talking = true;
    }
    this.stop(); return ok;
  }
  /** 띠에 음을 늘어놓는다. 첫 바퀴는 들려주는 바퀴 */
  private lay(S: Score, loose: number) {
    const c = this.a.game.ctx.currentTime; let t = c + 1.3; this.ev = []; this.ticks = []; this.bed = []; this.bad = []; this.wrong = 0; this.loose = loose; this.slipAt = 0; this.from = 1e9; for (let r = 0; r <= S.reps; r++) { const q = 60 / (S.bpm * (S.tempo?.[r] ?? 1)); if (r === 1) this.from = t - q * 0.6; if (S.slip === r) { this.slipAt = t; t += q * S.bar; } for (const [b, k] of S.notes) this.ev.push({ t: t + b * q, k, mine: r > 0, st: 0, at: 0, rep: r, rang: false }); for (let b = 0; b < S.beats; b++) this.ticks.push({ t: t + b * q, b: b % S.bar, rep: r, rest: !S.notes.some((n) => n[0] >= b && n[0] < b + 1) }); for (const [b, i, k, v] of S.bed ?? []) this.bed.push({ t: t + b * q, i, k, v, rang: false }); t += S.beats * q; } this.end = t + 0.35;
  }
  /** 다음에 짚어야 할 때까지 남은 시간 (시험이 본다) */
  get due() { const n = this.a.game.k.heard(), e = this.ev.find((x) => x.mine && !x.st); return e ? e.t - n : 99; }
  update(dt: number) {
    if (!this.on || !this.done || !this.S) return; const a = this.a, g = a.game, inp = g.inp, S = this.S, now = g.k.heard(), c = g.ctx.currentTime, W = 0.17 * g.k.ease * this.loose; if (inp.hit('roll') || inp.hit('menu')) { this.done(null); return; }
    for (const e of this.ev) if (!e.mine && !e.rang && e.t < c + 0.14) { e.rang = true; g.sfx.note(S.inst, e.k, 0.72, S.len ?? 0.5, S.mode ?? 'sus', Math.max(0, e.t - c)); } for (const b of this.bed) if (!b.rang && b.t < c + 0.14) { b.rang = true; g.sfx.note(b.i, b.k, b.v, 0.45, b.i === 'timp' ? 'sus' : 'pizz', Math.max(0, b.t - c)); }
    if (this.slipAt && now > this.slipAt) { this.slipAt = 0; a.ui.caption(T('q_liesl_slip_01'), 2, by('q_liesl_slip_01')); }
    const at = inp.hit('use', 200) || inp.hit('jump', 200) || inp.hit('attack', 200); if (at && now > this.from) this.tap(g.k.heard(at), W); for (const e of this.ev) if (e.mine && !e.st && now > e.t + W) { e.st = 3; e.at = now; }
    this.word.t -= dt; this.draw(now); if (now > this.end) { const M = this.ev.filter((e) => e.mine), n = M.reduce((s, e) => s + (e.st === 2 ? 1 : e.st === 1 ? 0.85 : 0), 0) - this.wrong * 0.5; this.done(n / M.length); }
  }
  private tap(t: number, W: number) {
    const a = this.a, g = a.game, S = this.S!; let b: Ev | null = null; for (const e of this.ev) if (e.mine && !e.st && Math.abs(e.t - t) < W && (!b || Math.abs(e.t - t) < Math.abs(b.t - t))) b = e; if (!b) { this.wrong++; this.bad.push(t); g.sfx.note('cb', 28, 0.3, 0.1, 'pizz'); this.word = { s: '쉬는 박', t: 0.6 }; return; }
    b.st = Math.abs(b.t - t) < W * 0.56 ? 2 : 1; b.at = t; this.word = { s: b.st === 2 ? '정박' : '스침', t: 0.6 }; g.sfx.note(S.inst, b.k, b.st === 2 ? 0.86 : 0.6, S.len ?? 0.5, S.mode ?? 'sus'); const p = g.pl.p; g.vfx.ring(p, 0.4, b.st === 2 ? 3.4 : 2.2, 0.6, b.st === 2 ? COL.gold : COL.white, 0.8); if (b.st === 2 && this.live) g.vfx.notes({ x: (p.x + this.live.d.x) / 2, y: p.y + 1.5, z: (p.z + this.live.d.z) / 2 }, 4, [COL.gold, COL.white], 0.26);
  }
  private draw(now: number) {
    const c = this.c, g = this.g, S = this.S!, d = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; if (!w) return; if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); const x0 = w * 0.27, v = w * 0.2, gap = h * 0.1, y0 = h * 0.52, X = (t: number) => x0 + (t - now) * v, ks = S.notes.map((n) => n[1]), lo = Math.min(...ks), hi = Math.max(...ks), Y = (k: number) => y0 + gap * 1.5 - (hi > lo ? (k - lo) / (hi - lo) : 0.5) * gap * 3, F = g.createLinearGradient(0, 0, w, 0); F.addColorStop(0, '#0000'); F.addColorStop(0.1, '#000'); F.addColorStop(0.88, '#000'); F.addColorStop(1, '#0000');
    const vis = (r: number) => S.show?.[r] ?? 1; g.lineWidth = 1.2; g.strokeStyle = '#4a3a3466'; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(0, y0 + i * gap); g.lineTo(w, y0 + i * gap); g.stroke(); }
    for (const t of this.ticks) { const x = X(t.t); if (x < -20 || x > w + 20) continue; const A = vis(t.rep); if (!A) continue; g.globalAlpha = A; g.strokeStyle = t.b ? '#4a3a3438' : '#4a3a34aa'; g.lineWidth = t.b ? 1 : 1.8; g.beginPath(); g.moveTo(x, y0 - gap * 2); g.lineTo(x, y0 + gap * 2); g.stroke(); if (t.rest) { g.strokeStyle = g.fillStyle = '#4a3a34a0'; g.lineWidth = gap * 0.2; g.lineCap = g.lineJoin = 'round'; const q = gap * 0.5; g.beginPath(); g.moveTo(x - q * 0.4, y0 - q * 1.6); g.lineTo(x + q * 0.4, y0 - q * 0.6); g.lineTo(x - q * 0.35, y0 + q * 0.2); g.lineTo(x + q * 0.45, y0 + q * 1.1); g.quadraticCurveTo(x - q * 0.7, y0 + q * 0.6, x, y0 + q * 1.9); g.stroke(); } }
    g.globalAlpha = 1; const xs = X(this.from); if (xs > 0) { g.fillStyle = '#a8741f18'; g.fillRect(0, y0 - gap * 2.6, Math.min(w, xs), gap * 5.2); if (xs > 60) { g.fillStyle = '#8a5410'; g.font = `${gap * 1.15}px "Gowun Batang"`; g.textAlign = 'right'; g.fillText('듣는 마디', Math.min(w * 0.86, xs - 12), y0 - gap * 3.1); } }
    g.strokeStyle = '#a92f39'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x0, y0 - gap * 2.9); g.lineTo(x0, y0 + gap * 2.9); g.stroke();
    for (const e of this.ev) { const x = X(e.t); if (x < -30 || x > w + 30) continue; const y = Y(e.k), A = e.st ? 1 : vis(e.rep), r = gap * 0.62, s = e.st === 1 || e.st === 2 ? 1 + 0.5 * sat(1 - (now - e.at) * 4) : 1; if (!A) continue; g.globalAlpha = e.st === 3 ? 0.32 : A; g.fillStyle = g.strokeStyle = e.st === 2 ? '#c07a10' : e.st === 1 ? '#8d6b3c' : e.st === 3 ? '#6b5c58' : e.mine ? '#231c22' : '#7a5a34'; g.save(); g.translate(x, y); g.scale(s, s); g.beginPath(); g.ellipse(0, 0, r, r * 0.74, -0.4, 0, 6.2832); g.fill(); g.lineWidth = gap * 0.17; g.beginPath(); g.moveTo(r * 0.9, -r * 0.2); g.lineTo(r * 0.9, -gap * 2.5); g.stroke(); g.restore(); } g.globalAlpha = 1;
    g.strokeStyle = '#a92f39'; g.lineWidth = 2.4; for (const t of this.bad) { const x = X(t), q = gap * 0.45; if (x < 0) continue; g.beginPath(); g.moveTo(x - q, y0 - q); g.lineTo(x + q, y0 + q); g.moveTo(x + q, y0 - q); g.lineTo(x - q, y0 + q); g.stroke(); }
    if (this.word.t > 0) { g.globalAlpha = clamp(this.word.t * 3, 0, 1); g.fillStyle = this.word.s === '정박' ? '#a8640a' : '#5a4a48'; g.font = `700 ${gap * 1.3}px "Gowun Batang"`; g.textAlign = 'center'; g.fillText(this.word.s, x0, y0 + gap * 4.1); g.globalAlpha = 1; } g.globalCompositeOperation = 'destination-in'; g.fillStyle = F; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
  }
  /** 물러난다 */
  stop() { if (!this.on) return; const a = this.a, g = a.game; this.on = false; this.S = null; this.live = null; this.box.classList.remove('on'); a.ui.talking = false; const d = this.done; this.done = null; d?.(null); g.cam.stop(); if (g.pl.state === 'scene') g.pl.go('ground'); a.scene(false); a.music.release(2); g.pl.rig.smile = a.glad(); }
}
