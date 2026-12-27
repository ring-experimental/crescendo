import * as THREE from 'three';
import { clamp, damp, dampAngle, ease, lerp, smooth, wrapPi } from '../core/math.ts';
import type { Input } from '../core/input.ts';
import type { Rig } from '../actors/rig.ts';
import type { Solid } from '../world/solids.ts';
import { F, Solids } from '../world/solids.ts';
import { sagOf, ZIPS, type Zip } from '../world/landmarks.ts';
import type { Cam } from './camera.ts';
import { Cling } from './cling.ts';

export const G0 = 22, JUMP = 8.3, R0 = 0.32, H0 = 1.72;
export type PState = 'ground' | 'air' | 'climb' | 'move' | 'roll' | 'zip' | 'swim' | 'dive' | 'glide' | 'act' | 'hurt' | 'dead' | 'scene' | 'hay';
type V3 = THREE.Vector3;
/** 박자에 맞았는지 묻는 곳. 음악 엔진이 채운다: 0 어긋남, 1 근접, 2 정박 */
export type Judge = (t: number) => number;
export type Hooks = { judge: Judge; onBeat: (kind: string, q: number, p: V3) => void; sound: (n: string, k?: number, p?: V3) => void; dust: (p: V3, n: number, k?: number) => void; hurt: (n: number, why: string) => void; land: (v: number, kind: string) => void; splash: (p: V3, k: number) => void };
const v = () => new THREE.Vector3(); const _a = v(), _b = v(), _n = v(), _g = v(), _up = new THREE.Vector3(0, 1, 0);

