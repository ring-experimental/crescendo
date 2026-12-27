import * as THREE from 'three';
import { rng } from '../core/math.ts';
import { Geo, type Kits, type Tint, WHITE } from '../gfx/geo.ts';
import { KIT } from '../gfx/layers.ts';
import { charMaterial, depthMaterial, kitMaterial, leafMaterial, U } from '../gfx/paint.ts';
import type { Stage } from '../gfx/stage.ts';
import type { Ground } from './ground.ts';
import { F, Solids, TOP } from './solids.ts';

type Maker = (g0: Geo, g1: Geo) => void;
type Chunk = { far: Geo; shade: Geo; items: Maker[]; x0: number; x1: number; z0: number; z1: number; farM?: THREE.Mesh; near?: THREE.Mesh[]; job?: { i: number; g0: Geo; g1: Geo } | null };
export type R = ReturnType<typeof rng>;
const TILE = 72;
/** 건물과 구조물을 모으는 곳. 가까운 집은 키트 부품으로, 먼 집은 단순한 모양으로 */
export class Build {
  g: Ground; k: Kits; sol: Solids; group = new THREE.Group(); mat = kitMaterial(); vine = leafMaterial({}); private chunks = new Map<string, Chunk>(); private st = new Map<string, [Geo, Geo]>(); lamps: THREE.Vector3[] = []; private stage: Stage; private dS = depthMaterial('solid'); private dL: THREE.Material; private decals: Record<string, { geo: Geo; cloth: boolean }> = {}; near = 72; /** 건초더미: 어느 높이에서 떨어져도 안전 */ hay: THREE.Vector3[] = []; towers: Record<string, { x: number; y: number; z: number }> = {};
  constructor(g: Ground, k: Kits, stage: Stage) { this.g = g; this.k = k; this.stage = stage; this.sol = new Solids(g); this.dL = depthMaterial('leaf', this.vine); }
  chunk(id: string, x: number, z: number, r: number) { let c = this.chunks.get(id); if (!c) this.chunks.set(id, (c = { far: new Geo(), shade: new Geo(), items: [], x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 })); c.x0 = Math.min(c.x0, x - r); c.x1 = Math.max(c.x1, x + r); c.z0 = Math.min(c.z0, z - r); c.z1 = Math.max(c.z1, z + r); return c; }
  /** 늘 보이는 구조물이 들어가는 기하 (구역별) */
  s(x: number, z: number, leaf = 0) { const k = Math.floor(x / TILE) + '_' + Math.floor(z / TILE); let v = this.st.get(k); if (!v) this.st.set(k, (v = [new Geo(), new Geo()])); return v[leaf]; }
  /** 그림이 그려진 판: 장미창, 시계, 모자이크, 깃발, 포스터 */
  decal(tex: string, a: number[], b: number[], c: number[], d: number[], u0 = 0, v0 = 1, u1 = 1, v1 = 0, cloth = false) { const k = tex + (cloth ? '~' : ''); (this.decals[k] ??= { geo: new Geo(), cloth }).geo.quad(a, b, c, d, 0, WHITE, u0, v0, u1, v1); }
  /** 결이 있는 상자 + 충돌 */
  block(x: number, y0: number, z: number, w: number, h: number, d: number, yaw: number, l: number, t: Tint = WHITE, s = 2, f = F.climb, faces = 31) { this.s(x, z).box(x, y0, z, w, h, d, yaw, l, t, s, faces); if (f >= 0) this.sol.box(x, z, w, d, y0, y0 + h, yaw, f); }
  free() { return new Geo(); }
  /** 난간이 있는 계단. (x,z)는 아래쪽 끝의 가운데, yaw 방향으로 오른다 */
  stairs(x: number, z: number, y0: number, y1: number, w: number, run: number, yaw: number, l = KIT.ashlar, t: Tint = [214, 206, 192], rail = true) {
    const n = Math.max(2, Math.round((y1 - y0) / 0.26)), dx = Math.sin(yaw), dz = Math.cos(yaw), g = this.s(x, z), rh = (y1 - y0) / n, rn = run / n; for (let i = 0; i < n; i++) { const q = (i + 0.5) * rn; g.box(x + dx * q, y0 - 0.6, z + dz * q, w, 0.6 + rh * (i + 1), rn + 0.01, yaw, l, t, 2, 1 | 2 | 4 | 8 | 16); }
    this.sol.box(x + dx * run / 2, z + dz * run / 2, w, run, y0 - 1.5, y0, yaw, 0, TOP.ramp, y1, 'steps');
    if (rail) for (const s of [-1, 1]) { const ox = Math.cos(yaw) * s * (w / 2 + 0.2), oz = -Math.sin(yaw) * s * (w / 2 + 0.2), a = [x + ox, y0, z + oz], b = [x + ox + dx * run, y1, z + oz + dz * run], hx = Math.cos(yaw) * 0.2, hz = -Math.sin(yaw) * 0.2, H = 0.85, P = (p: number[], sgn: number, h: number) => [p[0] + hx * sgn, p[1] + h, p[2] + hz * sgn];
      g.quad(P(a, 1, -1), P(b, 1, -1), P(b, 1, H), P(a, 1, H), l, t, 0, 0, run / 2, 1); g.quad(P(b, -1, -1), P(a, -1, -1), P(a, -1, H), P(b, -1, H), l, t, 0, 0, run / 2, 1); g.quad(P(a, -1, H), P(a, 1, H), P(b, 1, H), P(b, -1, H), l, t, 0, 0, 0.3, run / 2); g.quad(P(a, -1, -1), P(a, 1, -1), P(a, 1, H), P(a, -1, H), l, t); g.quad(P(b, 1, -1), P(b, -1, -1), P(b, -1, H), P(b, 1, H), l, t);
      this.sol.box(x + ox + dx * run / 2, z + oz + dz * run / 2, 0.4, run, y0 - 1.5, y0 + H, yaw, F.thin, TOP.ramp, y1 + H); }
  }
  /** 가로등 */
  lamp(x: number, y: number, z: number, h = 3.4) { const g = this.s(x, z), t: Tint = [92, 88, 96]; g.cyl(x, y, z, 0.17, 0.12, 0.3, 8, KIT.metal, t, 1); g.cyl(x, y + 0.3, z, 0.055, 0.045, h - 0.3, 6, KIT.metal, t, 1); g.cyl(x, y + h, z, 0.1, 0.17, 0.36, 6, KIT.glass, WHITE, 1, 0, false); g.cyl(x, y + h + 0.36, z, 0.24, 0.02, 0.24, 6, KIT.metal, t, 1, 0, false); this.lamps.push(new THREE.Vector3(x, y + h + 0.18, z)); this.sol.cyl(x, z, 0.12, y, y + h, 0); }
  /** 모은 것들을 화면에 올린다 */
  finish(tex: Record<string, THREE.Texture>) {
    for (const [a, b] of this.st.values()) { if (!a.empty) this.mesh(a, this.mat, this.dS); if (!b.empty) this.mesh(b, this.vine, this.dL); }
    // 집의 그림자는 단순한 모양 하나로 충분하다
    for (const c of this.chunks.values()) { if (!c.far.empty) c.farM = this.mesh(c.far, this.mat); if (!c.shade.empty) { const q = new THREE.Mesh(c.shade.build(), this.dS); q.layers.set(1); q.matrixAutoUpdate = false; this.group.add(q); } }
    for (const [k, d] of Object.entries(this.decals)) { const t = tex[k.replace('~', '')]; const m = charMaterial({ map: t, alphaTest: 0.4, mask: 1, side: THREE.DoubleSide, rough: 1 }); m.uniforms.uRim.value = 0; if (d.cloth) { m.vertexShader = m.vertexShader.replace('vP=wp.xyz;', 'wp.xyz+=ln*sin(uTime*2.1+wp.x*.7+wp.z*.7-uv.y*3.)*.16*uv.y;vP=wp.xyz;'); } if (k === 'dec_rose') m.uniforms.uGlow.value = new THREE.Color(0.25, 0.25, 0.25); const q = new THREE.Mesh(d.geo.build(), m); q.name = 'decal:' + k; this.group.add(q); }
    this.st.clear(); this.decals = {};
  }
  private mesh(g: Geo, m: THREE.Material, d?: THREE.Material) { const q = new THREE.Mesh(g.build(), m); q.matrixAutoUpdate = false; this.group.add(q); if (d) { q.layers.enable(1); this.stage.casters.push({ mesh: q, depth: d }); } return q; }
  private drop(q: THREE.Mesh) { this.group.remove(q); q.geometry.dispose(); const i = this.stage.casters.findIndex((c) => c.mesh === q); if (i >= 0) this.stage.casters.splice(i, 1); }
  /** 가까운 구역은 집을 한 프레임에 한 채씩 조립하고, 다 되면 단순한 모양과 바꾼다 */
  update(p: THREE.Vector3, all = false) {
    let budget = all ? 1e9 : 1; const L: [number, Chunk][] = [];
    for (const c of this.chunks.values()) { const d = Math.hypot(Math.max(c.x0 - p.x, 0, p.x - c.x1), Math.max(c.z0 - p.z, 0, p.z - c.z1)); if (d < this.near && !c.near) L.push([d, c]); else if (d > this.near + 24 && (c.near || c.job)) { c.near?.forEach((m) => this.drop(m)); c.near = undefined; c.job = null; if (c.farM) { c.farM.visible = true; } } }
    L.sort((a, b) => a[0] - b[0]);
    for (const [, c] of L) { if (budget <= 0) break; c.job ??= { i: 0, g0: new Geo(), g1: new Geo() }; while (c.job.i < c.items.length && budget-- > 0) c.items[c.job.i++](c.job.g0, c.job.g1); if (c.job.i >= c.items.length) { c.near = []; if (!c.job.g0.empty) c.near.push(this.mesh(c.job.g0, this.mat)); if (!c.job.g1.empty) c.near.push(this.mesh(c.job.g1, this.vine)); c.job = null; if (c.farM) c.farM.visible = false; } }
  }
  prewarm(p: THREE.Vector3) { this.update(p, true); }
}
void U;
/** 국소 좌표의 부품을 세계로 옮기는 도우미 */
export class Frame {
  m = new THREE.Matrix4(); private a = new THREE.Matrix4(); private o = new THREE.Matrix4(); x: number; y: number; z: number; yaw: number; private c: number; private s: number;
  constructor(x: number, y: number, z: number, yaw: number) { this.x = x; this.y = y; this.z = z; this.yaw = yaw; this.c = Math.cos(yaw); this.s = Math.sin(yaw); this.m.makeRotationY(yaw).setPosition(x, y, z); }
  at(lx: number, ly: number, lz: number, ry = 0, sx = 1, sy = 1, sz = 1) { this.a.makeRotationY(ry); if (sx !== 1 || sy !== 1 || sz !== 1) this.a.scale(_s.set(sx, sy, sz)); this.a.setPosition(lx, ly, lz); return this.o.multiplyMatrices(this.m, this.a).clone(); }
  p(lx: number, ly: number, lz: number) { return [this.x + lx * this.c + lz * this.s, this.y + ly, this.z - lx * this.s + lz * this.c]; }
  box(g: Geo, lx: number, ly: number, lz: number, w: number, h: number, d: number, l: number, t: Tint = WHITE, s = 2, ry = 0, faces = 31) { const p = this.p(lx, ly, lz); g.box(p[0], p[1], p[2], w, h, d, this.yaw + ry, l, t, s, faces); }
}
const _s = new THREE.Vector3();
