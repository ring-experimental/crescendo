import * as THREE from 'three';
import type { Anims } from '../actors/anim.ts';
import type { Cast } from '../actors/rig.ts';
import type { Conductor, Judged } from '../audio/conductor.ts';
import type { Sfx } from '../audio/sfx.ts';
import type { Input } from '../core/input.ts';
import { clamp, damp, lerp, rand, sat, wrapPi } from '../core/math.ts';
import type { Cam } from '../game/camera.ts';
import type { Player } from '../game/player.ts';
import type { Stage } from '../gfx/stage.ts';
import { COL, P, type Vfx } from '../gfx/vfx.ts';
import type { Solids } from '../world/solids.ts';
import { makeBody } from './bodies.ts';
import { type Atk, Foe, SPECS } from './foe.ts';

type V3 = THREE.Vector3; const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** 셈여림 일곱 단계 */
export const DYN = ['pp', 'p', 'mp', 'mf', 'f', 'ff', 'fff'] as const;
export type FightEvent = { k: 'judge'; j: Judged; what: string } | { k: 'level'; l: number; up: boolean } | { k: 'spot'; foe: Foe } | { k: 'kill'; foe: Foe } | { k: 'hurt'; n: number } | { k: 'dead' } | { k: 'parry'; j: Judged } | { k: 'tutti' } | { k: 'charge'; n: number } | /** 수호자의 대목: 기술 이름, 국면, 기절, 큰 빈틈, 고요 */ { k: 'boss'; id: string; what: string; ph: number };
/** 한 번의 칼질: 동작의 from초에서 시작해 hit초에 닿고 end초에 풀린다 */
type Cut = { clip: string; from: number; hit: number; end: number; sp: number; dmg: number; reach: number; arc: number; push: number; heavy?: boolean };
const COMBO: Cut[] = [
  { clip: 'Sword_Regular_A', from: 0.12, hit: 0.27, end: 0.43, sp: 1.2, dmg: 13, reach: 2.5, arc: 1.2, push: 1 },
  { clip: 'Sword_Regular_B', from: 0.12, hit: 0.27, end: 0.53, sp: 1.2, dmg: 13, reach: 2.5, arc: 1.2, push: 1 },
  { clip: 'Sword_Regular_C', from: 0.52, hit: 0.67, end: 1.05, sp: 1.2, dmg: 16, reach: 2.7, arc: 1.5, push: 1.3 },
  { clip: 'Sword_Attack', from: 0.21, hit: 0.4, end: 0.86, sp: 1.35, dmg: 28, reach: 3, arc: 1.9, push: 2.6, heavy: true },
];
const HEAVY: Cut = { clip: 'Sword_Attack', from: 0.24, hit: 0.4, end: 0.95, sp: 1.1, dmg: 30, reach: 3.2, arc: 3.2, push: 3, heavy: true };
/** 적이 던진 피해 하나. 잠깐 묵혀 두어 조금 늦은 패링도 받아 준다 */
type Pend = { foe: Foe | null; dmg: number; kind: Atk['kind']; at: number; perf: number; x: number; z: number; jump?: boolean };
type Wave = { x: number; y: number; z: number; r: number; sp: number; max: number; dmg: number; hit: boolean; v: ReturnType<Vfx['shock']>; foe: Foe | null };
export type Shot = { p: V3; v: V3; hero: boolean; dmg: number; life: number; r: number; tgt: Foe | null; kind: 'note' | 'feather' | 'rock' | 'ink' | 'ice'; j: Judged; foe: Foe | null; mesh?: THREE.Object3D; g?: number; blast?: number };
export type Haz = { shape: 0 | 1 | 2 | 3; x: number; z: number; y: number; yaw: number; w: number; d: number; ang?: number; inner?: number; beat: number; dmg: number; kind: Atk['kind']; foe: Foe | null; fx?: 'slam' | 'bolt' | 'ink' | 'rock' | 'ice' | 'none'; wave?: { r: number; sp: number; dmg: number }; tele?: { cancel: () => void }; done?: boolean; hit?: () => void; own?: boolean };

/** 싸움터: 주인공의 공격과 방어, 셈여림, 적들의 차례를 맡는다 */
export class Fight {
  pl: Player; sol: Solids; cam: Cam; vfx: Vfx; sfx: Sfx; k: Conductor; st: Stage; scene: THREE.Scene; db: Anims; cast: Cast;
  foes: Foe[] = []; frame = 0; time = 0; /** 끊기지 않는 박 번호 */ beat = 0; spb = 0.6; /** 셈여림 0..7 */ cres = 0; /** 그 땅의 바탕 셈여림 */ floorLv = 0; on: (e: FightEvent) => void = () => {}; lock: Foe | null = null; private lockP = V(); target: Foe | null = null; inCombat = false; private calm = 0; private quiet = 0;
  private act: { cut: Cut; n: number; t: number; j: Judged; done: boolean; tgt: Foe | null; fin: boolean; ch: number } | null = null; private step = 0; private comboT = 0; private charge: { t: number; b: number; n: number } | null = null; private holdT = 0; guard = false; guardAt = -1e9; private guardCd = 0; private pend: Pend[] = []; waves: Wave[] = []; shots: Shot[] = []; hz: Haz[] = []; private plunge: { tgt: Foe | null; h: number; j: Judged; t: number } | null = null; stopT = 0; slowT = 0; boost = 0; private shotT = 0; private shotN = 0; private turn = -1; private tut = 0; private a = V(); private b = V(); tipY = 1.1; hits = 0; perfects = 0; streak = 0; best = 0; busy = false; /** 피해 배율 (난이도) */ hard = 1; /** 되찾은 악장이 주는 힘: 공격 배율, 세 음 피치카토, 유성 강하 */ power = 1; triple = false; meteor = false; stomp = false; /** 투티를 부를 수 있는 셈여림 */ tutAt = 6; boss: Foe | null = null; private healT = 0; /** 지금 칼자취를 남기는 적 */ striker: Foe | null = null;
  constructor(o: { pl: Player; sol: Solids; cam: Cam; vfx: Vfx; sfx: Sfx; k: Conductor; st: Stage; scene: THREE.Scene; db: Anims; cast: Cast }) { Object.assign(this, o); this.pl = o.pl; this.sol = o.sol; this.cam = o.cam; this.vfx = o.vfx; this.sfx = o.sfx; this.k = o.k; this.st = o.st; this.scene = o.scene; this.db = o.db; this.cast = o.cast; const w = o.pl.rig.by.weapon; if (w) { const bx = new THREE.Box3(), M = new THREE.Matrix4().copy(w.matrixWorld).invert(); w.updateWorldMatrix(true, true); M.copy(w.matrixWorld).invert(); w.traverse((m) => { const g = (m as THREE.Mesh).geometry; if (g) { g.computeBoundingBox(); bx.union(g.boundingBox!.clone().applyMatrix4(m.matrixWorld).applyMatrix4(M)); } }); this.tipY = bx.max.y; } }
  get level() { return Math.min(6, Math.floor(this.cres)); }
  /** 셈여림을 0..1로 */
  get lv() { return sat(this.cres / 6.6); }
  /** 손을 뗀 카메라가 돌아볼 쪽 */
  get aim() { const f = this.boss?.alive && !this.boss.hidden ? this.boss : this.target ?? (this.inCombat ? this.foes.filter((x) => x.alive && x.aware >= 1).sort((a, b) => a.dist - b.dist)[0] : null); return f && f.dist > 0.8 ? Math.atan2(f.p.x - this.pl.p.x, f.p.z - this.pl.p.z) : null; }
  until(b: number) { return (b - this.beat) * this.spb; }
  /** 그 박에 들리게 하려면 몇 초 뒤에 소리를 내야 하나 */
  lead(b: number) { return this.until(b) - (this.k.playing ? this.k.lag : 0.03); }
  add(f: Foe) { this.foes.push(f); this.scene.add(f.b.root); return f; }
  async spawn(id: string, x: number, z: number, yaw = rand(-3, 3), o: { y?: number; elite?: boolean; scale?: number } = {}) { const b = await makeBody(this.cast, id, this.db, this.st, { scale: (o.scale ?? 1) * (o.elite ? 1.14 : 1) }); const y = this.sol.floor(x, z, o.y ?? 400, 0).y; return this.add(new Foe(this, SPECS[id], b, V(x, y + (SPECS[id].fly ? 3 : 0), z), yaw, o.elite)); }
  remove(f: Foe) { f.cancel(); f.b.dispose(); f.gone = true; if (this.lock === f) this.lock = null; if (this.striker === f) { this.striker = null; this.vfx.trail2.stop(); } const i = this.foes.indexOf(f); if (i >= 0) this.foes.splice(i, 1); }
  clear() { for (const f of [...this.foes]) this.remove(f); for (const w of this.waves) w.v.end(); this.waves = []; for (const s of this.shots) s.mesh?.removeFromParent(); this.shots = []; for (const h of this.hz) h.tele?.cancel(); this.hz = []; this.pend = []; this.vfx.clear(); this.lock = this.boss = null; this.inCombat = false; this.calm = 0; }

