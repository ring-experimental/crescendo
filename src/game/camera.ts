import * as THREE from 'three';
import { clamp, damp, dampAngle, ease, wrapPi } from '../core/math.ts';
import type { Input } from '../core/input.ts';
import { F, type Solids } from '../world/solids.ts';

export type Shot = { pos: THREE.Vector3; look: THREE.Vector3; t: number; fov?: number };
/** 3인칭 카메라. 벽에 가리면 당겨지고, 연출 때는 정해진 길을 따라간다 */
export class Cam {
  c = new THREE.PerspectiveCamera(58, 1, 0.12, 3200); yaw = Math.PI; pitch = 0.22; dist = 5.4; want = 5.4; private d = 5.4; tgt = new THREE.Vector3(); private side = 0.42; fov = 58; shakeT = 0; shakeA = 0; private path: { s: Shot[]; i: number; t: number; from: Shot; done: (() => void) | null } | null = null; lock: THREE.Vector3 | null = null; idle = 0; private sol: Solids; free = false; shakeK = 1; /** 조준 중 적을 어깨 너머로 비껴 보는 각과 그 몫 */ private off = 0.3; private bias = 0; private lk = 0; private was = false; private mx = 0; private mz = 0; private stuck = 0; private cut = false;
  constructor(sol: Solids) { this.sol = sol; this.c.layers.enable(0); }
  get busy() { return !!this.path; }
  /** 연출 길. 마지막에 done */
  play(s: Shot[], done: (() => void) | null = null) { this.path = { s, i: 0, t: 0, from: { pos: this.c.position.clone(), look: this.c.position.clone().add(this.c.getWorldDirection(new THREE.Vector3()).multiplyScalar(8)), t: 0, fov: this.c.fov }, done }; }
  stop() { this.path = null; }
  shake(a: number, t = 0.25) { if (a * this.shakeK > this.shakeA * (this.shakeT > 0 ? 1 : 0)) { this.shakeA = a * this.shakeK; this.shakeT = t; } }
  /** 걸음이 따르는 방향: 조준 중에는 카메라가 아니라 적을 향한다 */
  get heading() { return this.yaw - this.bias; }
  get dir() { return new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  snap(p: THREE.Vector3, yaw: number) { this.tgt.copy(p).y += 1.45; this.yaw = yaw; this.pitch = 0.2; this.d = this.want; this.cut = true; this.bias = this.lk = this.mx = this.mz = 0; }
  /** yaw 쪽을 되도록 지키면서 뒤가 트인 방향 */
  open(p: THREE.Vector3, yaw: number) { let b = yaw, bs = -1e9; for (const o of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.5, -1.5]) { const a = yaw + o, cp = Math.cos(0.2); let d = 5.6; for (const s of [-0.3, 0.3]) { const h = this.sol.ray(p.x - Math.cos(a) * s, p.y + 1.5, p.z + Math.sin(a) * s, -Math.sin(a) * cp, Math.sin(0.2), -Math.cos(a) * cp, 5.6, F.ghost | F.thin); d = Math.min(d, h.t); } const s = Math.min(d, 5) - Math.abs(o) * 1.6; if (s > bs) { bs = s; b = a; } } return wrapPi(b); }
  update(dt: number, p: THREE.Vector3, inp: Input, o: { climb?: boolean; speed?: number; combat?: boolean; air?: boolean; head?: number; /** 손을 떼고 있으면 천천히 돌아볼 쪽 */ aim?: number | null; /** 건초 속 */ hay?: boolean }) {
    const c = this.c; if (this.path) { this.follow(dt); return; }
    const L = inp.on ? inp.look(dt) : { x: 0, y: 0 }; this.yaw = wrapPi(this.yaw - L.x); this.pitch = clamp(this.pitch + L.y, -1.1, 1.38); if (inp.wheel) { this.want = clamp(this.want + inp.wheel * 0.5, 2.6, 9.5); inp.wheel = 0; } this.idle = Math.abs(L.x) + Math.abs(L.y) > 1e-4 ? 0 : this.idle + dt;
    if (this.lock) { const dx = this.lock.x - p.x, dz = this.lock.z - p.z, D = Math.hypot(dx, dz), A = Math.atan2(dx, dz), e = wrapPi(this.yaw - A), q = Math.min(D * 0.26, 1.5) / (D || 1); if (!this.was) this.off = (e < -0.05 ? -1 : 1) * 0.3; this.off = clamp(this.off - L.x * 1.5, -1.1, 1.1); if (this.idle > 0.35) this.off = damp(this.off, (this.off < 0 ? -1 : 1) * clamp(1.05 / Math.max(2.2, D), 0.05, 0.45), 2.4, dt); this.stuck = this.d < 2.4 ? this.stuck + dt : 0; if (this.stuck > 0.7) { this.stuck = -1.5; this.off = -this.off; } this.mx = damp(this.mx, dx * q, 5, dt); this.mz = damp(this.mz, dz * q, 5, dt); this.yaw = dampAngle(this.yaw, A + this.off, 5.5, dt); this.pitch = damp(this.pitch, clamp((D < 5 ? 0.31 : 0.26) - (this.lock.y - p.y) / Math.max(5, D) * 0.6, -0.3, 0.7), 3, dt); }
    else if (o.aim != null && this.idle > 0.9) { const e = wrapPi(o.aim - this.yaw); if (Math.abs(e) > 0.5) this.yaw = wrapPi(this.yaw + clamp(e, -1, 1) * Math.min(1, this.idle - 0.9) * 1.7 * dt); }
    this.was = !!this.lock; this.lk = damp(this.lk, this.lock ? 1 : 0, 4, dt); this.bias = damp(this.bias, this.lock ? this.off : 0, this.lock ? 10 : 5, dt); if (!this.lock) { this.mx = damp(this.mx, 0, 4, dt); this.mz = damp(this.mz, 0, 4, dt); }
    const head = o.head ?? 1.5; this.tgt.x = damp(this.tgt.x, p.x, 18, dt); this.tgt.z = damp(this.tgt.z, p.z, 18, dt); this.tgt.y = damp(this.tgt.y, p.y + head, o.air ? 11 : 9, dt); if (this.tgt.distanceTo(p) > 14) this.tgt.set(p.x, p.y + head, p.z);
    const w = this.want + (o.climb ? 0.9 : 0) + (o.combat ? 0.9 : 0) + this.lk * 0.5, cp = Math.cos(this.pitch), dx = -Math.sin(this.yaw) * cp, dy = Math.sin(this.pitch), dz = -Math.cos(this.yaw) * cp, rx = -Math.cos(this.yaw), rz = Math.sin(this.yaw); this.side = damp(this.side, o.climb ? 0.1 : this.lock ? Math.sign(this.off) * 0.3 : 0.42, 4, dt);
    const ox = this.tgt.x + rx * this.side + this.mx, oy = this.tgt.y, oz = this.tgt.z + rz * this.side + this.mz; let far = w; for (const [a, b] of [[0, 0], [0.24, 0], [-0.24, 0], [0, 0.22]]) { const h = this.sol.ray(ox + rx * a, oy + b, oz + rz * a, dx, dy, dz, w + 0.3, F.pass | F.ghost | F.thin | (o.hay ? F.soft : 0)); if (h.t - 0.28 < far) far = Math.max(0.45, h.t - 0.28); }
    if (this.cut) { this.cut = false; this.d = far; }
    this.d = far < this.d ? damp(this.d, far, 24, dt) : damp(this.d, far, 3.4, dt); if (this.d > far + 0.5) this.d = far + 0.5; c.position.set(ox + dx * this.d, oy + dy * this.d, oz + dz * this.d); const gy = this.sol.ground.at(c.position.x, c.position.z) + 0.3; if (c.position.y < gy) c.position.y = gy; if (c.position.y < 0.24) c.position.y = 0.24;
    c.lookAt(ox, oy + 0.08, oz); this.fov = damp(this.fov, 58 + clamp((o.speed ?? 0) - 6, 0, 12) * 1.1, 3, dt); this.finish(dt, this.fov);
  }
  private finish(dt: number, fov: number) { const c = this.c; if (this.shakeT > 0) { this.shakeT -= dt; const k = this.shakeA * Math.min(1, this.shakeT * 6), t = performance.now() / 1000; c.rotateX(Math.sin(t * 61) * 0.012 * k); c.rotateY(Math.sin(t * 53 + 1) * 0.012 * k); c.rotateZ(Math.sin(t * 47 + 2) * 0.008 * k); } if (Math.abs(c.fov - fov) > 0.01) { c.fov = fov; c.updateProjectionMatrix(); } c.updateMatrixWorld(); }
  private follow(dt: number) {
    const P = this.path!, s = P.s[P.i], k = s.t <= 0 ? 1 : Math.min(1, (P.t += dt) / s.t), e = k < 1 ? ease.inOut(k) : 1; this.c.position.lerpVectors(P.from.pos, s.pos, e); _l.lerpVectors(P.from.look, s.look, e); this.c.lookAt(_l); this.finish(dt, (P.from.fov ?? 58) + ((s.fov ?? 58) - (P.from.fov ?? 58)) * e);
    if (k >= 1) { P.from = s; P.t = 0; if (++P.i >= P.s.length) { const d = P.done; this.path = null; const v = this.c.getWorldDirection(_l); this.yaw = Math.atan2(v.x, v.z); this.pitch = clamp(-Math.asin(v.y), -0.4, 0.6); d?.(); } }
  }
}
const _l = new THREE.Vector3();
