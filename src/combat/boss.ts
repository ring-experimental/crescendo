import * as THREE from 'three';
import { clamp, damp, dampAngle, ease, lerp, rand, sat, TAU, wrapPi } from '../core/math.ts';
import { COL, P } from '../gfx/vfx.ts';
import { COURT } from '../world/castle.ts';
import { ODILE, TROLL, VALKYRIE } from '../world/layout.ts';
import { makeBody } from './bodies.ts';
import type { Fight, Shot } from './fight.ts';
import { type Atk, Foe, type Spec } from './foe.ts';

type Co = Generator<void, void, void>; type Kind = Atk['kind'];
export type BossId = 'troll' | 'odile' | 'valkyrie' | 'silence';
export type Arena = { x: number; z: number; r: number; y: number };
export const BOSSES: Record<BossId, { body: string; name: string; sub: string; piece: string; at: { x: number; z: number; r: number }; spec: Partial<Spec> & { hp: number; r: number; h: number } }> = {
  troll: { body: 'boss_troll', name: '산왕', sub: '산왕의 궁전에서 · 그리그', piece: 'mountain', at: TROLL, spec: { hp: 1900, r: 1.35, h: 4.8, poise: 150, walk: 2.2, run: 5.2, ring: 5.4 } },
  odile: { body: 'boss_odile', name: '검은 백조 오딜', sub: '백조의 호수 · 차이콥스키', piece: 'swanlake', at: ODILE, spec: { hp: 1750, r: 0.55, h: 2.2, poise: 120, walk: 2.4, run: 6.4, ring: 4.4 } },
  valkyrie: { body: 'boss_valkyrie', name: '빙하의 발키리', sub: '발퀴레의 기행 · 바그너', piece: 'valkyries', at: VALKYRIE, spec: { hp: 1950, r: 0.6, h: 2.6, poise: 140, walk: 2.4, run: 6.6, ring: 5.2 } },
  silence: { body: 'boss_silence', name: '대침묵', sub: '운명 · 베토벤', piece: 'fate', at: COURT, spec: { hp: 2800, r: 1, h: 4, poise: 170, walk: 2, run: 4.6, ring: 5.4 } },
};
const ROCK = new THREE.IcosahedronGeometry(0.75, 0);

/** 대본(제너레이터)으로 움직이는 수호자. 모든 타격은 박 위에 떨어진다 */
export abstract class Boss extends Foe {
  id: BossId; co: Co | null = null; dt = 0; phase = 1; arena: Arena; sub: string; title: string; on = false; protected last = ''; protected cuts = [0.66, 0.33]; helpers: Foe[] = []; /** 쓰러진 뒤 */ onEnd: (() => void) | null = null; calm = false; /** 국면이 바뀌는 중 */ private turning = false;
  constructor(F: Fight, id: BossId, spec: Spec, b: ConstructorParameters<typeof Foe>[2], a: Arena, yaw: number, p: THREE.Vector3) { super(F, spec, b, p, yaw); this.id = id; this.boss = true; this.aware = 1; this.arena = a; this.title = spec.name; this.sub = BOSSES[id].sub; this.go('script'); }
  start() { this.on = true; this.F.boss = this; this.co = this.loop(); }
  /** 지금 무엇을 하는지 바깥에 알린다 (외침이 여기에 붙는다) */
  protected tell(what: string) { this.F.on({ k: 'boss', id: this.id, what, ph: this.phase }); }
  protected abstract moves(): [string, number, () => Co][];
  protected *loop(): Co { for (;;) { const L = this.moves().filter((m) => m[1] > 0 && (m[0] !== this.last || Math.random() < 0.25)); let w = L.reduce((s, m) => s + m[1], 0) * Math.random(), m = L[0]; for (const x of L) if ((w -= x[1]) <= 0) { m = x; break; } if (m) { this.last = m[0]; this.tell(m[0]); yield* m[2](); } yield* this.roam(this.phase > 1 ? 1.2 : 2.2); } }
  protected think(dt: number, d: number) {
    this.dt = dt; if (this.state === 'stagger' || this.state === 'fall') { super.think(dt, d); if (this.dy > 0) this.dy = Math.max(0, this.dy - dt * 9); if ((this.state as string) === 'chase') { this.poise = this.s.poise; this.go('script'); this.co = !this.on ? null : this.turning ? this.shift() : this.loop(); } return; }
    if (this.state !== 'script') this.go('script'); if (!this.on) { if ((this.cryT -= dt) <= 0) this.b.play(this.s.idle, 0.3); this.p.y = this.F.sol.floor(this.p.x, this.p.z, this.p.y + 1, 0).y; return; } if (this.F.pl.state === 'dead') { this.b.play(this.s.stance, 0.3); return; }
    const k = this.hp / this.maxHp; if (this.phase <= this.cuts.length && k < this.cuts[this.phase - 1]) { this.phase++; this.drop(); this.co = this.shift(); this.turning = true; this.tell('phase'); } if (this.turning && !this.co) this.co = this.shift(); if (this.co && this.co.next().done) { this.co = this.loop(); this.turning = false; }
    const A = this.arena, dx = this.p.x - A.x, dz = this.p.z - A.z, l = Math.hypot(dx, dz); if (l > A.r - 2.5) { this.p.x = A.x + (dx / l) * (A.r - 2.5); this.p.z = A.z + (dz / l) * (A.r - 2.5); }
  }
  /** 국면이 바뀔 때. 다 끝나야 다음 싸움으로 넘어가고, 그동안에는 비틀거리지 않는다 */
  protected *shift(): Co { yield* this.roar(); }
  stagger(beats: number) { if (!this.turning) super.stagger(beats); }
  /** 싸우기 전, 처음 만나는 장면의 포효. 다 지를 때까지는 think가 서 있는 동작으로 덮지 않는다 */
  cry() { this.cryT = this.b.play(this.F.db.has('Boss_Roar') ? 'Boss_Roar' : 'Hit_Knockback', 0.15, 0.8, true); } private cryT = 0;
  protected *roar(): Co { const F = this.F; F.sfx.dread(2); F.cam.shake(2.4, 0.8); this.b.play(this.F.db.has('Boss_Roar') ? 'Boss_Roar' : 'Hit_Knockback', 0.12, 0.8, true); F.vfx.ring(this.p, 1, 16, 1, COL.violet, 1); F.vfx.ink(this.chest, 24, 1.6); this.shove(9, 7); yield* this.wait(2.5); }
  /** 다가선 주인공을 밀어낸다 */
  protected shove(r: number, v: number) { const p = this.F.pl; const dx = p.p.x - this.p.x, dz = p.p.z - this.p.z, d = Math.hypot(dx, dz) || 1; if (d < r) { p.v.x += (dx / d) * v; p.v.z += (dz / d) * v; } }
  protected drop() { for (const h of this.F.hz) if (h.own && h.foe === this) { h.tele?.cancel(); h.done = true; } this.F.hz = this.F.hz.filter((h) => !h.done); }
  cancel() { super.cancel(); this.co = null; this.drop?.(); }
  die(dir: THREE.Vector3 | null, push: number) { this.drop(); this.co = null; for (const f of this.helpers) if (f.alive) f.die(null, 0); this.on = false; super.die(dir, push); this.F.boss = null; this.F.slowT = 1.1; this.onEnd?.(); }

