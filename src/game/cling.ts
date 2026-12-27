import * as THREE from 'three';
import { clamp, damp, lerp, smooth } from '../core/math.ts';
import type { Rig } from '../actors/rig.ts';
import type { Relief } from '../world/relief.ts';
import type { Solids } from '../world/solids.ts';

type V3 = THREE.Vector3; const v = () => new THREE.Vector3();
/** 뿌리에서 벽까지. 벽 타기 동작들도 이 거리에 맞춰 지었다 */
export const WALL = 0.36;
/** 팔다리: 뼈, 왼쪽(+1)인가, 손인가, 걸음의 차례. 왼손과 오른발이 함께, 오른손과 왼발이 함께 간다 */
const LIMBS = [['upperarm_l', 'lowerarm_l', 'hand_l', 1, true, 0], ['upperarm_r', 'lowerarm_r', 'hand_r', -1, true, 0.5], ['thigh_l', 'calf_l', 'foot_l', 1, false, 0.5], ['thigh_r', 'calf_r', 'foot_r', -1, false, 0]] as const;
/** 쉴 때, 오르내릴 때, 옆으로 갈 때의 손목·발목 자리 [옆, 위] */
const IDLE = [[0.25, 1.97], [0.25, 1.84], [0.2, 0.2], [0.19, 0.42]], UPDN = [[0.24, 1.69], [0.24, 1.69], [0.185, 0.35], [0.185, 0.35]], SIDE = [[0.31, 1.76], [0.31, 1.76], [0.25, 0.29], [0.25, 0.29]];
/** 짚을 곳이 비었을 때 더듬어 볼 높이: 손은 아래로(턱을 잡는다), 발은 위로 */
const SEEK = { hand: [0, -0.12, 0.1, -0.24, -0.36, -0.48, -0.6, -0.72, -0.84], foot: [0, 0.12, -0.1, 0.24, 0.36, 0.48] };
/** 짚고 있는 반 바퀴는 고르게 +1→-1, 떼는 반 바퀴는 -1→+1. [자리, 뗀 정도] */
const stroke = (u: number): [number, number] => { u -= Math.floor(u); if (u < 0.5) return [1 - 4 * u, 0]; const x = (u - 0.5) * 2; return [-1 + 2 * smooth(0, 1, x), Math.sin(Math.PI * x)]; };

