import * as THREE from 'three';
import { loadPack } from '../core/pack.ts';

export type Clip = { name: string; dur: number; n: number; /** 1초에 뜬 장수. 보통 30, 주인공의 달리기만 60 */ fps: number; q: Int16Array; r: Float32Array; loop: boolean };
/** 공용 뼈대 65개의 동작 모음 (30fps, 주인공의 달리기는 60fps). 회전은 Int16, 이동은 root와 pelvis만 */
export class Anims {
  names: string[] = []; parent: number[] = []; rp!: Float32Array; rq!: Float32Array; clips = new Map<string, Clip>(); B = 0; pelvis = 1; upper!: Uint8Array;
  static async load(url = 'models/anims.bin') {
    const p = await loadPack(url), h = p.head, a = new Anims(); a.names = h.names; a.parent = h.parent; const B = (a.B = h.names.length), rest = h.rest as number[][]; a.rp = new Float32Array(B * 3); a.rq = new Float32Array(B * 4); rest.forEach((r, i) => { a.rp.set(r.slice(0, 3), i * 3); a.rq.set(r.slice(3, 7), i * 4); }); a.pelvis = a.names.indexOf('pelvis');
    let F = 0; for (const c of h.clips) F += c[2]; const N = F * B * 4, hi = p.u8(N), lo = p.u8(N); p.align(); const R = p.f32(F * 6), q = new Int16Array(N), S = B * 4; let f0 = 0;
    for (const [name, dur, n] of h.clips as [string, number, number][]) { for (let f = 0; f < n; f++) for (let k = 0; k < S; k++) { const o = (f0 + f) * S + k; q[o] = ((hi[o] << 8) | lo[o]) + (f ? q[o - S] : 0); } a.clips.set(name, { name, dur, n, fps: (n - 1) / dur > 50 ? 60 : 30, q: q.subarray(f0 * S, (f0 + n) * S), r: R.subarray(f0 * 6, (f0 + n) * 6), loop: /_Loop$|^Idle|^Walk|^Jog|^Sprint|^Sword_Idle$/.test(name) }); f0 += n; }
    // 기준 자세(T자)도 한 동작으로: 신뢰의 도약과 활공에 쓴다
    const rq = new Int16Array(S), rr = new Float32Array(6); for (let k = 0; k < S; k++) rq[k] = Math.round(a.rq[k] * 32767); for (let k = 0; k < 3; k++) { rr[k] = a.rp[k]; rr[3 + k] = a.rp[a.pelvis * 3 + k]; } a.clips.set('Rest', { name: 'Rest', dur: 1, n: 1, fps: 30, q: rq, r: rr, loop: true });
    a.upper = new Uint8Array(B); const s1 = a.names.indexOf('spine_01'); for (let i = 0; i < B; i++) { let k = i; while (k >= 0) { if (k === s1) { a.upper[i] = 1; break; } k = a.parent[k]; } } return a;
  }
  /** 캐릭터 세션이 더 만들어 준 동작(anims_extra.glb)을 같은 형식으로 굽는다 */
  async extra(cast: { gltf(f: string): Promise<{ scene: THREE.Object3D; clips: THREE.AnimationClip[] }>; extra: string | null }) {
    if (!cast.extra) return; let g; try { g = await cast.gltf(cast.extra); } catch { return; } const B = this.B, S = B * 4, by = new Map<string, THREE.Object3D>(); g.scene.traverse((o) => { by.set(o.name, o); }); const mx = new THREE.AnimationMixer(g.scene), pv = by.get(this.names[this.pelvis]); const p0 = pv ? pv.position.length() : 1, L = Math.hypot(this.rp[this.pelvis * 3], this.rp[this.pelvis * 3 + 1], this.rp[this.pelvis * 3 + 2]), k = L / (p0 || 1);
    for (const c of g.clips) { mx.stopAllAction(); const a = mx.clipAction(c); a.reset().play(); const n = Math.max(2, Math.round(c.duration * 30) + 1), q = new Int16Array(n * S), r = new Float32Array(n * 6); for (let f = 0; f < n; f++) { mx.setTime(Math.min(c.duration - 1e-4, f / 30)); for (let i = 0; i < B; i++) { const b = by.get(this.names[i]); const v = b ? [b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w] : [this.rq[i * 4], this.rq[i * 4 + 1], this.rq[i * 4 + 2], this.rq[i * 4 + 3]]; for (let j = 0; j < 4; j++) q[f * S + i * 4 + j] = Math.round(v[j] * 32767); } const R = by.get(this.names[0]); r.set(R && this.pelvis !== 0 ? [R.position.x * k, R.position.y * k, R.position.z * k] : [0, 0, 0], f * 6); r.set(pv ? [pv.position.x * k, pv.position.y * k, pv.position.z * k] : [0, 0, 0], f * 6 + 3); } this.clips.set(c.name, { name: c.name, dur: c.duration, n, fps: 30, q, r, loop: /_Loop$/.test(c.name) || c.name === 'Ballet_Spin' }); }
  }
  has(n: string) { return this.clips.has(n); }
  private gc = new Map<Clip, { v: number; ph: number; z: number } | null>(); private ry = new Map<string, number>();
  /** T자세에서 뼈의 높이 */
  rest(n: string) { let y = this.ry.get(n); if (y === undefined) { const p = this.fk(this.rq, null, n); this.ry.set(n, (y = p[1])); } return y; }
  private fk(q: ArrayLike<number>, tr: ArrayLike<number> | null, n: string, o = 0, s = 1) { const ch: number[] = []; for (let i = this.names.indexOf(n); i >= 0; i = this.parent[i]) ch.push(i); let x = 0, y = 0, z = 0; for (const i of ch) { const a = o + i * 4, X = q[a] * s, Y = q[a + 1] * s, Z = q[a + 2] * s, W = q[a + 3] * s, l = 1 / Math.hypot(X, Y, Z, W), qx = X * l, qy = Y * l, qz = Z * l, qw = W * l, tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x), nx = x + qw * tx + qy * tz - qz * ty, ny = y + qw * ty + qz * tx - qx * tz, nz = z + qw * tz + qx * ty - qy * tx; const T = tr && i === this.pelvis ? [tr[3], tr[4], tr[5]] : [this.rp[i * 3], this.rp[i * 3 + 1], this.rp[i * 3 + 2]]; x = nx + T[0]; y = ny + T[1]; z = nz + T[2]; } return [x, y, z]; }
  /** 걸음 동작이면 본래 속도(m/s, 기준 체격), 왼발이 가장 앞에 있는 때(0~1)와 그때 발볼이 몸에서 나가 있는 거리 */
  gait(c: Clip) {
    let g = this.gc.get(c); if (g !== undefined) return g; g = null; if (/^(Walk|Jog|Sprint)/.test(c.name)) { const S = this.B * 4, n = c.n - 1, get = (b: string) => Array.from({ length: n }, (_, f) => this.fk(c.q, c.r.subarray(f * 6, f * 6 + 6), b, f * S, 1 / 32767)), P = [get('ball_l'), get('ball_r')], K = [get('foot_l'), get('foot_r')], hb = this.rest('ball_l'), hf = this.rest('foot_l'), low = (i: number, f: number) => Math.min(P[i][f][1] - hb, K[i][f][1] - hf); let mn = 9; for (let i = 0; i < 2; i++) for (let f = 0; f < n; f++) mn = Math.min(mn, low(i, f)); const vs: number[] = []; for (let i = 0; i < 2; i++) for (let f = 0; f < n; f++) if (low(i, f) < mn + 0.02) { const L = P[i][f][1] - hb <= K[i][f][1] - hf + 0.004 ? P[i] : K[i]; vs.push((L[(f + n - 1) % n][2] - L[(f + 1) % n][2]) * c.fps / 2); } vs.sort((x, y) => x - y); const v = vs[Math.floor(vs.length * 0.75)] || 1; let k = 0; for (let f = 1; f < n; f++) if (P[0][f][2] - P[1][f][2] > P[0][k][2] - P[1][k][2]) k = f; g = { v, ph: k / n, z: P[0][k][2] }; } this.gc.set(c, g); return g;
  }
  /** 시각 t의 자세를 out에 (정규화하지 않은 선형 보간) */
  sample(c: Clip, t: number, out: Float32Array, tr: Float32Array) {
    const S = this.B * 4; let f = c.n < 2 ? 0 : (c.loop ? ((t % c.dur) + c.dur) % c.dur : Math.min(Math.max(t, 0), c.dur)) * c.fps; f = Math.min(f, c.n - 1); const a = f | 0, b = Math.min(c.n - 1, a + 1), k = f - a, q = c.q, oa = a * S, ob = b * S;
    for (let i = 0; i < S; i += 4) { const x = q[oa + i], y = q[oa + i + 1], z = q[oa + i + 2], w = q[oa + i + 3]; let x1 = q[ob + i], y1 = q[ob + i + 1], z1 = q[ob + i + 2], w1 = q[ob + i + 3]; if (x * x1 + y * y1 + z * z1 + w * w1 < 0) { x1 = -x1; y1 = -y1; z1 = -z1; w1 = -w1; } const X = x + (x1 - x) * k, Y = y + (y1 - y) * k, Z = z + (z1 - z) * k, W = w + (w1 - w) * k, l = 1 / Math.sqrt(X * X + Y * Y + Z * Z + W * W); out[i] = X * l; out[i + 1] = Y * l; out[i + 2] = Z * l; out[i + 3] = W * l; }
    for (let i = 0; i < 6; i++) tr[i] = c.r[a * 6 + i] + (c.r[b * 6 + i] - c.r[a * 6 + i]) * k;
  }
}
type Track = { c: Clip; t: number; sp: number; w: number; f: number; on: boolean };
export type PlayOpt = { fade?: number; speed?: number; from?: number; restart?: boolean };
/** 동작을 겹쳐 재생한다. 온몸(base)과 윗몸(over) 두 줄 */
export class Mixer {
  db: Anims; base: Track[] = []; over: Track[] = []; q: Float32Array; tr = new Float32Array(6); private tq: Float32Array; private tt = new Float32Array(6); overW = 0; private overT = 0; private overF = 0.12;
  constructor(db: Anims) { this.db = db; this.q = new Float32Array(db.B * 4); this.tq = new Float32Array(db.B * 4); }
  clip(n: string) { return this.db.clips.get(n); }
  play(n: string, o: PlayOpt = {}) { const c = this.clip(n); if (!c) return 0; const top = this.base[this.base.length - 1]; if (top && top.c === c && !o.restart) { top.sp = o.speed ?? top.sp; return c.dur / top.sp; } const ga = top && o.from === undefined ? this.db.gait(top.c) : null, gb = ga ? this.db.gait(c) : null, t0 = ga && gb ? ((((top.t / top.c.dur - ga.ph + gb.ph) % 1) + 1) % 1) * c.dur : (o.from ?? 0); this.base.push({ c, t: t0, sp: o.speed ?? 1, w: this.base.length ? 0 : 1, f: o.fade ?? 0.16, on: true }); if (this.base.length > 5) this.base.shift(); return (c.dur - (o.from ?? 0)) / (o.speed ?? 1); }
  /** 윗몸에만 얹는다 */
  upper(n: string, o: PlayOpt = {}) { const c = this.clip(n); if (!c) return 0; this.over.push({ c, t: o.from ?? 0, sp: o.speed ?? 1, w: this.over.length && this.overW > 0.05 ? 0 : 1, f: o.fade ?? 0.1, on: true }); if (this.over.length > 3) this.over.shift(); this.overT = 1; this.overF = o.fade ?? 0.1; return (c.dur - (o.from ?? 0)) / (o.speed ?? 1); }
  endUpper(fade = 0.18) { this.overT = 0; this.overF = fade; }
  get top() { return this.base[this.base.length - 1]; }
  /** 지금 동작의 진행 0..1 */
  get phase() { const t = this.top; return t ? (t.c.loop ? (t.t % t.c.dur) / t.c.dur : Math.min(1, t.t / t.c.dur)) : 0; }
  setPhase(p: number) { const t = this.top; if (t) t.t = p * t.c.dur; }
  private run(L: Track[], dt: number) { for (const t of L) { t.t += dt * t.sp; if (t.w < 1) t.w = Math.min(1, t.w + dt / Math.max(1e-3, t.f)); } let k = L.length - 1; while (k > 0 && L[k].w < 1) k--; if (k > 0) L.splice(0, k); }
  private mix(L: Track[], q: Float32Array, tr: Float32Array | null, w0: number, mask: Uint8Array | null) {
    L.forEach((t, i) => { this.db.sample(t.c, t.t, this.tq, this.tt); let w = (i ? t.w : 1); w = w * w * (3 - 2 * w); if (mask) w *= i ? 1 : w0; if (!i && !mask) { q.set(this.tq); tr!.set(this.tt); return; } if (mask && i) w *= w0; blend(q, this.tq, w, mask); if (tr) for (let k = 0; k < 6; k++) tr[k] += (this.tt[k] - tr[k]) * w; });
  }
  update(dt: number) { this.run(this.base, dt); this.run(this.over, dt); this.mix(this.base, this.q, this.tr, 1, null); this.overW += Math.sign(this.overT - this.overW) * Math.min(Math.abs(this.overT - this.overW), dt / Math.max(0.01, this.overF)); if (this.overW > 0.001 && this.over.length) this.mix(this.over, this.q, null, this.overW, this.db.upper); else if (this.overT === 0) this.over.length = 0; }
}
function blend(q: Float32Array, b: Float32Array, w: number, mask: Uint8Array | null) {
  for (let i = 0; i < q.length; i += 4) { if (mask && !mask[i >> 2]) continue; const x = q[i], y = q[i + 1], z = q[i + 2], v = q[i + 3], s = x * b[i] + y * b[i + 1] + z * b[i + 2] + v * b[i + 3] < 0 ? -w : w, k = 1 - w; const X = x * k + b[i] * s, Y = y * k + b[i + 1] * s, Z = z * k + b[i + 2] * s, W = v * k + b[i + 3] * s, l = 1 / Math.sqrt(X * X + Y * Y + Z * Z + W * W); q[i] = X * l; q[i + 1] = Y * l; q[i + 2] = Z * l; q[i + 3] = W * l; }
}