/** 주인공의 몸: 달리기, 기어오르기, 넘기, 구르기, 헤엄, 활강 */
export class Player {
  p = v(); v = v(); yaw = Math.PI; state: PState = 'air'; t = 0; rig: Rig; sol: Solids; hp = 100; maxHp = 100; grounded = false; sprint = false; speed = 0; n = v(); private floorS: Solid | null = null; private fallY = 0; private mv: { from: V3; mid: V3; to: V3; t: number; d: number; next: PState; yaw: number; vel?: V3; anim?: string } | null = null; private coyote = 0; canGlide = false; /** 낙법을 미리 눌러 둘 수 있는 시간 */ rollKeep = 0.4; /** 헤엄의 빠르기 */ swimK = 1; private rollDir = v(); inv = 0; private stepT = 0; zip: Zip | null = null; private zk = 0; private leapT = 0; private leapV = new THREE.Vector2(); /** 벽에 붙은 손발과 몸의 모습 */ cling: Cling; private cv = new THREE.Vector2(); private lastClimb = 0; hooks: Hooks; lockInput = 0; diveTo: V3 | null = null; hay: V3[] = []; private airT = 0; combat = false; /** 싸울 때 바라볼 곳 */ face: V3 | null = null; slow = 0; private lean = 0; private wet = 0; bound = { warn: 0 }; actEnd = 0; rollBuf = 0; private lastSafe = v(); private off = v(); private safeT = 0; noise = 0; speedK = 1;
  constructor(rig: Rig, sol: Solids, hooks: Hooks) { this.rig = rig; this.sol = sol; this.hooks = hooks; this.cling = new Cling(rig, sol); rig.after = (_, dt) => this.limbs(dt); }
  get chest() { return _a.copy(this.p).setY(this.p.y + 1.15); }
  get fwd() { return _b.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  place(x: number, y: number, z: number, yaw = this.yaw) { this.p.set(x, y, z); this.v.set(0, 0, 0); this.yaw = yaw; this.fallY = y; this.go('ground'); this.rig.springs?.reset(); this.off.set(0, 0, 0); this.lastSafe.copy(this.p); }
  go(s: PState) { this.state = s; this.t = 0; }
  /** 입력을 카메라 기준의 세계 방향으로 */
  private wish(inp: Input, cam: Cam) { const m = this.lockInput > 0 || !inp.on ? { x: 0, y: 0 } : inp.move, s = Math.sin(cam.heading), c = Math.cos(cam.heading); return { x: s * m.y - c * m.x, z: c * m.y + s * m.x, l: Math.hypot(m.x, m.y), mx: m.x, my: m.y }; }
  update(dt: number, inp: Input, cam: Cam) {
    this.t += dt; this.inv = Math.max(0, this.inv - dt); this.lockInput = Math.max(0, this.lockInput - dt); this.leapT = Math.max(0, this.leapT - dt); this.rollBuf = Math.max(0, this.rollBuf - dt); const w = this.wish(inp, cam);
    if (inp.on && this.state !== 'dead' && this.state !== 'scene') { if (inp.peek('roll', 60) || (this.state === 'air' && inp.peek('sprint', 60))) this.rollBuf = this.rollKeep; }
    const X = this.p.x, Y = this.p.y, Z = this.p.z; (this as unknown as Record<string, (dt: number, i: Input, w: Wish, c: Cam) => void>)['s_' + this.state](dt, inp, w, cam);
    this.edge(dt); this.anim(dt); const g = this.rig.root; g.position.copy(this.p).add(this.settle(dt, X, Y, Z)); g.position.x -= Math.sin(this.yaw) * this.cling.out; g.position.z -= Math.cos(this.yaw) * this.cling.out; g.rotation.set(0, this.yaw, 0); if (this.rig.springs) this.rig.springs.floor = this.p.y + 0.03;
    if (this.grounded && this.state === 'ground') { this.safeT += dt; if (this.safeT > 0.6) { this.safeT = 0; if (this.p.y > 0.3) this.lastSafe.copy(this.p); } }
  }
  /** 벽이나 줄을 붙잡으면 몸이 한 번에 옮겨 붙는다. 눈에는 손이 먼저 닿고 몸이 따라가는 것처럼 이어 준다 */
  private settle(dt: number, X: number, Y: number, Z: number) { const p = this.p, o = this.off, d = Math.hypot(p.x - X, p.y - Y, p.z - Z); if (d > 0.45 && d < 4.5) { o.x += X - p.x; o.y += Y - p.y; o.z += Z - p.z; } return o.multiplyScalar(Math.exp(-15 * dt)); }
  /** 세계의 끝: 바깥 산줄기로는 나가지 못한다 */
  private edge(dt: number) { const R = 770; this.bound.warn = Math.max(0, this.bound.warn - dt); const m = Math.max(Math.abs(this.p.x), Math.abs(this.p.z)); if (m > R - 20 || (this.p.y > 262 && !this.sol.floor(this.p.x, this.p.z, this.p.y, 0).s)) this.bound.warn = 2; this.p.x = clamp(this.p.x, -R, R); this.p.z = clamp(this.p.z, -R, R); if (this.p.y > 292) this.p.y = 292; if (this.p.y < -30) { this.p.copy(this.lastSafe); this.v.set(0, 0, 0); } }
  get depth() { return -this.sol.ground.at(this.p.x, this.p.z); }

  // ── 땅 위 ──
  private s_ground(dt: number, inp: Input, w: Wish, cam: Cam) {
    const run = inp.held('sprint') && w.l > 0.3 && inp.on; this.sprint = run; const top = (run ? 8.5 : w.l > 0.6 ? 5.3 : 2.4) * (this.slow > 0 ? 0.5 : 1) * this.speedK; const acc = 34, tx = w.x * top, tz = w.z * top; const d = Math.hypot(tx - this.v.x, tz - this.v.z), k = d > 0 ? Math.min(1, (acc * dt) / d) : 1; this.v.x += (tx - this.v.x) * k; this.v.z += (tz - this.v.z) * k; this.slow = Math.max(0, this.slow - dt);
    if (w.l > 0.1) this.yaw = dampAngle(this.yaw, Math.atan2(w.x, w.z), run ? 9 : 12, dt); else if (this.face && this.combat) this.yaw = dampAngle(this.yaw, Math.atan2(this.face.x - this.p.x, this.face.z - this.p.z), 10, dt); this.speed = Math.hypot(this.v.x, this.v.z);
    if (this.moveFlat(dt)) return; const sp = this.speed;
    if (this.depth > 1.25 && this.p.y < -1.1) { this.go('swim'); return; }
    if (inp.on && !this.lockInput) {
      if (inp.hit('jump')) { if (this.jump(w, cam)) return; } if (inp.hit('roll', 160)) { if (sp < 1 && this.hangDown()) return; this.roll(w.l > 0.1 ? Math.atan2(w.x, w.z) : this.yaw, performance.now()); return; }
      if (this.combat && inp.peek('sprint', 90) && w.l > 0.1) { const t = inp.hit('sprint', 90); this.roll(Math.atan2(w.x, w.z), t); return; }
      if (run && w.l > 0.5 && this.obstacle(true)) return;
    }
    this.stepT += dt * sp; if (sp > 1 && this.stepT > (run ? 2.6 : 1.75)) { this.stepT = 0; this.hooks.sound(this.surface(), run ? 1 : 0.55); if (run) this.hooks.dust(this.p, 1, 0.5); }
  }
  /** 발밑의 재질 (발소리) */
  surface() { const s = this.floorS; if (s) return s.tag === 'hay' ? 'step_hay' : s.top ? 'step_tile' : 'step_stone'; const g = this.sol.ground; if (this.p.y < 0.15) return 'step_water'; return g.mask(g.cobble, this.p.x, this.p.z) > 0.4 ? 'step_stone' : this.p.y > 128 ? 'step_snow' : 'step_grass'; }
  /** 벽에서 밀려난다. 천장 모서리처럼 한 걸음에 멀리 밀어내는 곳이면 그 걸음을 물린다 */
  private shove(x0: number, z0: number, step: number) {
    const p = this.p, x = p.x, z = p.z, o = { x: 0, z: 0, s: null as Solid | null }; if (!this.sol.push(p, R0, H0, step, o)) return false;
    if (Math.hypot(p.x - x, p.z - z) > 0.5) { const q = { x: x0, y: p.y, z: z0 }; this.sol.push(q, R0, H0, step); if (Math.hypot(q.x - x0, q.z - z0) < 0.5) { p.x = q.x; p.z = q.z; }
      // 비탈을 오르다 이웃집 처마에 머리만 닿은 자리: 고개를 숙인 셈 치고, 더 높은 쪽으로는 못 가게 한다
      else { const S = this.sol, up = S.floor(x, z, p.y + step).y > S.floor(x0, z0, p.y + step).y + 1e-3, t = { x: up ? x0 : x, y: p.y, z: up ? z0 : z }, tx = t.x, tz = t.z; S.push(t, R0, H0 - 0.3, step); if (Math.hypot(t.x - tx, t.z - tz) < 0.5) { p.x = t.x; p.z = t.z; } } }
    const l = Math.hypot(o.x, o.z) || 1, d = (this.v.x * o.x + this.v.z * o.z) / l; if (d < 0) { this.v.x -= (o.x / l) * d; this.v.z -= (o.z / l) * d; } return true;
  }
  /** 평면 이동과 충돌, 바닥 따라가기. 떨어지기 시작하면 true */
  private moveFlat(dt: number) {
    const p = this.p, n = Math.max(1, Math.ceil((this.speed * dt) / 0.25)); for (let i = 0; i < n; i++) { const x0 = p.x, z0 = p.z; p.x += (this.v.x * dt) / n; p.z += (this.v.z * dt) / n; if (this.shove(x0, z0, 0.46)) this.speed = Math.hypot(this.v.x, this.v.z); let f = this.sol.floor(p.x, p.z, p.y + 0.5, 0.1);
      // 오르다가 이웃집 처마 같은 낮은 천장에 머리가 닿으면 거기서 멈춘다
      if (f.y > p.y + 0.01 && this.sol.ceil(p.x, p.z, p.y + 1.2) < f.y + H0) { p.x = x0; p.z = z0; this.v.x *= 0.5; this.v.z *= 0.5; f = this.sol.floor(p.x, p.z, p.y + 0.5, 0.1); } this.floorS = f.s;
      if (f.y > p.y - 0.62) { p.y = f.y > p.y ? f.y : damp(p.y, f.y, 26, dt / n) - 0.0; if (p.y - f.y < 0.02) p.y = f.y; } else { this.fall(); return true; } }
    this.grounded = true; this.coyote = 0.12; this.fallY = p.y; this.sol.normal(this.floorS, p.x, p.z, this.n);
    // 너무 가파르면 미끄러진다
    if (!this.floorS && this.n.y < 0.6) { const s = 7 * (0.66 - this.n.y) * 6; p.x += this.n.x * s * dt; p.z += this.n.z * s * dt; p.y = this.sol.floor(p.x, p.z, p.y + 0.4, 0).y; if (this.speed > 2) { this.v.x *= 0.92; this.v.z *= 0.92; } }
    return false;
  }
  private fall() { this.grounded = false; this.v.y = Math.min(0, this.v.y); this.airT = 0; this.fallY = this.p.y; this.go('air'); }
  /** 뛰기: 벽 앞이면 오르고, 건초가 있으면 신뢰의 도약, 틈이 있으면 건너편에 맞춰 뛴다 */
  private jump(w: Wish, cam: Cam) {
    const moving = w.l > 0.1, dx = moving ? w.x / w.l : Math.sin(this.yaw), dz = moving ? w.z / w.l : Math.cos(this.yaw), rope = this.zipAhead(dx, dz); if (rope) { this.mountZip(rope); return true; } if (this.obstacle(false)) return true; const hay = this.leapTarget(dx, dz); if (hay) { this.leapOfFaith(hay); return true; } void cam;
    // 비탈을 달려 오르던 힘이 도약에 조금 실린다
    const rise = (-(this.n.x * dx + this.n.z * dz) / Math.max(0.3, this.n.y)) * (moving ? Math.max(this.speed, 5) : 0), J = JUMP + clamp(rise * 0.35, 0, 2.6);
    let sp = this.speed, aim = 0; if (moving) { this.yaw = Math.atan2(dx, dz); sp = Math.max(sp, this.sprint ? 8.2 : 5); let gap = false; for (let s = 1; s < 9; s += 0.25) { const x = this.p.x + dx * s, z = this.p.z + dz * s, f = this.sol.floor(x, z, this.p.y + 1.35, 0); if (f.y < this.p.y - 2.2) { gap = true; continue; } if (!gap) continue; const dy = f.y - this.p.y, disc = J * J - 2 * G0 * dy; if (dy < -8 || disc < 0) continue; const T = (J + Math.sqrt(disc)) / G0, need = (s + 0.55) / T; if (need < (this.sprint ? 11 : 8.2)) { aim = Math.max(need, sp * 0.62); } break; } }
    if (aim) sp = aim; this.v.set(dx * sp * (moving ? 1 : 0), J, dz * sp * (moving ? 1 : 0)); this.speed = moving ? sp : 0; this.grounded = false; this.airT = 0; this.coyote = 0; this.fallY = this.p.y; this.go('air'); this.hooks.sound('jump'); this.hooks.dust(this.p, 3, 0.7); return true;
  }
  /** 앞의 장애물: 낮으면 넘고, 중간이면 짚고 오르고, 높으면 매달린다 */
  private obstacle(auto: boolean) {
    const dx = Math.sin(this.yaw), dz = Math.cos(this.yaw), p = this.p, reach = auto ? 0.72 + this.speed * 0.05 : 1.1; let hit = this.sol.ray(p.x, p.y + 0.62, p.z, dx, 0, dz, reach); if (hit.t === Infinity) hit = this.sol.ray(p.x, p.y + 1.15, p.z, dx, 0, dz, reach); if (hit.t === Infinity) hit = this.sol.ray(p.x, p.y + 1.7, p.z, dx, 0, dz, reach); if (hit.t === Infinity || Math.abs(hit.ny) > 0.55) return false; const facing = -(hit.nx * dx + hit.nz * dz); if (facing < (auto ? 0.6 : 0.35)) return false;
    const at = (s: number, up = 2.9) => this.sol.floor(p.x + dx * (hit.t + s), p.z + dz * (hit.t + s), p.y + up, 0), face = hit.s ? Solids.topAt(hit.s, p.x + dx * (hit.t + 0.04), p.z + dz * (hit.t + 0.04), 0.08) : -Infinity; let h = Math.max(face, at(0.12).y) - p.y; if (h < 0.5) { h = at(0.35).y - p.y; if (h < 0.5) return false; }
    if (h <= 1.25) {
      // 넘기: 너머가 비었는가
      let thick = 0; for (let s = 0.15; s < 2.2; s += 0.15) if (at(s).y > p.y + h - 0.3) thick = s; else break; if (thick < 1.3) { const s = hit.t + thick + 0.75, x = p.x + dx * s, z = p.z + dz * s, f = this.sol.floor(x, z, p.y + 0.6, 0), low = Math.min(f.y, this.sol.floor(x + dx * 0.7, z + dz * 0.7, p.y + 0.6, 0).y); if (auto && low < p.y - 3.2) return false;
        // 너머가 낭떠러지면(좁은 턱뿐이어도) 넘지 않고 난간 위에 올라선다. 거기서 한 번 더 뛰면 뛰어내린다
        if (low < p.y - 3.2 && thick > 0.1) { const e = at((thick + 0.1) / 2), m = hit.t + (thick + 0.1) / 2, X = p.x + dx * m, Z = p.z + dz * m; if (Math.abs(e.y - p.y - h) < 0.25 && this.sol.ceil(X, Z, e.y + 0.1) - e.y > H0) { this.script(p.clone(), new THREE.Vector3(p.x + dx * hit.t * 0.5, e.y + 0.1, p.z + dz * hit.t * 0.5), new THREE.Vector3(X, e.y, Z), 0.3, 'ground', this.yaw, 'ClimbUp_1m_RM'); this.hooks.sound('vault'); return true; } }
        const c = p.clone(); c.set(x, Math.max(f.y, p.y - 0.4), z); const q = c.clone(), free = !this.sol.push(q, R0 * 0.8, H0, 0.5) || (!auto && q.distanceTo(c) < 0.4 && !this.sol.push(q.clone(), R0 * 0.8, H0, 0.5)); if (free) { c.copy(q); this.script(p.clone(), new THREE.Vector3(p.x + dx * (hit.t + thick / 2), p.y + h + 0.12, p.z + dz * (hit.t + thick / 2)), c, 0.44, f.y > p.y - 0.7 ? 'ground' : 'air', this.yaw, this.db('Vault_Low', 'Slide_Start', 'NinjaJump_Start'), new THREE.Vector3(dx, 0, dz).multiplyScalar(Math.max(5, this.speed))); this.hooks.sound('vault'); return true; } }
      const e = at(0.42); if (Math.abs(e.y - p.y - h) < 0.7 && this.room(p.x + dx * (hit.t + 0.42), e.y, p.z + dz * (hit.t + 0.42)) && this.sol.ceil(p.x + dx * (hit.t + 0.42), p.z + dz * (hit.t + 0.42), e.y + 0.1) - e.y > 1.5) { this.script(p.clone(), new THREE.Vector3(p.x + dx * hit.t * 0.6, e.y + 0.05, p.z + dz * hit.t * 0.6), new THREE.Vector3(p.x + dx * (hit.t + 0.42), e.y, p.z + dz * (hit.t + 0.42)), 0.34, 'ground', this.yaw, 'ClimbUp_1m_RM', new THREE.Vector3(dx, 0, dz).multiplyScalar(this.speed * 0.6)); this.hooks.sound('vault'); return true; }
    }
    if (h <= 2.7 && !(auto && h > 1.9 && !hit.s)) { const e = at(0.45); if (Math.abs(e.y - p.y - h) < 0.9 && this.room(p.x + dx * (hit.t + 0.45), e.y, p.z + dz * (hit.t + 0.45)) && this.sol.ceil(p.x + dx * (hit.t + 0.45), p.z + dz * (hit.t + 0.45), e.y + 0.1) - e.y > 1.5) { this.mantle(e.y, -hit.nx, -hit.nz, hit.t + 0.45, dx, dz); return true; } }
    // 벽 타기
    if (!hit.s || hit.s.f & F.climb) { if (!hit.s && hit.ny > 0.5) return false; this.grab(hit.nx, hit.ny, hit.nz, p.x + dx * hit.t, p.z + dz * hit.t, p.y + (auto ? 0.95 : 0.7)); return true; } return false;
  }
  /** 그 자리에 설 틈이 있는가 */
  private room(x: number, y: number, z: number) { return !this.sol.push({ x, y: y + 0.02, z }, 0.14, H0 - 0.04, 0.35); }
  private mantle(y: number, ix: number, iz: number, s: number, dx: number, dz: number) { const p = this.p, h = y - p.y; void ix; void iz; this.script(p.clone(), new THREE.Vector3(p.x + dx * (s - 0.62), y - 0.25, p.z + dz * (s - 0.62)), new THREE.Vector3(p.x + dx * s, y, p.z + dz * s), 0.3 + h * 0.12, 'ground', Math.atan2(dx, dz), this.db('Ledge_Pull_Up', 'ClimbUp_1m_RM')); this.hooks.sound('mantle'); }
  /** 정해진 길로 움직인다 (넘기, 짚고 오르기, 모퉁이 돌기) */
  script(from: V3, mid: V3, to: V3, d: number, next: PState, yaw: number, anim?: string, vel?: V3) { this.mv = { from, mid, to, t: 0, d, next, yaw, vel, anim }; this.go('move'); this.grounded = false; if (anim) { const c = this.rig.mix.clip(anim); if (c) this.rig.play(anim, { fade: 0.08, speed: Math.min(3, c.dur / (d * 1.08)), restart: true }); } }
  private s_move(dt: number) { const m = this.mv!, X = this.p.x, Y = this.p.y, Z = this.p.z; m.t += dt; const k = Math.min(1, m.t / m.d), a = 1 - k; this.p.x = m.from.x * a * a + 2 * m.mid.x * a * k + m.to.x * k * k; this.p.z = m.from.z * a * a + 2 * m.mid.z * a * k + m.to.z * k * k; const ky = m.mid.y > Math.max(m.from.y, m.to.y) ? 0 : 1; if (ky) { const e = ease.outCubic(Math.min(1, k * 1.25)); this.p.y = lerp(m.from.y, m.to.y, e); } else { const top = m.mid.y; this.p.y = k < 0.5 ? lerp(m.from.y, top, Math.sin(k * Math.PI)) : lerp(m.to.y, top, Math.sin(k * Math.PI)); } this.yaw = dampAngle(this.yaw, m.yaw, 16, dt); if (m.next === 'climb') this.cling.carry(Math.hypot(this.p.x - X, this.p.y - Y, this.p.z - Z), dt); if (k >= 1) { this.p.copy(m.to); if (m.vel) this.v.copy(m.vel); else this.v.set(0, 0, 0); this.speed = Math.hypot(this.v.x, this.v.z); this.mv = null; this.fallY = this.p.y; if (m.next === 'air') { this.v.y = 0; this.airT = 0; } if (m.next === 'climb') this.v.set(0, 0, 0); if (m.next === 'zip' && this.zip) { this.startZip(this.zip, 0); return; } this.go(m.next); } }

  // ── 공중 ──
  private s_air(dt: number, inp: Input, w: Wish) {
    this.airT += dt; this.coyote -= dt; const p = this.p; if (inp.on && this.coyote > 0 && inp.hit('jump')) { this.v.y = JUMP; this.coyote = 0; this.hooks.sound('jump'); } else if (this.canGlide && inp.on && this.airT > 0.28 && inp.held('jump') && this.v.y < 1 && p.y - this.sol.floor(p.x, p.z, p.y, 0).y > 2.6) { this.go('glide'); this.hooks.sound('glide'); return; }
    this.v.y = Math.max(-46, this.v.y - G0 * dt * (this.v.y > 0 && !inp.held('jump') ? 1.35 : 1)); const sp = Math.max(4.4, Math.hypot(this.v.x, this.v.z)); if (w.l > 0.1) { const a = 9 * dt; this.v.x += w.x * a; this.v.z += w.z * a; const s = Math.hypot(this.v.x, this.v.z); if (s > sp) { this.v.x *= sp / s; this.v.z *= sp / s; } this.yaw = dampAngle(this.yaw, Math.atan2(w.x, w.z), 5, dt); } this.speed = Math.hypot(this.v.x, this.v.z);
    // 건초 쪽으로 뛰었다면 공중에서라도 신뢰의 도약으로 이어 준다
    if (inp.on && !this.combat && this.airT > 0.06 && this.airT < 0.5 && this.speed > 2.5 && this.v.y > -7) { const h = this.leapTarget(this.v.x / this.speed, this.v.z / this.speed); if (h && h.y > 0.2) { this.leapOfFaith(h, Math.max(0.5, this.v.y)); return; } }
    if (this.airStep(dt)) return; if (w.l > 0.3 && this.airT > 0.1 && this.catchWall(w)) return; if (this.v.y < -3) this.zipCatch();
  }
  /** 공중 이동. 땅·물·건초에 닿으면 true */
  private airStep(dt: number) {
    const p = this.p, n = Math.max(1, Math.ceil((this.v.length() * dt) / 0.15)); for (let i = 0; i < n; i++) {
      const x0 = p.x, y0 = p.y, z0 = p.z; p.x += (this.v.x * dt) / n; p.z += (this.v.z * dt) / n; p.y += (this.v.y * dt) / n;
      if (this.v.y > 0) { const c = this.sol.ceil(p.x, p.z, y0 + 1.4); if (p.y + H0 > c) { p.y = c - H0 - 0.005; this.v.y = 0; } }
      this.shove(x0, z0, 0.2);
      let f = this.sol.floor(p.x, p.z, y0 + 0.24, 0.08), on = this.v.y <= 0 && p.y <= f.y;
      // 오르막에서는 비탈이 몸보다 빨리 솟는다. 위에서 파고든 것이면 뜨는 중이라도 그 비탈에 내려선다. 절벽이면 겉면을 타고 솟는다
      if (!on) { const g = this.sol.floor(p.x, p.z, y0 + 0.66, 0.08); if (g.y > p.y && (g.s ? g.s.top > 0 && Solids.topAt(g.s, x0, z0, 0.6) <= y0 + 0.1 : this.sol.ground.at(x0, z0) <= y0 + 0.1)) { if (this.sol.normal(g.s, p.x, p.z, _g).y > 0.6) { f = g; on = true; } else if (!g.s) { const l = Math.hypot(_g.x, _g.z) || 1, d = (this.v.x * _g.x + this.v.z * _g.z) / l; p.y = g.y; if (d < 0) { this.v.x -= (_g.x / l) * d; this.v.z -= (_g.z / l) * d; } } } }
      if (on) { p.y = f.y; this.floorS = f.s; if (f.s && f.s.f & F.soft) { this.intoHay(); return true; } this.touch(); return true; }
      if (p.y < -0.9 && this.depth > 1.3) { this.intoWater(); return true; }
    } return false;
  }
  private touch() {
    const vy = Math.max(0, -this.v.y), g = this.n; this.grounded = true; this.sol.normal(this.floorS, this.p.x, this.p.z, g); const rolling = this.rollBuf > 0 && this.speed > 0.5 || (this.rollBuf > 0 && vy > 12); this.v.y = 0; if (!this.floorS && this.depth > 0.25) this.hooks.splash(this.p, Math.min(1, vy / 20));
    if (rolling && vy > 7) { const q = this.hooks.judge(performance.now()); if (vy > 34) this.hooks.hurt((vy - 34) * 2.4, 'fall'); this.hooks.onBeat('roll', q, this.p); this.rollBuf = 0; this.roll(this.yaw, 0, true); this.hooks.land(vy, 'roll'); return; }
    this.go('ground'); this.hooks.sound('land', clamp(vy / 16, 0.2, 1.2)); this.hooks.dust(this.p, Math.round(vy / 3), 1); if (vy > 20.5) { this.hooks.hurt((vy - 20.5) * 5.2, 'fall'); this.lockInput = 0.75; this.v.set(0, 0, 0); this.rig.play(this.db('NinjaJump_Land', 'Jump_Land'), { fade: 0.05, speed: 1.3, restart: true }); this.actEnd = 0.75; } else if (vy > 12) { this.slow = 0.22; this.rig.play(this.db('NinjaJump_Land', 'Jump_Land'), { fade: 0.05, speed: 2.4, from: 0.1, restart: true }); this.actEnd = 0.3; } this.hooks.land(vy, 'feet');
  }
  private intoWater() { this.hooks.splash(this.p, clamp(-this.v.y / 24, 0.3, 1.6)); this.hooks.sound('splash', clamp(-this.v.y / 20, 0.4, 1.4)); if (this.v.y < -18) this.hooks.land(-this.v.y, 'water'); this.v.multiplyScalar(0.25); this.v.y *= 0.5; this.go('swim'); }
  private intoHay() { const v0 = -this.v.y; this.hooks.sound('hay'); this.hooks.dust(this.p, 14, 2); this.hooks.land(v0, 'hay'); this.v.set(0, 0, 0); this.go('hay'); this.diveTo = null; }
  private s_hay(_dt: number, inp: Input, w: Wish) { this.speed = 0; if (this.t > 0.5 && inp.on && (w.l > 0.2 || inp.peek('jump'))) { inp.hit('jump'); const a = w.l > 0.2 ? Math.atan2(w.x, w.z) : this.yaw; this.yaw = a; this.v.set(Math.sin(a) * 4.6, 6.4, Math.cos(a) * 4.6); this.airT = 0; this.fallY = this.p.y; this.p.y += 0.1; this.hooks.dust(this.p, 6, 1.4); this.hooks.sound('hay', 0.5); this.hop = 0.5; this.go('air'); } }
  private hop = 0;

  // ── 신뢰의 도약 ──
  /** 앞쪽에서 닿을 수 있는 건초나 깊은 물 */
  /** 도약할 건초를 찾는 너비(cos). 질주 중에는 정면만 본다 */
  cone = 0.72;
  leapTarget(dx: number, dz: number): V3 | null {
    const p = this.p; let edge = false; for (const s of [1.6, 2.4, 3.3]) { const f = this.sol.floor(p.x + dx * s, p.z + dz * s, p.y + 0.4, 0).y; if (f <= p.y - 5) { edge = true; break; } if (f > p.y + 0.3) break; } if (!edge) return null; let best: V3 | null = null, bd = 1e9; for (const h of this.hay) { const ex = h.x - p.x, ez = h.z - p.z, D = Math.hypot(ex, ez), drop = p.y - h.y; if (drop < 5 || D < 2 || D > 5 + Math.sqrt((2 * (drop + 3)) / G0) * 8.6) continue; const c = (ex * dx + ez * dz) / D; if (c < this.cone) continue; if (D * (2 - c) < bd && this.clear(h, drop)) { bd = D * (2 - c); best = h; } } if (best) return best;
    for (const s of [6, 8, 10, 12]) { const x = p.x + dx * s, z = p.z + dz * s; if (this.sol.ground.at(x, z) < -1.9 && this.sol.floor(x, z, p.y, 0).y < -1) { const t = new THREE.Vector3(x, 0, z); if (p.y > 7 && this.clear(t, p.y)) return t; } } return null;
  }
  /** 도약의 포물선이 지붕이나 벽에 걸리지 않는가 */
  private clear(h: V3, drop: number) {
    const T = (5.2 + Math.sqrt(27 + 2 * G0 * drop)) / G0, p = this.p; let X = p.x, Y = p.y, Z = p.z;
    for (let i = 1; i < 15; i++) {
      const k = i / 15, t = T * k, x = lerp(p.x, h.x, k), z = lerp(p.z, h.z, k), y = p.y + 5.2 * t - 0.5 * G0 * t * t, f = this.sol.floor(x, z, y + 1.6, 0.2); if (k > 0.12 && f.y > y - 0.2 && !(f.s && f.s.f & F.soft)) return false;
      const l = Math.hypot(x - X, y - Y, z - Z); if (this.sol.ray(X, Y + 1, Z, (x - X) / l, (y - Y) / l, (z - Z) / l, l, F.pass | F.over | F.soft, false).t < l) return false; X = x; Y = y; Z = z;
    } return true;
  }
  leapOfFaith(h: V3, vy = 5.2) { const p = this.p, drop = p.y - h.y, T = (vy + Math.sqrt(vy * vy + 2 * G0 * drop)) / G0; this.v.set((h.x - p.x) / T, vy, (h.z - p.z) / T); this.yaw = Math.atan2(this.v.x, this.v.z); this.diveTo = h.clone(); this.grounded = false; this.fallY = p.y; this.go('dive'); this.hooks.sound('dive'); this.hooks.onBeat('dive', this.hooks.judge(performance.now()), p); }
  private s_dive(dt: number) { this.v.y -= G0 * dt; this.speed = Math.hypot(this.v.x, this.v.z); this.airStep(dt); }

  // ── 악보 활공 ──
  lift = 0;
  private s_glide(dt: number, inp: Input, w: Wish) { if (!inp.held('jump') || !inp.on) { this.airT = 0.3; this.fallY = this.p.y; this.v.y = Math.max(this.v.y, -4); this.go('air'); return; } const tx = w.l > 0.1 ? Math.atan2(w.x, w.z) : this.yaw, turn = wrapPi(tx - this.yaw); this.yaw += clamp(turn, -1.9 * dt, 1.9 * dt); this.lean = damp(this.lean, clamp(-turn, -1, 1) * 0.5, 5, dt); this.speed = damp(this.speed, 10.5, 1.6, dt); this.v.set(Math.sin(this.yaw) * this.speed, damp(this.v.y, -2.1 + this.lift, 3, dt), Math.cos(this.yaw) * this.speed); this.airStep(dt); if (this.state === 'glide' && w.l > 0.3 && this.catchWall(w)) return; }

  // ── 벽 타기 ──
  private catchWall(w: Wish) {
    const p = this.p, l = w.l || 1, dx = w.x / l, dz = w.z / l; let h = this.sol.ray(p.x, p.y + 1.35, p.z, dx, 0, dz, 0.72); if (h.t === Infinity) h = this.sol.ray(p.x, p.y + 0.7, p.z, dx, 0, dz, 0.72); if (h.t === Infinity || Math.abs(h.ny) > 0.55 || (h.s && !(h.s.f & F.climb))) { if (h.t < Infinity && h.s && this.v.y < 3) { const L = this.ledge(h.nx, h.nz); if (L) { this.pull(L, h.nx, h.nz); return true; } } return false; } if (-(h.nx * dx + h.nz * dz) < 0.35) return false;
    const L = this.v.y < 4 ? this.ledge(h.nx, h.nz) : null; if (L && L.y - p.y < 1.9) { this.pull(L, h.nx, h.nz); return true; } this.grab(h.nx, h.ny, h.nz, p.x + dx * h.t, p.z + dz * h.t, p.y); return true;
  }
  private grab(nx: number, ny: number, nz: number, x: number, z: number, y: number) { this.n.set(nx, ny, nz).normalize(); this.hooks.sound('grab', clamp(-this.v.y / 14, 0.4, 1)); this.hooks.dust(_a.set(x, y + 1.6, z), 2, 0.4); this.v.set(0, 0, 0); this.speed = 0; this.p.set(x + this.n.x * 0.36, y, z + this.n.z * 0.36); this.grounded = false; this.leapT = 0; this.cv.set(0, 0); this.go('climb'); this.cling.reset(); }
  /** 손이 닿는 턱을 찾는다 */
  private ledge(nx: number, nz: number, up = 2.75): { x: number; y: number; z: number; over: boolean } | null {
    const p = this.p, l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; const o = { x: 0, y: 1, z: 0 }; for (const s of [0.66, 0.9, 1.2]) { const x = p.x - nx * s, z = p.z - nz * s, f = this.sol.floor(x, z, p.y + up, 0); if (f.y < p.y + 0.35) continue; this.sol.normal(f.s, x, z, o); if ((o.y < (f.s ? 0.42 : 0.6) && !(f.s && f.s.top && f.y > Math.max(f.s.y1, f.s.y2) - 0.9)) || (f.s && f.s.f & F.soft)) continue; if (this.sol.ceil(x, z, f.y + 0.15) - f.y < 1.35 || !this.room(x, f.y, z)) continue; const b = this.sol.ceil(p.x, p.z, p.y + 1.2); if (b < f.y + 0.6) continue; return { x, y: f.y, z, over: false }; }
    const c = this.sol.ceil(p.x, p.z, p.y + 1.3); if (c < p.y + 2.35) for (const s of [0.25, 0.55, 0.85, 1.1]) { const x = p.x + nx * s, z = p.z + nz * s, a = this.sol.floor(x - nx * 0.3, z - nz * 0.3, p.y + 3.7, 0), b = this.sol.ceil(x + nx * 0.34, z + nz * 0.34, p.y + 1); if (b < p.y + 3.4) continue; if (a.y > p.y + 1.4 && a.y < p.y + 3.7) { this.sol.normal(a.s, x - nx * 0.3, z - nz * 0.3, o); if (o.y > (a.s ? 0.42 : 0.6)) return { x: x - nx * 0.42, y: this.sol.floor(x - nx * 0.42, z - nz * 0.42, p.y + 3.9, 0).y, z: z - nz * 0.42, over: true }; } break; } return null;
  }
  /** 바로 위가 막히면 양옆으로 한 뼘씩 옮겨 가며 턱을 더듬는다 */
  private reach(hx: number, hz: number, up = 2.75) { const L = this.ledge(hx, hz, up); if (L) return L; const p = this.p, x = p.x, z = p.z; let r: ReturnType<Player['ledge']> = null; for (const s of [0.35, -0.35, 0.7, -0.7]) { p.x = x - hz * s; p.z = z + hx * s; if (this.sol.push({ x: p.x, y: p.y + 0.3, z: p.z }, 0.14, 1.2, 0.2)) continue; r = this.ledge(hx, hz, up); if (r) break; } p.x = x; p.z = z; return r; }
  private pull(L: { x: number; y: number; z: number; over: boolean }, nx: number, nz: number) { const p = this.p, l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; const h = L.y - p.y; if (L.over) this.script(p.clone(), new THREE.Vector3(L.x + nx * 1.5, L.y - 0.5, L.z + nz * 1.5), new THREE.Vector3(L.x, L.y, L.z), 0.62, 'ground', Math.atan2(-nx, -nz), this.db('Ledge_Pull_Up', 'ClimbUp_1m_RM')); else this.script(p.clone(), new THREE.Vector3(p.x, L.y - 0.1, p.z), new THREE.Vector3(L.x, L.y, L.z), 0.26 + h * 0.13, 'ground', Math.atan2(-nx, -nz), this.db('Ledge_Pull_Up', 'ClimbUp_1m_RM')); this.hooks.sound('mantle'); }
  private s_climb(dt: number, inp: Input, w: Wish) {
    const p = this.p, n = this.n, l = Math.hypot(n.x, n.z) || 1, hx = n.x / l, hz = n.z / l; if (inp.on && inp.hit('roll')) { this.v.set(hx * 1.2, 0, hz * 1.2); p.x += hx * 0.15; p.z += hz * 0.15; this.airT = 0.2; this.rollBuf = 0; this.fallY = p.y; this.lockInput = 0.18; this.go('air'); return; }
    // 카메라가 벽을 마주 보면 위가 위, 등지면 뒤집는다
    const mx = w.mx, my = w.my; let ux = mx, uy = my;
    if (inp.on && this.leapT <= 0.12 && inp.peek('jump')) {
      const t = inp.hit('jump'); if (my < -0.4 || (Math.abs(mx) < 0.2 && Math.abs(my) < 0.2)) { this.v.set(hx * 5.6, 7.4, hz * 5.6); this.yaw = Math.atan2(hx, hz); this.speed = 5.6; this.airT = 0; this.fallY = p.y; this.lockInput = 0.2; this.go('air'); this.hooks.sound('jump'); const hay = this.leapTarget(hx, hz); if (hay) this.leapOfFaith(hay); return; }
      const q = this.hooks.judge(t), k = q === 2 ? 1.34 : q === 1 ? 1.12 : 0.9; this.leapT = 0.36; this.leapV.set(mx * 7 * k, my * 8.6 * k); this.cling.aim(-this.leapV.x, this.leapV.y); this.hooks.onBeat('leap', q, p); this.hooks.sound('leap', q); this.rig.play(this.db('Climb_Leap_Up', 'NinjaJump_Start'), { fade: 0.06, speed: 2.2, restart: true });
    }
    if (this.leapT > 0) { const k = this.leapT / 0.36; ux = this.leapV.x * k * 1.5; uy = this.leapV.y * k * 1.5; } else { // 한 걸음에 붙거나 멎지 않고 살짝 이어진다
      const c = this.cv; c.x = damp(c.x, mx * 2.3, 16, dt); c.y = damp(c.y, my * (my > 0 ? 2.7 : 3.2), 16, dt); if (!mx && Math.abs(c.x) < 0.25) c.x = 0; if (!my && Math.abs(c.y) < 0.25) c.y = 0; ux = c.x; uy = c.y; }
    // 벽면을 따라 이동
    const right = _a.set(-hz, 0, hx), upv = _b.copy(_up).addScaledVector(n, -n.y).normalize(); const step = Math.hypot(ux, uy) * dt, sub = Math.max(1, Math.ceil(step / 0.2)); let moved = 0;
    for (let i = 0; i < sub; i++) {
      const px = p.x, py = p.y, pz = p.z; const sx = (-ux * dt) / sub, sy = (uy * dt) / sub; const X = p.x + right.x * sx + upv.x * sy, Y = p.y + upv.y * sy, Z = p.z + right.z * sx + upv.z * sy;
      // 옆이 막혔는가 → 안쪽 모퉁이
      if (Math.abs(sx) > 1e-5) { const s = Math.sign(sx), h = this.sol.ray(p.x, p.y + 1, p.z, right.x * s, 0, right.z * s, 0.5); if (h.t < 0.42 && Math.abs(h.ny) < 0.5) { if (!h.s || h.s.f & F.climb) { this.n.set(h.nx, 0, h.nz); this.p.set(p.x + right.x * s * h.t + h.nx * 0.36, p.y, p.z + right.z * s * h.t + h.nz * 0.36); this.cling.carry(Math.abs(sx) * sub, dt); } else this.cling.rest(dt); return; } }
      const chest = this.sol.ray(X + hx * 0.5, Y + 1.12, Z + hz * 0.5, -hx, 0, -hz, 1.75), feet = this.sol.ray(X + hx * 0.5, Y + 0.35, Z + hz * 0.5, -hx, 0, -hz, 1.75);
      if (sy > 0) { const c = this.sol.ceil(X, Z, Y + 0.9); if (c < Y + 1.86) { const L = this.reach(hx, hz); if (L) { this.pull(L, hx, hz); return; } // 처마를 지나 바깥 면으로
          const o = this.sol.ray(X + hx * 1.7, c + 0.5, Z + hz * 1.7, -hx, 0, -hz, 2.3); if (o.t < Infinity && o.s && o.s.f & F.climb && o.ny >= 0.42) { const s = 1.7 - o.t - 0.5, tx = X + hx * s, tz = Z + hz * s, fy = this.sol.floor(tx, tz, c + 2.6, 0).y; if (fy > c - 0.1 && this.sol.ceil(tx, tz, fy + 0.15) - fy > 1.35) { this.pull({ x: tx, y: fy, z: tz, over: true }, hx, hz); return; } }
          if (o.t < Infinity && o.s && o.s.f & F.climb && Math.abs(o.ny) < 0.42) { const tx = X + hx * (1.7 - o.t + 0.36), tz = Z + hz * (1.7 - o.t + 0.36); this.script(p.clone(), new THREE.Vector3(tx + hx * 0.5, c, tz + hz * 0.5), new THREE.Vector3(tx, c - 0.5, tz), 0.36, 'climb', Math.atan2(-hx, -hz), undefined); this.n.set(o.nx, o.ny, o.nz); return; } if (this.around(hx, hz)) return; if (sx === 0) break; this.p.set(px + right.x * sx, py, pz + right.z * sx); moved += Math.abs(sx); continue; } }
      if (chest.t === Infinity || (chest.s && !(chest.s.f & F.climb))) {
        if (sy > 0 || this.leapT > 0) { const L = this.reach(hx, hz); if (L) { this.pull(L, hx, hz); return; } }
        // 바깥 모퉁이
        if (Math.abs(sx) > 1e-5) { const s = Math.sign(sx), ox = p.x + right.x * s * 0.62 - hx * 0.86, oz = p.z + right.z * s * 0.62 - hz * 0.86, h = this.sol.ray(ox, p.y + 1, oz, -right.x * s, 0, -right.z * s, 1); if (h.t < Infinity && (!h.s || h.s.f & F.climb) && Math.abs(h.ny) < 0.5) { const to = new THREE.Vector3(ox - right.x * s * h.t + h.nx * 0.36, p.y, oz - right.z * s * h.t + h.nz * 0.36); this.n.set(h.nx, 0, h.nz); this.script(p.clone(), new THREE.Vector3(p.x + right.x * s * 0.6, p.y, p.z + right.z * s * 0.6), to, 0.3, 'climb', Math.atan2(-h.nx, -h.nz)); return; } }
        if (feet.t < Infinity && sy >= 0) { const L = this.ledge(hx, hz, 3); if (L) { this.pull(L, hx, hz); return; } } break;
      }
      const gx = X + hx * (0.5 - chest.t), gz = Z + hz * (0.5 - chest.t); if (!chest.s && chest.ny > 0.62) { const L = this.ledge(hx, hz, 2.4); if (L) { this.pull(L, hx, hz); return; } }
      n.lerp(_n.set(chest.nx, Math.min(0.5, chest.ny), chest.nz), 0.5).normalize(); p.set(gx + hx * 0.36, Y, gz + hz * 0.36); moved += Math.hypot(p.x - px, p.y - py, p.z - pz);
      const f = this.sol.floor(p.x, p.z, p.y + 0.5, 0); if (sy < 0 && p.y <= f.y + 0.05) { p.y = f.y; this.v.set(0, 0, 0); this.go('ground'); return; }
      if (p.y < -0.9 && this.depth > 1.2) { this.go('swim'); return; }
    }
    this.cling.step(-ux, uy, moved, dt); this.speed = moved / Math.max(dt, 1e-4); this.fallY = p.y; this.yaw = dampAngle(this.yaw, Math.atan2(-n.x, -n.z), 14, dt); if (moved > 0) { this.lastClimb += moved; if (this.lastClimb > 0.95) { this.lastClimb = 0; this.hooks.sound('climb', 0.5); } }
  }
  /** 사다리처럼 얇은 것을 타다가 위가 막히면 뒷면으로 돌아가 이어서 오른다 */
  private around(hx: number, hz: number) {
    const p = this.p, b = this.sol.ray(p.x - hx * 1.4, p.y + 1.12, p.z - hz * 1.4, hx, 0, hz, 1.1); if (b.t === Infinity || !b.s || !(b.s.f & F.climb) || b.nx * hx + b.nz * hz > -0.8) return false;
    const d = 1.4 - b.t + 0.36, to = new THREE.Vector3(p.x - hx * d, p.y, p.z - hz * d); if (d > 1.15 || this.sol.ceil(to.x, to.z, p.y + 0.9) < p.y + 2.4 || this.sol.push({ x: to.x, y: p.y + 0.2, z: to.z }, 0.2, 1.4, 0.2)) return false;
    this.n.set(-hx, 0, -hz); this.script(p.clone(), new THREE.Vector3((p.x + to.x) / 2 - hz * 0.95, p.y, (p.z + to.z) / 2 + hx * 0.95), to, 0.46, 'climb', Math.atan2(hx, hz)); this.hooks.sound('grab', 0.4); return true;
  }
  /** 벼랑 끝에서 매달려 내려가기 */
  private hangDown() { const p = this.p; for (let k = 0; k < 8; k++) { const a = this.yaw + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.785, dx = Math.sin(a), dz = Math.cos(a); if (this.sol.floor(p.x + dx * 0.95, p.z + dz * 0.95, p.y + 0.3, 0).y > p.y - 2.4) continue; const h = this.sol.ray(p.x + dx * 1.5, p.y - 1, p.z + dz * 1.5, -dx, 0, -dz, 1.9); if (h.t < Infinity && Math.abs(h.ny) < 0.55 && (!h.s || h.s.f & F.climb)) { const to = new THREE.Vector3(p.x + dx * (1.5 - h.t) + h.nx * 0.36, p.y - 1.75, p.z + dz * (1.5 - h.t) + h.nz * 0.36); this.n.set(h.nx, 0, h.nz).normalize(); this.script(p.clone(), new THREE.Vector3(to.x, p.y + 0.1, to.z), to, 0.42, 'climb', Math.atan2(-h.nx, -h.nz)); this.hooks.sound('grab', 0.4); return true; } } return false; }
  /** 벽에 붙어 있거나, 벽에서 벽으로 옮겨 가는 중인가 */
  private get onWall() { return this.state === 'climb' || (this.state === 'move' && this.mv?.next === 'climb'); }
  private limbs(dt: number) {
    const w = this.onWall; this.cling.apply(this.p, w && this.leapT < 0.14, w, w || (this.state === 'move' && this.mv?.anim === 'Ledge_Pull_Up'), dt);
    if (this.state === 'zip' && this.zip) { const h = _a.copy(this.p).setY(this.p.y + 2.18); for (const [a, b, c, s] of [['upperarm_l', 'lowerarm_l', 'hand_l', 1], ['upperarm_r', 'lowerarm_r', 'hand_r', -1]] as const) this.rig.ik(a, b, c, new THREE.Vector3(h.x + Math.sin(this.yaw) * 0.16 * s, h.y, h.z + Math.cos(this.yaw) * 0.16 * s), new THREE.Vector3(Math.cos(this.yaw) * s, -0.3, -Math.sin(this.yaw) * s), 1); }
  }

  // ── 구르기 ──
  roll(yaw: number, t: number, landing = false) { const q = t ? this.hooks.judge(t) : 0; this.yaw = yaw; this.rollDir.set(Math.sin(yaw), 0, Math.cos(yaw)); this.go('roll'); this.inv = 0.42 + (q === 2 ? 0.14 : 0); this.rig.play('Roll', { fade: 0.06, speed: 1.95, from: landing ? 0.12 : 0.05, restart: true }); this.hooks.sound('roll'); this.hooks.dust(this.p, 4, 0.9); if (t) this.hooks.onBeat('dodge', q, this.p); }
  private s_roll(dt: number, inp: Input, w: Wish) { const D = 0.62, k = this.t / D, sp = lerp(9.6, 5, smooth(0.25, 1, k)); if (w.l > 0.3) { const a = Math.atan2(w.x, w.z); this.yaw = dampAngle(this.yaw, a, 2.4, dt); this.rollDir.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); } this.v.set(this.rollDir.x * sp, 0, this.rollDir.z * sp); this.speed = sp; if (this.moveFlat(dt)) { this.v.x *= 0.8; this.v.z *= 0.8; return; } if (k > 0.72 && inp.on && inp.peek('jump')) { this.sprint = true; this.go('ground'); return; } if (k >= 1) this.go('ground'); }

