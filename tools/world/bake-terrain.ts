/**
 * 지형을 굽는다: 큰 형태 → 물방울 침식 → 길과 터 다지기 → 나무 자리.
 *   node tools/world/bake-terrain.ts [미리보기.png]
 * 결과: public/world/terrain.bin (gzip). 순서는 아래 pack 참고
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import sharp from 'sharp';
import { clamp, dist2, fbm, lerp, noise2, ridged, rng, sat, segDist, smax, smin, smooth, spline } from '../../src/core/math.ts';
import { CASTLE, GATE_BRIDGE, GLACIER, ISLAND, LAKE, LOOKOUT, MESAS, NORTH_GATE, OBSERVATORY, ODILE, PADS, RAVINE, RIVER, ROADS, START, TOWERS, TOWN, TROLL, VALKYRIE, WINDMILL, WORLD } from '../../src/world/layout.ts';

const { n: N, cell: C, half: H } = WORLD;
const t0 = Date.now();
const log = (s: string) => console.log(((Date.now() - t0) / 1000).toFixed(1) + '초', s);
const X = (i: number) => -H + i * C;

/** 호수까지의 거리(대략 m). 안쪽이 음수 */
function lakeD(x: number, z: number) {
  let d = 1e9;
  for (const [cx, cz, rx, rz] of LAKE) d = smin(d, (Math.hypot((x - cx) / rx, (z - cz) / rz) - 1) * Math.min(rx, rz), 34);
  return d + 13 * noise2(x / 74, z / 74, 5) + 5 * noise2(x / 27, z / 27, 6);
}
const townMask = (x: number, z: number) => smooth(-30, 6, x - TOWN.x0 + 24) * smooth(TOWN.z0 - 34, TOWN.z0 - 4, z) * (1 - smooth(TOWN.z1 + 4, TOWN.z1 + 34, z)) * (1 - smooth(TOWN.x1 + 6, TOWN.x1 + 60, x));
function townH(x: number) {
  const T = TOWN.tiers;
  if (x <= T[0][0]) return lerp(-1.2, T[0][2], smooth(T[0][0] - 9, T[0][0], x));
  for (let i = 0; i < T.length; i++) {
    if (x <= T[i][1]) return T[i][2];
    if (i + 1 < T.length && x < T[i + 1][0]) return lerp(T[i][2], T[i + 1][2], smooth(T[i][1], T[i + 1][0], x));
  }
  return T[T.length - 1][2] + (x - T[T.length - 1][1]) * 0.62;
}
const superK = (x: number, z: number, c: { x: number; z: number; rx: number; rz: number }) => (Math.abs((x - c.x) / c.rx) ** 2.6 + Math.abs((z - c.z) / c.rz) ** 2.6) ** (1 / 2.6);
const poly = (x: number, z: number, p: number[][]): [number, number] => {
  let b = 1e9, y = 0;
  for (let i = 0; i < p.length - 1; i++) { const [d, t] = segDist(x, z, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]); if (d < b) { b = d; y = lerp(p[i][2], p[i + 1][2], t); } }
  return [b, y];
};
const RAV = spline(RAVINE, 10), RIV = spline(RIVER, 10);

/** 산자락의 세기 0..1 */
function mountain(x: number, z: number) {
  const e = (Math.abs((x + 30) / 655) ** 3.2 + Math.abs((z + 8) / 668) ** 3.2) ** (1 / 3.2);
  let m = smooth(0.84, 1.24, e + 0.09 * fbm(x / 170, z / 170, 3, 40));
  // 강이 빠져나가는 남쪽 골짜기
  m *= 1 - 0.9 * smooth(430, 640, z) * (1 - smooth(50, 170, Math.abs(x + 292)));
  return m;
}

