import type { Ground } from './ground.ts';
import { WORLD } from './layout.ts';

export const TOP = { flat: 0, gable: 1, ramp: 2, pyr: 3 } as const;
/** 부딪히는 덩어리: y축으로 돌린 상자(윗면은 평평하거나 박공·비탈·뿔) 또는 원기둥 */
export type Solid = { kind: 0 | 1; x: number; z: number; y0: number; y1: number; y2: number; w: number; d: number; c: number; s: number; top: number; /** 1 오를 수 있음, 2 난간처럼 얇음, 4 카메라가 통과, 8 물렁함(건초), 16 통과(그늘막) */ f: number; id: number; tag?: string };
export const F = { climb: 1, thin: 2, ghost: 4, soft: 8, pass: 16, /** 밑에서는 지나가고 위에서만 디딘다 (박공 처마) */ over: 32 };
export type Hit = { t: number; nx: number; ny: number; nz: number; s: Solid | null };
const N = { x: 0, y: 1, z: 0 };
const CELL = 8, NC = Math.ceil(WORLD.size / CELL), H = WORLD.half;

export class Solids {
  list: Solid[] = []; private grid: number[][] = Array.from({ length: NC * NC }, () => []); private mark = new Int32Array(0); private stamp = 0; ground: Ground;
  constructor(g: Ground) { this.ground = g; }
  private add(s: Solid, rx: number, rz: number) { s.id = this.list.length; this.list.push(s); const a = this.ci(s.x - rx), b = this.ci(s.x + rx), c = this.ci(s.z - rz), d = this.ci(s.z + rz); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) this.grid[j * NC + i].push(s.id); return s; }
  private ci(v: number) { return Math.max(0, Math.min(NC - 1, Math.floor((v + H) / CELL))); }
  /** 폭 w, 깊이 d(전체 길이). y0 바닥, y1 처마(윗면), y2 용마루나 비탈의 끝 */
  box(x: number, z: number, w: number, d: number, y0: number, y1: number, yaw = 0, f = 1, top = 0, y2 = y1, tag?: string) { const c = Math.cos(yaw), s = Math.sin(yaw), W = w / 2, D = d / 2; return this.add({ kind: 0, x, z, y0, y1, y2, w: W, d: D, c, s, top, f, id: 0, tag }, Math.abs(c) * W + Math.abs(s) * D, Math.abs(s) * W + Math.abs(c) * D); }
  cyl(x: number, z: number, r: number, y0: number, y1: number, f = 0, tag?: string) { return this.add({ kind: 1, x, z, y0, y1, y2: y1, w: r, d: r, c: 1, s: 0, top: 0, f, id: 0, tag }, r, r); }
  /** 고깔: 반지름 r, 밑면 y1, 꼭짓점 y2 */
  cone(x: number, z: number, r: number, y1: number, y2: number, f = 1) { return this.add({ kind: 1, x, z, y0: y1 - 0.1, y1, y2, w: r, d: r, c: 1, s: 0, top: 4, f, id: 0 }, r, r); }
  remove(s: Solid) { const a = this.list[s.id]; if (a !== s) return; for (const g of this.grid) { const i = g.indexOf(s.id); if (i >= 0) g.splice(i, 1); } }
  /** 둘레의 덩어리들 (한 번씩만) */
  near(x: number, z: number, r: number, f: (s: Solid) => void) {
    if (this.mark.length < this.list.length) this.mark = new Int32Array(this.list.length + 512); const k = ++this.stamp, a = this.ci(x - r), b = this.ci(x + r), c = this.ci(z - r), d = this.ci(z + r);
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) for (const n of this.grid[j * NC + i]) if (this.mark[n] !== k) { this.mark[n] = k; f(this.list[n]); }
  }
  /** 그 자리의 윗면 높이. 밖이면 -Infinity */
  static topAt(s: Solid, x: number, z: number, pad = 0) {
    const dx = x - s.x, dz = z - s.z; if (s.kind) { const l = dx * dx + dz * dz; return l > (s.w + pad) ** 2 ? -Infinity : s.top ? s.y1 + (s.y2 - s.y1) * (1 - Math.min(1, Math.sqrt(l) / s.w)) : s.y1; }
    let lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c; if (Math.abs(lx) > s.w + pad || Math.abs(lz) > s.d + pad) return -Infinity; if (!s.top) return s.y1; lx = Math.max(-s.w, Math.min(s.w, lx)); lz = Math.max(-s.d, Math.min(s.d, lz));
    return s.top === 1 ? s.y1 + (s.y2 - s.y1) * (1 - Math.abs(lx) / s.w) : s.top === 2 ? s.y1 + (s.y2 - s.y1) * ((lz + s.d) / (2 * s.d)) : s.y1 + (s.y2 - s.y1) * (1 - Math.max(Math.abs(lx) / s.w, Math.abs(lz) / s.d));
  }
  /** 발밑의 가장 높은 면 (yMax 아래에서). pad만큼 발이 걸쳐도 선다 */
  floor(x: number, z: number, yMax: number, pad = 0.12): { y: number; s: Solid | null } {
    let y = this.ground.at(x, z), b: Solid | null = null; this.near(x, z, 1, (s) => { if (s.f & F.pass) return; const t = Solids.topAt(s, x, z, pad); if (t > y && t <= yMax) { y = t; b = s; } }); return { y, s: b };
  }
  /** 윗면의 기울기 방향까지 */
  normal(s: Solid | null, x: number, z: number, o: { x: number; y: number; z: number }) {
    if (!s) return this.ground.normal(x, z, o); o.x = 0; o.y = 1; o.z = 0; if (!s.top) return o; const dx = x - s.x, dz = z - s.z; if (s.kind) { const l = Math.hypot(dx, dz) || 1, k = (s.y2 - s.y1) / s.w, m = 1 / Math.hypot(k, 1); o.x = (dx / l) * k * m; o.y = m; o.z = (dz / l) * k * m; return o; } const lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c, r = s.y2 - s.y1; let nx = 0, nz = 0;
    if (s.top === 1) nx = (Math.sign(lx) * r) / s.w; else if (s.top === 2) nz = -r / (2 * s.d); else if (Math.abs(lx) / s.w > Math.abs(lz) / s.d) nx = (Math.sign(lx) * r) / s.w; else nz = (Math.sign(lz) * r) / s.d;
    const l = 1 / Math.hypot(nx, 1, nz); o.x = (nx * s.c + nz * s.s) * l; o.y = l; o.z = (-nx * s.s + nz * s.c) * l; return o;
  }
  /** 몸통(반지름 r, 발 y, 키 h)을 옆으로 밀어낸다. step보다 낮은 턱은 밟고 오른다 */
  push(p: { x: number; y: number; z: number }, r: number, h: number, step = 0.45, out?: { x: number; z: number; s: Solid | null }) {
    let hit = false; for (let it = 0; it < 3; it++) { let any = false;
      this.near(p.x, p.z, r + 0.5, (s) => {
        if (s.f & (F.pass | F.soft | F.over)) return; if (s.y0 >= p.y + h || Math.max(s.y1, s.y2) <= p.y + step) return; const dx = p.x - s.x, dz = p.z - s.z;
        // 위에서 지붕 속으로 파고든 것은 벽이 아니라 비탈로 다룬다: 벽으로 보면 지붕 끝까지 튕겨 나간다. t는 비탈이 발보다 얼마나 높은가
        let t = 0; const sunk = s.top > 0 && p.y + step > s.y1;
        if (s.kind) { const l = Math.hypot(dx, dz), m = s.w + r; if (l >= m) return; let k = m - l; if (s.top) { const H = s.y2 - s.y1; t = s.y1 + H * (1 - Math.min(l, s.w) / s.w) - p.y - step - 0.12; if (t <= 0) return; if (sunk && l < s.w) k = Math.min(k, (t * s.w) / H + 1e-3); } const ux = l > 1e-4 ? dx / l : 1, uz = l > 1e-4 ? dz / l : 0; p.x += ux * k; p.z += uz * k; any = true; if (out) { out.x += ux; out.z += uz; out.s = s; } return; }
        const lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c, qx = Math.max(-s.w, Math.min(s.w, lx)), qz = Math.max(-s.d, Math.min(s.d, lz)), ex = lx - qx, ez = lz - qz, d2 = ex * ex + ez * ez; if (d2 >= r * r) return;
        // 비탈이나 지붕 위에 서 있으면 옆면으로 치지 않는다
        if (s.top) { t = Solids.topAt(s, s.x + qx * s.c + qz * s.s, s.z - qx * s.s + qz * s.c) - p.y - step - 0.12; if (t <= 0) return; }
        let nx: number, nz: number, k: number; if (d2 > 1e-8) { const l = Math.sqrt(d2); nx = ex / l; nz = ez / l; k = r - l; } else { const a = s.w - Math.abs(lx), b = s.d - Math.abs(lz); if (a < b) { nx = Math.sign(lx) || 1; nz = 0; k = a + r; } else { nx = 0; nz = Math.sign(lz) || 1; k = b + r; } }
        let wx = nx * s.c + nz * s.s, wz = -nx * s.s + nz * s.c; if (sunk && d2 <= 1e-8) { const o = this.normal(s, p.x, p.z, N), g = Math.hypot(o.x, o.z), q = g > 1e-3 ? (t * o.y) / g + 1e-3 : k; if (q < k) { k = q; wx = o.x / g; wz = o.z / g; } }
        p.x += wx * k; p.z += wz * k; any = true; if (out) { out.x += wx; out.z += wz; out.s = s; }
      }); if (!any) break; hit = true; } return hit;
  }
  /** 머리 위의 가장 낮은 천장 */
  ceil(x: number, z: number, y: number) { let c = Infinity; this.near(x, z, 1, (s) => { if (s.f & (F.pass | F.soft | F.over) || s.y0 < y || s.y0 >= c) return; if (Solids.topAt(s, x, z, 0.05) > -Infinity) c = s.y0; }); return c; }
  private one(s: Solid, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number, h: Hit) {
    const px = ox - s.x, pz = oz - s.z;
    if (s.kind && s.top) {
      const k = s.w / (s.y2 - s.y1), k2 = k * k, q = s.y2 - oy, a = dx * dx + dz * dz - k2 * dy * dy, b = px * dx + pz * dz + k2 * q * dy, c = px * px + pz * pz - k2 * q * q; if (oy < s.y1 && dy > 1e-6) { const t = (s.y1 - oy) / dy, X = px + dx * t, Z = pz + dz * t; if (X * X + Z * Z < s.w * s.w && t < max && t < h.t) { h.t = t; h.s = s; h.nx = h.nz = 0; h.ny = -1; } }
      const e = b * b - a * c; if (e < 0 || Math.abs(a) < 1e-9) return; const r = Math.sqrt(e); for (const t of a > 0 ? [(-b - r) / a, (-b + r) / a] : [(-b + r) / a, (-b - r) / a]) { const y = oy + dy * t; if (t < 0 || t >= max || t >= h.t || y < s.y1 || y > s.y2) continue; const X = px + dx * t, Z = pz + dz * t, l = Math.hypot(X, Z) || 1, m = 1 / Math.hypot(1, k); if ((X * dx + Z * dz) / l + k * dy > 0) return; h.t = t; h.s = s; h.nx = (X / l) * m; h.ny = k * m; h.nz = (Z / l) * m; return; } return;
    }
    if (s.kind) {
      const a = dx * dx + dz * dz, b = px * dx + pz * dz, c = px * px + pz * pz - s.w * s.w; let t0 = -Infinity, t1 = Infinity; if (a < 1e-9) { if (c > 0) return; } else { const q = b * b - a * c; if (q < 0) return; const r = Math.sqrt(q); t0 = (-b - r) / a; t1 = (-b + r) / a; } let ny = 0, tn = t0; if (Math.abs(dy) > 1e-9) { let u = (s.y0 - oy) / dy, v = (s.y1 - oy) / dy, n = -1; if (u > v) { [u, v] = [v, u]; n = 1; } if (u > tn) { tn = u; ny = n; } t1 = Math.min(t1, v); } else if (oy < s.y0 || oy > s.y1) return; if (tn > t1 || tn < 0 || tn >= max || tn >= h.t) return; h.t = tn; h.s = s; h.ny = ny; h.nx = ny ? 0 : (px + dx * tn) / s.w; h.nz = ny ? 0 : (pz + dz * tn) / s.w; return;
    }
    const lx = px * s.c - pz * s.s, lz = px * s.s + pz * s.c, ex = dx * s.c - dz * s.s, ez = dx * s.s + dz * s.c; let t0 = -Infinity, t1 = Infinity, nx = 0, ny = 0, nz = 0;
    const cut = (a: number, b: number, c: number, d: number) => { const n = a * ex + b * dy + c * ez, e = d - (a * lx + b * oy + c * lz); if (Math.abs(n) < 1e-9) { if (e < 0) t1 = -Infinity; return; } const t = e / n; if (n < 0) { if (t > t0) { t0 = t; nx = a; ny = b; nz = c; } } else if (t < t1) t1 = t; };
    cut(1, 0, 0, s.w); cut(-1, 0, 0, s.w); cut(0, 0, 1, s.d); cut(0, 0, -1, s.d); cut(0, -1, 0, -s.y0); const r = s.y2 - s.y1;
    if (s.top === 0) cut(0, 1, 0, s.y1); else if (s.top === 1) { const k = r / s.w; cut(k, 1, 0, s.y2); cut(-k, 1, 0, s.y2); } else if (s.top === 2) cut(0, 1, -r / (2 * s.d), (s.y1 + s.y2) / 2); else { cut(r / s.w, 1, 0, s.y2); cut(-r / s.w, 1, 0, s.y2); cut(0, 1, r / s.d, s.y2); cut(0, 1, -r / s.d, s.y2); }
    if (t0 > t1 || t0 < 0 || t0 >= max || t0 >= h.t) return; const l = 1 / Math.hypot(nx, ny, nz); h.t = t0; h.s = s; h.nx = (nx * s.c + nz * s.s) * l; h.ny = ny * l; h.nz = (-nx * s.s + nz * s.c) * l;
  }
  /** 광선. skip에 걸리는 덩어리는 지나친다. 방향은 단위 벡터 */
  ray(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number, skip = F.pass | F.over, ground = true): Hit {
    const h: Hit = { t: Infinity, nx: 0, ny: 1, nz: 0, s: null }; const k = ++this.stamp; if (this.mark.length < this.list.length) this.mark = new Int32Array(this.list.length + 512);
    // 격자를 따라가며 살핀다
    let i = Math.floor((ox + H) / CELL), j = Math.floor((oz + H) / CELL); const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1, tdx = Math.abs(CELL / (dx || 1e-9)), tdz = Math.abs(CELL / (dz || 1e-9)); let tx = ((i + (dx > 0 ? 1 : 0)) * CELL - H - ox) / (dx || 1e-9), tz = ((j + (dz > 0 ? 1 : 0)) * CELL - H - oz) / (dz || 1e-9), t = 0; if (tx < 0) tx = Infinity; if (tz < 0) tz = Infinity;
    for (let n = 0; n < 400 && t <= Math.min(max, h.t); n++) { if (i >= 0 && j >= 0 && i < NC && j < NC) for (const q of this.grid[j * NC + i]) if (this.mark[q] !== k) { this.mark[q] = k; const s = this.list[q]; if (!(s.f & skip)) this.one(s, ox, oy, oz, dx, dy, dz, max, h); } if (tx < tz) { t = tx; tx += tdx; i += si; } else { t = tz; tz += tdz; j += sj; } }
    if (ground) { const g = this.ground.ray(ox, oy, oz, dx, dy, dz, Math.min(max, h.t)); if (g < h.t) { h.t = g; h.s = null; const o = { x: 0, y: 1, z: 0 }; this.ground.normal(ox + dx * g, oz + dz * g, o); h.nx = o.x; h.ny = o.y; h.nz = o.z; } } return h;
  }
}