  // ── 헤엄 ──
  private s_swim(dt: number, inp: Input, w: Wish) { const p = this.p, run = inp.held('sprint') && w.l > 0.2, sp = (run ? 5.6 : 3.6) * this.swimK; this.v.x = damp(this.v.x, w.x * sp, 4, dt); this.v.z = damp(this.v.z, w.z * sp, 4, dt); this.v.y = damp(this.v.y, (-1.32 + Math.sin(performance.now() / 700) * 0.05 - p.y) * 4, 5, dt); if (w.l > 0.1) this.yaw = dampAngle(this.yaw, Math.atan2(w.x, w.z), 6, dt); p.x += this.v.x * dt; p.z += this.v.z * dt; p.y += this.v.y * dt; this.sol.push(p, R0, H0, 0.3); this.speed = Math.hypot(this.v.x, this.v.z); this.wet = 1; const f = this.sol.floor(p.x, p.z, p.y + 0.7, 0); if (f.y > -1.12 && this.t > 0.3) { p.y = Math.max(p.y, f.y); this.floorS = f.s; this.go('ground'); return; } this.stepT += dt * (0.8 + this.speed); if (this.stepT > 3) { this.stepT = 0; this.hooks.sound('swim', 0.5); } if (w.l > 0.3 && (inp.peek('jump') || run || this.t > 0.6)) { const l = w.l, dx = w.x / l, dz = w.z / l, h = this.sol.ray(p.x, 0.12, p.z, dx, 0, dz, 0.85); if (h.t < Infinity && Math.abs(h.ny) < 0.6) { inp.hit('jump'); p.y = -1.1; this.n.set(h.nx, 0, h.nz).normalize(); const L = this.ledge(h.nx, h.nz, 3.9); if (L) { this.pull(L, h.nx, h.nz); return; } if (!h.s || h.s.f & F.climb) this.grab(h.nx, h.ny, h.nz, p.x + dx * h.t, p.z + dz * h.t, -0.5); } } }