/** 벽에 붙은 몸의 모습. 손발이 번갈아 벽을 짚고, 튀어나온 장식에는 손을 얹고 몸을 띄워 비켜 간다. 몸의 자리는 player.ts가 정한다 */
export class Cling {
  /** 가는 쪽 (x는 몸의 왼쪽이 +) */ dir = new THREE.Vector2(); /** 멈춤 0 .. 움직임 1 */ m = 0; phase = 0; /** 장식을 비켜 뿌리를 벽에서 띄운 거리 */ out = 0; /** 장식의 높이에 맞춰 기댄 각. +면 윗몸이 벽 쪽으로 */ tilt = 0; private low = 0; private high = 0; /** 발 디딜 곳이 없어 매달린 정도 */ hang = 0; /** 손발을 벽에 맞추는 정도 */ w = 0; relief: Relief | null = null;
  private rig: Rig; private sol: Solids; private fresh = true; private limb = LIMBS.map(() => ({ z: WALL, dy: 0, w: 1, to: v(), /** 짚은 자리 */ at: v(), now: v(), held: false, /** 셈한 자리와 실제 손발의 차이 */ err: v() })); private stow = 0; private sp = 0; private last = v();
  private X = v(); private Y = v(); private Z = v(); private o = v(); private side = [9, 9];
  constructor(rig: Rig, sol: Solids) { this.rig = rig; this.sol = sol; }
  /** 새로 벽을 붙잡았다 */
  reset() { this.fresh = true; this.dir.set(0, 0); this.m = 0; this.phase = 0; this.hang = 0; }
  /** 벽을 따라 (x, y) 쪽으로 d미터 움직였다 */
  step(x: number, y: number, d: number, dt: number) {
    const l = Math.hypot(x, y), go = l > 1e-6 && d > 0.25 * dt; this.m = damp(this.m, go ? 1 : 0, go ? 14 : 8, dt); if (!go) { if (this.m < 0.06) this.dir.set(0, 0); return; } x /= l; y /= l;
    // 쉬다가 움직이면 가는 쪽의 손부터 뗀다
    if (this.m < 0.3 && this.dir.lengthSq() < 0.05) this.phase = y < -0.4 || x > 0.4 ? 0.5 : 0; this.dir.x = damp(this.dir.x, x, 13, dt); this.dir.y = damp(this.dir.y, y, 13, dt); this.phase += d / (4 * this.reach);
  }
  /** 도약: 가는 쪽만 바꾼다 */
  aim(x: number, y: number) { const l = Math.hypot(x, y) || 1; this.dir.set(x / l, y / l); }
  /** 모퉁이를 돌 때처럼 가던 쪽 그대로 */
  carry(d: number, dt: number) { this.step(this.dir.x || 1e-3, this.dir.y, d, dt); }
  rest(dt: number) { this.step(0, 0, 0, dt); }
  /** 한 번 뻗는 거리의 반 */
  private get reach() { const l = this.dir.length() || 1; return Math.hypot((this.dir.y / l) * (this.dir.y > 0 ? 0.285 : 0.3), (this.dir.x / l) * 0.225); }
  /** 지금 어울리는 동작과 그 진행. 진행이 null이면 스스로 흐른다 */
  clip(): [string, number | null] {
    if (this.hang > 0.5) return ['Hang_Idle_Loop', null]; if (this.m < 0.22) return ['Climb_Idle_Loop', null]; const { x, y } = this.dir, u = this.phase;
    // 손발 자리와 몸통의 비틀림이 어긋나지 않게 동작마다 다른 시작점을 맞춘다. 내려갈 때는 오르기를 거꾸로
    const p = Math.abs(x) > Math.abs(y) * 1.2 ? (x > 0 ? u + 0.5 : u) : y > 0 ? u : 0.5 - u; return [Math.abs(x) > Math.abs(y) * 1.2 ? (x > 0 ? 'Climb_Side_L_Loop' : 'Climb_Side_R_Loop') : 'Climb_Up_Loop', p - Math.floor(p)];
  }
  /** 자세를 만든 뒤: 손발을 벽에 붙인다. on은 손발로 벽을 짚는가, stuck은 도약 중까지 쳐서 벽에 붙어 있는가, sheath는 칼을 등에 멜 것인가 */
  apply(p: V3, on: boolean, stuck: boolean, sheath: boolean, dt: number) {
    this.w = damp(this.w, on ? 1 : 0, on ? 20 : 18, dt); this.stow = damp(this.stow, sheath ? 1 : 0, 16, dt);
    this.sp = dt > 0 ? damp(this.sp, Math.min(12, this.last.distanceTo(p) / dt), 30, dt) : this.sp; this.last.copy(p); if (stuck || this.w > 0.02) { this.rig.model.matrixWorld.extractBasis(this.X, this.Y, this.Z); this.X.normalize(); this.Y.normalize(); this.Z.normalize(); this.o.copy(p); this.relief?.near(p); if (stuck) this.bulge(dt); this.o.addScaledVector(_h.set(this.Z.x, 0, this.Z.z).normalize(), -this.out); if (on) this.sense(dt); this.look(); this.limbs(); } else { this.fresh = true; }
    if (!stuck) { this.low = damp(this.low, 0, 9, dt); this.high = damp(this.high, 0, 9, dt); this.lean(); } if (this.stow > 0.01) this.sword(); else if (this.stow) this.unstow();
  }
  private at(x: number, y: number, z: number, o: V3) { return o.copy(this.o).addScaledVector(this.X, x).addScaledVector(this.Y, y).addScaledVector(this.Z, z); }
  /** 그 자리에서 벽 쪽으로 처음 닿는 면까지 (뿌리 기준). 손이 닿지 않을 만큼 멀면 Infinity */
  private surf(x: number, y: number) { const q = this.at(x, y, -0.12, _q), Z = this.Z, h = this.sol.ray(q.x, q.y, q.z, Z.x, Z.y, Z.z, 1.2).t, t = Math.min(h, this.relief?.ray(q, Z, Math.min(h, 1.2)) ?? Infinity) - 0.12; return t > WALL + 0.24 ? Infinity : t; }
  private sense(dt: number) {
    const X = this.X, f = this.fresh; this.fresh = false; const S = this.sol, o = this.o, A = this.reach * this.m, l = this.dir.length() || 1, dx = this.dir.x / l, dy = this.dir.y / l, sx = dx * dx;
    // 옆벽과 천장, 바닥
    for (const s of [1, -1]) { let t = 9; for (const y of [0.45, 1.2, 1.8]) { const q = this.at(0, y, 0, _q); t = Math.min(t, S.ray(q.x, q.y, q.z, X.x * s, X.y * s, X.z * s, 1).t); } this.side[s > 0 ? 0 : 1] = t; }
    const top = Math.min(S.ceil(o.x, o.z, o.y + 0.9), S.ceil(o.x + this.Z.x * 0.25, o.z + this.Z.z * 0.25, o.y + 1.3)) - o.y - 0.2, low = S.floor(o.x, o.z, o.y + 0.6, 0).y - o.y + 0.1; let feet = 0;
    LIMBS.forEach(([, , , s, hand, ph], i) => {
      const L = this.limb[i], [k, lift] = stroke(this.phase + ph), I = IDLE[i], M = (j: number) => lerp(I[j], lerp(UPDN[i][j], SIDE[i][j], sx), this.m), room = Math.max(0.08, this.side[s > 0 ? 0 : 1] - (hand ? 0.08 : 0.1)), x = clamp(M(0) * s + dx * A * k, s > 0 ? 0.05 : -room, s > 0 ? room : -0.05); let y = M(1) + dy * A * k; y = hand ? Math.min(y, top) : Math.max(y, low);
      // 짚을 면을 찾는다. 비었으면 위아래로 더듬고, 찾은 끝자락까지 좁혀 간다
      const D = hand ? SEEK.hand : SEEK.foot; let z = Infinity, n = 0; for (; n < D.length; n++) { if (!hand && y + D[n] < low) continue; z = this.surf(x, y + D[n]); if (z < Infinity) break; }
      const got = z < Infinity; let d = got ? D[n] : 0; if (got && n) { let a = 0, b = d; for (let j = 0; j < 4; j++) { const c = (a + b) / 2, q = this.surf(x, y + c); if (q < Infinity) { b = c; z = q; } else a = c; } d = b - (hand ? 0.05 : -0.05); }
      // 어깨와 손 사이, 골반과 발 사이에 턱이 튀어나왔으면 그 너머 벽이 아니라 턱을 짚는다. 팔뚝과 정강이가 턱을 뚫지 않는다
      if (got && this.relief) { const a = hand ? 1.36 : y + d + 0.02, b = hand ? y + d - 0.02 : 0.85, e = b > a ? this.relief.front(o, X, this.Y, this.Z, x - 0.07, x + 0.07, a, b, WALL + 0.24, -0.05) : WALL; if (e < z - 0.08) { const g = hand ? -0.05 : 0.05; let c = d; for (let j = 0; j < 12 && (hand ? y + c > a : c < d + 0.35); j++) { c += g; const q = this.surf(x, y + c); if (q < e + 0.05) { d = c; break; } } z = e; } }
      if (!hand && got) feet++; L.w = f ? +got : damp(L.w, got ? 1 : 0, 15, dt); if (got) { L.dy = f || L.w < 0.1 ? d : damp(L.dy, d, 20, dt); L.z = f || L.w < 0.1 ? z : damp(L.z, z, z < L.z ? 45 : 16, dt); }
      const gap = hand ? 0.045 : 0.125, up = lift * this.m * (hand ? 0.1 : 0.09), down = this.m > 0.5 && lift === 0; this.at(x, y + L.dy, Math.min(L.z, z) - gap - up, L.to); if (f) { L.err.set(0, 0, 0); L.held = false; }
      // 한번 짚으면 뗄 때까지 그 자리를 붙든다
      if (down && got && !L.held && !f) { L.held = true; this.at(x, y + d, z - gap, L.at); } else if (!down) L.held = false; if (L.held && (L.at.distanceTo(L.to) > 0.5 || _p.copy(L.at).sub(this.o).dot(X) * s < 0.05)) L.held = false;
      if (L.held) { L.now.lerp(L.at, 1 - Math.exp(-40 * dt)); L.err.copy(L.now).sub(L.to); L.to.copy(L.now); } else { L.err.multiplyScalar(Math.exp(-16 * dt)); L.now.copy(L.to.add(L.err)); }
    });
    this.hang = f ? (feet ? 0 : 1) : damp(this.hang, feet ? 0 : 1, 9, dt);
  }
  /** 몸이 지날 자리에 튀어나온 것이 있으면 그만큼 벽에서 떨어진다. 아래와 위를 따로 재어, 턱이 무릎께면 윗몸은 벽에 기댄 채 지난다 */
  private bulge(dt: number) {
    if (!this.relief) return; const a = clamp(this.sp * 0.15, 0, 1.1), { x, y } = this.dir, x0 = -0.25 + Math.min(0, x) * a, x1 = 0.25 + Math.max(0, x) * a, F = _f.set(this.Z.x, 0, this.Z.z).normalize(); const need = (y0: number, y1: number) => Math.max(0, 0.225 - this.relief!.front(this.o, this.X, UP, F, x0, x1, y0, y1, WALL, WALL - 1.35)), go = (v: number, to: number) => damp(v, to, to > v ? 13 + this.sp * 1.5 : 5, dt);
    this.low = go(this.low, need(0.3 + Math.min(0, y) * a, 1)); this.high = go(this.high, need(1, 1.85 + Math.max(0, y) * a)); this.lean();
  }
  private lean() { const { low: l, high: h } = this; let k: number; if (l > h) { k = Math.min(0.4, (l - h) / 0.9); this.out = Math.max(l + 0.6 * k, h + 1.5 * k); } else { k = Math.max(-0.4, (l - h) / 1.5); this.out = Math.max(l, h + 1.5 * k); } this.tilt = Math.atan(k); if (this.out < 1e-3) this.out = 0; }
  private look() { const d = Math.max(0, -this.dir.y) * this.m * this.w; if (d < 0.02) return; for (const [b, k] of [['neck_01', 0.35], ['Head', 0.45]] as const) { this.rig.twist(b, this.X, k * d); this.rig.twist(b, this.Y, -0.3 * k * d); this.rig.by[b]?.updateMatrixWorld(true); } }
  private limbs() {
    const { X, Y, Z } = this; LIMBS.forEach(([a, b, c, s, hand], i) => { const L = this.limb[i], r = clamp((this.side[s > 0 ? 0 : 1] - 0.28) / 0.25, 0, 1); _p.set(0, 0, 0).addScaledVector(X, s * (hand ? 0.9 : 0.85) * r).addScaledVector(Y, hand ? -0.7 : 0.4).addScaledVector(Z, hand ? -0.35 : 0.35); this.rig.ik(a, b, c, L.to, _p, this.w * L.w, true); });
  }
  /** 칼은 등에 비스듬히 멘다. 손잡이는 오른쪽 어깨 위 */
  private sword() {
    const w = this.rig.by.weapon, b = this.rig.by.spine_03; if (!w?.parent || !b) return; b.updateWorldMatrix(true, false); w.parent.updateWorldMatrix(true, false); _m.copy(b.matrixWorld).multiply(BACK); _m.premultiply(_i.copy(w.parent.matrixWorld).invert()).decompose(_p, _r, _q); w.position.copy(_p).multiplyScalar(this.stow); w.quaternion.identity().slerp(_r, this.stow); w.updateMatrixWorld(true);
  }
  /** 칼을 제 손에 돌려준다 */
  private unstow() { const w = this.rig.by.weapon; this.stow = 0; if (w) { w.position.set(0, 0, 0); w.quaternion.identity(); } }
}
const UP = new THREE.Vector3(0, 1, 0), _q = v(), _p = v(), _h = v(), _f = v(), _r = new THREE.Quaternion(), _m = new THREE.Matrix4(), _i = new THREE.Matrix4();
const BACK = new THREE.Matrix4().compose(new THREE.Vector3(-0.15, 0.36, -0.105), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.135, 0, Math.PI + 0.36, 'YXZ')), new THREE.Vector3(1, 1, 1));