  // ── 대본 도우미 ──
  /** n박 뒤의 박 (div로 나눈 자리) */
  nb(n: number, div = 1) { return Math.ceil((this.F.beat + n) * div - 0.12) / div; }
  *wait(n: number, f?: () => void): Co { const b = this.F.beat + n; while (this.F.beat < b) { f?.(); yield; } }
  *till(b: number, f?: (rem: number) => void): Co { while (this.F.beat < b) { f?.(this.F.until(b)); yield; } }
  turn(k = 5) { this.yaw = dampAngle(this.yaw, this.toHero, k, this.dt); }
  /** 걸어서 다가가거나 맴돈다 */
  step(sp: number, side = 0, back = false) { const a = this.toHero, s = back ? -1 : 1; this.v.x = damp(this.v.x, (Math.sin(a) * s + Math.cos(a) * side) * sp, 7, this.dt); this.v.z = damp(this.v.z, (Math.cos(a) * s - Math.sin(a) * side) * sp, 7, this.dt); this.move(this.dt, this.v.x, this.v.z); const q = this.sp / Math.max(1, this.s.h / 1.9); if (this.sp < 0.4) this.b.play(this.s.stance, 0.25); else this.b.play(q > 2.6 ? 'Jog_Fwd_Loop' : 'Walk_Loop', 0.22, clamp(q > 2.6 ? q / 4.6 : q / 1.4, 0.5, 1.5) * s); }
  *roam(n: number): Co { const side = Math.random() < 0.5 ? -1 : 1; this.v.set(0, 0, 0); yield* this.wait(n, () => { this.turn(5); const d = this.dist; if (d > this.s.ring + 7) this.step(this.s.run); else if (d > this.s.ring) this.step(this.s.walk * 1.5); else if (d < this.s.r + 1.4) this.step(this.s.walk * 0.8, 0, true); else this.step(this.s.walk * 0.55, side); }); }
  /** 가까이 갈 때까지 달려간다 */
  *near(d: number, max = 5): Co { const b = this.F.beat + max; while (this.dist > d && this.F.beat < b) { this.turn(6); this.step(this.s.run); yield; } }
  /** 동작 clip을 치켜들었다가 hit초의 자세가 beat에 오게 한다. sw: 휘두르는 데 걸리는 초 */
  *pose(clip: string, wind: number, hit: number, beat: number, o: { turn?: number; lunge?: number; from?: number; sw?: number; red?: boolean; quiet?: boolean; fade?: number } = {}): Co {
    const F = this.F, b0 = F.beat, t0 = o.from ?? 0, S = hit - wind, sw = o.sw ?? S; if (!o.quiet) F.sfx.warn(this.p, Math.max(0.15, F.until(beat)), true, !!o.red); let vx = 0, vz = 0, l = false;
    for (;;) { const rem = F.until(beat), tot = (beat - b0) * F.spb; if (rem <= 0) break; const c = rem > sw ? t0 + (wind - t0) * ease.outCubic(sat(1 - (rem - sw) / Math.max(0.08, tot - sw))) : hit - rem * (S / sw); this.b.seek(clip, Math.max(0, c), o.fade ?? 0.12); this.glint = rem < F.spb && Math.sin(F.time * 40) > -0.3; if (rem < sw) this.edge(o.red); if (rem > 0.26) this.turn(o.turn ?? 5); if (o.lunge && rem < 0.32) { if (!l) { l = true; const d = clamp(this.dist - this.s.r - 1, 0, o.lunge); vx = (Math.sin(this.yaw) * d) / 0.32; vz = (Math.cos(this.yaw) * d) / 0.32; } this.move(this.dt, vx, vz); } else this.move(this.dt, 0, 0); yield; } this.glint = false; this.b.seek(clip, hit, 0.05);
  }
  /** 지금 부채꼴로 친다 */
  arc(reach: number, half: number, dmg: number, kind: Kind) { const L = this.F.pl.p, dx = L.x - this.p.x, dz = L.z - this.p.z, d = Math.hypot(dx, dz); if (d < reach + 0.3 && Math.abs(L.y - this.p.y) < this.s.h * 0.8 && (d < this.s.r + 0.6 || Math.abs(wrapPi(Math.atan2(dx, dz) - this.yaw)) < half)) this.F.take(this, dmg, kind); }
  ahead(d: number) { return { x: this.p.x + Math.sin(this.yaw) * d, z: this.p.z + Math.cos(this.yaw) * d }; }
  /** 힘이 빠진 틈 */
  *rest(n: number, vuln = 1.2): Co { this.b.resume(0.9); this.vuln = vuln; if (vuln >= 1.35) this.tell('open'); yield* this.wait(n, () => this.move(this.dt, 0, 0)); this.vuln = 1; }
  *hits3(dmg: number, reach: number, n = 3, gap = 1, lead = 2, sw?: number): Co { const C: [string, number, number, number][] = [['Sword_Regular_A', 0.1, 0.27, 0], ['Sword_Regular_B', 0.1, 0.27, 0], ['Sword_Regular_C', 0.5, 0.67, 0.36], ['Sword_Regular_B', 0.1, 0.27, 0]], b = this.nb(lead); for (let i = 0; i < n; i++) { const c = C[i % 4], at = b + i * gap; this.F.sfx.later(this.F.lead(at), (q) => { if (this.co) this.F.sfx.strike(this.p, q); }); yield* this.pose(c[0], c[1], c[2], at, { from: c[3], lunge: i ? 2.6 : 3.6, turn: 9, quiet: i > 0, fade: i ? 0.07 : 0.14, sw }); this.arc(reach, 1.3, dmg, i === n - 1 && n > 3 ? 'heavy' : 'light'); } }
  /** 하늘로 뛰어올라 (x,z)로 beat에 내려온다 */
  *leap(x: number, z: number, beat: number, h: number, up = 'Jump_Loop'): Co { const F = this.F, b0 = F.beat, ox = this.p.x, oz = this.p.z, y0 = this.p.y; this.b.play(up, 0.12, 1, true); this.yaw = Math.atan2(x - ox, z - oz) || this.yaw; while (F.beat < beat) { const k = sat((F.beat - b0) / Math.max(0.1, beat - b0)); this.p.x = lerp(ox, x, k); this.p.z = lerp(oz, z, k); this.p.y = lerp(y0, F.sol.floor(x, z, y0 + 3, 0).y, k); this.dy = 4 * h * k * (1 - k); yield; } this.dy = 0; }
  /** 돕는 무리를 부른다 */
  summon(id: string, n: number, r = 0.72) { this.helpers = this.helpers.filter((f) => f.alive); if (this.helpers.length >= 3) return; for (let i = 0; i < n; i++) { const a = this.toHero + Math.PI + (i - (n - 1) / 2) * 0.8 + rand(-0.2, 0.2), x = this.arena.x + Math.sin(a) * this.arena.r * r, z = this.arena.z + Math.cos(a) * this.arena.r * r; void this.F.spawn(id, x, z, a + Math.PI, { y: this.arena.y + 6 }).then((f) => { if (!this.alive) { this.F.remove(f); return; } f.aware = 1; f.go('chase'); this.helpers.push(f); this.F.vfx.pillar(f.p, 1, 3, 0.9, COL.violet); this.F.vfx.ink(f.chest, 14, 1.4); }); } }
  fire(to: THREE.Vector3, T: number, o: Partial<Shot> & { kind: Shot['kind']; dmg: number }, from?: THREE.Vector3) { const p = (from ?? this.b.world('hand_r')).clone(), g = o.g ?? 0; const v = to.clone().sub(p).divideScalar(T); if (g) v.y += 0.5 * g * T; this.F.shots.push({ p, v, hero: false, life: T + 1.2, r: 0.35, tgt: null, j: 0, foe: this, ...o }); }
}