function macro(x: number, z: number) {
  const d = lakeD(x, z);
  let h = 2.2 + 9 * smooth(0, 160, d) + (8.5 * fbm(x / 210, z / 210, 3, 1) + 2.6 * fbm(x / 58, z / 58, 3, 2)) * smooth(4, 90, d);
  // 서쪽 숲의 언덕
  const f = smooth(-250, -420, x) * (1 - smooth(300, 420, z)) * smooth(-420, -300, z);
  h += f * (10 + 26 * smooth(-330, -620, x) + 13 * fbm(x / 118, z / 118, 4, 11));
  // 협곡 양쪽은 더 높다
  h += 19 * smooth(-300, -360, x) * (1 - smooth(-440, -540, x) * 0.6) * smooth(-400, -300, z) * (1 - smooth(10, 90, z)) * (0.8 + 0.4 * noise2(x / 60, z / 60, 12));
  // 남쪽 초원의 구릉과 풍차 언덕
  h += smooth(250, 360, z) * (5 + 7 * fbm(x / 120, z / 120, 3, 21));
  h = smax(h, 36 - 0.0042 * ((x - WINDMILL.x) ** 2 + (z - WINDMILL.z) ** 2), 14);
  h = smax(h, 25 - 0.0021 * ((x - START.x) ** 2 + (z - 556) ** 2), 12);
  // 북쪽 기슭에서 빙하로 오르는 비탈
  h += (58 + 26 * fbm(x / 84, z / 84, 4, 31)) * smooth(-250 + 34 * noise2(x / 66, z / 66, 32), -480, z) * (1 - smooth(240, 420, x)) * smooth(-560, -430, x);
  // 빙하 고원: 남쪽은 깎아지른 벽
  const g = superK(x, z, GLACIER) + 0.075 * fbm(x / 46, z / 46, 4, 51);
  h = smax(h, (GLACIER.y + 5 * fbm(x / 90, z / 90, 3, 52) + 2.2 * noise2(x / 24, z / 24, 53)) * (1 - smooth(1.0, 1.4, g)) - 6 * smooth(1.4, 2, g), 5);
  h = smax(h, OBSERVATORY.y - 0.022 * ((x - OBSERVATORY.x) ** 2 + (z - OBSERVATORY.z) ** 2), 9);
  // 동북쪽 어깨와 성의 바위산
  h = smax(h, 84 - 0.0062 * ((x - 506) ** 2 + ((z + 306) * 0.95) ** 2), 14);
  const c = superK(x, z, CASTLE) + 0.05 * fbm(x / 30, z / 30, 4, 61);
  h = smax(h, CASTLE.y * (1 - 0.8 * smooth(1.0, 1.26, c) - 0.4 * smooth(1.2, 1.75, c)) - 2, 2);
  // 산왕의 원형 극장을 품은 서쪽 절벽
  h = smax(h, 92 * smooth(-618, -672, x) * smooth(-230, -150, z) * (1 - smooth(20, 100, z)), 8);
  for (const [mx, mz, r, y] of MESAS) { const q = dist2(x, z, mx, mz) / r + 0.16 * fbm(x / 13, z / 13, 3, 65); if (q < 2.2) h = smax(h, y * (1 - 0.72 * smooth(0.95, 1.28, q) - 0.5 * smooth(1.2, 2.2, q)) + 0.8 * noise2(x / 8, z / 8, 66), 1.2); }
  // 둘레의 산맥
  const m = mountain(x, z);
  if (m > 0) {
    h += m * (26 + 34 * ridged(x / 300, z / 300, 3, 81));
  }
  // 도시의 단
  const tm = townMask(x, z);
  if (tm > 0) h = lerp(h, townH(x), tm);
  // 호수
  if (d < 26) {
    const shelf = lerp(-15, -9, sat(noise2(x / 90, z / 90, 7) * 0.5 + 0.5));
    const bed = shelf * smooth(0, -70, d) - 0.7;
    h = lerp(bed, h, tm > 0.4 ? smooth(-2, 3, d + 6 * tm) : smooth(-3, 26, d));
  }
  return h;
}

// ── 1. 큰 형태 ──
const h = new Float32Array(N * N);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) h[j * N + i] = macro(X(i), X(j));
log('큰 형태');