  // ── 셈여림 ──
  gain(n: number) { const a = this.level; this.cres = clamp(this.cres + n, 0, 7); this.quiet = 0; const b = this.level; if (a !== b) { this.on({ k: 'level', l: b, up: b > a }); this.sfx.level(b > a, b / 6); if (b > a) this.vfx.ring(this.pl.p, 0.6, 2.4 + b * 0.5, 0.5, b === 6 ? COL.gold : COL.white, 0.7); } }
  /** 몸놀림이 박에 맞았을 때 (도약, 낙법, 회피, 오선줄) */
  moved(kind: string, q: number, p: V3) {
    this.on({ k: 'judge', j: q as Judged, what: kind }); if (kind === 'dodge') this.dodged(q); else if (q === 2) { this.gain(kind === 'roll' ? 0.7 : 0.35); this.sfx.accent(2, 1, this.lv * 0.7); this.vfx.notes(p, 5); } else if (q === 1) this.gain(0.12);
  }
  private dodged(q: number) { this.sfx.dodge(q); const near = this.foes.some((f) => f.alive && f.state === 'wind' && Math.abs(this.until(f.hitBeat)) < 0.34 && f.dist < 7) || this.waves.some((w) => Math.abs(w.r - Math.hypot(this.pl.p.x - w.x, this.pl.p.z - w.z)) < 2.4) || this.hz.some((h) => Math.abs(this.until(h.beat)) < 0.34 && this.inside(h, this.pl.p.x, this.pl.p.z, 1)); if (near && q) { this.gain(q === 2 ? 0.8 : 0.4); this.boost = 2.2; this.vfx.ring(this.pl.p, 0.4, 3, 0.5, COL.ice, 0.9); if (q === 2) { this.slowT = 0.22; this.sfx.accent(2, 2, this.lv); } } else if (q === 2) this.gain(0.2); }

  // ── 시계 ──
  private clock(dt: number) { this.frame++; this.time += dt; this.spb = clamp(this.k.spb, 0.25, 1.4); let n = this.beat + dt / this.spb; const f = this.k.beat(); let e = f - n; e -= Math.round(e); n += e; this.beat = n > this.beat || this.beat - n > 0.4 ? n : this.beat; }

  /** 한 화면마다. dt는 실제 시간, 돌려주는 값은 몸에 쓸 시간의 빠르기 */
  begin(dt: number) { this.clock(dt); this.stopT = Math.max(0, this.stopT - dt); this.slowT = Math.max(0, this.slowT - dt); return this.stopT > 0 ? 0.06 : this.slowT > 0 ? 0.35 : 1; }
  /** 주인공이 움직이기 전에: 입력을 읽는다 */
  input(dt: number, inp: Input) {
    const pl = this.pl, s = pl.state; this.comboT -= dt; this.guardCd -= dt; this.shotT -= dt; this.boost = Math.max(0, this.boost - dt / this.spb); this.tut = Math.max(0, this.tut - dt); if (!inp.on || this.busy || s === 'dead' || s === 'scene') { this.setGuard(false); this.charge = null; return; }
    if (inp.hit('lock')) this.toggleLock(); const free = s === 'ground'; if (inp.held('attack')) this.holdT += dt; else this.holdT = 0;
    if (inp.peek('tutti') && this.tut <= 0 && this.cres >= this.tutAt && (free || s === 'act')) { inp.hit('tutti'); this.tutti(); return; }
    // 강하: 공중이나 높은 곳에서
    if ((s === 'air' || s === 'glide' || s === 'climb' || (free && !this.act)) && inp.peek('attack', 200)) { const t = this.below(s !== 'ground'); if (t !== undefined) { const at = inp.hit('attack', 200); this.dropOn(t, this.k.judge(at)); return; } }
    if (free) { if (inp.peek('attack', 220)) { const t = inp.hit('attack', 220); this.swing(t, this.dir(inp)); return; } if (inp.peek('heavy', 160)) { inp.hit('heavy'); this.startCharge(); return; } }
    if ((free || s === 'air' || s === 'climb') && inp.peek('shoot', 160) && this.shotT <= 0) { const t = inp.hit('shoot', 160); this.pizz(t); }
    const g = inp.held('guard') && free; if (inp.peek('guard', 200) && (free || s === 'act')) { const t = inp.hit('guard', 200); if (this.guardCd <= 0) this.guardAt = t; this.guardCd = 0.28; if (s === 'act' && this.act?.done) { this.act = null; pl.actMove = null; pl.go('ground'); } } this.setGuard(g);
  }
  private setGuard(on: boolean) { if (on === this.guard) return; this.guard = on; const m = this.pl.rig.mix; if (on) { m.upper('Sword_Block', { fade: 0.08, speed: 0, from: 0.34 }); this.pl.speedK = 0.42; } else { m.endUpper(0.16); this.pl.speedK = 1; } }
  private dir(inp: Input) { const m = inp.move; if (Math.hypot(m.x, m.y) < 0.2) return null; const s = Math.sin(this.cam.heading), c = Math.cos(this.cam.heading); return Math.atan2(s * m.y - c * m.x, c * m.y + s * m.x); }