// ── 산왕 ─────────────────────────────────────────────────
class Troll extends Boss {
  protected moves(): [string, number, () => Co][] { const d = this.dist, hi = this.F.pl.p.y > this.p.y + 3.4; return [['slam', d < 9 ? 3 : 1, () => this.slam()], ['sweep', d < 8 && !hi ? 3 : 0, () => this.sweep()], ['stomp', hi ? 0.5 : 2, () => this.stomp()], ['rocks', d > 9 || hi ? 4 : 1, () => this.rocks()], ['charge', d > 7 && !hi ? 3 : 0.8, () => this.charge()]]; }
  think(dt: number, d: number) { const t = this.F.k.cur; if (this.on && t && this.F.k.id === 'mountain') t.setTempo(lerp(182, 126, this.hp / this.maxHp)); super.think(dt, d); }
  protected *shift(): Co { yield* this.roar(); this.summon('husk', this.phase); }
  *slam(): Co { yield* this.near(5.4, 4); const n = this.phase > 2 ? 2 : 1; for (let i = 0; i < n; i++) { const b = this.nb(i ? 1.6 : 2); this.yaw = this.toHero; const q = this.ahead(3.7); this.F.hazard({ shape: 0, x: q.x, z: q.z, yaw: 0, w: 3.9, d: 3.9, beat: b, dmg: 32, kind: 'unblock', foe: this, fx: 'slam', own: true, y: this.p.y, wave: { r: 19, sp: 10, dmg: 13 } }); yield* this.pose('Sword_Attack', 0.2, 0.4, b, { turn: 0, sw: 0.3, red: true }); } yield* this.rest(2.6, 1.35); }
  *sweep(): Co { yield* this.near(4.6, 3); const n = this.phase > 1 ? 2 : 1, b = this.nb(2); for (let i = 0; i < n; i++) { const at = b + i * 1; this.yaw = this.toHero; this.F.hazard({ shape: 1, x: this.p.x, z: this.p.z, yaw: this.yaw, w: 6.8, d: 6.8, ang: 1.25, beat: at, dmg: 22, kind: 'heavy', foe: this, fx: 'none', own: true, y: this.p.y }); yield* this.pose(i ? 'Sword_Regular_B' : 'Sword_Regular_C', i ? 0.08 : 0.46, i ? 0.27 : 0.67, at, { from: i ? 0 : 0.3, turn: 0, sw: 0.28, quiet: i > 0 }); } yield* this.rest(1.6); }
  /** 박마다 발을 굴러 땅을 울린다. 뛰어넘어야 한다 */
  *stomp(): Co { const n = 2 + this.phase, b = this.nb(2); this.F.sfx.warn(this.p, this.F.until(b), true, true); for (let i = 0; i < n; i++) { yield* this.leap(this.p.x, this.p.z, b + i, 1.5, 'Jump_Loop'); this.b.play('Jump_Land', 0.04, 1.8, true); this.F.shock(this.p.x, this.p.y, this.p.z, 24, 11.5, 13, this, 1.2); this.F.vfx.dust(this.p, 16, 2.2); this.F.quake(this.p, 2.2); this.F.sfx.move('land', 2.2, this.p); this.F.sfx.strike(this.p, 0, true); } yield* this.rest(1.6); }
  *rocks(): Co { const n = 2 + this.phase, b = this.nb(2.4); for (let i = 0; i < n; i++) { const at = b + i, F = this.F; this.turn(30); const L = F.pl.p, q = { x: L.x + F.pl.v.x * 0.35, z: L.z + F.pl.v.z * 0.35 }, y = F.sol.floor(q.x, q.z, L.y + 1, 0).y; F.hazard({ shape: 0, x: q.x, z: q.z, y, yaw: 0, w: 2.5, d: 2.5, beat: at, dmg: 20, kind: 'unblock', foe: this, fx: 'rock' }); const T = F.until(at), from = this.b.world('hand_r'), m = new THREE.Mesh(ROCK, ((this.F.st as unknown as { rock?: THREE.Material }).rock ??= rockMat())); F.scene.add(m); this.fire(new THREE.Vector3(q.x, y, q.z), T, { kind: 'rock', dmg: 0, g: 16, mesh: m, blast: 0, r: -9 }, from); this.b.play('OverhandThrow', 0.08, 1.7, true); yield* this.till(at - 0.75, () => this.turn(6)); } yield* this.rest(1.4); }
  /** 내달린다. 바위 기둥에 부딪히면 정신을 잃는다 */
  *charge(): Co { const F = this.F, b = this.nb(2.6); this.yaw = this.toHero; const h = F.hazard({ shape: 2, x: this.p.x, z: this.p.z, yaw: this.yaw, w: 1.9, d: 25, beat: b, dmg: 0, kind: 'unblock', foe: this, fx: 'none', own: true, y: this.p.y }); void h; F.sfx.warn(this.p, F.until(b), true, true); yield* this.till(b, (r) => { this.b.play('Jog_Fwd_Loop', 0.2, 1.9); if (r < 0.4 && Math.random() < 0.3) F.vfx.dust(this.p, 2, 1.4); }); let hit = false, run = 0; const sx = Math.sin(this.yaw), sz = Math.cos(this.yaw); while (run < 24) { const v = 20 * this.dt, ox = this.p.x, oz = this.p.z; this.b.play('Sprint_Loop', 0.1, 1.4); this.move(this.dt, sx * 20, sz * 20); run += v; if (Math.random() < 0.6) F.vfx.dust(this.p, 2, 1.8); if (!hit && this.dist < this.s.r + 1 && Math.abs(F.pl.p.y - this.p.y) < 3) { hit = true; F.take(this, 26, 'unblock'); } const got = Math.hypot(this.p.x - ox, this.p.z - oz), A = this.arena, out = Math.hypot(this.p.x - A.x, this.p.z - A.z) > A.r - 3; if ((got < v * 0.5 || out) && run > 2.5) { F.quake(this.p, 3); F.sfx.hit(1.6, this.p); F.sfx.move('land', 2.4, this.p); F.vfx.dust(this.p, 24, 2.6); this.stagger(F.mates.has('bruno') ? 9 : 6); this.tell('stun'); return; } yield; } yield* this.rest(1.6); }
}