/** 산맥을 밀어 올리면서 물길이 깎아 낸다 (하천 침식). 능선과 골짜기가 저절로 나뉜다 */
{
  const S = 2, M = (N - 1) / S + 1, cs = C * S, n = M * M, g = new Float32Array(n), up = new Float32Array(n), lim = new Float32Array(n), rec = new Int32Array(n), len = new Float32Array(n), area = new Float32Array(n), cnt = new Int32Array(n + 1), don = new Int32Array(n), stack = new Int32Array(n), pos = new Int32Array(n);
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const x = X(i * S), z = X(j * S), o = j * M + i; g[o] = h[j * S * N + i * S] + 0.8 * noise2(i / 3.1, j / 3.3, 78);
    const keep = smooth(1.3, 1.75, superK(x, z, GLACIER)) * smooth(1.2, 1.5, superK(x, z, CASTLE)) * smooth(38, 66, dist2(x, z, TROLL.x, TROLL.z)) * smooth(34, 60, dist2(x, z, OBSERVATORY.x, OBSERVATORY.z)); const m = smooth(0.03, 0.55, mountain(x, z)) * keep;
    const north = smooth(120, -520, z), south = smooth(300, 760, z); up[o] = m * (3.0 + 1.5 * north - 1.35 * south + 1.5 * ridged(x / 390, z / 390, 2, 81)); lim[o] = (1.12 + 0.42 * noise2(x / 120, z / 120, 79) + 0.5 * smooth(0.5, 1, mountain(x, z))) * cs;
  }
  const NB = [-1, 1, -M, M, -M - 1, -M + 1, M - 1, M + 1], NL = [1, 1, 1, 1, 1.4142, 1.4142, 1.4142, 1.4142];
  for (let it = 0; it < 90; it++) {
    cnt.fill(0);
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const o = j * M + i; let b = o, bs = 0, bl = 1; for (let k = 0; k < 8; k++) { const q = o + NB[k]; if ((i === 0 && (k === 0 || k === 4 || k === 6)) || (i === M - 1 && (k === 1 || k === 5 || k === 7)) || q < 0 || q >= n) continue; const sl = (g[o] - g[q]) / NL[k]; if (sl > bs) { bs = sl; b = q; bl = NL[k]; } } rec[o] = b; len[o] = bl; area[o] = 1; if (b !== o) cnt[b + 1]++; }
    for (let o = 0; o < n; o++) cnt[o + 1] += cnt[o]; pos.fill(0); for (let o = 0; o < n; o++) if (rec[o] !== o) don[cnt[rec[o]] + pos[rec[o]]++] = o;
    let sp = 0; for (let o = 0; o < n; o++) if (rec[o] === o) { let head = sp; stack[sp++] = o; while (head < sp) { const q = stack[head++]; for (let k = cnt[q]; k < cnt[q + 1]; k++) stack[sp++] = don[k]; } }
    for (let k = sp - 1; k >= 0; k--) { const o = stack[k]; if (rec[o] !== o) area[rec[o]] += area[o]; }
    for (let k = 0; k < sp; k++) { const o = stack[k], r = rec[o]; if (up[o] <= 0) continue; g[o] += up[o]; if (r === o) continue; const F = (0.052 * Math.sqrt(area[o])) / len[o]; g[o] = Math.min((g[o] + F * g[r]) / (1 + F), g[r] + lim[o] * len[o]); }
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = i / S, v = j / S, a = Math.min(M - 2, u | 0), b = Math.min(M - 2, v | 0), p = u - a, q = v - b, o = b * M + a, k = smooth(0, 0.6, lerp(lerp(up[o], up[o + 1], p), lerp(up[o + M], up[o + M + 1], p), q)); if (k > 0) h[j * N + i] = lerp(h[j * N + i], lerp(lerp(g[o], g[o + 1], p), lerp(g[o + M], g[o + M + 1], p), q) + 1.6 * fbm(i / 9, j / 9, 2, 80), k); }
}
log('하천 침식');
// ── 2. 침식 (산과 비탈에만) ──
{
  const R = rng(20261226), keep = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = X(i), z = X(j);
    let k = 1;
    k *= 1 - townMask(x, z); k *= smooth(8, 60, lakeD(x, z));
    k *= smooth(0.9, 1.12, superK(x, z, CASTLE));
    k *= lerp(0.25, 1, smooth(0.92, 1.05, superK(x, z, GLACIER)));
    k *= lerp(0.22, 1, sat(mountain(x, z) * 3));
    for (const [mx, mz, r] of MESAS) k *= smooth(1.2, 1.7, dist2(x, z, mx, mz) / r);
    keep[j * N + i] = k;
  }
  const at = (x: number, y: number) => { const i = x | 0, j = y | 0, u = x - i, v = y - j, o = j * N + i, a = h[o], b = h[o + 1], c = h[o + N], d = h[o + N + 1]; return { h: a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v, gx: (b - a) * (1 - v) + (d - c) * v, gy: (c - a) * (1 - u) + (d - b) * u }; };
  const put = (x: number, y: number, q: number) => { const i = x | 0, j = y | 0, u = x - i, v = y - j, o = j * N + i; h[o] += q * (1 - u) * (1 - v); h[o + 1] += q * u * (1 - v); h[o + N] += q * (1 - u) * v; h[o + N + 1] += q * u * v; };
  const RAD = 3, brush: [number, number, number][] = []; let bs = 0;
  for (let a = -RAD; a <= RAD; a++) for (let b = -RAD; b <= RAD; b++) { const w = Math.max(0, RAD - Math.hypot(a, b)); if (w) { brush.push([a, b, w]); bs += w; } }
  for (const b of brush) b[2] /= bs;
  for (let k = 0; k < 330000; k++) {
    let x = 4 + R() * (N - 9), y = 4 + R() * (N - 9), dx = 0, dy = 0, v = 1, w = 1, s = 0;
    for (let q = 0; q < 46; q++) {
      const p = at(x, y); dx = dx * 0.06 - p.gx * 0.94; dy = dy * 0.06 - p.gy * 0.94;
      const l = Math.hypot(dx, dy); if (l < 1e-5) break; dx /= l; dy /= l;
      const nx = x + dx, ny = y + dy; if (nx < 4 || ny < 4 || nx > N - 6 || ny > N - 6) break;
      const e = at(nx, ny).h - p.h, cap = Math.max(-e, 0.02) * v * w * 5;
      if (s > cap || e > 0) { const dep = e > 0 ? Math.min(e, s) : (s - cap) * 0.3; s -= dep; put(x, y, dep * keep[(y | 0) * N + (x | 0)]); }
      else { const er = Math.min((cap - s) * 0.28, -e), kk = keep[(y | 0) * N + (x | 0)]; for (const [a, b, ww] of brush) h[((y | 0) + b) * N + (x | 0) + a] -= er * ww * kk; s += er; }
      v = Math.sqrt(Math.max(0, v * v - e * 4)); w *= 0.985; x = nx; y = ny; if (w < 0.03) break;
    }
  }
  log('침식');
}