  // ── 겨냥 ──
  /** 바라보거나 밀고 있는 쪽의 가장 알맞은 적 */
  pick(range: number, yaw: number, wide = 1.5): Foe | null { let b: Foe | null = null, bs = 1e9; const p = this.pl.p; for (const f of this.foes) { if (!f.alive || f.hidden || f.dormant) continue; const dx = f.p.x - p.x, dz = f.p.z - p.z, d = Math.hypot(dx, dz) - f.s.r; if (d > range || Math.abs(f.p.y - p.y) > Math.max(3, range * 0.6)) continue; const a = Math.abs(wrapPi(Math.atan2(dx, dz) - yaw)); if (a > wide && d > 1.2) continue; const s = d + a * 2.4 + (f === this.lock ? -6 : 0) + (f.aware < 1 ? 1.5 : 0); if (s < bs) { bs = s; b = f; } } return b; }
  toggleLock(next = false) { const list = this.foes.filter((f) => f.alive && !f.hidden && f.p.distanceTo(this.pl.p) < 32); if (this.lock && !next && list.length < 2) { this.setLock(null); return; } const y = this.cam.yaw; let b: Foe | null = null, bs = 1e9; for (const f of list) { if (f === this.lock) continue; const a = Math.abs(wrapPi(Math.atan2(f.p.x - this.pl.p.x, f.p.z - this.pl.p.z) - y)); if (a > 1.2 && !next) continue; const s = a * 9 + f.dist * 0.5; if (s < bs) { bs = s; b = f; } } if (this.lock && !b) this.setLock(null); else if (b) this.setLock(b); }
  setLock(f: Foe | null) { if (f !== this.lock) this.sfx.ui('move'); this.lock = f; if (!f) this.cam.lock = null; }

