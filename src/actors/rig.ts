import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { damp } from '../core/math.ts';
import { BASE } from '../core/pack.ts';
import { charMaterial, depthMaterial } from '../gfx/paint.ts';
import type { Stage } from '../gfx/stage.ts';
import { type Anims, Mixer } from './anim.ts';
import { type SpringDef, Springs } from './springs.ts';
import { Feet } from './feet.ts';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
// 모델 속 그림은 <img>로 푼다. 원래 방식(blob: 주소를 fetch)은 외부 접근을 막아 둔 페이지(CSP)에서 막혀 인물이 하얗게 된다
loader.register((parser) => { (parser as unknown as { textureLoader: THREE.TextureLoader }).textureLoader = new THREE.TextureLoader(); return { name: 'img' }; });
export type Entry = { id: string; file: string | null; weapon: string | null; height: number; extraClips: string[]; status: string };
/** public/models/char/manifest.json 에 있는 인물들 (캐릭터 세션의 결과물) */
export class Cast {
  list = new Map<string, Entry>(); /** 더 만든 동작 파일 */ extra: string | null = null; private cache = new Map<string, Promise<{ scene: THREE.Group; clips: THREE.AnimationClip[] }>>();
  static async load() { const c = new Cast(); try { const r = await fetch(BASE + 'models/char/manifest.json'); if (r.ok) for (const e of (await r.json()) as Entry[]) if (e.file) { if (e.id === 'anims_extra') c.extra = e.file; else c.list.set(e.id, e); } } catch { /* 아직 없음 */ } return c; }
  has(id: string) { return this.list.has(id); }
  gltf(file: string) { let p = this.cache.get(file); if (!p) this.cache.set(file, (p = loader.loadAsync(BASE + 'models/char/' + file).then((g) => ({ scene: g.scene, clips: g.animations })))); return p; }
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3(), _f = new THREE.Vector3(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _s = new THREE.Quaternion(), _k = new THREE.Quaternion();

/** 움직이는 인물 하나 */
export class Rig {
  root = new THREE.Group(); model: THREE.Object3D; bones: (THREE.Object3D | undefined)[] = []; by: Record<string, THREE.Object3D> = {}; mix: Mixer; springs: Springs | null = null; mats: THREE.ShaderMaterial[] = []; meshes: THREE.Mesh[] = []; k = 1; private pr = new THREE.Vector3(); private stage: Stage; morph: THREE.Mesh[] = []; height = 1.8; lod = 0; feet = new Feet(this); /** 자세를 만든 뒤, 화면에 그리기 전에 손보는 곳 */ post: ((r: Rig, dt: number) => void) | null = null; /** 색 보정 */ tint = { value: new THREE.Color(1, 1, 1) };
  constructor(model: THREE.Object3D, db: Anims, stage: Stage, defs?: SpringDef[]) {
    this.model = model; this.stage = stage; this.mix = new Mixer(db); this.root.add(model); model.traverse((o) => { this.by[o.name] ??= o; }); this.bones = db.names.map((n) => this.by[n]); const p = this.bones[db.pelvis]; if (p) { this.pr.copy(p.position); this.k = p.position.length() / Math.hypot(db.rp[db.pelvis * 3], db.rp[db.pelvis * 3 + 1], db.rp[db.pelvis * 3 + 2]); } if (defs?.length) this.springs = new Springs(model, defs);
  }
  /** GLB의 재질을 게임의 회화 재질로 바꾼다 */
  static async make(cast: Cast, id: string, db: Anims, stage: Stage, opt: { mask?: number; tint?: Record<string, THREE.Color> } = {}) {
    const e = cast.list.get(id)!, g = await cast.gltf(e.file!), { clone } = await import('three/addons/utils/SkeletonUtils.js'), model = clone(g.scene), rig = new Rig(model, db, stage, g.scene.userData.springs as SpringDef[]); rig.height = e.height; rig.dress(model, opt);
    if (e.weapon) { const w = await cast.gltf(e.weapon), grip = rig.by.x_grip_r ?? rig.by.hand_r; if (grip) { const m = w.scene.clone(true); m.name = 'weapon'; grip.add(m); rig.by.weapon = m; rig.dress(m, opt); } } return rig;
  }
  dress(o: THREE.Object3D, opt: { mask?: number; tint?: Record<string, THREE.Color> } = {}) {
    const cache = new Map<THREE.Material, THREE.ShaderMaterial>(); o.traverse((n) => {
      const m = n as THREE.Mesh; if (!m.isMesh) return; const s = m.material as THREE.MeshStandardMaterial; let q = cache.get(s); const glow = /^(ds_)?glow_/.test(s.name), dye = opt.tint?.[s.name.match(/tint_[ab]/)?.[0] ?? ''];
      if (!q) { q = charMaterial({ map: s.map ?? s.emissiveMap, color: dye ? new THREE.Color(1, 1, 1) : s.color?.clone(), rough: s.roughness, glow: glow ? (s.emissive?.clone() ?? new THREE.Color(1, 1, 1)).multiplyScalar(2.6) : null, mask: opt.mask ?? 0, vcol: !!m.geometry.attributes.color, side: s.side, alphaTest: s.alphaTest || undefined, tint: dye ? { value: dye } : this.tint, cloth: this.springs?.chains.some((c) => c.lead) }); q.name = s.name; cache.set(s, q); this.mats.push(q); }
      m.material = q; m.frustumCulled = false; if (/_lod1$/.test(m.name)) m.visible = false; else { m.layers.enable(1); this.stage.casters.push({ mesh: m, depth: SKIN_DEPTH() }); } if (m.morphTargetDictionary) this.morph.push(m); this.meshes.push(m);
    });
  }
  setLod(l: number) { if (l === this.lod) return; this.lod = l; const names = new Set(this.meshes.map((m) => m.name)); for (const m of this.meshes) { const far = /_lod1$/.test(m.name); m.visible = far ? l > 0 : !(l > 0 && names.has(m.name + '_lod1')); } }
  face(name: string, v: number) { for (const m of this.morph) { const i = m.morphTargetDictionary![name]; if (i !== undefined) m.morphTargetInfluences![i] = v; } }
  /** 표정: 말하는 입과 미소. 눈은 알아서 깜빡인다 */
  mouth = 0; smile = 0; private lid = 1.4 + Math.random() * 3; private fm = 0; private fs = 0;
  private mien(dt: number) { if ((this.lid -= dt) < -0.17) this.lid = 1.4 + Math.random() * 4.4; this.fm = damp(this.fm, this.mouth, 22, dt); this.fs = damp(this.fs, this.smile, 4, dt); this.face('blink', this.lid < 0 ? Math.sin((-this.lid / 0.17) * Math.PI) : 0); this.face('mouth_open', this.fm); this.face('smile', this.fs * (1 - this.fm * 0.6)); }
  dispose() { for (const m of this.meshes) { const i = this.stage.casters.findIndex((c) => c.mesh === m); if (i >= 0) this.stage.casters.splice(i, 1); } this.root.removeFromParent(); }
  play(n: string, o?: Parameters<Mixer['play']>[1]) { return this.mix.play(n, o); }
  /** 자세 → 뼈 */
  update(dt: number, wind = 1) {
    if (this.morph.length) this.mien(dt); this.feet.pace(dt); this.mix.update(dt); const q = this.mix.q, B = this.bones, db = this.mix.db; for (let i = 0; i < B.length; i++) { const b = B[i]; if (b) b.quaternion.set(q[i * 4], q[i * 4 + 1], q[i * 4 + 2], q[i * 4 + 3]); }
    const p = B[db.pelvis], t = this.mix.tr, o = db.pelvis * 3; if (p) p.position.set(this.pr.x + (t[3] - db.rp[o]) * this.k, this.pr.y + (t[4] - db.rp[o + 1]) * this.k, this.pr.z + (t[5] - db.rp[o + 2]) * this.k);
    this.post?.(this, dt); this.root.updateMatrixWorld(true); this.feet.update(dt); this.after?.(this, dt); this.springs?.update(dt, wind);
  }
  /** 세계 좌표가 정해진 뒤의 보정 (손발 맞추기) */
  after: ((r: Rig, dt: number) => void) | null = null;
  world(name: string, out = new THREE.Vector3()) { const b = this.by[name]; return b ? out.setFromMatrixPosition(b.matrixWorld) : out.copy(this.root.position); }
  /** 두 마디 팔다리를 목표에 닿게 한다. pole은 팔꿈치·무릎이 향할 쪽 (세계 좌표 방향). keep이면 손목·발목은 동작이 정한 방향을 지킨다 */
  ik(up: string, mid: string, end: string, target: THREE.Vector3, pole: THREE.Vector3, w = 1, keep = false) {
    const A = this.by[up], M = this.by[mid], E = this.by[end]; if (!A || !M || !E || w <= 0) return; if (keep) E.getWorldQuaternion(_k); const a = _a.setFromMatrixPosition(A.matrixWorld), m = _b.setFromMatrixPosition(M.matrixWorld), e = _c.setFromMatrixPosition(E.matrixWorld), l1 = a.distanceTo(m), l2 = m.distanceTo(e), t = _d.copy(e).lerp(target, w), d = _e.copy(t).sub(a), L = Math.min(Math.max(d.length(), Math.abs(l1 - l2) + 0.02), l1 + l2 - 0.004); d.normalize();
    const c = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), s = Math.sqrt(Math.max(0, 1 - c * c)), pv = _f.copy(pole).addScaledVector(d, -pole.dot(d)); if (pv.lengthSq() < 1e-6) return; pv.normalize(); const nm = d.clone().multiplyScalar(c * l1).addScaledVector(pv, s * l1).add(a), ne = d.clone().multiplyScalar(L).add(a);
    rotTo(A, _q.setFromUnitVectors(m.clone().sub(a).normalize(), nm.clone().sub(a).normalize())); A.updateMatrixWorld(true); const m2 = new THREE.Vector3().setFromMatrixPosition(M.matrixWorld), e2 = new THREE.Vector3().setFromMatrixPosition(E.matrixWorld); rotTo(M, _q.setFromUnitVectors(e2.sub(m2).normalize(), ne.sub(m2).normalize())); M.updateMatrixWorld(true); if (keep) { M.getWorldQuaternion(_r); E.quaternion.copy(_r.invert()).multiply(_k); E.updateMatrixWorld(true); }
  }
  /** 뼈를 세계 축으로 돌린다 */
  twist(name: string, axis: THREE.Vector3, ang: number) { const b = this.by[name]; if (b) { b.parent!.getWorldQuaternion(_r); _q.setFromAxisAngle(axis, ang); b.quaternion.premultiply(_r).premultiply(_q).premultiply(_r.invert()); } }
}
/** 세계 회전 q를 뼈에 덧붙인다 */
function rotTo(b: THREE.Object3D, q: THREE.Quaternion) { b.parent!.getWorldQuaternion(_r); _s.copy(_r).invert(); b.quaternion.premultiply(_r).premultiply(q).premultiply(_s); }
let sd: THREE.Material | null = null; export const SKIN_DEPTH = () => (sd ??= depthMaterial('skin'));
