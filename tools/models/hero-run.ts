/**
 * 주인공의 달리기와 질주를 짓는다. 실제 달리기의 관절 각도를 본보기로 삼아 한 바퀴의 자세를 셈한다.
 *  - 디딘 동안: 발은 땅에 멈춰 있고 몸이 그 위를 지나간다. 무릎은 닿을 때 조금 굽고, 몸무게를 받아 더 굽었다가, 밀면서 펴진다.
 *  - 떠 있는 동안: 뒤꿈치를 엉덩이 쪽으로 접고, 무릎을 앞으로 들어 올린 뒤, 정강이를 펴며 내려 딛는다.
 *  - 팔은 반대쪽 다리와 함께 어깨에서 앞뒤로 흔들고, 어깨는 골반과 반대로 돈다. 골반은 발이 뜰 때 가장 높다.
 * 각도는 모두 도. +Y 위, +Z 앞, +X 왼쪽.
 */
export type Clip = { name: string; dur: number; frames: number; rot: Int16Array; root: Float32Array };
type V3 = [number, number, number]; type Q4 = [number, number, number, number];
/** [떠 있는 동안의 진행 0~1, 허벅지(앞 +), 무릎 굽힘, 발목(발등 쪽 +)] */
type Key = [number, number, number, number];
type Arm = { mid: number; amp: number; elbow: number; more: number; out: number; turn: number };
type Gait = { name: string; from: string; n: number; v: number; /** 한 바퀴 가운데 한 발이 디딘 몫 */ duty: number; /** 닿을 때 발볼이 골반보다 앞선 거리 */ z: number; /** 골반의 평균 높이와 오르내리는 폭의 반 */ y: number; bob: number; /** 디딘 동안 발바닥 각: 닿을 때, 뗄 때 */ land: number; off: number; swing: Key[]; lean: number; tilt: number; hips: number; chest: number; track: number; l: Arm; r: Arm };
const GAITS: Gait[] = [
  { name: 'Jog_Hero_Loop', from: 'Jog_Fwd_Loop', n: 36, v: 5.26, duty: 0.23, z: 0.385, y: 0.875, bob: 0.03, land: 5, off: -50, swing: [[0.16, -25, 48, -14], [0.34, -4, 88, -8], [0.52, 28, 98, 0], [0.7, 47, 80, 4], [0.86, 44, 50, 0]], lean: 9, tilt: 6, hips: 7, chest: 13, track: 0.045,
    l: { mid: -14, amp: 34, elbow: 88, more: 12, out: 17, turn: 18 }, r: { mid: -14, amp: 28, elbow: 78, more: 8, out: 18, turn: 8 } },
  { name: 'Sprint_Hero_Loop', from: 'Sprint_Loop', n: 28, v: 8.44, duty: 0.185, z: 0.37, y: 0.88, bob: 0.024, land: -4, off: -56, swing: [[0.15, -23, 62, -16], [0.33, 4, 112, -8], [0.5, 42, 122, 2], [0.67, 69, 98, 6], [0.84, 60, 56, 0]], lean: 15, tilt: 9, hips: 10, chest: 17, track: 0.03,
    l: { mid: -10, amp: 50, elbow: 90, more: 18, out: 16, turn: 20 }, r: { mid: -12, amp: 42, elbow: 80, more: 6, out: 22, turn: -4 } },
];
/** 질주는 발이 땅에 닿는 시간이 0.09초뿐이라 다른 동작(30)보다 촘촘히 뜬다. 게임은 길이와 장수로 알아챈다 (anim.ts) */
const FPS = 60;
const D = Math.PI / 180, mul = (a: Q4, b: Q4): Q4 => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]], inv = (q: Q4): Q4 => [-q[0], -q[1], -q[2], q[3]];
const rot = (q: Q4, v: V3): V3 => { const r = mul(mul(q, [...v, 0]), inv(q)); return [r[0], r[1], r[2]]; }, ax = (i: 0 | 1 | 2, d: number): Q4 => { const q: Q4 = [0, 0, 0, Math.cos((d * D) / 2)]; q[i] = Math.sin((d * D) / 2); return q; }, add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = (a: V3) => Math.hypot(...a), nq = (q: number[]): Q4 => { const l = Math.hypot(...q); return q.map((x) => x / l) as Q4; };
/** 한 방향을 다른 방향으로 옮기는 가장 작은 회전 */
const between = (a: V3, b: V3): Q4 => { const k = len(a) * len(b); return nq([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0], k + a[0] * b[0] + a[1] * b[1] + a[2] * b[2]]); };
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, wave = (p: number, at: number, k = 1) => Math.cos(2 * Math.PI * k * (p - at)), wrap = (p: number) => ((p % 1) + 1) % 1;
/** 점들을 지나는 매끈한 곡선. 양 끝의 기울기는 디딘 동안의 움직임에서 이어받는다 */
const curve = (X: number[], Y: number[], d0: number, d1: number) => {
  const n = X.length, h = (i: number) => X[i + 1] - X[i], s = (i: number) => (Y[i + 1] - Y[i]) / h(i), m = X.map((_, i) => (i === 0 ? d0 : i === n - 1 ? d1 : (s(i - 1) * h(i) + s(i) * h(i - 1)) / (h(i - 1) + h(i))));
  return (x: number) => { let i = 0; while (i < n - 2 && x > X[i + 1]) i++; const t = (x - X[i]) / h(i), u = 1 - t; return Y[i] * u * u * (1 + 2 * t) + m[i] * h(i) * t * u * u + Y[i + 1] * t * t * (3 - 2 * t) - m[i + 1] * h(i) * t * t * u; };
};
export function heroRuns(names: string[], parent: number[], rest: { t: ArrayLike<number>; r: ArrayLike<number> }[], clips: Clip[]): Clip[] {
  const J = names.length, id = (n: string) => { const i = names.indexOf(n); if (i < 0) throw new Error('뼈가 없다: ' + n); return i; }, v3 = (a: ArrayLike<number>): V3 => [a[0], a[1], a[2]], P0: V3[] = [], Q0: Q4[] = [];
  for (let i = 0; i < J; i++) { const p = parent[i], r = nq(Array.from(rest[i].r)), t = v3(rest[i].t); Q0[i] = p < 0 ? r : mul(Q0[p], r); P0[i] = p < 0 ? t : add(P0[p], rot(Q0[p], t)); }
  const PV = id('pelvis'), dir = (a: string, b: string) => sub(P0[id(b)], P0[id(a)]);
  return GAITS.map((g) => {
    const src = clips.find((c) => c.name === g.from); if (!src) throw new Error('손 모양을 가져올 동작이 없다: ' + g.from);
    const dur = g.n / FPS, rotO = new Int16Array((g.n + 1) * J * 4), root = new Float32Array((g.n + 1) * 6);
    // 왼발이 닿는 때가 0. 오른발은 반 바퀴 뒤
    const pelvis = (p: number): { p: V3; q: Q4 } => ({ p: [0.012 * wave(p, g.duty / 2), g.y + g.bob * wave(p, g.duty / 2 + 0.25, 2), 0], q: mul(ax(1, -g.hips * wave(p, 0.97)), mul(ax(0, g.tilt), ax(2, 3 * wave(p, g.duty / 2)))) });
    const leg = (s: 'l' | 'r') => {
      const sg = s === 'l' ? 1 : -1, sh = s === 'l' ? 0 : 0.5, T = id('thigh_' + s), l1 = len(dir('thigh_' + s, 'calf_' + s)), l2 = len(dir('calf_' + s, 'foot_' + s)), F = dir('foot_' + s, 'ball_' + s), fh = P0[id('foot_' + s)][1], hipAt = (p: number) => { const b = pelvis(wrap(p + sh)); return add(b.p, rot(b.q, sub(P0[T], P0[PV]))); };
      // 디딘 동안(p: 0~duty). 발볼 또는 뒤꿈치를 땅에 묶고 두 마디를 셈한다
      const pitch = (p: number) => { const k = p / g.duty; return g.land * (1 - smooth(0, 0.3, k)) + g.off * smooth(0.36, 1.12, k) / smooth(0.36, 1.12, 1); }, ankle = (p: number): V3 => { const a = pitch(p), z = g.z - g.v * p * dur, r = ax(0, -a), piv: V3 = a > 0 ? [0, 0, -0.05] : [0, 0, F[2]], o = rot(r, sub([0, fh, 0], piv)); return [sg * g.track, piv[1] + o[1], z - F[2] + piv[2] + o[2]]; };
      const solve = (p: number) => { const h = hipAt(p), a = ankle(p), d = sub(a, h), L = Math.hypot(...d), M = (l1 + l2) * 0.996, l = Math.min(L, M); if (L > M) over = Math.max(over, L - M); const kn = 180 - Math.acos((l1 * l1 + l2 * l2 - l * l) / (2 * l1 * l2)) / D, q = Math.acos((l1 * l1 + l * l - l2 * l2) / (2 * l1 * l)) / D, th = Math.atan2(d[2], Math.hypot(d[0], d[1])) / D + q; return [th, kn, pitch(p) - (th - kn)]; };
      let over = 0; const e = 0.004, A = solve(0), A1 = solve(e), B = solve(g.duty), B1 = solve(g.duty - e), W = 1 - g.duty, X = [0, ...g.swing.map((k) => k[0]), 1], air = [0, 1, 2].map((i) => curve(X, [B[i], ...g.swing.map((k) => k[i + 1]), A[i]], ((B[i] - B1[i]) / e) * W * 0.6, ((A1[i] - A[i]) / e) * W * 0.35));
      if (over > 0.001) console.warn('!', g.name, s, '다리가 모자란다', (over * 100).toFixed(1) + 'cm');
      return (f: number) => { const p = wrap(f - sh), on = p <= g.duty, [th, kn, an] = on ? solve(p) : air.map((c) => c((p - g.duty) / W)), h = hipAt(p), reach = l1 * Math.cos(th * D) + l2 * Math.cos((th - kn) * D), x = Math.asin(Math.max(-0.4, Math.min(0.4, (sg * g.track - h[0]) / Math.max(0.35, reach)))) / D, side = ax(2, x), foot = th - kn + an; return { side, th, kn, foot, toe: on ? Math.max(foot, 0) : foot + 24 * (1 - smooth(0, 0.2, (p - g.duty) / W)) * smooth(-10, -50, foot) }; };
    }, LEG = { l: leg('l'), r: leg('r') };
    for (let f = 0; f <= g.n; f++) {
      const p = (f % g.n) / g.n, Q: (Q4 | null)[] = names.map(() => null), set = (n: string, r: Q4) => { Q[id(n)] = mul(r, Q0[id(n)]); }, b = pelvis(p); set('pelvis', b.q);
      // 등뼈: 골반에서 가슴으로 갈수록 반대로 돌고 앞으로 숙인다. 머리는 앞을 본다
      const body = (k: number): Q4 => mul(ax(1, (-g.hips * (1 - k) + g.chest * k) * wave(p, 0.97)), mul(ax(0, g.tilt + (g.lean - g.tilt) * Math.min(1, k * 1.6) + 1.5 * k * wave(p, g.duty / 2, 2)), ax(2, 3 * (1 - k) * wave(p, g.duty / 2) - 1.5 * k * wave(p, g.duty / 2)))), chest = body(1); set('spine_01', body(0.3)); set('spine_02', body(0.65)); set('spine_03', chest); set('neck_01', mul(ax(1, g.chest * 0.3 * wave(p, 0.97)), ax(0, g.lean * 0.75))); set('Head', ax(0, 2));
      for (const s of ['l', 'r'] as const) {
        const L = LEG[s](p), sg = s === 'l' ? 1 : -1, down: V3 = [0, -1, 0]; set('thigh_' + s, mul(mul(L.side, ax(0, -L.th)), between(dir('thigh_' + s, 'calf_' + s), down))); set('calf_' + s, mul(mul(L.side, ax(0, L.kn - L.th)), between(dir('calf_' + s, 'foot_' + s), down))); set('foot_' + s, ax(0, -L.foot)); set('ball_' + s, ax(0, -L.toe));
        // 팔: 같은 쪽 발이 땅을 밀 때 가장 앞으로 나온다. 앞으로 나올수록 팔꿈치를 더 굽히고 손을 몸 가운데로 모은다
        const a = g[s], w = wave(p, (s === 'l' ? 0 : 0.5) + g.duty + 0.03), sw = a.mid + a.amp * w, el = a.elbow + a.more * wave(p, (s === 'l' ? 0 : 0.5) + g.duty + 0.08), half = nq([chest[0] * 0.5, chest[1] * 0.8, chest[2] * 0.5, chest[3]]), up = mul(half, mul(ax(2, sg * a.out), mul(ax(0, -sw), ax(1, -sg * a.turn * (0.6 + 0.4 * w))))), hang = (x: string, y: string) => between(dir(x + '_' + s, y + '_' + s), down);
        set('clavicle_' + s, mul(chest, ax(1, -sg * 5 * w))); set('upperarm_' + s, mul(up, hang('upperarm', 'lowerarm'))); const fore = mul(up, ax(0, -el)); set('lowerarm_' + s, mul(fore, hang('lowerarm', 'hand'))); set('hand_' + s, mul(fore, hang('lowerarm', 'hand')));
      }
      const G: Q4[] = [], o = f * J * 4; for (let i = 0; i < J; i++) { const k = parent[i], pq: Q4 = k < 0 ? [0, 0, 0, 1] : G[k], loc = Q[i] ? mul(inv(pq), Q[i]!) : /^(root|ball_leaf)/.test(names[i]) ? nq(Array.from(rest[i].r)) : nq([0, 1, 2, 3].map((c) => src.rot[i * 4 + c])); G[i] = mul(pq, loc); let q = nq(loc); if (f && q.reduce((t, x, c) => t + x * rotO[o - J * 4 + i * 4 + c], 0) < 0) q = q.map((x) => -x) as Q4; q.forEach((x, c) => (rotO[o + i * 4 + c] = Math.round(x * 32767))); }
      const R = id('root'), t = rest[R].t; root.set([t[0], t[1], t[2], ...rot(inv(Q0[R]), sub(b.p, P0[R]))], f * 6);
    }
    return { name: g.name, dur, frames: g.n + 1, rot: rotO, root };
  });
}
