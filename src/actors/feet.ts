import * as THREE from 'three';
import type { Rig } from './rig.ts';
import type { Solid, Solids } from '../world/solids.ts';

/** 걸음 빠르기와 보폭을 실제로 움직인 속도에 맞추고, 땅을 디딘 발을 제자리에 붙인다.
 *  - 발이 디딘 동안에는 그 자리에 묶는다. 몸이 너무 멀어지거나 많이 돌면 발을 들어 옮긴다(발 떼기).
 *  - 계단이나 비탈에서는 발마다 바닥 높이에 맞추고, 낮은 쪽 발이 닿게 골반을 내린다. */
type Foot = { s: string; on: boolean; at: THREE.Vector3; yaw: number; off: THREE.Vector3; oy: number; step: number; dur: number; from: THREE.Vector3; fy: number; lift: number; y: number; out: THREE.Vector3; pb: THREE.Vector3; nb: number; g: number; /** 계단에서 디딘 디딤돌의 높이(세계) */ gl: number; /** 계단에서 다음에 닿을 자리: 앞뒤로 옮길 거리, 높이, 닿을 때까지 남은 시간, 떠난 때의 높이와 남은 시간, 걸림을 피해 더 든 높이 */ sh: number; lg: number; lt: number; g0: number; t0: number; ex: number; px: number; pz: number; /** 일찍 뗀 발: 동작에서도 떨어질 때까지 다시 붙이지 않는다 */ rel: boolean; /** 떠 있는 동안의 밑 어긋남 */ ba: THREE.Vector3; /** 디딤돌에 걸쳐 디딘 발을 한 단 위로 마저 옮길 거리 */ mv: number; /** 다리가 못 닿는 단일 때 발을 몸 쪽으로 당긴 거리 */ pull: number; /** 비탈에 맞춰 발바닥을 기울인 각(발끝이 들리면 +) */ tilt: number; v: THREE.Vector3; pl: THREE.Vector3 };
const V = () => new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), _f = V(), _b = V(), _p = V(), _m = V(), _t = V(), _h = V(), _k = V(), _g = V(), _o = V(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _w = new THREE.Quaternion();
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), sm = (u: number) => u * u * (3 - 2 * u);
const OFF = /Roll|Jump|Climb|Rail|Swim|Sit|Crouch|Slide|Rest|Death|Lay|Ballet|Kneel|Leap|Dive|ClimbUp|Hang/;
export class Feet {
  /** 세계의 바닥 높이 */
  static ground: ((x: number, y: number, z: number) => number) | null = null;
  /** 바로 앞에 물은 자리가 계단이면 한 단의 높이와 가파르기, 아니면 0 */
  static rh = 0; static sl = 0; /** 서 있는 면의 가파르기. 계단은 0 */ static slope: ((x: number, y: number, z: number) => number) | null = null;
  /** 게임이 세계를 읽은 뒤 발 디딜 바닥을 넣어 준다 */
  static stand(S: Solids) { const o = { x: 0, y: 1, z: 0 }; Feet.ground = (x, y, z) => { const f = S.floor(x, z, y, 0); return Feet.tread(f.s, x, z, f.y); }; Feet.slope = (x, y, z) => { const { s } = S.floor(x, z, y, 0); if (s?.tag === 'steps') return 0; S.normal(s, x, z, o); return Math.hypot(o.x, o.z) / Math.max(0.2, o.y); }; }
  /** 계단은 부딪힘 판정이 매끈한 비탈이라, 눈에 보이는 디딤돌의 윗면 높이로 바꾼다 (world/build.ts의 stairs와 같은 셈) */
  static tread(s: Solid | null, x: number, z: number, y: number) {
    if (s?.tag !== 'steps') { Feet.rh = Feet.sl = 0; return y; } const H = s.y2 - s.y1, n = Math.max(2, Math.round(H / 0.26)), i = Math.floor((((x - s.x) * s.s + (z - s.z) * s.c + s.d) / (2 * s.d)) * n); Feet.rh = H / n; Feet.sl = H / (2 * s.d); return s.y1 + Feet.rh * (Math.min(n - 1, Math.max(0, i)) + 1);
  }
  private L: Foot[] = ['l', 'r'].map((s) => ({ s, on: false, at: V(), yaw: 0, off: V(), oy: 0, step: 0, dur: 0, from: V(), fy: 0, lift: 0, y: 0, out: V(), pb: V(), nb: 0, g: 0, gl: NaN, sh: 0, lg: NaN, lt: 0, g0: 0, t0: 0, ex: 0, px: 0, pz: 0, rel: false, ba: V(), mv: 0, pull: 0, tilt: 0, v: V(), pl: V() }));
  private last = V(); private vel = V(); private init = false; private w = 0; private sg = 1; private om = 0; private st = 1; private pv = V(); private drop = 0; private rise = 0; private ly = 0; private near = false; /** 지금 있는 계단의 가파르기, 지금 있는 지붕이나 비탈의 가파르기(0.2보다 완만하면 0) */ private sl = 0; private rf = 0; private u = 1; private ankle = 0.09; private ball = 0.02; private rig: Rig;
  constructor(r: Rig) { this.rig = r; }
  /** 이 몸이 T자세로 섰을 때 뼈의 높이. 체격마다 발뼈 높이가 달라서 몸의 뼈로 잰다 */
  private own(n: string) {
    const r = this.rig, db = r.mix.db, ch: number[] = []; for (let i = db.names.indexOf(n); i >= 0; i = db.parent[i]) ch.push(i); const v = V(), q = new THREE.Quaternion(), pr = (r as unknown as { pr: THREE.Vector3 }).pr;
    for (const i of ch) { const b = r.bones[i]; v.applyQuaternion(q.set(db.rq[i * 4], db.rq[i * 4 + 1], db.rq[i * 4 + 2], db.rq[i * 4 + 3])); if (i === db.pelvis) v.add(pr); else if (b) v.add(b.position); } return v.y;
  }
  /** 계단에서 발볼부터 발끝까지 한 디딤돌에 놓이도록 앞뒤로 옮길 거리. [거리, 그 자리의 높이] */
  private snap(x: number, y: number, z: number, fx: number, fz: number): [number, number] {
    const u = this.u, h = (q: number) => Feet.ground!(x + fx * q * u, y + Math.abs(q) * u * this.sl, z + fz * q * u); for (const q of [0, 0.03, -0.03, 0.06, -0.06, 0.09, -0.09, 0.12, -0.12, 0.15, -0.15]) { const b = h(q); if (Math.abs(h(q + 0.08) - b) < 0.04 && h(q - 0.15) < b + 0.04) return [q * u, b]; } return [0, h(0)];
  }
  /** 자세를 뽑기 전에: 걸음 동작의 빠르기를 실제 속도에 맞춘다 */
  pace(dt: number) {
    const r = this.rig, p = r.root.position; if (!this.init || dt <= 0) return; _t.copy(p).sub(this.last); _t.y = 0; const v = _t.length() / dt; if (v > 26) { this.vel.set(0, 0, 0); return; } this.vel.lerp(_t.divideScalar(dt), 1 - Math.exp(-dt * 18));
    const S = r.k * r.model.scale.x, sp = this.vel.length();
    for (const t of r.mix.base) { const g = r.mix.db.gait(t.c); if (!g || t.sp === 0) continue; const rho = sp / (g.v * S), back = t.sp < 0; const rate = Math.min(1.7, Math.max(0.45, Math.pow(Math.max(rho, 1e-3), 0.72) * (1 + 0.45 * this.rf))); t.sp = back ? -rate : rate; }
  }
  /** 자세를 뼈에 옮긴 뒤 */
  update(dt: number) {
    const r = this.rig, by = r.by, root = r.root, p = root.position; if (!by.foot_l || !by.ball_l || !by.thigh_l || (r.lod > 0 && r.height < 3)) { this.last.copy(p); this.ly = p.y; this.init = !!by.foot_l && this.u !== 1 ? this.init : false; return; }
    if (!this.init) { const S = r.model.scale.x; r.world('thigh_l', _t); r.world('calf_l', _h); r.world('foot_l', _k); this.u = (_t.distanceTo(_h) + _h.distanceTo(_k)) / 0.83; this.ankle = this.own('foot_l') * S; this.ball = this.own('ball_l') * S; this.last.copy(p); this.ly = p.y; this.init = true; for (const f of this.L) f.on = false; }
    const jump = this.last.distanceTo(p) > Math.max(1.5, 30 * dt); this.last.copy(p); const u = this.u, m = r.mix, top = m.top, yaw = root.rotation.y, G = Feet.ground, gy = G ? G(p.x, p.y + 0.4 * u, p.z) : p.y, rh = G ? Feet.rh : 0, v0 = G && !rh && Feet.slope ? Feet.slope(p.x, p.y + 0.4 * u, p.z) : 0, rf = (this.rf = v0 < 0.2 ? 0 : v0), stairs = rh > 0 || this.near, far0 = (this.sl = rh > 0 ? Feet.sl : this.near ? this.sl : 0), dy = p.y - this.ly, air = p.y - gy > 0.22 * u, want = top && !OFF.test(top.c.name) && !air && !jump ? 1 : 0; this.w += (want - this.w) * (1 - Math.exp(-dt * (want ? 14 : 24))); this.ly = p.y; if (jump) { this.w = 0; for (const f of this.L) { f.on = false; f.step = 0; f.off.set(0, 0, 0); } }
    if (this.w < 0.02) { for (const f of this.L) { f.on = false; f.step = 0; f.off.set(0, 0, 0); f.oy = 0; } this.drop = this.rise = 0; return; }
    // 걸음: 보폭 늘이고 줄이기, 옆걸음이면 발이 나아가는 쪽을 몸이 움직이는 쪽으로
    let gw = 0, sw = 0; { let rest = 1; for (let i = m.base.length - 1; i >= 0; i--) { const t = m.base[i], w = (i ? sm(t.w) : 1) * rest; rest -= w; const g = m.db.gait(t.c); if (g && t.sp !== 0) { gw += w; sw += w * Math.min(1.45, Math.max(0.3, this.vel.length() / (g.v * r.k * r.model.scale.x) / Math.max(0.2, Math.abs(t.sp)))); } } }
    this.st += ((gw > 0.01 ? sw / gw : 1) - this.st) * (1 - Math.exp(-dt * 20)); const s = this.st, sp = this.vel.length(), fx = Math.sin(yaw), fz = Math.cos(yaw);
    // 옆걸음: 몸이 나아가는 쪽으로 발을 돌린다. 급히 돌거나 멈출 때는 하지 않는다
    const acc = dt > 0 ? _t.copy(this.vel).sub(this.pv).length() / dt : 0; this.pv.copy(this.vel); this.om += ((sp > 0.3 && acc < 7 ? 1 : 0) - this.om) * (1 - Math.exp(-dt * (acc < 7 ? 6 : 30))); if (sp > 0.05) { const c = (this.vel.x * fx + this.vel.z * fz) / sp; if (c * this.sg < -0.5 || this.om < 0.05) this.sg = top && top.sp < 0 ? -1 : 1; _m.copy(this.vel).multiplyScalar(this.sg / sp); if (_m.x * fx + _m.z * fz < -0.2) _m.set(fx, 0, fz); } else _m.set(fx, 0, fz); _m.x = fx + (_m.x - fx) * this.om; _m.z = fz + (_m.z - fz) * this.om; r.world('pelvis', _p);
    const T: { f: Foot; b: THREE.Vector3; a: THREE.Vector3; c: boolean; g: number; /** 발이 향하는 쪽, 발볼을 축으로 기울일 때 발목이 옮겨 가는 거리(앞, 위) */ n: THREE.Vector3; dn: number; dh: number }[] = [];
    for (const f of this.L) {
      const a = r.world('foot_' + f.s, V()), b = r.world('ball_' + f.s, V()), h = b.y - p.y - this.ball; if (gw > 0.01) { const z = (b.x - _p.x) * fx + (b.z - _p.z) * fz, dx = (_m.x * s - fx) * z * gw, dz = (_m.z * s - fz) * z * gw; b.x += dx; b.z += dz; a.x += dx; a.z += dz; }
      // 아직 앞으로 빠르게 내딛는 발은 붙이지 않는다 (붙이면 덜컥 멈춘다)
      const vb = f.nb > 0 && dt > 0 ? Math.hypot(b.x - f.pb.x, b.z - f.pb.z) / dt : 0; if (dt > 0 && f.nb > 0) f.v.set((b.x - f.pb.x) / dt, 0, (b.z - f.pb.z) / dt).clampLength(0, 9); f.pb.copy(b); f.nb++; const slow = vb < Math.max(0.9 * u, sp * 0.4), low = h < (f.on ? 0.045 : 0.03) * u && a.y - p.y - this.ankle < 0.16 * u;
      T.push({ f, b, a, c: low && (f.on || slow || gw < 0.5), g: 0, n: V(), dn: 0, dh: 0 });
    }
    // 계단: 떠 있는 발이 다음에 닿을 자리를 미리 셈해 디딤돌에 맞춘다
    const gt = G && gw > 0.5 && top && top.sp !== 0 ? m.db.gait(top.c) : null; for (const t of T) {
      const f = t.f; if (f.on) { f.lg = NaN; f.t0 = 0; f.ex = 0; continue; } let left = f.step, x1 = t.b.x + this.vel.x * (left + 0.05), z1 = t.b.z + this.vel.z * (left + 0.05);
      if (!(left > 0)) { if (!gt || !top) { f.sh = 0; f.lg = NaN; continue; } const cy = top.c.dur / Math.abs(top.sp); left = ((((gt.ph + (f.s === 'l' ? 0 : 0.5) - top.t / top.c.dur) * Math.sign(top.sp)) % 1) + 1) % 1 * cy; if (left > 0.75 * cy) { if (f.lt > 0.1) f.lg = NaN; else f.lt = 0; continue; } const z = gt.z * r.k * r.model.scale.x * s, lat = (t.b.x - p.x) * fz - (t.b.z - p.z) * fx; x1 = p.x + this.vel.x * left + _m.x * z + fz * lat; z1 = p.z + this.vel.z * left + _m.z * z - fx * lat; }
      const y1 = p.y + 0.42 * u + Math.max(0.7 * sp * left * u, far0 * Math.hypot(x1 - p.x, z1 - p.z)); if (G) G(x1, y1, z1); if (!G || (!stairs && !(Feet.rh > 0))) { f.sh = 0; f.lg = NaN; continue; }
      if (!(f.lg === f.lg) || (left > 0.1 && Math.hypot(x1 - f.px, z1 - f.pz) > 0.06 * u)) { [f.sh, f.lg] = this.snap(x1, y1, z1, fx, fz); f.px = x1; f.pz = z1; } f.lt = left; if (!f.t0) { f.t0 = Math.max(left, 0.05); f.g0 = p.y - dy + f.g - f.ex; }
    }
    const busy = (f: Foot) => this.L.some((o) => o !== f && o.step > 0);
    for (const t of T) {
      const f = t.f, b = t.b; if (!t.c) f.rel = false; if (f.step > 0) { f.step -= dt; const k = 1 - Math.max(0, f.step) / f.dur, e = sm(Math.min(1, k)); _t.copy(b).addScaledVector(this.vel, Math.max(0, f.step) + 0.05); _t.x += fx * f.sh; _t.z += fz * f.sh; f.out.copy(f.from).lerp(_t, e); f.off.copy(f.out).sub(b); f.off.y = 0; f.oy = f.fy * (1 - e); f.lift = Math.sin(Math.PI * Math.min(1, k)) * f.y; if (f.step <= 0) { f.lift = 0; f.t0 = 0; f.lg = NaN; f.on = t.c; f.at.copy(f.out); f.yaw = yaw; if (!t.c) f.off.copy(f.out).sub(b).setY(0); } continue; }
      const plan = stairs && f.lg === f.lg && f.t0 > 0; if (t.c && !f.on && !f.rel && !(plan && f.lt > 0.02)) { f.on = true; f.at.copy(b).add(f.off); if (plan) { f.at.set(f.px + fx * f.sh, 0, f.pz + fz * f.sh); f.gl = f.lg; } f.at.y = 0; f.yaw = yaw - f.oy; } else if (!t.c && f.on) { f.on = false; f.off.copy(f.at).sub(b).setY(0); f.oy = wrap(yaw - f.yaw); }
      if (!f.on) f.mv = 0; else if (f.mv) { const d = Math.abs(f.mv) < 0.002 ? f.mv : f.mv * (1 - Math.exp(-dt * 14)); f.at.x += fx * d; f.at.z += fz * d; f.mv -= d; }
      if (f.on) {
        f.off.copy(f.at).sub(b).setY(0); f.oy = wrap(yaw - f.yaw); const e = f.off.length(), turn = Math.abs(f.oy), far = gw > 0.5 ? 0.42 : Math.max(0.09, 0.24 - 0.06 * Math.max(0, sp / u - 0.8)), hip = r.world('thigh_' + f.s, _h), reach = Math.hypot(f.at.x - hip.x, f.at.z - hip.z);
        if (e > far * u || turn > 0.62 || reach > 0.62 * u) { if (stairs && gt) { f.on = false; f.rel = true; } else if (!busy(f) || e > far * 1.9 * u || reach > 0.74 * u) { f.from.copy(b).add(f.off); f.fy = f.oy; f.dur = f.step = sp > 2 ? 0.11 : 0.2; f.y = Math.min(0.13, 0.035 + e * 0.22) * u; f.on = false; f.t0 = 0; f.lg = NaN; f.sh = 0; } }
      } else {
        const k = Math.exp(-dt * 13); if (f.lg === f.lg && f.t0) { /* 계단: 닿기 0.15초 전부터 정해 둔 자리로 모은다 */ if (f.lt >= f.t0) f.ba.copy(f.off); f.ba.multiplyScalar(k); const w = sm(Math.min(1, Math.max(0, 1 - f.lt / Math.min(0.15, f.t0)))); f.off.set(f.ba.x + (f.px + fx * f.sh - b.x - f.ba.x) * w, 0, f.ba.z + (f.pz + fz * f.sh - b.z - f.ba.z) * w); } else { f.off.multiplyScalar(k); f.ba.copy(f.off); } f.oy *= k; f.lift = 0;
      }
    }
    // 바닥 높이. 계단에서는 몸을 반 단쯤 올리고, 발볼·발끝·발목 밑 가운데 가장 높은 디딤돌에 발을 놓는다
    this.rise += (rh * 0.5 - this.rise) * (1 - Math.exp(-dt * 7)); const at = (x: number, z: number) => G!(x, p.y + 0.42 * u + Math.max(this.sl, rf) * Math.hypot(x - p.x, z - p.z), z) - p.y;
    let low = 0; this.near = false; for (const t of T) {
      const f = t.f; _o.copy(t.b).add(f.off); if (!jump) f.g -= dy; if (!f.on) f.gl = NaN; const h0 = (t.g = G ? at(_o.x, _o.z) : 0); let st = rh > 0 || (!!G && Feet.rh > 0); if (!st && G && f.on) { /* 계단을 등지고 바로 앞에 설 때의 뒤꿈치 */ at(_o.x - fx * 0.15 * u, _o.z - fz * 0.15 * u); st = Feet.rh > 0; } if (st) { this.near = true; if (Feet.sl > 0) this.sl = Feet.sl; } if (G && !t.c && sp > 0.4) for (const q of [0.05, 0.1]) t.g = Math.max(t.g, at(_o.x + f.v.x * q, _o.z + f.v.z * q));
      if (st && f.gl === f.gl) t.g = f.gl - p.y; else if (st && f.on) { const [q, h] = this.snap(_o.x, p.y + 0.42 * u + this.sl * Math.hypot(_o.x - p.x, _o.z - p.z), _o.z, fx, fz); f.mv = q; f.gl = h; t.g = h - p.y; } else if (st) { _t.copy(t.b).sub(t.a).setY(0).normalize().multiplyScalar(u); t.g = Math.max(t.g, at(_o.x + _t.x * 0.035, _o.z + _t.z * 0.035), at(_o.x - _t.x * 0.065, _o.z - _t.z * 0.065)); }
      if (st && !f.on && f.lg === f.lg) { /* 떠난 높이에서 닿을 높이까지 이어 가되, 지나는 디딤돌에 걸리지 않을 만큼은 든다 */ const k = Math.min(1, Math.max(0, 1 - f.lt / f.t0)), y = f.g0 + (f.lg - f.g0) * sm(k) - p.y, up = Math.min(t.b.y - this.ball, t.a.y - this.ankle) - p.y, need = Math.max(0, t.g - up + 0.01 * u - y); f.ex += (need - f.ex) * (1 - Math.exp(-dt * (need > f.ex ? 30 : 14))); t.g = f.g = y + f.ex; }
      else { t.g = Math.max(-(st ? 0.5 + 0.35 * this.sl : 0.3 + 0.35 * rf) * u, Math.min((st ? 0.6 + 0.35 * this.sl : 0.3 + 0.35 * rf) * u, t.g)); t.g = f.g += (t.g - f.g) * (1 - Math.exp(-dt * (t.g > f.g ? 45 : 22))); }
      { /* 비탈: 발바닥을 바닥의 기울기에 맞춘다. 모서리에 걸친 발은 그대로 둔다 */ t.n.copy(t.b).sub(t.a).setY(0).normalize().applyAxisAngle(UP, -f.oy); let q = 0; if (G && !st) { const h1 = at(_o.x + t.n.x * 0.08 * u, _o.z + t.n.z * 0.08 * u), h2 = at(_o.x - t.n.x * 0.15 * u, _o.z - t.n.z * 0.15 * u); if (Math.abs(h2 + (h1 - h2) * 0.652 - h0) < 0.03 * u) q = Math.max(-0.6, Math.min(0.6, Math.atan2(h1 - h2, 0.23 * u))) * (t.c ? 1 : Math.max(0, 1 - (t.b.y - p.y - this.ball) / (0.25 * u))); if (Math.abs(q) < 0.02) q = 0; }
        f.tilt += (q - f.tilt) * (1 - Math.exp(-dt * 20)); if (Math.abs(f.tilt) < 2e-3) f.tilt = 0; if (f.tilt) { const l = Math.hypot(t.b.x - t.a.x, t.b.z - t.a.z), h = t.a.y - t.b.y, c = Math.cos(f.tilt), n = Math.sin(f.tilt); t.dn = l * (1 - c) - h * n; t.dh = h * (c - 1) - l * n; } }
      if ((!t.c || f.rel) && f.step <= 0) continue;
      const hip = r.world('thigh_' + f.s, _h), leg = 0.83 * u * 0.997, dx = t.a.x + f.off.x - hip.x, dz = t.a.z + f.off.z - hip.z, max = Math.sqrt(Math.max(0.05 * u, leg * leg - dx * dx - dz * dz)); const need = Math.max(0, hip.y + this.rise - (t.a.y + t.g + t.dh) - max); if ((st || rf > 0.3) && f.on && gw > 0.5 && need > 0.08 * u && this.L.some((o) => o !== f && o.on)) { /* 계단과 가파른 지붕에서 뒤에 남은 다리가 다 펴지면 몸을 끌어내리지 말고 발을 뗀다 */ f.on = false; f.rel = true; } else low = Math.min(low, -need);
    }
    low = Math.max(low, -(gw > 0.5 ? (sp > 3 * u ? 0.13 : 0.24) : 0.09) * u - this.rise);
    this.drop += (low - this.drop) * (1 - Math.exp(-dt * 16)); const P = r.bones[m.db.pelvis], D = this.drop + this.rise; if (P && Math.abs(D) > 0.002) { P.position.addScaledVector(_g.copy(UP).applyQuaternion(P.parent!.getWorldQuaternion(_q).invert()), (D * this.w) / P.parent!.getWorldScale(_k).y); P.updateMatrixWorld(true); }
    for (const t of T) {
      const f = t.f, a = t.a; const raw = r.world('foot_' + f.s, _f).clone(); raw.y -= D * this.w; const yh = r.world('thigh_' + f.s, _h).y - 0.36 * u, want = a.y + t.g + f.lift, y = Math.min(want, Math.max(yh, raw.y)), tgt = new THREE.Vector3(a.x + f.off.x, y, a.z + f.off.z); { /* 무릎을 끝까지 들어도 못 닿는 단이면 발을 몸 쪽으로 당긴다 */ const l = (tgt.x - p.x) * fx + (tgt.z - p.z) * fz, sl = Math.max(this.sl, rf), k = sl > 0 && !f.on && want > y ? Math.sign(l) * Math.min(Math.abs(l), 0.45 * u, (want - y) / Math.max(0.45, sl)) : 0; f.pull += (k - f.pull) * (1 - Math.exp(-dt * (k ? 22 : 40))); if (Math.abs(f.pull) < 1e-3) f.pull = 0; tgt.x -= fx * f.pull; tgt.z -= fz * f.pull; } if (f.oy) { const dx = a.x - t.b.x, dz = a.z - t.b.z, c = Math.cos(-f.oy), n = Math.sin(-f.oy); tgt.x += dx * c + dz * n - dx; tgt.z += -dx * n + dz * c - dz; }
      if (f.tilt) { tgt.addScaledVector(t.n, t.dn); tgt.y += t.dh; }
      const hip = r.world('thigh_' + f.s, _h), knee = r.world('calf_' + f.s, _k), d = _t.copy(raw).setY(raw.y + this.rise * this.w).sub(hip).normalize(), pole = _b.copy(knee).sub(hip); pole.addScaledVector(d, -pole.dot(d)); { const n = pole.length(), w = Math.min(1, n / (0.07 * u)); if (n > 1e-5) pole.multiplyScalar(w / n); pole.x += fx * (1.02 - w); pole.z += fz * (1.02 - w); } pole.normalize();
      tgt.lerp(_f.copy(raw), 1 - this.w); pole.applyQuaternion(_w.setFromUnitVectors(d, _o.copy(tgt).sub(r.world('thigh_' + f.s, _h)).normalize())); { /* 무릎이 향하는 쪽은 몸을 기준으로 천천히만 바뀐다 */ pole.applyAxisAngle(UP, -yaw); if (f.pl.lengthSq() < 0.5 || this.w < 0.3) f.pl.copy(pole); else f.pl.lerp(pole, 1 - Math.exp(-dt * 22)).normalize(); pole.copy(f.pl).applyAxisAngle(UP, yaw); } r.ik('thigh_' + f.s, 'calf_' + f.s, 'foot_' + f.s, tgt, pole.clone(), 1, true); if (Math.abs(f.oy) > 1e-3) { const F = by['foot_' + f.s]; F.parent!.getWorldQuaternion(_r); _w.setFromAxisAngle(UP, -f.oy * this.w); _q.copy(_r).invert(); F.quaternion.premultiply(_r).premultiply(_w).premultiply(_q); F.updateMatrixWorld(true); }
      if (f.tilt) { const F = by['foot_' + f.s]; F.parent!.getWorldQuaternion(_r); _w.setFromAxisAngle(_t.set(t.n.z, 0, -t.n.x), -f.tilt * this.w); _q.copy(_r).invert(); F.quaternion.premultiply(_r).premultiply(_w).premultiply(_q); F.updateMatrixWorld(true); }
    }
  }
}