// ── 검은 백조 ────────────────────────────────────────────
class Odile extends Boss {
  protected cuts = [0.6, 0.28];
  protected moves(): [string, number, () => Co][] { const d = this.dist; return [['cut', d < 9 ? 3 : 1, () => this.cut()], ['spin', d < 10 ? 2.4 : 1, () => this.spin()], ['jete', d > 5 ? 3 : 1, () => this.jete()], ['fan', d > 6 ? 3 : 1.2, () => this.fan()], ['sky', this.phase > 1 ? 2.4 : 0, () => this.sky()]]; }
  protected *shift(): Co { yield* this.roar(); this.summon('crow', 2); }
  *cut(): Co { yield* this.near(4, 3); yield* this.hits3(13, 3, this.phase > 1 ? 4 : 3); yield* this.rest(1.6); }
  /** 푸에테: 네 박 동안 돌며 다가온다 */
  *spin(): Co { const F = this.F, n = 3 + this.phase, b = this.nb(2); F.sfx.warn(this.p, F.until(b), true); this.b.play(F.db.has('Ballet_Spin') ? 'Ballet_Spin' : 'Dance_Loop', 0.2, 1.4, true); yield* this.till(b - 0.4, () => this.turn(6)); for (let i = 0; i < n; i++) { F.sfx.later(F.lead(b + i), (q) => { if (this.co) F.sfx.strike(this.p, q); }); yield* this.till(b + i, () => { this.yaw = wrapPi(this.yaw + this.dt * (TAU / F.spb)); const a = this.toHero, sp = this.dist > 1.6 ? 4.4 : 0; this.move(this.dt, Math.sin(a) * sp, Math.cos(a) * sp); if (Math.random() < this.dt * 40) F.vfx.emit(this.chest, { n: 1, kind: P.feather, col: COL.ink, sp: 5, size: 0.4, life: 0.7, g: 1, drag: 3 }, true); }); F.vfx.ring({ x: this.p.x, y: this.p.y + 0.5, z: this.p.z }, 0.6, 3.4, 0.3, COL.violet, 1); if (this.dist < 3.3 && Math.abs(F.pl.p.y - this.p.y) < 2) F.take(this, 11, 'light'); } this.yaw = this.toHero; this.b.play('Hit_Head', 0.1, 0.4, true); this.vuln = 1.4; yield* this.wait(2.4); this.vuln = 1; }
  /** 그랑 주테: 솟구쳐 내려찍는다 */
  *jete(): Co { const F = this.F, n = this.phase > 1 ? 2 : 1; for (let i = 0; i < n; i++) { const b = this.nb(2.6), L = F.pl.p, x = L.x + F.pl.v.x * 0.3, z = L.z + F.pl.v.z * 0.3; F.hazard({ shape: 0, x, z, yaw: 0, w: 3.2, d: 3.2, beat: b, dmg: 24, kind: 'unblock', foe: this, fx: 'ink', own: true, y: this.arena.y, wave: this.phase > 1 ? { r: 12, sp: 9, dmg: 11 } : undefined }); F.sfx.warn(this.p, F.until(b), true, true); yield* this.leap(x, z, b, 6.5, F.db.has('Ballet_Leap') ? 'Ballet_Leap' : 'NinjaJump_Idle_Loop'); this.b.play('NinjaJump_Land', 0.05, 1.2, true); } yield* this.rest(1.8); }
  /** 깃털 부채: 박에 맞춰 날아온다. 쳐 낼 수 있다 */
  *fan(): Co { const F = this.F, n = 1 + this.phase, b = this.nb(1.6); for (let i = 0; i < n; i++) { const at = b + i; F.sfx.warn(this.p, F.until(at), false); this.b.play('OverhandThrow', 0.08, 1.5, true); yield* this.till(at, () => this.turn(9)); const a = this.toHero, D = Math.max(5, this.dist), T = F.spb, c = F.pl.chest.clone(), m = 2 + this.phase; F.sfx.swing(2, false, this.p); for (let k = -m; k <= m; k++) { const q = a + k * 0.17; this.fire(new THREE.Vector3(this.p.x + Math.sin(q) * D, c.y, this.p.z + Math.cos(q) * D), T, { kind: 'feather', dmg: 9, r: 0.3 }, this.chest.clone()); } } yield* this.wait(1); yield* this.rest(1.2); }
  /** 하늘에서 세 번 가로지른다 */
  *sky(): Co { const F = this.F; yield* swoop(this, 3, 1.5, 15, 'ink'); yield* this.rest(2.2, 1.35); void F; }
}
/** 솟구쳤다가 판을 가로지르며 덮친다 (오딜, 발키리) */
function* swoop(B: Boss, n: number, w: number, dmg: number, fx: 'ink' | 'ice'): Co {
  const F = B.F, A = B.arena, up = 9; const clip = F.db.has('Wing_Dive') ? 'Wing_Dive' : F.db.has('Dive_Loop') ? 'Dive_Loop' : 'NinjaJump_Idle_Loop'; B.b.play('Jump_Start', 0.1, 1.3, true); F.sfx.move('leap', 1, B.p); const y0 = B.p.y, bu = B.nb(1.6); yield* B.till(bu, () => { B.dy = damp(B.dy, up, 4, B.dt); });
  for (let i = 0; i < n; i++) { const L = F.pl.p, a = rand(0, TAU), b = B.nb(i ? 1.4 : 1.8), R = A.r - 4, s = { x: L.x - Math.sin(a) * 15, z: L.z - Math.cos(a) * 15 }, D = 30; F.hazard({ shape: 2, x: s.x, z: s.z, yaw: a, w, d: D, beat: b, dmg: 0, kind: 'unblock', foe: B, fx: 'none', own: true, y: A.y }); F.sfx.warn(B.p, F.until(b), true, true); if (fx === 'ice' && F.mates.has('fritz')) for (const [k, t] of [[38, 1], [45, 0.5]]) F.sfx.later(F.lead(b - t), () => F.sfx.note('hn', k, 0.9, 0.5, 'sus', 0, null, true)); /* 프리츠: 내려앉기 한 박 전에 바닥 음이 먼저 운다 */ const ox = B.p.x, oz = B.p.z, b0 = F.beat, o0 = B.dy; if (clip !== 'Wing_Dive') B.b.play(clip, 0.2, 1); yield* B.till(b - 0.25, () => { const u = sat((F.beat - b0) / Math.max(0.2, b - 0.25 - b0)), k = ease.inOut(u); if (clip === 'Wing_Dive') B.b.seek(clip, lerp(0.25, 1.18, u), 0.2); B.p.x = lerp(ox, s.x, k); B.p.z = lerp(oz, s.z, k); B.dy = lerp(o0, 7, k); B.yaw = dampAngle(B.yaw, a, 6, B.dt); }); let hit = false; const T = 0.5 * F.spb, t0 = F.time; while (F.time - t0 < T) { const k = (F.time - t0) / T; B.yaw = a; if (clip === 'Wing_Dive') B.b.seek(clip, lerp(1.18, 1.62, k), 0.1); B.p.x = s.x + Math.sin(a) * D * k; B.p.z = s.z + Math.cos(a) * D * k; B.dy = 7 * (2 * k - 1) ** 2 + 0.1; F.vfx.emit({ x: B.p.x, y: B.p.y + B.dy + 1, z: B.p.z }, { n: 3, kind: fx === 'ink' ? P.feather : P.star, col: fx === 'ink' ? COL.ink : COL.ice, sp: 2, size: 0.5, life: 0.6, drag: 2 }, fx === 'ink'); if (!hit && F.inside({ shape: 2, x: s.x, z: s.z, yaw: a, w, d: D }, L.x, L.z, 0.2) && Math.abs(k - ((L.x - s.x) * Math.sin(a) + (L.z - s.z) * Math.cos(a)) / D) < 0.09 && Math.abs(L.y - A.y) < 2.6) { hit = true; F.take(B, dmg, 'unblock'); } yield; } const l = Math.hypot(B.p.x - A.x, B.p.z - A.z); if (l > R) { B.p.x = A.x + ((B.p.x - A.x) / l) * R; B.p.z = A.z + ((B.p.z - A.z) / l) * R; } }
  const bd = B.nb(1); B.b.play('Jump_Loop', 0.2, 1); yield* B.till(bd, () => { B.dy = Math.max(0, B.dy - B.dt * 11); B.turn(6); }); B.dy = 0; B.p.y = F.sol.floor(B.p.x, B.p.z, y0 + 2, 0).y; B.b.play('Jump_Land', 0.05, 1.4, true); F.vfx.dust(B.p, 8, 1.4);
}