  // ── 칼질 ──
  private face(tgt: Foe | null, dir: number | null) { const p = this.pl; if (tgt) p.yaw = Math.atan2(tgt.p.x - p.p.x, tgt.p.z - p.p.z); else if (dir !== null) p.yaw = dir; }
  /** 정한 거리만큼 미끄러져 다가간다. 벼랑이면 멈춘다 */
  private lunge(tgt: Foe | null, t: number, base: number) { const p = this.pl; let d = base; if (tgt) d = clamp(Math.hypot(tgt.p.x - p.p.x, tgt.p.z - p.p.z) - tgt.s.r - 0.95, -0.2, 3.4); const sx = Math.sin(p.yaw), sz = Math.cos(p.yaw); for (let s = 0.4; s <= d + 0.3; s += 0.4) if (this.sol.floor(p.p.x + sx * s, p.p.z + sz * s, p.p.y + 0.6, 0.1).y < p.p.y - 1.2) { d = Math.max(0, s - 0.7); break; } const v = (d * 9) / (1 - Math.exp(-9 * t)); p.v.set(sx * v, 0, sz * v); }
  swing(t: number, dir: number | null) {
    const pl = this.pl, j = this.boost > 0 ? 2 : this.k.judge(t); if (this.comboT <= 0) this.step = 0; const n = this.step, c = COMBO[n], fin = n === 3, tgt = this.lock && this.lock.alive && this.lock.dist < 5.5 ? this.lock : this.pick(4.6, dir ?? pl.yaw, dir === null ? 2.2 : 1.3); this.setGuard(false); this.act = { cut: c, n, t: 0, j, done: false, tgt, fin, ch: 0 }; this.step = (n + 1) % 4; this.face(tgt, dir); pl.go('act'); pl.actMove = (dt, inp, w) => this.acting(dt, inp, w); this.lunge(tgt, (c.hit - c.from) / c.sp, 0.7); pl.rig.play(c.clip, { fade: 0.06, speed: c.sp, from: c.from, restart: true });
    this.sfx.swing(n, fin); this.sfx.accent(j, n, this.lv, fin); this.vfx.trail.start(j === 2 ? COL.gold : j === 1 ? COL.white : COL.grey, j === 2 ? 0.3 : 0.2); this.on({ k: 'judge', j, what: 'attack' }); if (!tgt) { if (j === 2 && this.cres < 2.5) this.gain(0.12); }
  }
  private acting(dt: number, inp: Input, w: { l: number; x: number; z: number }): boolean {
    const A = this.act, pl = this.pl; if (this.charge) return this.charging(dt, inp, w); if (!A) return true; A.t += dt; const c = A.cut, tc = (c.hit - c.from) / c.sp; if (inp.on && (inp.peek('roll', 160) || (inp.peek('sprint', 90) && w.l > 0.1)) && (A.done || A.t < tc * 0.6)) { this.endAct(); return true; }
    if (!A.done && A.t >= tc) { A.done = true; this.land(A); } if (A.done && inp.on) { if (A.t > tc + 0.07 && inp.peek('attack', 260)) { const t = inp.hit('attack', 260); this.comboT = 1; this.swing(t, this.dir(inp)); return false; } if (A.t > tc + 0.1 && inp.held('attack') && this.holdT > 0.42 && !A.ch) { this.endAct(); this.startCharge(); return false; } if (A.t > tc + 0.16 && (inp.peek('jump') || inp.peek('heavy'))) { this.endAct(); return true; } }
    if (A.t > (c.end - c.from) / c.sp + (A.fin ? 0.12 : 0.02) || (A.done && A.t > tc + 0.24 && w.l > 0.4)) { this.endAct(); return true; } return false;
  }
  private endAct() { this.act = null; this.comboT = this.spb * 1.25; this.vfx.trail.stop(); if (this.pl.speed < 1) this.pl.actEnd = 0.1; }
  /** 칼이 닿는 순간 */
  private land(A: NonNullable<Fight['act']>) {
    const c = A.cut, p = this.pl.p, y = this.pl.yaw, big = c.heavy; let n = 0; const mul = this.power * (A.j === 2 ? 1.6 : A.j === 1 ? 1.15 : 0.8) * (1 + this.level * 0.09) * (this.boost > 0 ? 1.35 : 1); this.boost = 0; for (const f of [...this.foes]) {
      if (!f.alive || f.hidden) continue; const dx = f.p.x - p.x, dz = f.p.z - p.z, d = Math.hypot(dx, dz), dy = f.p.y - p.y; if (d - f.s.r > c.reach + A.ch * 0.5 || dy > 2.9 || dy < -2 - f.s.h) continue; if (d > f.s.r + 0.7 && Math.abs(wrapPi(Math.atan2(dx, dz) - y)) > c.arc) continue; n++; const l = d || 1, dir = V(dx / l, 0, dz / l); this.a.set(f.p.x - dir.x * f.s.r * 0.8, f.p.y + Math.min(f.s.h * 0.62, 1.7 + Math.max(0, p.y - f.p.y)), f.p.z - dir.z * f.s.r * 0.8); f.hurt((c.dmg + A.ch * 20) * mul, A.j, dir, { push: c.push * (A.j === 2 ? 1.25 : 1), heavy: big, pop: A.ch > 1 ? 1 : 0 }); this.vfx.hit(this.a, A.j, V(dir.x, 0.35, dir.z), big ? 1.35 : 1); this.sfx.hit(big ? 1.1 : 0.7 + A.j * 0.12, this.a); }
    if (n) { this.hits++; this.streak = A.j === 2 ? this.streak + 1 : 0; this.best = Math.max(this.best, this.streak); if (A.j === 2) this.perfects++; this.gain(A.j === 2 ? 0.34 + (A.fin ? 0.2 : 0) : A.j === 1 ? 0.1 : -0.14); this.stopT = big ? 0.1 : A.j === 2 ? 0.065 : 0.035; this.cam.shake(big ? 1.5 : A.j === 2 ? 0.8 : 0.4, 0.18); if (A.j === 2 && this.level >= 3) this.heal(1.2); }
    if (big) { const q = this.a.set(p.x + Math.sin(y) * 1.4, p.y, p.z + Math.cos(y) * 1.4); this.vfx.ring(q, 0.4, 2.6 + A.ch, 0.4, A.j === 2 ? COL.gold : COL.white, 0.8); this.vfx.dust(q, 6, 1.2); if (!n) this.cam.shake(0.6, 0.14); if (this.stomp && A.fin && A.j === 2) this.stompAt({ x: q.x, y: q.y, z: q.z }); }
  }
  /** 산왕의 발걸음: 둘레의 적을 땅울림으로 띄운다 */
  private stompAt(q: { x: number; y: number; z: number }) { this.sfx.note('timp', this.sfx.chord(38, 50, 1)[0] ?? 41, 1, 0.8); this.sfx.note('bd', 0, 0.9); this.vfx.ring(q, 0.6, 7.5, 0.7, COL.gold, 1.2); this.vfx.ring(q, 0.3, 5, 0.9, [1.3, 0.7, 0.35], 0.9); this.vfx.dust(q, 18, 2); this.cam.shake(2.2, 0.3); for (const f of [...this.foes]) { if (!f.alive || f.hidden || f.s.fly) continue; const dx = f.p.x - q.x, dz = f.p.z - q.z, d = Math.hypot(dx, dz) || 1; if (d > 6.8 || Math.abs(f.p.y - q.y) > 2.5) continue; f.hurt(20 * this.power, 1, V(dx / d, 0, dz / d), { push: 1.6, heavy: true, pop: f.boss ? 0 : 1 }); this.vfx.hit(f.chest, 1, undefined, 0.8); } }
  // ── 늘임표: 눌러 모았다가 박에 맞춰 놓는다 ──
  private startCharge() { this.setGuard(false); this.act = null; this.charge = { t: 0, b: Math.ceil(this.beat + 0.3), n: 0 }; this.pl.go('act'); this.pl.actMove = (dt, inp, w) => this.acting(dt, inp, w); this.pl.rig.play('Sword_Attack', { fade: 0.14, speed: 0, from: 0.2, restart: true }); this.vfx.trail.stop(); }
  private charging(dt: number, inp: Input, w: { l: number; x: number; z: number }) {
    const C = this.charge!, pl = this.pl; C.t += dt; if (w.l > 0.1) { pl.v.x = damp(pl.v.x, w.x * 1.9, 14, dt); pl.v.z = damp(pl.v.z, w.z * 1.9, 14, dt); } const f = this.lock ?? this.pick(7, pl.yaw, 2.4); if (f) pl.yaw += wrapPi(Math.atan2(f.p.x - pl.p.x, f.p.z - pl.p.z) - pl.yaw) * Math.min(1, dt * 8); else if (w.l > 0.2) pl.yaw += wrapPi(Math.atan2(w.x, w.z) - pl.yaw) * Math.min(1, dt * 6);
    if (this.beat >= C.b && C.n < 3) { C.b++; C.n++; this.sfx.tick(true, 1.6); this.sfx.level(true, C.n / 3); this.vfx.pillar(pl.p, 0.7 + C.n * 0.18, 2.2, 0.8, C.n === 3 ? COL.gold : COL.white); this.on({ k: 'charge', n: C.n }); } if (Math.random() < dt * (4 + C.n * 8)) this.vfx.emit(this.a.copy(pl.p).setY(pl.p.y + 0.2), { n: 1, kind: [P.note, P.quarter], col: COL.gold, sp: 0.5, up: 1.8, size: 0.24, life: 0.9, box: 0.7 });
    if (inp.on && (inp.peek('roll', 160) || (inp.peek('sprint', 90) && w.l > 0.1))) { this.charge = null; this.pl.actEnd = 0; return true; } if (inp.held('attack') || inp.held('heavy')) return false; const j = this.k.judge(performance.now()), n = C.n; this.charge = null; const tgt = this.lock && this.lock.dist < 6 ? this.lock : this.pick(5.2, pl.yaw, 2.2); this.act = { cut: HEAVY, n: 3, t: 0, j, done: false, tgt, fin: true, ch: n }; this.face(tgt, null); this.lunge(tgt, 0.15, 1); pl.rig.play(HEAVY.clip, { fade: 0.04, speed: HEAVY.sp, from: HEAVY.from, restart: true }); this.sfx.swing(3, true); this.sfx.accent(j, 3, Math.max(0.4, this.lv), true); this.vfx.trail.start(j === 2 ? COL.gold : COL.white, 0.36); this.on({ k: 'judge', j, what: 'heavy' }); return false;
  }

