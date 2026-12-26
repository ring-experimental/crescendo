import * as THREE from 'three';
import { loadPack } from '../core/pack.ts';

/** 자라는 배열 */
class Grow<T extends Float32Array | Int8Array | Uint8Array | Uint32Array> {
  a: T; n = 0; private C: new (n: number) => T;
  constructor(C: new (n: number) => T, cap = 1024) { this.C = C; this.a = new C(cap); }
  need(k: number) { if (this.n + k > this.a.length) { const b = new this.C(Math.max(this.a.length * 2, this.n + k)); b.set(this.a as never); this.a = b; } }
  done() { return this.a.slice(0, this.n) as T; }
}
export type Tint = [number, number, number];
export const WHITE: Tint = [255, 255, 255];
type Part = { set: number; v0: number; vc: number; i0: number; ic: number };
export type Piece = { parts: Part[]; min: number[]; max: number[] };

/** CC0 키트의 부품들 */
export class Kits {
  pos!: Int16Array; nor!: Int8Array; uv!: Float32Array; lay!: Uint8Array; col!: Uint8Array; idx!: Uint32Array;
  pieces = new Map<string, Piece>();
  static async load() {
    const p = await loadPack('models/kits.bin'), k = new Kits(), { nv, ni, pieces } = p.head;
    k.pos = p.i16(nv * 3); k.nor = p.i8(nv * 3); k.uv = p.f32(nv * 2); k.lay = p.u8(nv); k.col = p.u8(nv * 3); k.idx = p.u32(ni);
    for (const [n, q] of Object.entries(pieces as Record<string, { p: number[][]; a: number[]; b: number[] }>)) k.pieces.set(n, { parts: q.p.map(([set, v0, vc, i0, ic]) => ({ set, v0, vc, i0, ic })), min: q.a, max: q.b });
    return k;
  }
  get(n: string) { const p = this.pieces.get(n); if (!p) throw new Error('없는 부품: ' + n); return p; }
  /** 부품 하나를 따로 쓰는 기하로 (질감 묶음별로) */
  geometry(name: string, set: number, scale = 1) { const g = new Geo(); g.kit(this, name, new THREE.Matrix4().makeScale(scale, scale, scale), WHITE, set); return g.build(); }
}