// ── 빙하의 발키리 ────────────────────────────────────────
class Valkyrie extends Boss {
  protected moves(): [string, number, () => Co][] { const d = this.dist; return [['rush', 3, () => this.rush()], ['cut', d < 8 ? 3 : 0.6, () => this.cut()], ['bolt', 2.4, () => this.bolt()], ['rings', this.phase > 1 ? 2.4 : 1, () => this.rings()], ['swoop', d > 6 || this.phase > 1 ? 2.6 : 1, () => this.air()]]; }
  protected *shift(): Co { yield* this.roar(); this.summon('lancer', this.phase - 1); }
  *cut(): Co { yield* this.near(4.2, 3); yield* this.hits3(14, 3.6, this.phase > 1 ? 4 : 3); yield* this.rest(1.6); }
  /** 창을 앞세워 꿰뚫는다. 막아 낼 수 있다 */
  *rush(): Co { const F = this.F, n = 1 + this.phase; let b = this.nb(2); for (let i = 0; i < n; i++) { this.yaw = this.toHero; F.hazard({ shape: 2, x: this.p.x, z: this.p.z, yaw: this.yaw, w: 0.95, d: 13, beat: b, dmg: 17, kind: 'heavy', foe: this, fx: 'none', own: true, y: this.p.y }); yield* this.pose('Sword_Dash_RM', 0.16, 0.33, b, { turn: 0, quiet: i > 0 }); const sx = Math.sin(this.yaw), sz = Math.cos(this.yaw), t0 = F.time; this.b.resume(1); while (F.time - t0 < 0.2) { this.move(this.dt, sx * 52, sz * 52); F.vfx.emit(this.chest, { n: 2, kind: P.star, col: COL.ice, sp: 1, size: 0.5, life: 0.35 }); yield; } b = Math.max(b + (this.phase > 2 ? 1 : 2), this.nb(1)); } yield* this.rest(2); }
  /** 박마다 발밑에 벼락 */
  *bolt(): Co { const F = this.F, n = 3 + this.phase * 2, b = this.nb(2.5); this.b.play(F.db.has('Conduct_Big') ? 'Conduct_Big' : 'Spell_Simple_Idle_Loop', 0.2, 1); F.sfx.warn(this.p, F.until(b), true, true); for (let i = 0; i < n; i++) { const at = b + i, L = F.pl.p, v = F.pl.v; yield* this.till(at - 2, () => this.turn(6)); F.hazard({ shape: 0, x: L.x + v.x * 0.45, z: L.z + v.z * 0.45, yaw: 0, w: 2.3, d: 2.3, beat: at, dmg: 17, kind: 'unblock', foe: this, fx: 'bolt' }); if (this.phase > 1) { const q = rand(0, TAU); F.hazard({ shape: 0, x: L.x + Math.sin(q) * 5, z: L.z + Math.cos(q) * 5, yaw: 0, w: 2.3, d: 2.3, beat: at, dmg: 17, kind: 'unblock', foe: this, fx: 'bolt' }); } } yield* this.till(b + n, () => this.turn(5)); yield* this.rest(1.2); }
  /** 안쪽과 바깥쪽이 번갈아 언다 */
  *rings(): Co { const F = this.F, n = 2 + this.phase, b = this.nb(2.6), x = this.p.x, z = this.p.z; this.b.play(F.db.has('Conduct_Loop') ? 'Conduct_Loop' : 'Spell_Simple_Idle_Loop', 0.2, 1); for (let i = 0; i < n; i++) { const at = b + i * 1.0, inn = i % 2 === 0; yield* this.till(at - 2); F.hazard(inn ? { shape: 0, x, z, yaw: 0, w: 6.4, d: 6.4, beat: at, dmg: 17, kind: 'unblock', foe: this, fx: 'ice', own: true, y: this.p.y } : { shape: 3, x, z, yaw: 0, w: 15, d: 15, inner: 6.4 / 15, beat: at, dmg: 17, kind: 'unblock', foe: this, fx: 'ice', own: true, y: this.p.y }); F.sfx.warn(this.p, F.until(at), true, i === 0); } yield* this.till(b + n - 1 + 0.2); yield* this.rest(2); }
  *air(): Co { yield* swoop(this, 1 + this.phase, 1.7, 18, 'ice'); yield* this.rest(2, 1.35); }
}

