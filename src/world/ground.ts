import { clamp, lerp, segDist } from '../core/math.ts';
import { loadPack } from '../core/pack.ts';
import { CASTLE, WORLD } from './layout.ts';

const { n: N, cell: C, half: H, hMin, hMax } = WORLD;

/** 땅: 높이, 기울기, 땅의 성질, 나무 자리, 길 */
export class Ground {
  h: Float32Array; road: Uint8Array; forest: Uint8Array; cobble: Uint8Array; sand: Uint8Array;
  trees: Float32Array; roads: Record<string, [number, number, number][]>;
  private constructor(h: Float32Array, m: Uint8Array[], trees: Float32Array, roads: Record<string, [number, number, number][]>) { this.h = h; [this.road, this.forest, this.cobble, this.sand] = m; this.trees = trees; this.roads = roads; }
  static async load() {
    const p = await loadPack('world/terrain.bin'), hi = p.u8(N * N), lo = p.u8(N * N), m = [0, 1, 2, 3].map(() => p.u8(N * N)), trees = p.f32(p.head.trees * 5), roads = JSON.parse(p.text(p.head.roads));
    const h = new Float32Array(N * N), k = (hMax - hMin) / 65535; let row = 0;
    for (let j = 0; j < N; j++) { let v = row; for (let i = 0; i < N; i++) { const o = j * N + i; v = (v + ((hi[o] << 8) | lo[o])) & 65535; if (!i) row = v; h[o] = hMin + v * k; } }
    // 성 안은 포석. 성벽 가까이에만 풀이 남는다
    for (let j = Math.floor((CASTLE.z - 62 + H) / C); j < (CASTLE.z + 62 + H) / C; j++) for (let i = Math.floor((CASTLE.x - 80 + H) / C); i < (CASTLE.x + 80 + H) / C; i++) { const x = i * C - H, z = j * C - H, r = Math.hypot((x - CASTLE.x) / 66, (z - CASTLE.z) / 49), q = Math.sin(x * 0.31 + z * 0.17) + Math.sin(z * 0.43 - x * 0.12); if (r < 0.86 + q * 0.05 || Math.hypot(x - 364, z + 345) < 27) { m[2][j * N + i] = 255; m[0][j * N + i] = 0; } }
    return new Ground(h, m, trees, roads);
  }
  /** 삼각형으로 나눈 면 그대로의 높이 */
  at(x: number, z: number) {
    const u = clamp((x + H) / C, 0, N - 1.0001), v = clamp((z + H) / C, 0, N - 1.0001), i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * N + i, h = this.h;
    return lerp(lerp(h[o], h[o + 1], a), lerp(h[o + N], h[o + N + 1], a), b);
  }
  normal(x: number, z: number, out: { x: number; y: number; z: number }, e = 0.8) {
    const gx = (this.at(x + e, z) - this.at(x - e, z)) / (2 * e), gz = (this.at(x, z + e) - this.at(x, z - e)) / (2 * e), l = 1 / Math.hypot(gx, 1, gz);
    out.x = -gx * l; out.y = l; out.z = -gz * l; return out;
  }
  slope(x: number, z: number, e = 1.2) { return Math.hypot(this.at(x + e, z) - this.at(x - e, z), this.at(x, z + e) - this.at(x, z - e)) / (2 * e); }
  mask(m: Uint8Array, x: number, z: number) { const i = clamp(Math.round((x + H) / C), 0, N - 1), j = clamp(Math.round((z + H) / C), 0, N - 1); return m[j * N + i] / 255; }
  /** 길까지의 가장 가까운 점 */
  nearRoad(x: number, z: number) { let b = 1e9, p: [number, number, number] | null = null; for (const r of Object.values(this.roads)) for (let i = 0; i < r.length - 1; i += 1) { const [d, t] = segDist(x, z, r[i][0], r[i][1], r[i + 1][0], r[i + 1][1]); if (d < b) { b = d; p = [lerp(r[i][0], r[i + 1][0], t), lerp(r[i][1], r[i + 1][1], t), lerp(r[i][2], r[i + 1][2], t)]; } } return { d: b, p }; }
  /** 광선과 땅의 만남. 돌려주는 값은 거리, 없으면 Infinity */
  ray(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number) {
    let t = 0, py = oy - this.at(ox, oz); if (py < 0) return 0;
    while (t < max) { const st = clamp(py * 0.55, 0.35, 12), q = Math.min(max, t + st), y = oy + dy * q - this.at(ox + dx * q, oz + dz * q); if (y < 0) { let a = t, b = q; for (let k = 0; k < 7; k++) { const m = (a + b) / 2; if (oy + dy * m - this.at(ox + dx * m, oz + dz * m) < 0) b = m; else a = m; } return b; } t = q; py = y; if (q >= max) break; }
    return Infinity;
  }
}