// ── 3. 물길, 섬, 터, 길 ──
const road = new Float32Array(N * N), sand = new Float32Array(N * N);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const x = X(i), z = X(j), o = j * N + i;
  if (x < -240 && x > -480 && z > -400 && z < 150) {
    const [d, y] = poly(x, z, RAV), w = 7 + 4 * noise2(x / 40, z / 40, 101);
    const wall = y + 1.2 * noise2(x / 12, z / 12, 102) + 52 * smooth(w, w + 13, d) ** 1.25;
    if (d < 60) h[o] = Math.min(h[o], lerp(wall, h[o], smooth(20, 46, d)));
  }
  if (z > 140 && x < -120 && x > -420) {
    const [d, y] = poly(x, z, RIV), w = 6.5 + 3 * noise2(x / 60, z / 60, 103), k = smooth(w, w + 22, d);
    if (d < 60) { h[o] = Math.min(h[o], lerp(y + 0.8 * smooth(0, w, d), h[o], k)); sand[o] = Math.max(sand[o], 1 - smooth(w - 1, w + 5, d)); }
  }
  // 섬
  const di = dist2(x, z, ISLAND.x, ISLAND.z) + 5 * noise2(x / 22, z / 22, 104);
  if (di < 90) h[o] = smax(h[o], lerp(ISLAND.y, -12, smooth(ISLAND.r - 6, ISLAND.r + 26, di)), 1.5);
  if (di < ISLAND.r - 9) h[o] = ISLAND.y;
  // 오딜의 얕은 물: 거울 같은 무대
  const od = dist2(x, z, ODILE.x, ODILE.z) + 4 * noise2(x / 18, z / 18, 105);
  if (od < ODILE.r + 26) h[o] = lerp(-0.32, h[o], smooth(ODILE.r, ODILE.r + 24, od));
}
for (const [px, pz, r0, r1, y] of PADS) {
  const a = Math.max(0, Math.floor((px - r1 + H) / C)), b = Math.min(N - 1, Math.ceil((px + r1 + H) / C)), c = Math.max(0, Math.floor((pz - r1 + H) / C)), d = Math.min(N - 1, Math.ceil((pz + r1 + H) / C));
  for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const q = dist2(X(i), X(j), px, pz), o = j * N + i; if (q < r1) h[o] = lerp(y, h[o], smooth(r0, r1, q)); }
}
const sample = (x: number, z: number) => { const u = clamp((x + H) / C, 0, N - 1.001), v = clamp((z + H) / C, 0, N - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * N + i; return lerp(lerp(h[o], h[o + 1], a), lerp(h[o + N], h[o + N + 1], a), b); };
const roadPts: Record<string, number[][]> = {};
/** 남문 다리의 축: 길 쪽 머리에서 문 쪽으로 간 거리(머리 앞은 음수)와 축까지의 거리 */
const GB = (() => { const { a, b } = GATE_BRIDGE, L = Math.hypot(b[0] - a[0], b[2] - a[2]), ux = (b[0] - a[0]) / L, uz = (b[2] - a[2]) / L; return (x: number, z: number) => ({ u: (x - a[0]) * ux + (z - a[2]) * uz, s: Math.abs((z - a[2]) * ux - (x - a[0]) * uz) }); })();
/** 마을 문 앞의 포석 */
const apron = new Float32Array(N * N);
for (const R of ROADS) {
  const p = spline(R.pts, 3), y = p.map((q) => Math.max(1.3, sample(q[0], q[1])));
  // 비탈을 누그러뜨린다
  for (let k = 0; k < 900; k++) for (let i = 1; i < y.length - 1; i++) y[i] = lerp(y[i], (y[i - 1] + y[i + 1]) / 2, 0.5);
  const ys = p.map((q) => Math.max(1.3, sample(q[0], q[1])));
  for (let i = 0; i < y.length; i++) y[i] = lerp(y[i], ys[i], 0.18);
  for (let k = 0; k < 60; k++) for (let i = 1; i < y.length - 1; i++) y[i] = (y[i - 1] + 2 * y[i] + y[i + 1]) / 4;
  // 북문을 나선 길은 문턱 높이에서 시작해 천천히 내려간다
  if (R.id === 'castle') { let s = 0; for (let i = 0; i < y.length; i++) { if (i) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); y[i] = lerp(NORTH_GATE.y, y[i], smooth(12, 54, s)); } }
  roadPts[R.id] = p.map((q, i) => [q[0], q[1], y[i]]);
  const hh = h.slice(), W = R.w, S = 11 + (R.id === 'meadow' ? 2 : 0);
  const best = new Map<number, [number, number]>();
  for (let s = 0; s < p.length - 1; s++) {
    const [ax, az] = p[s], [bx, bz] = p[s + 1];
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - W - S + H) / C)), i1 = Math.min(N - 1, Math.ceil((Math.max(ax, bx) + W + S + H) / C));
    const j0 = Math.max(0, Math.floor((Math.min(az, bz) - W - S + H) / C)), j1 = Math.min(N - 1, Math.ceil((Math.max(az, bz) + W + S + H) / C));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const [d, t] = segDist(X(i), X(j), ax, az, bx, bz); if (d > W + S) continue;
      const o = j * N + i, b = best.get(o); if (!b || d < b[0]) best.set(o, [d, lerp(y[s], y[s + 1], t)]);
    }
  }
  for (const [o, [d, yy]] of best) {
    const x = X(o % N), z = X((o / N) | 0);
    // 협곡과 강 위는 다리가 놓이므로 땅을 메우지 않는다
    const gap = (R.id === 'forest' || R.id === 'ravine' ? 1 - smooth(10, 20, poly(x, z, RAV)[0]) : 0) + (R.id === 'west' ? 1 - smooth(8, 17, poly(x, z, RIV)[0]) : 0);
    const paint = (d: number) => 1 - smooth(W * 0.55, W * 1.15, d + 1.1 * noise2(x / 5, z / 5, 106)), nz = 0.9 * noise2(x / 3.1, z / 3.1, 107);
    if (R.id === 'meadow') {
      // 남문 다리의 머리까지 길을 돋운다. 머리를 지나면 다리 밑으로 비탈져 내려가고, 양옆은 완만한 둑이 된다
      const { u, s } = GB(x, z), wide = W + 1.8 * smooth(-18, -3, u), dd = u > -9 ? Math.min(d, s) : d, top = lerp(yy, GATE_BRIDGE.a[1] - 0.04, smooth(-16, -1.5, u));
      const k = Math.max(smooth(wide * 0.8, wide + 11, dd), smooth(0.7, 7.2, u)); if (k >= 1) continue;
      h[o] = lerp(top, hh[o], k); road[o] = Math.max(road[o], paint(dd - (wide - W) * 0.6) * (1 - smooth(0, 2.4, u)));
      if (u > -9 && u < 3) apron[o] = Math.max(apron[o], smooth(-7.6, -4.4, u + nz) * (1 - smooth(2.7, 4.4, s + nz)));
      continue;
    }
    if (R.id === 'castle') {
      // 북문 앞까지 길을 잇는다. 성벽 안쪽 땅은 건드리지 않는다
      if (z > NORTH_GATE.z + 0.5) continue; h[o] = lerp(yy, hh[o], smooth(W * 0.8, W + S, d)); road[o] = Math.max(road[o], paint(d)); apron[o] = Math.max(apron[o], smooth(NORTH_GATE.z - 9.5, NORTH_GATE.z - 5.5, z + nz) * (1 - smooth(2.9, 4.6, d + nz)));
      continue;
    }
    if (gap > 0.5 || townMask(x, z) > 0.55) continue;
    h[o] = lerp(yy, hh[o], smooth(W * 0.8, W + S, d) * (1 - gap) + gap);
    road[o] = Math.max(road[o], paint(d));
  }
}
log('길과 터');