// ── 대침묵 ───────────────────────────────────────────────
export class Silence extends Boss {
  protected cuts = [0.72, 0.45, 0.22]; mute = 0; private due = Infinity; /** 마지막 국면 앞의 고요: 1 이야기가 흐르는 중, 2 지나갔다 */ hush = 0;
  /** 환희가 자라나기 전에는 쓰러지지 않는다 */
  least() { return this.F.time < this.due ? this.maxHp * 0.12 : 0; }
  protected moves(): [string, number, () => Co][] { return [['fate', 4, () => this.fate()], ['rain', this.phase > 1 ? 2.4 : 1.4, () => this.rain()], ['waves', 2, () => this.waves()], ['rest', this.phase > 1 && this.phase < 4 ? 2.6 : 0, () => this.fermata()], ['blink', this.dist > 9 ? 3 : 0.8, () => this.blink()]]; }
  protected *shift(): Co { const F = this.F; yield* this.roar(); if (this.phase === 2) this.summon('husk', 3, 0.8); else if (this.phase === 3) this.summon('lancer', 2, 0.8); else { // 음악이 끊긴다. 그리고 아주 작게 환희가 시작된다
      F.k.stop(0.2); F.sfx.collapse(); this.calm = true; this.b.play(this.s.stance, 0.3); if (!this.hush) { this.hush = 1; this.tell('hush'); } while (this.hush < 2) { this.turn(3); yield; } this.due = F.time + 7; } }
  /** 빈칸에서 첫 음이 열린다 */
  bloom() { const F = this.F; void F.k.play('ode', { section: 'V1', when: 'now', level: 0.35, fade: 0.6 }); F.cres = Math.max(F.cres, 3); }
  /** 단-단-단-장: 세 번은 받아치고 네 번째는 피한다 */
  *fate(): Co { yield* this.near(6, 4); const F = this.F, b = this.nb(2), n = this.phase > 2 && this.phase < 4 ? 2 : 1; for (let r = 0; r < n; r++) { const o = b + r * 4, K = r ? [65, 65, 65, 62] : [67, 67, 67, 63]; const C: [string, number, number][] = [['Sword_Regular_A', 0.12, 0.27], ['Sword_Regular_B', 0.12, 0.27], ['Sword_Regular_A', 0.12, 0.27]]; for (let i = 0; i < 3; i++) { const at = o + i * 0.5; F.sfx.later(F.lead(at), (q) => { if (this.co) { F.sfx.strike(this.p, q); F.sfx.fate(K[i], q, false); } }); yield* this.pose(C[i][0], C[i][1], C[i][2], at, { lunge: i ? 1.4 : 4, turn: 9, quiet: i > 0, fade: 0.06, sw: 0.14 }); this.arc(4.6, 1.2, 9, 'light'); F.vfx.ring(this.ahead3(2), 0.3, 2, 0.25, COL.white, 0.6); } const at = o + 2.5; this.yaw = this.toHero; const q = this.ahead(3); F.hazard({ shape: 0, x: q.x, z: q.z, yaw: 0, w: 4.6, d: 4.6, beat: at, dmg: 30, kind: 'unblock', foe: this, fx: 'ink', own: true, y: this.p.y, wave: this.phase > 1 ? { r: 18, sp: 10, dmg: 12 } : undefined }); F.sfx.later(F.lead(at), (t) => { if (this.co) F.sfx.fate(K[3], t, true); }); yield* this.pose('Sword_Attack', 0.2, 0.4, at, { turn: 0, sw: 0.26, red: true }); } yield* this.rest(2.4, 1.35); }
  private ahead3(d: number) { const q = this.ahead(d); return { x: q.x, y: this.p.y + 0.4, z: q.z }; }
  /** 먹비: 바둑판처럼 번갈아 */
  *rain(): Co { const F = this.F, A = this.arena, n = 2 + Math.min(3, this.phase), b = this.nb(2.6), g = 6.4, L = F.pl.p, ox = L.x, oz = L.z; this.b.play(F.db.has('Conduct_Big') ? 'Conduct_Big' : 'Spell_Simple_Idle_Loop', 0.2, 1); F.sfx.warn(this.p, F.until(b), true, true); for (let i = 0; i < n; i++) { const at = b + i; yield* this.till(at - 2, () => this.turn(4)); for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) { if (((u + v + 100) % 2 === 0) !== (i % 2 === 0)) continue; const x = ox + u * g * 0.75, z = oz + v * g * 0.75; if (Math.hypot(x - A.x, z - A.z) > A.r) continue; F.hazard({ shape: 0, x, z, yaw: 0, w: 2.7, d: 2.7, beat: at, dmg: 15, kind: 'unblock', foe: this, fx: 'ink', y: A.y }); } } yield* this.till(b + n - 0.8); yield* this.rest(1.6); }
  *waves(): Co { const F = this.F, n = 2 + Math.min(3, this.phase), b = this.nb(2); this.b.play(F.db.has('Conduct_Loop') ? 'Conduct_Loop' : 'Spell_Simple_Idle_Loop', 0.2, 1.2); F.sfx.warn(this.p, F.until(b), true, true); for (let i = 0; i < n; i++) { const at = b + i * (this.phase > 2 ? 1 : 2); F.sfx.later(F.lead(at), (q) => { if (this.co) F.sfx.strike(this.p, q, true); }); yield* this.till(at, () => this.turn(3)); F.shock(this.p.x, this.p.y, this.p.z, 26, 10.5, 13, this, 1, COL.violet); F.vfx.ink(this.chest, 10, 1.4); F.quake(this.p, 1.2); } yield* this.rest(1.8); }
  /** 쉼표: 음악이 멎는다. 속으로 박을 세다가 제때 피해야 한다 */
  *fermata(): Co { const F = this.F, b = this.nb(1), e = F.k.e; F.sfx.dread(1.6); yield* this.till(b, () => this.turn(6)); this.mute = 1; const g = e.hush.gain; g.setTargetAtTime(0, e.ctx.currentTime, 0.04); F.vfx.ring(this.p, 1, 20, 0.8, COL.violet, 1); const at = b + 4; /* 마르타가 고요 속에서 라를 붙든다: 끝나기 한 박 전 */ if (F.mates.has('marta')) F.sfx.later(F.lead(at - 1), (t) => { if (this.co) F.sfx.note('ob', 69, 0.7, 0.4, 'sus', t); }); yield* this.near(5, 2.4); this.yaw = this.toHero; const q = this.ahead(2.6); F.hazard({ shape: 0, x: q.x, z: q.z, yaw: 0, w: 6.6, d: 6.6, beat: at, dmg: 34, kind: 'unblock', foe: this, fx: 'ink', own: true, y: this.p.y }); yield* this.pose('Sword_Attack', 0.2, 0.4, at, { turn: 0, sw: 0.24, red: true, quiet: true }); g.setTargetAtTime(1, e.ctx.currentTime, 0.02); this.mute = 0; yield* this.rest(3.2, 1.5); }
  /** 먹으로 가라앉았다가 뒤에서 솟는다 */
  *blink(): Co { const F = this.F, b = this.nb(1.4); F.vfx.ink(this.chest, 26, 1.8); F.sfx.move('dive', 1, this.p); yield* this.till(b, (r) => { this.dis = clamp(1 - r / 0.5, 0, 1); }); this.hidden = true; if (F.lock === this) F.setLock(null); yield* this.wait(0.8); const A = this.arena, L = F.pl.p, a = F.pl.yaw + Math.PI + rand(-0.5, 0.5); let x = L.x + Math.sin(a) * 4.6, z = L.z + Math.cos(a) * 4.6; const l = Math.hypot(x - A.x, z - A.z); if (l > A.r - 4) { x = A.x + ((x - A.x) / l) * (A.r - 4); z = A.z + ((z - A.z) / l) * (A.r - 4); } this.p.set(x, F.sol.floor(x, z, A.y + 2, 0).y, z); this.yaw = this.toHero; this.hidden = false; F.vfx.ink(this.chest, 26, 1.8); const at = this.nb(1.6); F.hazard({ shape: 1, x, z, yaw: this.yaw, w: 6.4, d: 6.4, ang: 1.1, beat: at, dmg: 20, kind: 'heavy', foe: this, fx: 'none', own: true, y: this.p.y }); const b1 = F.beat; for (const c of [0]) void c; const it = this.pose('Sword_Regular_C', 0.48, 0.67, at, { from: 0.3, turn: 0, sw: 0.22 }); while (!it.next().done) { this.dis = clamp(1 - (F.beat - b1) * 1.6, 0, 1); yield; } this.dis = 0; yield* this.rest(1.4); }
  cancel() { super.cancel(); if (this.mute) { this.mute = 0; const e = this.F.k.e; e.hush.gain.setTargetAtTime(1, e.ctx.currentTime, 0.05); } this.dis = 0; this.hidden = false; }
}
let rm: THREE.Material | null = null; const rockMat = () => (rm ??= new THREE.MeshBasicMaterial({ color: 0x3a3532 }));

export async function makeBoss(F: Fight, id: BossId): Promise<Boss> {
  const D = BOSSES[id], b = await makeBody(F.cast, D.body, F.db, F.st), a = { ...D.at, y: F.sol.floor(D.at.x, D.at.z, 400, 0).y }, spec: Spec = { id: D.body, name: D.name, poise: 120, walk: 2, run: 5, ring: 5, atks: [], worth: 0, idle: id === 'troll' ? 'Idle_No_Loop' : id === 'silence' ? 'Idle_FoldArms_Loop' : 'Idle_Loop', stance: 'Sword_Idle', heavy: true, ...D.spec };
  const C = { troll: Troll, odile: Odile, valkyrie: Valkyrie, silence: Silence }[id], p = new THREE.Vector3(a.x, a.y, a.z), B = new C(F, id, spec, b, a, 0, p); F.add(B); return B;
}
