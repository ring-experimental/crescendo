import * as THREE from 'three';
import { clamp, damp } from '../core/math.ts';
import { U } from './paint.ts';
import * as P from './post.ts';

export type Quality = 0 | 1 | 2 | 3;
export const QUALITY = [
  { name: '가벼움', scale: 0.62, msaa: 0, shadow: 1024, far: 1024, kuwa: 0, r: 0, ao: false, refl: 0.2, grass: 24, dens: 1.5, tree: 42, town: 34, ray: false },
  { name: '보통', scale: 0.8, msaa: 2, shadow: 1536, far: 1536, kuwa: 1, r: 3, ao: true, refl: 0.3, grass: 38, dens: 2, tree: 62, town: 46, ray: true },
  { name: '높음', scale: 1, msaa: 4, shadow: 2048, far: 2048, kuwa: 2, r: 4, ao: true, refl: 0.45, grass: 56, dens: 2.5, tree: 95, town: 62, ray: true },
  { name: '최고', scale: 1, msaa: 4, shadow: 3072, far: 3072, kuwa: 2, r: 5, ao: true, refl: 0.6, grass: 78, dens: 2.9, tree: 140, town: 90, ray: true },
];
type Opt = Partial<THREE.RenderTargetOptions>;
/** 렌더러, 그림자, 후처리 */
export class Stage {
  r: THREE.WebGLRenderer; q: Quality = 2; scene!: THREE.WebGLRenderTarget; w = 1; h = 1; /** 자동으로 조절되는 해상도 */ dyn = 1; auto = true; paintStrength = 1;
  private tri: THREE.Mesh; private fs = new THREE.Scene(); private oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private m: Record<string, THREE.ShaderMaterial> = {}; private rts: Record<string, THREE.WebGLRenderTarget> = {};
  /** 색이 돌아온 둥근 자리들: 0~7 전망대, 8 주인공, 9 결말, 10 산왕, 11 발키리, 12 가까운 늘임표, 13 가까운 단원 */ zones = Array.from({ length: 14 }, () => new THREE.Vector4(0, 0, 0, 0)); wave = new THREE.Vector4(0, 0, 0, 0); sil = 1; exposure = 1; sat = 1.06; fade = 0; fadeC = new THREE.Color(0, 0, 0); hurt = 0; beatF = 0; tintC = new THREE.Color(0.5, 0.36, 0.12); shake = new THREE.Vector2(); vig = 0.34; private pan = new THREE.Vector2();
  shA!: ShadowMap; shB!: ShadowMap; casters: { mesh: THREE.Mesh; depth: THREE.Material; far?: boolean }[] = []; private frame = 0; private ema = 16; private cool = 0;
  constructor(canvas: HTMLCanvasElement) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, stencil: false, alpha: false, powerPreference: 'high-performance' }); this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.toneMapping = THREE.NoToneMapping; this.r.autoClear = false; this.r.info.autoReset = false; this.r.setPixelRatio(1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.tri = new THREE.Mesh(g); this.tri.frustumCulled = false; this.fs.add(this.tri);
    const mk = (n: string, f: string, u: Record<string, unknown>) => { const un: Record<string, { value: unknown }> = {}; for (const k in u) un[k] = { value: u[k] }; this.m[n] = new THREE.ShaderMaterial({ vertexShader: P.VS, fragmentShader: f, uniforms: un, depthTest: false, depthWrite: false }); };
    const D = { tDepth: null, uNF: new THREE.Vector4(), uTan: new THREE.Vector2(), uPx: new THREE.Vector2() };
    mk('ao', P.AO, { ...D, uNF: new THREE.Vector4(), uTan: new THREE.Vector2(), uPx: new THREE.Vector2() }); mk('aob', P.AOBLUR, { ...D, tA: null, uNF: new THREE.Vector4(), uTan: new THREE.Vector2(), uPx: new THREE.Vector2() });
    mk('bright', P.BRIGHT, { tA: null, uPx: new THREE.Vector2() }); mk('down', P.DOWN, { tA: null, uPx: new THREE.Vector2() }); mk('up', P.UP, { tA: null, tB: null, uPx: new THREE.Vector2(), uK: 1 });
    mk('comp', P.COMPOSE, { ...D, uNF: new THREE.Vector4(), uTan: new THREE.Vector2(), uPx: new THREE.Vector2(), tScene: null, tAO: null, tBloom: null, uInv: new THREE.Matrix4(), uEye: new THREE.Vector3(), uSunS: new THREE.Vector3(), uPan: this.pan, uZone: this.zones, uWave: this.wave, uSil: 1, uExp: 1, uSat: 1.06, uAOk: 1, uRay: 0, uFlashC: new THREE.Color() }); Object.assign(this.m.comp.uniforms, { uStrokes: U.uStrokes, uTime: U.uTime });
    mk('tens', P.TENSOR, { tA: null, uPx: new THREE.Vector2() }); mk('tblur', P.TBLUR, { tA: null, uPx: new THREE.Vector2(), uLast: 0 }); mk('kuwa', P.KUWA, { tA: null, tT: null, uPx: new THREE.Vector2(), uR: 4 }); mk('kuwa4', P.KUWA4, { tA: null, uPx: new THREE.Vector2(), uR: 3 });
    mk('final', P.FINAL, { tA: null, uPx: new THREE.Vector2(), uPan: this.pan, uImp: 1, uVig: 0.3, uFade: 0, uFadeC: this.fadeC, uBeatF: 0, uHurt: 0, uSharp: 0.2, uTintC: this.tintC, uShake: this.shake }); Object.assign(this.m.final.uniforms, { uStrokes: U.uStrokes, uTime: U.uTime });
  }
  get preset() { return QUALITY[this.q]; }
  setQuality(q: Quality) { this.q = q; this.dyn = 1; this.shA?.dispose(); this.shB?.dispose(); this.shA = new ShadowMap(this.preset.shadow, 34); this.shB = new ShadowMap(this.preset.far, 190); U.uShA.value = this.shA.rt.depthTexture; U.uShB.value = this.shB.rt.depthTexture; U.uShP.value.set(1 / this.preset.shadow, 1 / this.preset.far, 1, this.preset.shadow / 2048 > 1 ? 1.5 : 1); this.resize(true); }
  resize(force = false) {
    const cw = innerWidth, ch = innerHeight, pr = Math.min(devicePixelRatio, 2560 / cw, 2), k = this.preset.scale * this.dyn, W = Math.max(320, Math.round(cw * pr * k)), H = Math.max(180, Math.round(ch * pr * k)); this.r.setSize(Math.round(cw * pr), Math.round(ch * pr), false); if (!force && W === this.w && H === this.h) return; this.w = W; this.h = H;
    for (const t of [this.scene, ...Object.values(this.rts)]) t?.dispose(); this.rts = {};
    const dt = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); dt.minFilter = dt.magFilter = THREE.NearestFilter; this.scene = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: this.preset.msaa, depthTexture: dt, generateMipmaps: false });
    const mk = (n: string, w: number, h: number, o: Opt = {}) => { this.rts[n] = new THREE.WebGLRenderTarget(Math.max(2, w | 0), Math.max(2, h | 0), { depthBuffer: false, generateMipmaps: false, ...o }); };
    mk('ao', W / 2, H / 2, { format: THREE.RedFormat }); mk('ao2', W / 2, H / 2, { format: THREE.RedFormat }); mk('ldr', W, H); mk('ldr2', W, H); mk('t1', W / 2, H / 2, { type: THREE.HalfFloatType }); mk('t2', W / 2, H / 2, { type: THREE.HalfFloatType });
    for (let i = 0; i < 6; i++) { mk('d' + i, W >> (i + 1), H >> (i + 1), { type: THREE.HalfFloatType }); if (i < 5) mk('u' + i, W >> (i + 1), H >> (i + 1), { type: THREE.HalfFloatType }); }
  }
  pass(n: string, to: THREE.WebGLRenderTarget | null, u: Record<string, unknown>, src?: { width: number; height: number }) { const m = this.m[n]; for (const k in u) { const t = m.uniforms[k], v = u[k]; if (t.value?.copy && v && (v as { isVector2?: boolean }).isVector2) t.value.copy(v); else t.value = v; } if (src) (m.uniforms.uPx.value as THREE.Vector2).set(1 / src.width, 1 / src.height); this.tri.material = m; this.r.setRenderTarget(to); this.r.render(this.fs, this.oc); }
  /** 그림자 두 겹. 먼 쪽은 몇 프레임에 한 번만 */
  shadows(scene: THREE.Scene, focus: THREE.Vector3, cam: THREE.PerspectiveCamera) {
    cam.getWorldDirection(_d); _d.y = 0; _d.normalize(); const swap = (far: boolean) => { for (const c of this.casters) { (c as { s?: THREE.Material | THREE.Material[] }).s = c.mesh.material; c.mesh.material = c.depth; if (far && c.far === false) c.mesh.layers.disable(1); } }, back = () => { for (const c of this.casters) { c.mesh.material = (c as unknown as { s: THREE.Material }).s; c.mesh.layers.enable(1); } };
    swap(false); this.shA.render(this.r, scene, _p.copy(focus).addScaledVector(_d, 17), U.uShMA.value); back(); if (this.frame % 4 === 0 || this.frame < 3) { swap(true); this.shB.render(this.r, scene, _p.copy(focus).addScaledVector(_d, 90), U.uShMB.value); back(); }
  }
  render(scene: THREE.Scene, cam: THREE.PerspectiveCamera, dt: number, focus: THREE.Vector3, before?: () => void) {
    const r = this.r, q = this.preset, R = this.rts; r.info.reset(); this.frame++; this.shadows(scene, focus, cam); before?.();
    r.setRenderTarget(this.scene); r.setClearColor(0x000000, 1); r.clear(true, true, false); r.render(scene, cam);
    const nf = new THREE.Vector4(cam.near, cam.far, 0, 0), ty = Math.tan((cam.fov * Math.PI) / 360) / cam.zoom, tan = new THREE.Vector2(ty * cam.aspect, ty), dep = this.scene.depthTexture;
    if (q.ao) { this.pass('ao', R.ao, { tDepth: dep, uNF: nf, uTan: tan }, R.ao); this.pass('aob', R.ao2, { tDepth: dep, tA: R.ao.texture, uNF: nf, uTan: tan }, R.ao); }
    this.pass('bright', R.d0, { tA: this.scene.texture }, this.scene); for (let i = 1; i < 6; i++) this.pass('down', R['d' + i], { tA: R['d' + (i - 1)].texture }, R['d' + (i - 1)]); for (let i = 4; i >= 0; i--) { const a = i === 4 ? R.d5 : R['u' + (i + 1)]; this.pass('up', R['u' + i], { tA: a.texture, tB: R['d' + i].texture, uK: 0.9 }, a); }
    // 종이 결이 화면이 아니라 시선을 따라 움직이도록
    cam.getWorldDirection(_d); const yaw = Math.atan2(_d.x, _d.z), pitch = Math.asin(clamp(_d.y, -1, 1)), f = this.h / (2 * ty); this.pan.set(-yaw * f * 0.9, pitch * f * 0.9);
    _s.copy(U.uSun.value).multiplyScalar(900).add(cam.position).project(cam); const vis = _s.z < 1 && Math.abs(_s.x) < 1.5 && Math.abs(_s.y) < 1.5;
    this.pass('comp', R.ldr, { tDepth: dep, uNF: nf, uTan: tan, tScene: this.scene.texture, tAO: q.ao ? R.ao2.texture : null, tBloom: R.u0.texture, uInv: _m.copy(cam.projectionMatrix).multiply(cam.matrixWorldInverse).invert(), uEye: cam.position, uSunS: _s2.set(_s.x * 0.5 + 0.5, _s.y * 0.5 + 0.5, vis ? 1 : 0), uSil: this.sil, uExp: this.exposure, uSat: this.sat, uAOk: q.ao ? 1 : 0, uRay: q.ray ? 0.34 : 0, uFlashC: U.uFogB.value }, this.scene);
    let out = R.ldr; const ps = this.paintStrength;
    if (q.kuwa === 2 && ps > 0.05) { this.pass('tens', R.t1, { tA: R.ldr.texture }, R.ldr); this.pass('tblur', R.t2, { tA: R.t1.texture, uLast: 0 }); (this.m.tblur.uniforms.uPx.value as THREE.Vector2).set(1 / R.t1.width, 0); this.pass('tblur', R.t2, { tA: R.t1.texture, uLast: 0 }); (this.m.tblur.uniforms.uPx.value as THREE.Vector2).set(0, 1 / R.t1.height); this.pass('tblur', R.t1, { tA: R.t2.texture, uLast: 1 }); this.pass('kuwa', R.ldr2, { tA: R.ldr.texture, tT: R.t1.texture, uR: q.r * ps * Math.max(0.7, this.h / 1080) }, R.ldr); out = R.ldr2; }
    else if (q.kuwa === 1 && ps > 0.05) { this.pass('kuwa4', R.ldr2, { tA: R.ldr.texture, uR: Math.max(1, Math.round(q.r * ps)) }, R.ldr); out = R.ldr2; }
    this.m.final.uniforms.uFadeC.value = this.fadeC; this.pass('final', null, { tA: out.texture, uImp: 0.9 * ps, uVig: this.vig, uFade: this.fade, uBeatF: this.beatF, uHurt: this.hurt, uSharp: q.kuwa === 2 ? 0.45 : 0.15 }, this.scene);
    this.tune(dt);
  }
  /** 프레임이 밀리면 해상도를 조금씩 낮추고, 여유가 있으면 되돌린다 */
  private tune(dt: number) { if (!this.auto || document.hidden) return; this.ema = damp(this.ema, Math.min(100, dt * 1000), 1.4, dt); this.cool -= dt; if (this.cool > 0 || this.frame < 240) return; if (this.ema > 21.5 && this.dyn > 0.55) { this.dyn = Math.max(0.55, this.dyn * 0.88); this.resize(); this.cool = 3; this.ema = 16; } else if (this.ema < 14 && this.dyn < 1) { this.dyn = Math.min(1, this.dyn * 1.08); this.resize(); this.cool = 8; } }
}
const _d = new THREE.Vector3(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _s2 = new THREE.Vector3(), _m = new THREE.Matrix4();

export class ShadowMap {
  rt: THREE.WebGLRenderTarget; cam: THREE.OrthographicCamera; private half: number; private n: number;
  constructor(n: number, half: number) {
    this.n = n; this.half = half; const d = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter;
    this.rt = new THREE.WebGLRenderTarget(n, n, { depthTexture: d, format: THREE.RedFormat, generateMipmaps: false }); this.cam = new THREE.OrthographicCamera(-half, half, half, -half, 1, 900); this.cam.layers.set(1);
  }
  render(r: THREE.WebGLRenderer, scene: THREE.Scene, c: THREE.Vector3, out: THREE.Matrix4) {
    const cam = this.cam, s = U.uSun.value; cam.position.set(0, 0, 0); cam.up.set(0, 1, 0); cam.lookAt(-s.x, -s.y, -s.z); cam.updateMatrixWorld();
    // 칸 단위로 맞춰 그림자가 떨리지 않게
    _q.copy(c).applyMatrix4(cam.matrixWorldInverse); const t = (this.half * 2) / this.n; _q.x = Math.round(_q.x / t) * t; _q.y = Math.round(_q.y / t) * t; _q.applyMatrix4(cam.matrixWorld); cam.position.copy(_q).addScaledVector(s, 420); cam.updateMatrixWorld();
    const p = r.getRenderTarget(); r.setRenderTarget(this.rt); r.clear(true, true, false); r.render(scene, cam); r.setRenderTarget(p);
    out.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5 - 0.0004, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  }
  dispose() { this.rt.depthTexture?.dispose(); this.rt.dispose(); }
}
const _q = new THREE.Vector3();