  // ── 강하 ──
  /** 아래에 덮칠 적이 있는가. 공중이면 적이 없어도 내리꽂는다 (null) */
  private below(air: boolean): Foe | null | undefined { const p = this.pl.p; let b: Foe | null = null, bs = 1e9; for (const f of this.foes) { if (!f.alive || f.hidden) continue; const dy = p.y - (f.p.y + (f.s.fly ? 0 : 0)), d = Math.hypot(f.p.x - p.x, f.p.z - p.z); if (dy < (f.boss ? 3 : 2.4) || d > 3.5 + dy * 0.75 || d > 13) continue; const a = Math.abs(wrapPi(Math.atan2(f.p.x - p.x, f.p.z - p.z) - this.cam.yaw)); if (a > 1.7 && d > 2.5) continue; const c = f.chest, m = this.a.set((p.x + c.x) / 2, 0, (p.z + c.z) / 2), top = this.sol.floor(m.x, m.z, p.y + 2, 0).y; if (top > (p.y + 1.2 + c.y) / 2 + 1.6) continue; const s = d + a * 3; if (s < bs) { bs = s; b = f; } } if (b) return b; if (!air) return undefined; const h = p.y - this.sol.floor(p.x, p.z, p.y, 0).y; return h > 2.2 && h < 26 ? null : undefined; }
  dropOn(tgt: Foe | null, j: Judged) {
    const pl = this.pl, p = pl.p; let x: number, z: number; const yaw = tgt ? Math.atan2(tgt.p.x - p.x, tgt.p.z - p.z) : pl.yaw; if (tgt) { const d = Math.hypot(tgt.p.x - p.x, tgt.p.z - p.z), k = Math.max(0, d - tgt.s.r - 0.5) / Math.max(0.01, d); x = lerp(p.x, tgt.p.x, k); z = lerp(p.z, tgt.p.z, k); } else { x = p.x + Math.sin(yaw) * 2; z = p.z + Math.cos(yaw) * 2; } const y = this.sol.floor(x, z, p.y, 0).y, h = p.y - y, d = clamp(Math.sqrt(h / 11) * 0.62, 0.3, 1.1); this.setGuard(false); this.act = null; pl.actMove = null; this.plunge = { tgt, h, j, t: 0 };
    pl.script(p.clone(), V((p.x + x) / 2, p.y + 1.3, (p.z + z) / 2), V(x, y, z), d, 'ground', yaw, undefined); pl.inv = d + 0.3; const c = this.db.has('Plunge_Attack') ? 'Plunge_Attack' : 'Sword_Attack'; pl.rig.play(c, { fade: 0.1, speed: 0.24 / d, from: 0.12, restart: true }); this.sfx.move('dive'); this.sfx.accent(j, 2, this.lv); this.vfx.trail.start(j === 2 ? COL.gold : COL.white, 0.4); this.on({ k: 'judge', j, what: 'plunge' });
  }
  private dropped() {
    const D = this.plunge!, p = this.pl.p; this.plunge = null; this.vfx.trail.stop(); const R = (3 + Math.min(2.5, D.h * 0.12)) * (this.meteor ? 1.7 : 1); if (this.meteor) { this.vfx.pillar(p, 1.6, 9, 0.7, COL.ice); this.vfx.emit(p, { n: 34, kind: [P.spark, P.feather], col: [COL.ice, COL.white], sp: 13, up: 4, size: 0.42, life: 0.6, g: 6, drag: 2 }); } this.pl.rig.play('Sword_Attack', { fade: 0.04, speed: 1, from: 0.38, restart: true }); this.pl.go('act'); this.act = { cut: { ...HEAVY, from: 0.38, hit: 0.38, end: 0.95 }, n: 3, t: 0, j: D.j, done: true, tgt: null, fin: true, ch: 0 }; this.pl.actMove = (dt, inp, w) => this.acting(dt, inp, w); this.sfx.accent(D.j || 1, 3, Math.max(0.4, this.lv), true); this.sfx.hit(1.3, p); this.vfx.ring(p, 0.5, R + 1, 0.55, D.j === 2 ? COL.gold : COL.white, 1); this.vfx.dust(p, 14, 1.6); this.cam.shake(2, 0.3); this.stopT = 0.11; let n = 0;
    for (const f of [...this.foes]) { if (!f.alive || f.hidden) continue; const dx = f.p.x - p.x, dz = f.p.z - p.z, d = Math.hypot(dx, dz), l = d || 1; if (f !== D.tgt && (d - f.s.r > R || Math.abs(f.p.y - p.y) > 3)) continue; n++; const main = f === D.tgt, dmg = this.power * (this.meteor ? 1.35 : 1) * (main ? 46 + Math.min(20, D.h) * 5 : 24) * (D.j === 2 ? 1.5 : D.j ? 1.15 : 1), dir = V(dx / l, 0, dz / l); f.hurt(dmg, D.j || 1, dir, { push: main ? 0.4 : 2.4, heavy: true, pop: main ? 0 : 1 }); if (f.boss && main && f.alive) f.stagger(4); this.vfx.hit(f.chest, D.j || 1, V(dir.x, 0.8, dir.z), 1.5); } if (n) { this.gain(D.j === 2 ? 1.3 : 0.7); this.hits++; }
  }

  // ── 피치카토 ──
  private pizz(t: number) { const pl = this.pl, j = this.k.judge(t), tgt = this.lock?.alive ? this.lock : this.pick(32, this.cam.yaw, 0.7); this.shotT = Math.min(0.3, this.spb * 0.5); if (tgt && pl.state === 'ground' && pl.speed < 1) pl.yaw = Math.atan2(tgt.p.x - pl.p.x, tgt.p.z - pl.p.z); const o = pl.rig.world('hand_l', V()), d = tgt ? tgt.chest.clone().sub(o).normalize() : this.cam.c.getWorldDirection(V()); if (!tgt) { const c = this.cam.c.position, h = this.sol.ray(c.x, c.y, c.z, d.x, d.y, d.z, 60, 16), e = c.clone().addScaledVector(d, Math.min(60, h.t)); d.copy(e).sub(o).normalize(); } pl.rig.mix.upper(this.db.has('Spell_Simple_Shoot') ? 'Spell_Simple_Shoot' : 'OverhandThrow', { fade: 0.05, speed: 1.6 }); setTimeout(() => { if (!this.guard) pl.rig.mix.endUpper(0.2); }, 260); for (const a of this.triple ? [0, -0.3, 0.3] : [0]) { const q = d.clone(); q.x += Math.cos(pl.yaw) * a; q.z -= Math.sin(pl.yaw) * a; q.y += Math.abs(a) * 0.5; this.shots.push({ p: o.clone(), v: q.normalize().multiplyScalar(a ? 25 : 30), hero: true, dmg: this.power * (a ? 0.6 : 1) * (j === 2 ? 15 : j === 1 ? 10 : 7) * (1 + this.level * 0.06), life: 1.4, r: 0.35, tgt, kind: 'note', j, foe: null }); } this.sfx.pizz(j, this.shotN++); this.on({ k: 'judge', j, what: 'shot' }); if (j === 2) this.gain(0.12); }

  // ── 투티 ──
  private tutti() { const pl = this.pl; this.act = null; this.charge = null; this.setGuard(false); this.on({ k: 'tutti' }); this.sfx.tutti(); this.tut = 1.5; pl.inv = 2; pl.go('act'); let t = 0, hit = false; const c = this.db.has('Conduct_Big') ? 'Conduct_Big' : 'Spell_Simple_Enter'; pl.rig.play(c, { fade: 0.08, speed: 1.4, restart: true }); this.vfx.pillar(pl.p, 1.4, 5, 1.6, COL.gold); this.slowT = 0.3; pl.actMove = (dt) => { t += dt; if (!hit && t > 0.3) { hit = true; const p = pl.p; this.cam.shake(3.4, 0.6); this.stopT = 0.08; for (let i = 0; i < 4; i++) this.vfx.ring(p, 0.5 + i, 9 + i * 3, 0.8 + i * 0.16, i % 2 ? COL.white : COL.gold, 1.2); this.vfx.notes({ x: p.x, y: p.y + 1.4, z: p.z }, 40, [COL.gold, COL.white, COL.rose, COL.ice], 0.5); for (const f of [...this.foes]) { if (!f.alive || f.hidden) continue; const dx = f.p.x - p.x, dz = f.p.z - p.z, d = Math.hypot(dx, dz) || 1; if (d > 16 || Math.abs(f.p.y - p.y) > 12) continue; f.hurt((f.boss ? 130 : 110) * this.power, 2, V(dx / d, 0, dz / d), { push: 3, heavy: true, pop: 1 }); if (f.alive) f.stagger(f.boss ? 4 : 6); this.vfx.hit(f.chest, 2, undefined, 1.4); } for (const w of this.waves) w.hit = true; this.shots = this.shots.filter((s) => { if (!s.hero) { s.mesh?.removeFromParent(); this.vfx.notes(s.p, 2); return false; } return true; }); this.heal(18); this.cres = 3.6; this.on({ k: 'level', l: this.level, up: false }); } return t > 1.05; }; }
  heal(n: number) { if (this.pl.hp > 0) this.pl.hp = Math.min(this.pl.maxHp, this.pl.hp + n); }