// ── 4. 땅의 성질과 나무 자리 ──
const forest = new Float32Array(N * N), cobble = new Float32Array(N * N);
const slopeAt = (x: number, z: number) => Math.hypot(sample(x + 1.6, z) - sample(x - 1.6, z), sample(x, z + 1.6) - sample(x, z - 1.6)) / 3.2;
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const x = X(i), z = X(j), o = j * N + i, y = h[o];
  const region = smooth(-215, -330, x + 40 * noise2(x / 80, z / 80, 111)) * smooth(-440, -330, z) * (1 - smooth(270, 370, z + 30 * noise2(x / 60, z / 60, 112)));
  const slopes = smooth(14, 30, y) * (1 - smooth(118, 168, y)) * sat(mountain(x, z) * 4) * smooth(-0.25, 0.35, fbm(x / 95, z / 95, 3, 113));
  let f = Math.max(region * smooth(-0.55, 0.1, fbm(x / 70, z / 70, 3, 114)), slopes);
  f *= 1 - townMask(x, z);
  forest[o] = sat(f);
  cobble[o] = townMask(x, z) > 0.55 && x > TOWN.x0 - 4 && x < TOWN.x1 + 3 && z > TOWN.z0 - 2 && z < TOWN.z1 + 2 ? 1 : apron[o];
  const d = lakeD(x, z);
  if (y < 1.9 && y > -14) sand[o] = Math.max(sand[o], 1 - smooth(0.7, 1.9, y + 0.7 * noise2(x / 9, z / 9, 115)));
  void d;
}
const trees: number[] = [];
{
  const R = rng(777), S = 5;
  // 종류: 0 가문비 1 넓은잎 2 뒤틀린 거목 3 죽은 나무 4 덤불 5 바위 6 고사리 7 꽃덤불
  const clear = (x: number, z: number, r: number) => {
    if (dist2(x, z, START.x, START.z) < 15 + r || dist2(x, z, WINDMILL.x, WINDMILL.z) < 17 + r || dist2(x, z, LOOKOUT.x, LOOKOUT.z) < 11 + r) return false;
    if (dist2(x, z, TROLL.x, TROLL.z) < TROLL.r + 3 + r || dist2(x, z, VALKYRIE.x, VALKYRIE.z) < VALKYRIE.r + 6 || dist2(x, z, OBSERVATORY.x, OBSERVATORY.z) < 24) return false;
    for (const [mx, mz, mr] of MESAS) if (dist2(x, z, mx, mz) < mr * 1.25) return false;
    if (superK(x, z, CASTLE) < 1.12 || dist2(x, z, ISLAND.x, ISLAND.z) < 27 + r || dist2(x, z, ODILE.x, ODILE.z) < ODILE.r + 10) return false;
    if (x > TOWN.x0 - 12 && x < TOWN.x1 + 10 && z > TOWN.z0 - 10 && z < TOWN.z1 + 10) return false;
    // 수도교가 지나는 자리
    const [q] = segDist(x, z, 60, 556, 330, 214); if (q < 7 + r) return false;
    const i = Math.round((x + H) / C), j = Math.round((z + H) / C);
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (road[clamp(j + b, 0, N - 1) * N + clamp(i + a, 0, N - 1)] > 0.25) return false;
    return true;
  };
  for (let z = -H + 8; z < H - 8; z += S) for (let x = -H + 8; x < H - 8; x += S) {
    const px = x + (R() - 0.5) * S * 0.95, pz = z + (R() - 0.5) * S * 0.95, roll = R(), kind = R(), size = R(), yaw = R() * 6.283;
    const y = sample(px, pz), s = slopeAt(px, pz); if (y < 1.6 || s > 1.05) continue;
    const o = Math.round((pz + H) / C) * N + Math.round((px + H) / C), f = forest[o], far = mountain(px, pz);
    if (y > 172) continue;
    if (roll < f * (far > 0.35 ? 0.42 : 0.6)) {
      if (!clear(px, pz, 1.6)) continue;
      const t = px < -330 && far < 0.4 && kind < 0.035 ? 2 : kind < 0.045 ? 3 : kind < (far > 0.2 ? 1 : 0.88) ? 0 : 1;
      trees.push(px, pz, yaw, t === 2 ? 1.15 + size * 0.5 : t === 0 ? 1.15 + size * 1.25 : 0.95 + size * 0.7, t);
    } else if (y < 120 && roll > 0.93 && f > 0.15 && far < 0.5) {
      if (!clear(px, pz, 0.5)) continue; trees.push(px, pz, yaw, 0.7 + size * 0.7, kind < 0.55 ? 6 : kind < 0.8 ? 4 : 5);
    } else if (f <= 0.15 && y < 90 && far < 0.4) {
      const m = fbm(px / 60, pz / 60, 2, 121);
      if (roll < 0.03 + 0.07 * sat(m)) { if (!clear(px, pz, 2)) continue; trees.push(px, pz, yaw, 0.95 + size * 0.75, 1); }
      else if (roll > 0.955) { if (!clear(px, pz, 0.8)) continue; trees.push(px, pz, yaw, 0.8 + size * 0.6, kind < 0.42 ? 7 : kind < 0.75 ? 4 : 5); }
    } else if (y > 100 && roll > 0.965 && s < 0.7) { if (!clear(px, pz, 1)) continue; trees.push(px, pz, yaw, 0.8 + size * 1.8, 5); }
  }
}
const cnt = [0, 0, 0, 0, 0, 0, 0, 0]; for (let i = 4; i < trees.length; i += 5) cnt[trees[i]]++;
log('나무 ' + trees.length / 5 + ' (가문비, 넓은잎, 거목, 죽은나무, 덤불, 바위, 고사리, 꽃덤불) ' + cnt.join(' '));

