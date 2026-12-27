import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { charMaterial, depthMaterial } from './paint.ts';
import type { Stage } from './stage.ts';

export type C3 = [number, number, number];
/** 작은 조각 하나: 모양, 색, 자리, 돌림 */
export type Part = [THREE.BufferGeometry, C3, number?, number?, number?, number?, number?, number?];
export const WOOD: C3 = [0.3, 0.17, 0.08], PALEW: C3 = [0.62, 0.46, 0.28], BRASS: C3 = [0.8, 0.5, 0.13], LINEN: C3 = [0.86, 0.82, 0.72], IRONC: C3 = [0.1, 0.1, 0.12], REDC: C3 = [0.6, 0.07, 0.06], GREEN: C3 = [0.2, 0.36, 0.1], STONEC: C3 = [0.42, 0.4, 0.37], AMBER: C3 = [0.7, 0.32, 0.05];
export const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d), rod = (r: number, h: number, r2 = r, n = 10) => new THREE.CylinderGeometry(r2, r, h, n), ball = (r: number) => new THREE.SphereGeometry(r, 12, 9), tube = (R: number, r: number, a = 6.2832) => new THREE.TorusGeometry(R, r, 8, 20, a);
/** 모난 돌. q로 생김새를 바꾼다 */
export const rock = (r: number, q = 0, flat = 0.72) => { const g = new THREE.IcosahedronGeometry(r, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, k = 0.92 + 0.13 * Math.sin(x * 3.1 + q * 1.7 + y * 2) + 0.1 * Math.sin(z * 4.3 - q * 2.3) - 0.12 * Math.max(0, Math.sin(x * 2.2 + z * 1.9 + q)); p.setXYZ(i, x * k * r * (1 + 0.18 * Math.sin(q * 5)), y * k * r * flat, z * k * r); } g.computeVertexNormals(); return g; };
/** 구부러진 천이나 종이 한 장. k는 물결의 깊이 */
export const sheet = (w: number, h: number, k = 0.05) => { const g = new THREE.PlaneGeometry(w, h, 8, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / w) * 7 + 0.6) * k * (0.6 - p.getY(i) / h) + Math.cos((p.getY(i) / h) * 4) * k * 0.4); g.computeVertexNormals(); return g; };
let depth: THREE.Material | null = null;
/** 여러 조각을 한 덩이로 붙인다. mask 1이면 침묵한 땅에서 밑그림이 되고, 0이면 늘 제 색이다 */
export function prop(st: Stage, parts: Part[], o: { mask?: number; glow?: C3; rough?: number } = {}) {
  const L = parts.map(([g0, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0]) => { const g = g0.index ? g0.toNonIndexed() : g0.clone(); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1))); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; });
  const m = new THREE.Mesh(mergeGeometries(L), charMaterial({ rough: o.rough ?? 0.6, mask: o.mask ?? 1, vcol: true, side: THREE.DoubleSide, glow: o.glow ? new THREE.Color(...o.glow) : null })); depth ??= depthMaterial('solid'); m.layers.enable(1); st.casters.push({ mesh: m, depth, far: false }); return m;
}
/** 물가에 닿는 작은 배. 앞(+z)과 뒤가 뾰족하다 */
export function hull(L = 5.4, W = 0.86, H = 0.62): THREE.BufferGeometry {
  const N = 14, p: number[] = [], ix: number[] = []; for (let i = 0; i <= N; i++) { const s = (i / N) * 2 - 1, w = W * (1 - Math.abs(s) ** 2.6) + 0.03, y = 0.26 * s * s, z = (s * L) / 2; for (const [k, h] of [[-1, H], [-0.94, 0.2], [-0.5, 0], [0.5, 0], [0.94, 0.2], [1, H]]) p.push(w * k, h + y * (h > 0.3 ? 1 : 0.5), z); if (i < N) for (let j = 0; j < 5; j++) { const o = i * 6 + j; ix.push(o, o + 6, o + 1, o + 1, o + 6, o + 7); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((p.length / 3) * 2).fill(0), 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