  // ── 적의 타격 ──
  /** 적의 공격이 박에 떨어진 순간 */
  strike(f: Foe, a: Atk, _d: number) {
    const L = this.pl.p; if (a.area) { const q = a.area, h: Haz = { shape: q.shape, x: f.ar.x, z: f.ar.z, y: f.p.y, yaw: f.ar.yaw, w: q.w, d: q.d, ang: q.ang, beat: 0, dmg: a.dmg, kind: a.kind, foe: f }; if (a.kind === 'unblock') { const c = { x: h.x, y: f.p.y, z: h.z }; this.vfx.dust(c, 16, 1.8); this.vfx.ring(c, 0.4, q.w + 1, 0.4, COL.red, 0.8); this.vfx.ink(c, 10, 1.4); this.quake(c, 1.6); } if (this.inside(h, L.x, L.z, 0.25) && Math.abs(L.y - f.p.y) < 2.4) this.take(f, a.dmg, a.kind); }
    else if (a.act === 'dive') { if (f.p.distanceTo(this.pl.chest) < a.reach) this.take(f, a.dmg, a.kind); } else if (a.reach > 0) { const dx = L.x - f.p.x, dz = L.z - f.p.z, d = Math.hypot(dx, dz); if (d < a.reach + 0.3 && Math.abs(L.y - f.p.y) < 2.2 && (d < f.s.r + 0.5 || Math.abs(wrapPi(Math.atan2(dx, dz) - f.yaw)) < a.arc)) this.take(f, a.dmg, a.kind); }
    if (a.wave) this.shock(a.area ? f.ar.x : f.p.x, f.p.y, a.area ? f.ar.z : f.p.z, a.wave.r, a.wave.sp, a.wave.dmg, f);
  }
  quake(p: { x: number; y: number; z: number }, k: number) { const d = Math.hypot(p.x - this.pl.p.x, p.y - this.pl.p.y, p.z - this.pl.p.z); if (d < 34) this.cam.shake(k * (1 - d / 34), 0.32); }
  shock(x: number, y: number, z: number, max: number, sp: number, dmg: number, foe: Foe | null = null, r0 = 0.6, col = COL.red) { this.waves.push({ x, y, z, r: r0, sp, max, dmg, hit: false, v: this.vfx.shock({ x, y, z }, col), foe }); }
  hazard(h: Omit<Haz, 'y'> & { y?: number }) { const y = h.y ?? this.sol.floor(h.x, h.z, this.pl.p.y + 6, 0).y, H: Haz = { ...h, y }; H.tele = this.vfx.tele(h.shape, h.x, y, h.z, h.yaw, h.w, h.d, Math.max(0.1, this.until(h.beat)), { ang: h.ang, inner: h.inner, col: h.kind === 'unblock' ? COL.red : [2.2, 1.1, 0.3] }); this.hz.push(H); this.sfx.later(this.lead(h.beat), (q) => { if (!H.done) this.sfx.strike(H, q, true); }); return H; }
  /** 예고한 자리 안인가 */
  inside(h: Pick<Haz, 'shape' | 'x' | 'z' | 'yaw' | 'w' | 'd' | 'ang' | 'inner'>, x: number, z: number, pad = 0) { const dx = x - h.x, dz = z - h.z, d = Math.hypot(dx, dz); if (h.shape === 2) { const s = Math.sin(h.yaw), c = Math.cos(h.yaw), f = dx * s + dz * c, r = dx * c - dz * s; return f > -pad && f < h.d + pad && Math.abs(r) < h.w + pad; } if (d > h.w + pad) return false; if (h.shape === 1) return Math.abs(wrapPi(Math.atan2(dx, dz) - h.yaw)) < (h.ang ?? 1) + pad * 0.3; if (h.shape === 3) return d > h.w * (h.inner ?? 0.5) - pad; return true; }
  take(foe: Foe | null, dmg: number, kind: Atk['kind'], at?: { x: number; z: number }, jump = false) { const s = at ?? foe?.p ?? this.pl.p; this.pend.push({ foe, dmg, kind, at: this.time + 0.075, perf: performance.now(), x: s.x, z: s.z, jump }); }
  private resolve(h: Pend) {
    const pl = this.pl, p = pl.p; if (pl.state === 'dead' || pl.state === 'scene' || this.busy) return; if (pl.inv > 0) return; const yaw = Math.atan2(h.x - p.x, h.z - p.z), front = Math.abs(wrapPi(yaw - pl.yaw)) < 2 || Math.hypot(h.x - p.x, h.z - p.z) < 0.6, d = (this.guardAt - h.perf) / 1000, E = this.k.ease;
    if (h.kind !== 'unblock' && front && d > -0.24 * E && d < 0.09) { this.parry(h, Math.abs(d) < 0.12 * E ? 2 : 1, yaw); return; }
    const l = Math.hypot(p.x - h.x, p.z - h.z) || 1, dir = V((p.x - h.x) / l, 0, (p.z - h.z) / l); if (this.guard && front && h.kind !== 'unblock') { const hv = h.kind === 'heavy'; this.sfx.guard(p); this.vfx.hit(pl.chest.clone().addScaledVector(dir, -0.5), 0, undefined, 0.8); this.damage(h.dmg * (hv ? 0.45 : 0.22), true); pl.v.addScaledVector(dir, hv ? 7 : 3.4); this.gain(-0.3); this.cam.shake(0.7, 0.15); return; }
    this.vfx.ink(pl.chest, 12, 1.1, dir); this.damage(h.dmg, false, h.kind !== 'light', dir);
  }
  private parry(h: Pend, j: Judged, yaw: number) { const pl = this.pl, f = h.foe; this.on({ k: 'parry', j }); this.sfx.parry(j); pl.yaw = yaw; pl.inv = 0.25; this.guardAt = -1e9; const c = pl.chest.clone(); c.x += Math.sin(yaw) * 0.7; c.z += Math.cos(yaw) * 0.7; this.vfx.hit(c, 2, undefined, 1.5); this.vfx.ring(pl.p, 0.4, 3.4, 0.42, COL.gold, 1); this.stopT = 0.09; this.slowT = 0.24; this.cam.shake(1.2, 0.2); this.gain(j === 2 ? 1 : 0.5); this.streak++; this.boost = 2.2; this.pl.rig.mix.upper('Sword_Block', { fade: 0.03, speed: 1.6, from: 0.1 }); setTimeout(() => { if (!this.guard) this.pl.rig.mix.endUpper(0.2); else this.pl.rig.mix.upper('Sword_Block', { fade: 0.1, speed: 0, from: 0.34 }); }, 260); if (f?.alive) f.parried(j); }
  /** 주인공이 다친다 */
  damage(n: number, soft = false, heavy = false, dir?: V3) {
    const pl = this.pl; if (pl.hp <= 0) return; n *= this.hard; pl.hp = Math.max(0, pl.hp - n); this.healT = 5; this.on({ k: 'hurt', n }); this.st.hurt = Math.max(this.st.hurt, soft ? 0.4 : 0.9); if (!soft) { this.sfx.hurt(heavy); this.cam.shake(heavy ? 2 : 1.2, 0.25); this.streak = 0; this.gain(heavy ? -1.4 : -0.8); if (pl.state !== 'climb' && pl.state !== 'zip' && pl.state !== 'swim' && pl.state !== 'dive') { this.act = null; this.charge = null; this.plunge = null; pl.actMove = null; this.vfx.trail.stop(); this.setGuard(false); if (pl.grounded) { pl.go('hurt'); pl.actEnd = heavy ? 0.62 : 0.3; pl.rig.play(heavy ? 'Hit_Knockback' : 'Hit_Chest', { fade: 0.05, speed: heavy ? 1.2 : 1, restart: true }); if (dir) pl.v.copy(dir).multiplyScalar(heavy ? 8 : 4); } } pl.inv = heavy ? 1 : 0.6; } if (pl.hp <= 0) this.die();
  }
  die() { const pl = this.pl; this.act = null; this.charge = null; this.plunge = null; pl.actMove = null; this.vfx.trail.stop(); this.setGuard(false); this.setLock(null); pl.go('dead'); pl.rig.play('Death01', { fade: 0.1, speed: 1.2, restart: true }); this.sfx.collapse(); this.cres = 0; this.on({ k: 'dead' }); }

