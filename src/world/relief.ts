import type * as THREE from 'three';

type Shown = { group: THREE.Group; mat: THREE.Material };
type P = { x: number; y: number; z: number };
const R = 2.3, DOWN = 1.6, UP = 4.2, SLACK = 1;
/**
 * 벽의 실제 겉모습. 충돌용 덩어리(Solids)에는 없는 장식띠, 창틀, 덧문, 발코니를 화면에 그려진 삼각형에서 바로 읽는다.
 * 몸이 있는 둘레만 떠 두고, 한 걸음쯤 벗어나면 다시 뜬다. 보이는 자세에만 쓰고 움직임에는 끼어들지 않는다
 */
export class Relief {
  private b: Shown; private t = new Float32Array(9 * 2048); n = 0; private at = { x: 1e9, y: 0, z: 0 }; private kids = -1;
  constructor(b: Shown) { this.b = b; }
  near(p: P) {
    const c = this.at, k = this.b.group.children.length; if (k === this.kids && Math.abs(p.x - c.x) < SLACK && Math.abs(p.z - c.z) < SLACK && Math.abs(p.y - c.y) < SLACK) return; c.x = p.x; c.y = p.y; c.z = p.z; this.kids = k; this.n = 0;
    const x0 = p.x - R, x1 = p.x + R, y0 = p.y - DOWN, y1 = p.y + UP, z0 = p.z - R, z1 = p.z + R;
    for (const o of this.b.group.children as THREE.Mesh[]) {
      if (!o.visible || o.material !== this.b.mat) continue; const g = o.geometry, B = g.boundingBox; if (!B || !g.index || B.min.x > x1 || B.max.x < x0 || B.min.y > y1 || B.max.y < y0 || B.min.z > z1 || B.max.z < z0) continue; const v = g.attributes.position.array as Float32Array, I = g.index.array;
      for (let i = 0; i < I.length; i += 3) {
        const a = I[i] * 3, b = I[i + 1] * 3, d = I[i + 2] * 3, ay = v[a + 1], by = v[b + 1], dy = v[d + 1]; if ((ay < y0 && by < y0 && dy < y0) || (ay > y1 && by > y1 && dy > y1)) continue;
        const ax = v[a], bx = v[b], dx = v[d]; if ((ax < x0 && bx < x0 && dx < x0) || (ax > x1 && bx > x1 && dx > x1)) continue; const az = v[a + 2], bz = v[b + 2], dz = v[d + 2]; if ((az < z0 && bz < z0 && dz < z0) || (az > z1 && bz > z1 && dz > z1)) continue;
        let k = this.n * 9; if (k + 9 > this.t.length) { const q = new Float32Array(this.t.length * 2); q.set(this.t); this.t = q; } const t = this.t; t[k++] = ax; t[k++] = ay; t[k++] = az; t[k++] = bx; t[k++] = by; t[k++] = bz; t[k++] = dx; t[k++] = dy; t[k] = dz; this.n++;
      }
    }
  }
  /** 광선이 처음 닿는 앞면까지의 거리. d는 단위 벡터 */
  ray(o: P, d: P, max: number) {
    const t = this.t; let m = max, hit = false; for (let k = 0, e = this.n * 9; k < e; k += 9) {
      const ax = t[k], ay = t[k + 1], az = t[k + 2], ex = t[k + 3] - ax, ey = t[k + 4] - ay, ez = t[k + 5] - az, fx = t[k + 6] - ax, fy = t[k + 7] - ay, fz = t[k + 8] - az, qx = d.y * fz - d.z * fy, qy = d.z * fx - d.x * fz, qz = d.x * fy - d.y * fx, det = ex * qx + ey * qy + ez * qz; if (det < 1e-7) continue;
      const sx = o.x - ax, sy = o.y - ay, sz = o.z - az, u = sx * qx + sy * qy + sz * qz; if (u < 0 || u > det) continue; const rx = sy * ez - sz * ey, ry = sz * ex - sx * ez, rz = sx * ey - sy * ex, w = d.x * rx + d.y * ry + d.z * rz; if (w < 0 || u + w > det) continue; const T = (fx * rx + fy * ry + fz * rz) / det; if (T >= 0 && T < m) { m = T; hit = true; }
    } return hit ? m : Infinity;
  }
  private a = new Float32Array(64); private c = new Float32Array(64);
  /**
   * 몸이 지날 자리(왼쪽 x0..x1, 위 y0..y1)에서 가장 많이 튀어나온 곳. o에서 Z(벽 쪽)로 잰 거리로, 클수록 벽에 붙어 있다.
   * lim보다 더 나온 것은 돌아갈 수 없는 처마나 지붕이니 뺀다
   */
  front(o: P, X: P, Y: P, Z: P, x0: number, x1: number, y0: number, y1: number, far: number, lim: number) {
    const t = this.t; let best = far; for (let k = 0, e = this.n * 9; k < e; k += 9) {
      let n = 3, a = this.a, b = this.c, lo = 1e9; let l = 1e9, r = -1e9, u = 1e9, v = -1e9; for (let i = 0; i < 3; i++) { const x = t[k + i * 3] - o.x, y = t[k + i * 3 + 1] - o.y, z = t[k + i * 3 + 2] - o.z, p = x * X.x + y * X.y + z * X.z, q = x * Y.x + y * Y.y + z * Y.z, w = x * Z.x + y * Z.y + z * Z.z; a[i * 3] = p; a[i * 3 + 1] = q; a[i * 3 + 2] = w; if (p < l) l = p; if (p > r) r = p; if (q < u) u = q; if (q > v) v = q; if (w < lo) lo = w; }
      if (r < x0 || l > x1 || v < y0 || u > y1 || lo >= best) continue;
      // 네모난 틀로 잘라 낸 조각에서 가장 앞선 점
      for (const [c, s, h] of [[0, 1, x0], [0, -1, -x1], [1, 1, y0], [1, -1, -y1]] as const) { let m = 0; for (let i = 0; i < n; i++) { const A = i * 3, B = ((i + 1) % n) * 3, da = a[A + c] * s - h, db = a[B + c] * s - h; if (da >= 0) { b[m++] = a[A]; b[m++] = a[A + 1]; b[m++] = a[A + 2]; } if (da >= 0 !== db >= 0) { const f = da / (da - db); for (let j = 0; j < 3; j++) b[m++] = a[A + j] + (a[B + j] - a[A + j]) * f; } } n = m / 3; [a, b] = [b, a]; if (!n) break; }
      let w = 1e9; for (let i = 0; i < n; i++) w = Math.min(w, a[i * 3 + 2]); if (n && w >= lim && w < best) best = w;
    } return best;
  }
}