  // ── 오선줄 ──
  zips: Zip[] = ZIPS;
  private zipCatch() { for (const z of this.zips) { const k = z.off || z.arc ? -1 : this.zipNear(z); if (k >= 0) { this.startZip(z, k); return; } } }
  zipNear(z: Zip, r = 1.5) { const p = this.p, ax = z.b[0] - z.a[0], ay = z.b[1] - z.a[1], az = z.b[2] - z.a[2], L2 = ax * ax + ay * ay + az * az, hy = p.y + 2.1, k = clamp(((p.x - z.a[0]) * ax + (hy - z.a[1]) * ay + (p.z - z.a[2]) * az) / L2, 0, 1), d = Math.hypot(z.a[0] + ax * k - p.x, z.a[1] + ay * k - hy, z.a[2] + az * k - p.z); return d < r && k < 0.96 ? k : -1; }
  /** 손 닿는 곳에 걸린 줄. dot: 바라보는 쪽과 줄의 방향이 얼마나 맞아야 하는가 */
  zipAhead(dx: number, dz: number, dot = 0.4): Zip | null { const p = this.p; if (this.combat) return null; for (const z of this.zips) { if (z.off) continue; const ax = z.b[0] - z.a[0], az = z.b[2] - z.a[2], L = Math.hypot(ax, az) || 1; if (Math.hypot(z.a[0] - p.x, z.a[2] - p.z) < 2.7 && Math.abs(z.a[1] - 3.25 - p.y) < 1.6 && (dx * ax + dz * az) / L > dot) return z; } return null; }
  mountZip(z: Zip) { const p = this.p, to = new THREE.Vector3(z.a[0], z.a[1] - 2.2, z.a[2]), yaw = Math.atan2(z.b[0] - z.a[0], z.b[2] - z.a[2]); this.zip = z; this.script(p.clone(), new THREE.Vector3((p.x + to.x) / 2, Math.max(p.y, to.y) + 0.35, (p.z + to.z) / 2), to, 0.36, 'zip', yaw, 'NinjaJump_Start'); this.hooks.sound('jump'); }
  startZip(z: Zip, k = 0) { this.zip = z; this.zk = k; this.speed = Math.max(5, this.speed); this.go('zip'); this.grounded = false; this.hooks.sound('zip'); this.hooks.onBeat('zip', this.hooks.judge(performance.now()), this.p); }
  get zipping() { return this.state === 'zip'; }
  private s_zip(dt: number, inp: Input) { const z = this.zip!, ax = z.b[0] - z.a[0], ay = z.b[1] - z.a[1], az = z.b[2] - z.a[2], L = Math.hypot(ax, ay, az); this.speed = damp(this.speed, z.arc ? Math.min(48, 12 + (1 - this.zk) * L * 0.5) : z.rise ? 30 : 19, z.arc ? 1.6 : 0.8, dt); this.zk += (this.speed * dt) / L; const S = sagOf(z), sag = (k: number) => 4 * k * (1 - k) * S; this.p.set(z.a[0] + ax * this.zk, z.a[1] + ay * this.zk - 2.2 - sag(this.zk), z.a[2] + az * this.zk); this.yaw = dampAngle(this.yaw, Math.atan2(ax, az), 10, dt); const f = this.sol.floor(this.p.x, this.p.z, this.p.y + 0.6, 0); if (inp.on && this.t > 0.2 && inp.hit('jump')) { this.v.set((ax / L) * this.speed * 0.7, 6.6, (az / L) * this.speed * 0.7); this.speed *= 0.7; this.airT = 0; this.fallY = this.p.y; this.zip = null; this.go('air'); this.hooks.sound('jump'); } else if (this.zk >= 1 - (z.rise ? 1.2 : 4.2) / L || (f.y > this.p.y && this.t > 0.7) || (inp.on && inp.hit('roll'))) { const q = z.rise ? 1.5 : 6; this.v.set((ax / L) * q, 0.5, (az / L) * q); this.airT = 0.2; this.fallY = this.p.y; this.zip = null; this.go('air'); } }