  // ── 적에게서 오는 알림 ──
  spotted(f: Foe) { this.on({ k: 'spot', foe: f }); this.calm = 0; }
  damaged(f: Foe, n: number, j: number) { void f; void n; void j; this.calm = 0; }
  killed(f: Foe) { this.vfx.pillar(f.p, f.s.r * 2.2, f.s.h * 1.7, 1.1, COL.gold); this.vfx.ring(f.p, 0.4, 3 + f.s.r * 3, 0.7, COL.gold, 0.8); this.sfx.release(f.p, !!f.s.heavy || f.boss); this.gain(0.4); this.heal(f.s.heavy ? 14 : 5); this.on({ k: 'kill', foe: f }); f.onDie?.(); if (this.lock === f) { const n = this.foes.filter((x) => x.alive && x.aware >= 1 && x.dist < 18).sort((a, b) => a.dist - b.dist)[0]; this.lock = null; if (n) this.setLock(n); else this.cam.lock = null; } }
  /** 박마다 누가 칠지 정한다 */
  private direct() { const b = Math.floor(this.beat); if (b === this.turn) return; this.turn = b; if (this.pl.state === 'dead' || this.pl.state === 'scene' || this.busy) return; const act = this.foes.filter((f) => f.alive && !f.boss && f.state === 'wind'), ready = this.foes.filter((f) => f.alive && !f.boss && f.state === 'chase' && f.aware >= 1 && !f.dormant), max = this.boss ? 1 : Math.min(3, 1 + Math.floor(ready.length / 3)); if (act.length >= max || !ready.length) return; if (!act.length && Math.random() < 0.16) return; const y = this.cam.yaw, c = ready.map((f) => ({ f, a: f.choose(f.dist), s: f.dist * 0.2 + Math.abs(wrapPi(Math.atan2(f.p.x - this.pl.p.x, f.p.z - this.pl.p.z) - y)) * 1.1 + Math.random() * 3 })).filter((q) => q.a).sort((p, q) => p.s - q.s)[0]; if (!c) return; let at = Math.ceil(this.beat - 0.1) + c.a!.beats; while (act.some((f) => Math.abs(f.hitBeat - at) < 0.5) && at < b + 6) at++; c.f.begin(c.a!, at); }