// ── 5. 묶기 ──
const H16 = new Uint16Array(N * N); let lo = 1e9, hi = -1e9;
for (let i = 0; i < N * N; i++) { lo = Math.min(lo, h[i]); hi = Math.max(hi, h[i]); H16[i] = Math.round(clamp((h[i] - WORLD.hMin) / (WORLD.hMax - WORLD.hMin), 0, 1) * 65535); }
const M8 = new Uint8Array(N * N * 4);
for (let i = 0; i < N * N; i++) { M8[i * 4] = road[i] * 255; M8[i * 4 + 1] = forest[i] * 255; M8[i * 4 + 2] = cobble[i] * 255; M8[i * 4 + 3] = sat(sand[i]) * 255; }
// 이웃과의 차이로 바꾸면 훨씬 잘 눌린다
const D16 = new Uint16Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) D16[j * N + i] = H16[j * N + i] - (i ? H16[j * N + i - 1] : j ? H16[(j - 1) * N] : 0);
const lowb = new Uint8Array(N * N), highb = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) { lowb[i] = D16[i] & 255; highb[i] = D16[i] >> 8; }
const T = new Float32Array(trees);
const roadsJ = Buffer.from(JSON.stringify(Object.fromEntries(Object.entries(roadPts).map(([k, v]) => [k, v.map((q) => q.map((n) => +n.toFixed(2)))]))));
const head = Buffer.from(JSON.stringify({ n: N, trees: T.length / 5, roads: roadsJ.length }));
const len = Buffer.alloc(4); len.writeUInt32LE(head.length);
const plane = (k: number) => { const o = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) o[i] = M8[i * 4 + k]; return o; };
const pack = Buffer.concat([len, head, highb, lowb, plane(0), plane(1), plane(2), plane(3), Buffer.from(T.buffer), roadsJ]);
mkdirSync('public/world', { recursive: true });
const gz = gzipSync(pack, { level: 9 });
writeFileSync('public/world/terrain.bin', gz);
log(`높이 ${lo.toFixed(1)}..${hi.toFixed(1)}, ${(gz.length / 1e6).toFixed(2)}MB`);