  // ── 전투 모듈이 맡는 상태 ──
  actMove: ((dt: number, inp: Input, w: Wish) => boolean) | null = null;
  private s_act(dt: number, inp: Input, w: Wish) { if (this.moveFlat(dt)) return; this.v.x = damp(this.v.x, 0, 9, dt); this.v.z = damp(this.v.z, 0, 9, dt); this.speed = Math.hypot(this.v.x, this.v.z); if (!this.actMove || this.actMove(dt, inp, w)) { this.actMove = null; if (this.state === 'act') this.go('ground'); } }
  private s_hurt(dt: number) { if (this.grounded) { if (this.moveFlat(dt)) return; } this.v.x = damp(this.v.x, 0, 5, dt); this.v.z = damp(this.v.z, 0, 5, dt); this.speed = 0; if (this.t > this.actEnd) this.go('ground'); }
  private s_dead(dt: number) { this.v.x = damp(this.v.x, 0, 5, dt); this.v.z = damp(this.v.z, 0, 5, dt); if (this.depth < 1) this.moveFlat(dt); this.state = 'dead'; this.speed = 0; }
  private s_scene() { this.speed = 0; this.v.set(0, 0, 0); }

  // ── 동작 고르기 ──
  db(...n: string[]) { return n.find((x) => this.rig.mix.db.has(x)) ?? 'Idle_Loop'; }
  sceneClip = 'Idle_Loop'; private slope = 0;
  private anim(dt: number) {
    const r = this.rig, m = r.mix, s = this.state; this.actEnd = Math.max(0, this.actEnd - (s === 'ground' ? dt : 0)); this.hop = Math.max(0, this.hop - dt);
    if (s === 'ground') { if (this.actEnd > 0 && this.speed < 3) { /* 착지 동작이 끝날 때까지 */ } else { const v0 = this.speed; if (v0 < 0.35) r.play(this.combat ? 'Sword_Idle' : 'Idle_Loop', { fade: 0.22 }); else if (v0 < 2.9) r.play('Walk_Loop', { fade: 0.2, speed: clamp(v0 / 1.55, 0.6, 1.7) }); else if (v0 < 6.6) r.play(this.db('Jog_Hero_Loop', 'Jog_Fwd_Loop'), { fade: 0.18, speed: clamp(v0 / 5.3, 0.7, 1.35) }); else r.play(this.db('Sprint_Hero_Loop', 'Sprint_Loop'), { fade: 0.18, speed: clamp(v0 / 8.5, 0.75, 1.25) }); } }
    else if (s === 'air') { if (this.t < 0.12 && this.v.y > 3) r.play('Jump_Start', { fade: 0.08, speed: 1.6, from: 0.42 }); else if (this.v.y < 2 || this.t > 0.4) r.play(this.sprint && this.v.y > -11 ? 'NinjaJump_Idle_Loop' : 'Jump_Loop', { fade: 0.24 }); }
    else if (this.onWall) { if (this.leapT < 0.1) { const [n, k] = this.cling.clip(); r.play(this.db(n, 'Climb_Idle_Loop', 'Jump_Loop'), { fade: 0.18, speed: k === null ? 1 : 0 }); if (k !== null) m.setPhase(k); } }
    else if (s === 'swim') r.play(this.speed > 0.8 ? 'Swim_Fwd_Loop' : 'Swim_Idle_Loop', { fade: 0.3, speed: this.speed > 4.4 ? 1.5 : 1 }); else if (s === 'dive') r.play(this.db('Dive_Loop', 'Rest'), { fade: 0.2 }); else if (s === 'glide') r.play(this.db('Glide_Loop', 'Rest'), { fade: 0.22 }); else if (s === 'zip') r.play(this.db('Slide_Rope_Loop', 'Jump_Loop'), { fade: 0.14 }); else if (s === 'hay') r.play(this.db('Sitting_Idle_Loop', 'Crouch_Idle_Loop'), { fade: 0.1 }); else if (s === 'scene') r.play(this.sceneClip, { fade: 0.3 });
    // 몸 기울기: 달릴 때 앞으로, 도약할 때 머리부터
    const g = r.model; let px = 0, py = 0, rz = 0; if (s === 'dive') { const k = smooth(0.05, 0.75, this.t), fall = smooth(4, -16, this.v.y); px = lerp(0.35, 2.75, k * fall) ; py = 0.95 * Math.sin(Math.min(px, 1.6) * 0.98); } else if (s === 'glide') { px = 1.12; py = 0.9; rz = this.lean; } else if (s === 'climb') { px = Math.asin(clamp(this.n.y, -0.2, 0.7)) * 0.8 + this.cling.tilt; rz = clamp(this.leapV.x / 7, -1, 1) * 0.3 * smooth(0.02, 0.2, this.leapT); } else if (s === 'ground') { const f = this.fwd, sl = -(this.n.x * f.x + this.n.z * f.z); px = clamp(sl * 0.16 * Math.min(1, this.speed / 4), -0.12, 0.16) + (this.speed > 7 ? 0.07 : 0); } if (s === 'swim') { py = this.speed > 0.8 ? 0.32 : 0.02; }
    this.slope = damp(this.slope, px, s === 'dive' ? 16 : 9, dt); g.rotation.x = damp(g.rotation.x, px, s === 'dive' ? 14 : s === 'climb' ? 24 : 9, dt); g.position.y = damp(g.position.y, py, 12, dt); g.rotation.z = damp(g.rotation.z, rz, 6, dt); if (s === 'hay') g.position.y = -1.35;
  }
}
type Wish = { x: number; z: number; l: number; mx: number; my: number };