  /** 적·투사체·충격파. dt는 몸의 시간 */
  update(dt: number, real: number) {
    const pl = this.pl, p = pl.p; if (this.plunge) { this.plunge.t += dt; if (pl.state !== 'move') this.dropped(); }
    this.direct(); for (const f of this.foes) f.update(f.boss || this.stopT <= 0 ? Math.min(0.05, dt) : dt); for (const f of [...this.foes]) if (f.gone) this.remove(f);
    // 서로 겹치지 않게
    for (const f of this.foes) { if (!f.alive || f.s.fly || f.hidden) continue; const dx = f.p.x - p.x, dz = f.p.z - p.z, d = Math.hypot(dx, dz), m = f.s.r + 0.34; if (d < m && Math.abs(f.p.y - p.y) < f.s.h && pl.state !== 'climb' && pl.state !== 'move') { const k = (m - d) / (d || 1); if (f.s.heavy || f.boss) { p.x -= dx * k; p.z -= dz * k; } else { f.p.x += dx * k; f.p.z += dz * k; } } }
    for (const h of this.pend) if (this.time >= h.at) { this.resolve(h); h.at = Infinity; } this.pend = this.pend.filter((h) => h.at !== Infinity);
    for (const w of this.waves) { w.r += w.sp * dt; w.v.set(w.r, sat((w.max - w.r) / 2.5) * Math.min(1, w.r)); const d = Math.hypot(p.x - w.x, p.z - w.z); if (!w.hit && w.r > d - 0.25 && w.r - w.sp * dt < d + 0.35) { const low = p.y - this.sol.floor(p.x, p.z, p.y + 0.3, 0).y < 0.42; if (low && Math.abs(p.y - w.y) < 2 && pl.state !== 'climb' && pl.state !== 'move') { w.hit = true; if (pl.inv <= 0) this.take(w.foe, w.dmg, 'unblock', w); } } if (w.r >= w.max) w.v.end(); } this.waves = this.waves.filter((w) => w.r < w.max);
    for (const h of this.hz) if (!h.done && this.beat >= h.beat) { h.done = true; this.boom(h); } this.hz = this.hz.filter((h) => !h.done); this.fly(dt);
    // 싸움이 이어지고 있는가
    const near = this.foes.some((f) => f.alive && f.aware >= 1 && !f.dormant && f.dist < 40 && (f.boss || !!f.s.fly || pl.p.y - f.p.y < 10)); if (near) { this.calm = 0; this.inCombat = true; } else { this.calm += real; if (this.calm > 2.6) this.inCombat = false; } pl.combat = this.inCombat; this.quiet += real; const base = this.inCombat ? 0 : this.floorLv; if (this.quiet > (this.inCombat ? 3.2 : 1.6) && this.cres > base) { const a = this.level; this.cres = Math.max(base, this.cres - real * (this.inCombat ? 0.22 : 0.8)); if (a !== this.level) this.on({ k: 'level', l: this.level, up: false }); }
    this.healT -= real; if (!this.inCombat && this.healT < 0 && pl.hp > 0) this.heal(real * 5); this.st.hurt = damp(this.st.hurt, pl.hp > 0 && pl.hp < pl.maxHp * 0.3 ? 0.35 + 0.15 * Math.sin(this.time * 5) : 0, 4, real);
    // 겨눈 적
    if (this.lock && (!this.lock.alive || this.lock.dist > 40)) this.setLock(null); if (this.lock) { this.lockP.copy(this.lock.chest); this.cam.lock = this.lockP; } this.target = this.lock ?? (this.inCombat ? this.pick(9, pl.yaw, 2.4) : null); pl.face = this.target ? this.target.p : null;
  }
  private boom(h: Haz) { const p = this.pl.p, c = { x: h.x, y: h.y, z: h.z }; h.hit?.(); if (h.fx !== 'none') { if (h.fx === 'bolt') { this.vfx.pillar(c, h.w * 0.35, 16, 0.4, COL.ice); this.vfx.emit(c, { n: 26, kind: P.spark, col: COL.ice, sp: 12, up: 4, size: 0.4, life: 0.4, drag: 3 }); } else if (h.fx === 'ink') { this.vfx.ink({ x: c.x, y: c.y + 0.4, z: c.z }, 26, 1.7); this.vfx.ring(c, 0.3, h.w, 0.4, COL.violet, 0.8); } else if (h.fx === 'ice') { this.vfx.emit(c, { n: 30, kind: [P.spark, P.star], col: COL.ice, sp: 9, up: 5, size: 0.4, life: 0.6, g: 12, drag: 1, box: h.w * 0.5 }); this.vfx.ring(c, 0.3, h.w, 0.4, COL.ice, 1); } else { this.vfx.dust(c, 22, 2.2); this.vfx.ring(c, 0.4, h.w + 0.8, 0.45, COL.red, 0.7); if (h.fx === 'rock') this.vfx.emit(c, { n: 14, kind: P.dab, col: [0.2, 0.18, 0.17], sp: 7, up: 5, size: 0.5, life: 0.9, g: 16, drag: 0.6 }, true); } this.quake(c, h.fx === 'bolt' ? 1.2 : 2); } if (this.inside(h, p.x, p.z, 0.2) && Math.abs(p.y - h.y) < (h.fx === 'bolt' ? 9 : 2.4)) this.take(h.foe, h.dmg, h.kind, h); if (h.wave) this.shock(h.x, h.y, h.z, h.wave.r, h.wave.sp, h.wave.dmg, h.foe, h.w * 0.6); }
  /** 날아가는 것들 */
  private fly(dt: number) {
    const c = this.pl.chest.clone(); for (const s of this.shots) {
      s.life -= dt; if (s.hero && s.tgt?.alive) { const sp = s.v.length(), d = s.tgt.chest.sub(s.p); d.normalize(); s.v.divideScalar(sp).lerp(d, 1 - Math.exp(-9 * dt)).normalize().multiplyScalar(sp); } if (s.g) s.v.y -= s.g * dt; const sp = s.v.length(), h = this.sol.ray(s.p.x, s.p.y, s.p.z, s.v.x / sp, s.v.y / sp, s.v.z / sp, sp * dt + 0.05, 16 | 8); s.p.addScaledVector(s.v, dt); if (s.mesh) { s.mesh.position.copy(s.p); s.mesh.rotation.x += dt * 5; s.mesh.rotation.z += dt * 3; }
      if (s.kind === 'note') { this.vfx.emit(s.p, { n: 1, kind: P.star, col: s.j === 2 ? COL.gold : COL.white, sp: 0, size: 0.42, life: 0.1, box: 0 }); if (Math.random() < dt * 40) this.vfx.emit(s.p, { n: 1, kind: [P.note, P.quarter], col: s.j === 2 ? COL.gold : COL.white, sp: 0.4, size: 0.2, life: 0.5, box: 0.05 }); } else if (s.kind === 'feather') { this.vfx.emit(s.p, { n: 1, kind: P.feather, col: COL.ink, sp: 0.2, size: 0.62, life: 0.12, box: 0, a: 1 }, true); this.vfx.emit(s.p, { n: 1, kind: P.dot, col: COL.violet, sp: 0, size: 0.6, life: 0.09, box: 0 }); } else if (s.kind === 'ice') this.vfx.emit(s.p, { n: 1, kind: P.star, col: COL.ice, sp: 0.2, size: 0.7, life: 0.12, box: 0 }); else if (s.kind === 'ink') this.vfx.emit(s.p, { n: 1, kind: P.ink, col: COL.ink, sp: 0.4, size: 0.7, life: 0.2, box: 0.05 }, true);
      if (s.hero) { for (const f of this.foes) { if (!f.alive || f.hidden) continue; const q = f.chest; if (Math.hypot(q.x - s.p.x, q.z - s.p.z) < f.s.r + s.r && Math.abs(q.y - s.p.y) < f.s.h * 0.6 + 0.2) { const d = s.v.clone().setY(0).normalize(); f.hurt(s.dmg, s.j, d, { push: 0.35 }); if (f.alive && f.s.fly && s.j === 2) f.stagger(2); this.vfx.hit(s.p, s.j, undefined, 0.6); this.sfx.shotHit(s.p); s.life = 0; break; } } }
      else if (s.p.distanceTo(c) < s.r + 0.45 && s.life > 0) { this.take(s.foe, s.dmg, 'light', { x: s.p.x - s.v.x, z: s.p.z - s.v.z }); s.life = 0; this.vfx.ink(s.p, 6, 0.8); }
      if (h.t < Infinity && s.life > 0) { s.life = 0; if (s.blast) { this.vfx.dust(s.p, 14, 1.8); this.quake(s.p, 1); } else if (s.hero) this.vfx.emit(s.p, { n: 5, kind: P.spark, col: COL.white, sp: 4, size: 0.22, life: 0.25 }); } if (s.life <= 0) s.mesh?.removeFromParent(); }
    this.shots = this.shots.filter((s) => s.life > 0);
  }
  /** 자세가 정해진 뒤: 칼끝의 자취 */
  post() { const w = this.pl.rig.by.weapon; if (w && this.vfx.trail.on) { this.a.set(0, this.tipY * 0.24, 0).applyMatrix4(w.matrixWorld); this.b.set(0, this.tipY * 1.02, 0).applyMatrix4(w.matrixWorld); this.vfx.trail.push(this.a, this.b); if (!this.act && !this.plunge) this.vfx.trail.stop(); } }
}