// ── 미리보기 지도 ──
const out = process.argv[2];
if (out) {
  const px = Buffer.alloc(N * N * 3);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const o = j * N + i, y = h[o], gx = (h[j * N + Math.min(N - 1, i + 1)] - h[j * N + Math.max(0, i - 1)]) / (2 * C), gz2 = (h[Math.min(N - 1, j + 1) * N + i] - h[Math.max(0, j - 1) * N + i]) / (2 * C);
    const l = 1 / Math.hypot(gx, 1, gz2), nl = sat((gx * 0.55 + 0.62 + gz2 * 0.55) * l), sl = Math.hypot(gx, gz2);
    let c = [116, 150, 78];
    if (forest[o] > 0.3) c = [70, 104, 66];
    if (y > 128) c = [226, 232, 240];
    if (sl > 0.95) c = y > 150 ? [150, 150, 165] : [140, 132, 124];
    if (sand[o] > 0.5) c = [196, 180, 140];
    if (cobble[o] > 0.5) c = [186, 150, 130];
    if (road[o] > 0.4) c = [214, 186, 140];
    let s = 0.35 + 0.95 * nl;
    if (y < 0) { const k = sat(-y / 14); c = [lerp(110, 26, k), lerp(180, 84, k), lerp(190, 124, k)]; s = 1; }
    if (Math.abs(((y / 20) % 1) - 0.5) < 0.018 && y > 0) s *= 0.8;
    for (let k = 0; k < 3; k++) px[o * 3 + k] = clamp(c[k] * s, 0, 255);
  }
  const mark = Object.values(TOWERS).map((t) => `<circle cx="${(t.x + H) / C}" cy="${(t.z + H) / C}" r="7" fill="none" stroke="#e02020" stroke-width="2.5"/>`).join('') + [TROLL, VALKYRIE, ODILE].map((t) => `<rect x="${(t.x + H) / C - 7}" y="${(t.z + H) / C - 7}" width="14" height="14" fill="none" stroke="#6010c0" stroke-width="2.5"/>`).join('');
  for (let i = 0; i < trees.length; i += 5) if (trees[i + 4] < 4) { const o = (Math.round((trees[i + 1] + H) / C) * N + Math.round((trees[i] + H) / C)) * 3; px[o] = 20; px[o + 1] = 48; px[o + 2] = 24; }
  await sharp(px, { raw: { width: N, height: N, channels: 3 } }).composite([{ input: Buffer.from(`<svg width="${N}" height="${N}" xmlns="http://www.w3.org/2000/svg">${mark}</svg>`) }]).jpeg({ quality: 86 }).toFile(out);
  log('미리보기');
}