const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _m3 = new THREE.Matrix3();
/** 정적인 물체를 한 덩어리로 모은다. 정점: 위치, 법선, uv, (층, 색) */
export class Geo {
  pos = new Grow(Float32Array, 4096); nor = new Grow(Int8Array, 4096); uv = new Grow(Float32Array, 4096); lay = new Grow(Uint8Array, 4096); idx = new Grow(Uint32Array, 4096);
  get verts() { return this.pos.n / 3; }
  get empty() { return this.idx.n === 0; }
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, w: number, l: number, t: Tint) {
    const p = this.pos, n = this.nor, q = this.uv, a = this.lay; p.need(3); n.need(4); q.need(2); a.need(4);
    p.a[p.n++] = x; p.a[p.n++] = y; p.a[p.n++] = z; n.a[n.n++] = nx * 127; n.a[n.n++] = ny * 127; n.a[n.n++] = nz * 127; n.a[n.n++] = 0; q.a[q.n++] = u; q.a[q.n++] = w; a.a[a.n++] = l; a.a[a.n++] = t[0]; a.a[a.n++] = t[1]; a.a[a.n++] = t[2];
    return this.pos.n / 3 - 1;
  }
  tri(a: number, b: number, c: number) { const i = this.idx; i.need(3); i.a[i.n++] = a; i.a[i.n++] = b; i.a[i.n++] = c; }
  kit(k: Kits, name: string, m: THREE.Matrix4, t: Tint = WHITE, set = 0) {
    const pc = k.get(name); _m3.getNormalMatrix(m); const flip = m.determinant() < 0;
    for (const q of pc.parts) {
      if (q.set !== set) continue; const base = this.verts; this.pos.need(q.vc * 3); this.nor.need(q.vc * 4); this.uv.need(q.vc * 2); this.lay.need(q.vc * 4); this.idx.need(q.ic);
      for (let i = q.v0; i < q.v0 + q.vc; i++) {
        _v.set(k.pos[i * 3] / 1000, k.pos[i * 3 + 1] / 1000, k.pos[i * 3 + 2] / 1000).applyMatrix4(m); _n.set(k.nor[i * 3], k.nor[i * 3 + 1], k.nor[i * 3 + 2]).applyMatrix3(_m3).normalize();
        this.v(_v.x, _v.y, _v.z, _n.x, _n.y, _n.z, k.uv[i * 2], k.uv[i * 2 + 1], k.lay[i], t[0] === 255 && t[1] === 255 && t[2] === 255 ? [k.col[i * 3], k.col[i * 3 + 1], k.col[i * 3 + 2]] : t);
      }
      for (let i = q.i0; i < q.i0 + q.ic; i += 3) flip ? this.tri(base + k.idx[i], base + k.idx[i + 2], base + k.idx[i + 1]) : this.tri(base + k.idx[i], base + k.idx[i + 1], base + k.idx[i + 2]);
    }
  }
  /** 네 점을 반시계 방향으로. uv는 u0,v0..u1,v1 */
  quad(a: number[], b: number[], c: number[], d: number[], l: number, t: Tint, u0 = 0, v0 = 0, u1 = 1, v1 = 1) {
    const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], fx = d[0] - a[0], fy = d[1] - a[1], fz = d[2] - a[2]; let nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx; const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
    const i = this.v(a[0], a[1], a[2], nx, ny, nz, u0, v0, l, t); this.v(b[0], b[1], b[2], nx, ny, nz, u1, v0, l, t); this.v(c[0], c[1], c[2], nx, ny, nz, u1, v1, l, t); this.v(d[0], d[1], d[2], nx, ny, nz, u0, v1, l, t);
    this.tri(i, i + 1, i + 2); this.tri(i, i + 2, i + 3);
  }
  /** 임의의 볼록 다각형 (반시계) */
  poly(p: number[][], l: number, t: Tint, uv: (q: number[]) => [number, number]) {
    let nx = 0, ny = 0, nz = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); } const n = Math.hypot(nx, ny, nz) || 1; const s = this.verts;
    for (const q of p) { const [u, w] = uv(q); this.v(q[0], q[1], q[2], nx / n, ny / n, nz / n, u, w, l, t); } for (let i = 1; i < p.length - 1; i++) this.tri(s, s + i, s + i + 1);
  }
  /** 돌린 상자. 밑면 중심 (x,y,z), 크기 (w,h,d), 각도 yaw. uv는 1칸 = s미터 */
  box(x: number, y: number, z: number, w: number, h: number, d: number, yaw: number, l: number, t: Tint = WHITE, s = 2, faces = 63) {
    const c = Math.cos(yaw), q = Math.sin(yaw), P = (a: number, b: number, e: number) => [x + a * c + e * q, y + b, z - a * q + e * c], W = w / 2, D = d / 2, us = 1 / s, o = ((x * 0.37 + z * 0.61) % 1) * 3;
    if (faces & 1) this.quad(P(-W, 0, D), P(W, 0, D), P(W, h, D), P(-W, h, D), l, t, o, y * us, o + w * us, (y + h) * us);
    if (faces & 2) this.quad(P(W, 0, -D), P(-W, 0, -D), P(-W, h, -D), P(W, h, -D), l, t, o, y * us, o + w * us, (y + h) * us);
    if (faces & 4) this.quad(P(W, 0, D), P(W, 0, -D), P(W, h, -D), P(W, h, D), l, t, o, y * us, o + d * us, (y + h) * us);
    if (faces & 8) this.quad(P(-W, 0, -D), P(-W, 0, D), P(-W, h, D), P(-W, h, -D), l, t, o, y * us, o + d * us, (y + h) * us);
    if (faces & 16) this.quad(P(-W, h, D), P(W, h, D), P(W, h, -D), P(-W, h, -D), l, t, 0, 0, w * us, d * us);
    if (faces & 32) this.quad(P(-W, 0, -D), P(W, 0, -D), P(W, 0, D), P(-W, 0, D), l, t, 0, 0, w * us, d * us);
  }
  /** 위아래 반지름이 다른 기둥/원뿔. seg 각기둥 */
  cyl(x: number, y: number, z: number, r0: number, r1: number, h: number, seg: number, l: number, t: Tint = WHITE, s = 2, cap = 1, smooth = true, rot = 0) {
    const us = 1 / s, sl = (r0 - r1) / Math.max(1e-3, h), nl = 1 / Math.hypot(1, sl), U = Math.max(1, Math.round((2 * Math.PI * Math.max(r0, r1)) * us));
    for (let i = 0; i < seg; i++) {
      const a = rot + (i / seg) * Math.PI * 2, b = rot + ((i + 1) / seg) * Math.PI * 2, m = (a + b) / 2, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), u0 = (-i / seg) * U, u1 = (-(i + 1) / seg) * U;
      const n = (k: number) => (smooth ? [Math.cos(k) * nl, sl * nl, Math.sin(k) * nl] : [Math.cos(m) * nl, sl * nl, Math.sin(m) * nl]), na = n(a), nb = n(b);
      const p = this.v(x + ca * r0, y, z + sa * r0, na[0], na[1], na[2], u0, y * us, l, t), q = this.v(x + cb * r0, y, z + sb * r0, nb[0], nb[1], nb[2], u1, y * us, l, t), e = this.v(x + cb * r1, y + h, z + sb * r1, nb[0], nb[1], nb[2], u1, (y + h) * us, l, t), f = this.v(x + ca * r1, y + h, z + sa * r1, na[0], na[1], na[2], u0, (y + h) * us, l, t);
      this.tri(p, f, e); this.tri(p, e, q);
      if (cap && r1 > 0.01) { const o = this.v(x, y + h, z, 0, 1, 0, 0, 0, l, t), g = this.v(x + ca * r1, y + h, z + sa * r1, 0, 1, 0, ca * r1 * us, sa * r1 * us, l, t), k = this.v(x + cb * r1, y + h, z + sb * r1, 0, 1, 0, cb * r1 * us, sb * r1 * us, l, t); this.tri(o, k, g); }
    }
  }
  build() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos.done(), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.nor.done(), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(this.uv.done(), 2)); g.setAttribute('lay', new THREE.BufferAttribute(this.lay.done(), 4));
    g.setIndex(new THREE.BufferAttribute(this.verts < 65536 ? new Uint16Array(this.idx.done()) : this.idx.done(), 1)); g.computeBoundingBox(); g.computeBoundingSphere(); return g;
  }
}
