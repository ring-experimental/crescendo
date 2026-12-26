/** 수학 도우미. 브라우저와 굽기 도구(Node)가 함께 쓴다 */
export const TAU = Math.PI * 2;
export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const rand = (a: number, b: number) => a + (b - a) * Math.random();
export const invLerp = (a: number, b: number, x: number) => sat((x - a) / (b - a));
export const smooth = (a: number, b: number, x: number) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** 프레임 속도와 상관없는 지수 감쇠 */
export const damp = (a: number, b: number, k: number, dt: number) => lerp(a, b, 1 - Math.exp(-k * dt));
export const wrapPi = (a: number) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
export const dampAngle = (a: number, b: number, k: number, dt: number) => a + wrapPi(b - a) * (1 - Math.exp(-k * dt));
export const dist2 = (ax: number, az: number, bx: number, bz: number) => Math.hypot(ax - bx, az - bz);
/** 부드러운 최솟값과 최댓값 */
export const smin = (a: number, b: number, k: number) => { const h = sat(0.5 + (0.5 * (b - a)) / k); return lerp(b, a, h) - k * h * (1 - h); };
export const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);

export const ease = {
  outCubic: (t: number) => 1 - (1 - t) ** 3,
  inCubic: (t: number) => t ** 3,
  inOut: (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
  outBack: (t: number) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2,
  outQuint: (t: number) => 1 - (1 - t) ** 5,
};

/** 씨앗이 있는 난수 */
export function rng(seed: number) {
  let a = seed >>> 0;
  const f = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return Object.assign(f, {
    range: (lo: number, hi: number) => lo + (hi - lo) * f(),
    int: (n: number) => Math.floor(f() * n),
    pick: <T>(a: readonly T[]): T => a[Math.floor(f() * a.length)],
    chance: (p: number) => f() < p,
  });
}
export type Rng = ReturnType<typeof rng>;

const hash = (x: number, y: number, s: number) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return h ^ (h >>> 16);
};
const GX = Array.from({ length: 16 }, (_, i) => Math.cos((i / 16) * TAU));
const GY = Array.from({ length: 16 }, (_, i) => Math.sin((i / 16) * TAU));
/** 2차원 기울기 노이즈, 대략 -1..1 */
export function noise2(x: number, y: number, seed = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const g = (i: number, j: number) => { const h = hash(ix + i, iy + j, seed) & 15; return GX[h] * (fx - i) + GY[h] * (fy - j); };
  return lerp(lerp(g(0, 0), g(1, 0), u), lerp(g(0, 1), g(1, 1), u), v) * 1.5;
}
export function fbm(x: number, y: number, oct = 4, seed = 0, gain = 0.5, lac = 2.03) {
  let a = 1, s = 0, n = 0;
  for (let i = 0; i < oct; i++) { s += a * noise2(x, y, seed + i * 17); n += a; a *= gain; const t = x * 0.8 - y * 0.6; y = (x * 0.6 + y * 0.8) * lac; x = t * lac; }
  return s / n;
}
/** 능선이 날카로운 노이즈, 0..1 */
export function ridged(x: number, y: number, oct = 5, seed = 0) {
  let a = 1, s = 0, n = 0, w = 1;
  for (let i = 0; i < oct; i++) {
    let v = 1 - Math.abs(noise2(x, y, seed + i * 31)); v *= v; v *= w; w = sat(v * 1.8);
    s += a * v; n += a; a *= 0.5; const t = x * 0.8 - y * 0.6; y = (x * 0.6 + y * 0.8) * 2.07; x = t * 2.07;
  }
  return s / n;
}

/** 점과 선분 사이의 거리와 선분 위의 위치 */
export function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): [number, number] {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1e-9, t = sat(((px - ax) * dx + (pz - az) * dz) / l);
  return [Math.hypot(px - ax - dx * t, pz - az - dz * t), t];
}
/** Catmull-Rom 곡선을 촘촘한 점으로 */
export function spline(pts: number[][], step = 4): number[][] {
  const out: number[][] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const n = Math.max(1, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push(p1.map((_, c) => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t3)));
    }
  }
  out.push(pts[pts.length - 1].slice());
  return out;
}
