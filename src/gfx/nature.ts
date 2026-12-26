import * as THREE from 'three';
import { rng } from '../core/math.ts';
import type { Ground } from '../world/ground.ts';
import { WORLD } from '../world/layout.ts';
import type { Kits } from './geo.ts';
import { LEAF } from './layers.ts';
import { depthMaterial, kitMaterial, LEAF_COL, leafMaterial, PARS_F, PARS_V, TEX, U } from './paint.ts';
import type { Stage } from './stage.ts';

const PINE = [1, 2, 3, 4, 5].map((i) => 'Pine_' + i), COMMON = [1, 2, 3, 5].map((i) => 'CommonTree_' + i), TWIST = [1, 2, 4].map((i) => 'TwistedTree_' + i), DEAD = [1, 2].map((i) => 'DeadTree_' + i);
/** 그림 판으로도 그리는 나무 14가지. 순서가 아틀라스의 자리 */
const TREES = [...PINE, ...COMMON, ...TWIST, ...DEAD];
const SMALL: Record<number, string[]> = { 4: ['Bush_Common', 'Bush_Common_Flowers'], 5: ['Rock_Medium_1', 'Rock_Medium_2', 'Rock_Medium_3'], 6: ['Fern_1', 'Plant_1_Big'], 7: ['Flower_3_Group', 'Flower_4_Group', 'Clover_1'] };
type Item = { x: number; y: number; z: number; yaw: number; s: number; v: number; r: number; g: number; b: number };
class Set0 {
  near: THREE.InstancedMesh; far: THREE.InstancedMesh | null = null;
  constructor(near: THREE.InstancedMesh, far: THREE.InstancedMesh | null) { this.near = near; this.far = far; }
}
const T = 40, NT = Math.ceil(WORLD.size / T);
/** 나무와 바위와 들꽃. 가까우면 모델, 멀면 그림 판 */
export class Nature {
  group = new THREE.Group(); trees: Item[] = []; private small: Item[] = []; private tt: number[][] = []; private st: number[][] = []; private sets: Set0[] = []; private ss: { m: THREE.InstancedMesh; d: number }[] = []; private names: string[] = []; private leaf: THREE.ShaderMaterial; private low: THREE.ShaderMaterial; private rock: THREE.ShaderMaterial; imp!: THREE.InstancedMesh; private impM!: THREE.ShaderMaterial; private last = new THREE.Vector3(1e9, 0, 0); R1 = 95;
  /** 부딪히는 줄기: x, z, 반지름, 밑동 높이, 꼭대기 */
  trunks: [number, number, number, number, number][] = [];
  constructor(k: Kits, g: Ground, stage: Stage) {
    const R = rng(42); for (let i = 0; i < NT * NT; i++) { this.tt.push([]); this.st.push([]); }
    const pick = <T0,>(a: T0[]) => a[Math.min(a.length - 1, Math.floor(R() * a.length))]; for (const n of Object.values(SMALL).flat()) this.names.push(n);
    for (let i = 0; i < g.trees.length; i += 5) {
      const x = g.trees[i], z = g.trees[i + 1], t = g.trees[i + 4], q = R(), w = 0.86 + R() * 0.28, it: Item = { x, z, y: g.at(x, z) - 0.12, yaw: g.trees[i + 2], s: g.trees[i + 3], v: 0, r: w * (0.94 + q * 0.16), g: w, b: w * (0.9 + R() * 0.2) }, c = Math.floor((z + WORLD.half) / T) * NT + Math.floor((x + WORLD.half) / T);
      if (t < 4) { const n = pick([PINE, COMMON, TWIST, DEAD][t]); it.v = TREES.indexOf(n); if (t === 0) it.s *= 1.12; this.tt[c].push(this.trees.length); this.trees.push(it); this.trunks.push([x, z, (t === 2 ? 0.62 : 0.24) * it.s, it.y, it.y + (t === 2 ? 11 : 6) * it.s]); }
      else { it.v = this.names.indexOf(pick(SMALL[t])); if (t === 6) it.s *= 0.62; if (t === 7) it.s *= 0.46; if (t === 5) { it.y -= 0.15 * it.s; if (it.s > 0.75) this.trunks.push([x, z, 1.15 * it.s, it.y - 1, it.y + 1.55 * it.s]); } this.st[c].push(this.small.length); this.small.push(it); }
    }
    this.leaf = leafMaterial({ sway: 1, flutter: 0.035, swayY: 1.5 }); this.low = leafMaterial({ sway: 5, flutter: 0.02, swayY: 0 }); this.rock = kitMaterial();
    const col = new Float32Array(3).fill(1), mk = (geo: THREE.BufferGeometry, m: THREE.Material, n: number) => { const q = new THREE.InstancedMesh(geo, m, n); q.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); q.instanceColor.setUsage(THREE.DynamicDrawUsage); q.frustumCulled = false; q.count = 0; this.group.add(q); return q; }; void col;
    const dl = depthMaterial('leaf', this.leaf), dw = depthMaterial('leaf', this.low), ds = depthMaterial('solid');
    for (const n of TREES) { const a = mk(k.geometry(n, 1), this.leaf, 90), b = mk(k.geometry(n + '_lod', 1), this.leaf, 420); a.layers.enable(1); b.layers.enable(1); stage.casters.push({ mesh: a, depth: dl }, { mesh: b, depth: dl }); this.sets.push(new Set0(a, b)); }
    for (const n of this.names) { const r = /^Rock/.test(n), m = mk(k.geometry(n, r ? 0 : 1), r ? this.rock : this.low, r ? 260 : 220); m.layers.enable(1); stage.casters.push({ mesh: m, depth: r ? ds : dw }); this.ss.push({ m, d: r ? 210 : /Bush/.test(n) ? 105 : 62 }); }
    this.bake(k, stage.r);
  }
  /** 나무를 여덟 방향에서 그려 그림 판을 만든다 */
  private bake(k: Kits, r: THREE.WebGLRenderer) {
    const CW = 128, CH = 256, COL = 16, ROW = 7, rt = new THREE.WebGLRenderTarget(COL * CW, ROW * CH, { count: 2, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), s = new THREE.Scene(), c = new THREE.OrthographicCamera();
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { uLeaf: TEX.leaf, uStrokes: U.uStrokes }, vertexShader: 'in vec4 lay;out vec3 vN;out vec3 vP;out vec2 vUv;flat out vec4 vL;void main(){vN=normal;vP=position;vUv=uv;vL=lay;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `precision highp sampler2DArray;uniform sampler2DArray uLeaf;uniform sampler2D uStrokes;in vec3 vN;in vec3 vP;in vec2 vUv;flat in vec4 vL;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
${LEAF_COL}void main(){float L=floor(vL.x+.5);vec4 t=texture(uLeaf,vec3(vUv,L));if(L>2.5&&t.a<.4)discard;float th=0.,ao=1.;vec3 a=leafCol(L,t.rgb,vL.yzw/255.,vec3(1.),th,ao);vec3 N=normalize(vN);if(L<2.5&&!gl_FrontFacing)N=-N;o0=vec4(sqrt(a),1.);o1=vec4(N*.5+.5,1.);}` });
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), m); mesh.frustumCulled = false; s.add(mesh); const dim: number[] = [], p = r.getRenderTarget(), old = r.getClearColor(new THREE.Color()).clone(); r.setRenderTarget(rt); r.setClearColor(0x000000, 0); r.clear();
    TREES.forEach((n, i) => {
      const g = k.geometry(n, 1); g.computeBoundingBox(); const b = g.boundingBox!, rad = Math.max(...[b.min.x, b.max.x, b.min.z, b.max.z].map(Math.abs)) * 1.12, h = b.max.y * 1.02; dim.push(rad, h); mesh.geometry = g; c.left = -rad; c.right = rad; c.top = h; c.bottom = -0.2; c.near = 0.1; c.far = 80; c.updateProjectionMatrix();
      for (let a = 0; a < 8; a++) { const q = (a / 8) * Math.PI * 2, cell = i * 8 + a, x = (cell % COL) * CW, y = Math.floor(cell / COL) * CH; c.position.set(Math.sin(q) * 40, 0, Math.cos(q) * 40); c.lookAt(0, 0, 0); c.updateMatrixWorld(); rt.viewport.set(x + 1, y + 1, CW - 2, CH - 2); rt.scissor.set(x, y, CW, CH); rt.scissorTest = true; r.setRenderTarget(rt); r.render(s, c); }
      g.dispose();
    });
    rt.scissorTest = false; rt.viewport.set(0, 0, COL * CW, ROW * CH); r.setRenderTarget(p); r.setClearColor(old, 1);
    const q = new THREE.PlaneGeometry(2, 1); q.translate(0, 0.5, 0); const n = this.trees.length, a = new Float32Array(n * 4), b = new Float32Array(n * 4), cc = new Float32Array(n * 3); this.trees.forEach((t, i) => { a.set([t.x, t.y, t.z, t.yaw], i * 4); b.set([t.s, t.v, dim[t.v * 2], dim[t.v * 2 + 1]], i * 4); cc.set([t.r, t.g, t.b], i * 3); });
    const ig = new THREE.InstancedBufferGeometry(); ig.index = q.index; ig.attributes.position = q.attributes.position; ig.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); ig.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 4)); ig.setAttribute('iC', new THREE.InstancedBufferAttribute(cc, 3)); ig.instanceCount = n;
    this.impM = new THREE.ShaderMaterial({ uniforms: { ...U, uMask: { value: 1 }, uA: { value: rt.textures[0] }, uB: { value: rt.textures[1] }, uR1: { value: 95 }, uCam: { value: new THREE.Vector3() } },
      vertexShader: `${PARS_V}attribute vec4 iA,iB;attribute vec3 iC;uniform float uR1;uniform vec3 uCam;varying vec2 vUv;varying vec3 vC;varying vec2 vYaw;varying float vD;void main(){float D=distance(iA.xz,uCam.xz);vD=(D-uR1+5.)/8.;if(vD<0.){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec3 t=cameraPosition-iA.xyz;vec2 f=normalize(t.xz);float an=atan(f.x,f.y)-iA.w;float ix=mod(floor(an/.7853982+.5),8.);float cell=iB.y*8.+ix;vec2 c=vec2(mod(cell,16.),floor(cell/16.));vec3 rt=vec3(f.y,0.,-f.x);
  vec3 w=iA.xyz+rt*position.x*iB.z*iB.x+vec3(0.,position.y*(iB.w+.2)*iB.x-.2*iB.x,0.);vec2 u=vec2(position.x*.5+.5,position.y);vUv=(c*vec2(128.,256.)+1.+u*vec2(126.,254.))/vec2(2048.,1792.);
  vC=iC;vYaw=vec2(cos(iA.w),sin(iA.w));vP=w;vN=vec3(f.x,.35,f.y);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
      fragmentShader: `#define SH_TAPS 4
${PARS_F}uniform sampler2D uA,uB;varying vec2 vUv;varying vec3 vC;varying vec2 vYaw;varying float vD;void main(){if(vP.y<uClip)discard;vec4 t=texture2D(uA,vUv);float a=(t.a-.36)/max(fwidth(t.a),1e-3)+.5;if(a<.5)discard;if(vD<1.&&h21(gl_FragCoord.xy)>vD)discard;
  vec3 n=texture2D(uB,vUv).xyz/max(t.a,.01)*2.-1.;n=vec3(n.x*vYaw.x+n.z*vYaw.y,n.y,-n.x*vYaw.y+n.z*vYaw.x);n=normalize(n+vN*.25);vec3 al=t.rgb/max(t.a,.01);al*=al;float w=textureLod(uStrokes,vP.xz*.11+vP.y*.07,0.).r;al*=vC*(.8+.42*w);vec3 c=paint(al,n,1.,.4,0.);gl_FragColor=vec4(fogged(c,vP),uMask);}` });
    this.imp = new THREE.Mesh(ig, this.impM) as unknown as THREE.InstancedMesh; this.imp.frustumCulled = false; this.imp.name = 'impostor'; this.group.add(this.imp);
  }
  update(cam: THREE.Vector3, force = false) {
    this.impM.uniforms.uCam.value.copy(cam); this.impM.uniforms.uR1.value = this.R1; if (!force && this.last.distanceToSquared(cam) < 6) return; this.last.copy(cam);
    const R1 = this.R1, R0 = R1 * 0.4, H = WORLD.half; for (const s of this.sets) { s.near.count = 0; s.far!.count = 0; } for (const s of this.ss) s.m.count = 0;
    const put = (m: THREE.InstancedMesh, t: Item) => { const i = m.count; if (i >= m.instanceMatrix.count) return; const e = m.instanceMatrix.array as Float32Array, o = i * 16, c = Math.cos(t.yaw) * t.s, s = Math.sin(t.yaw) * t.s; e[o] = c; e[o + 1] = 0; e[o + 2] = -s; e[o + 3] = 0; e[o + 4] = 0; e[o + 5] = t.s; e[o + 6] = 0; e[o + 7] = 0; e[o + 8] = s; e[o + 9] = 0; e[o + 10] = c; e[o + 11] = 0; e[o + 12] = t.x; e[o + 13] = t.y; e[o + 14] = t.z; e[o + 15] = 1; const q = m.instanceColor!.array as Float32Array; q[i * 3] = t.r; q[i * 3 + 1] = t.g; q[i * 3 + 2] = t.b; m.count++; };
    const each = (R: number, f: (c: number) => void) => { const a = Math.max(0, Math.floor((cam.x - R + H) / T)), b = Math.min(NT - 1, Math.floor((cam.x + R + H) / T)), c = Math.max(0, Math.floor((cam.z - R + H) / T)), d = Math.min(NT - 1, Math.floor((cam.z + R + H) / T)); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) f(j * NT + i); };
    each(R1 + 4, (c) => { for (const i of this.tt[c]) { const t = this.trees[i], d = Math.hypot(t.x - cam.x, t.z - cam.z); if (d < R0) put(this.sets[t.v].near, t); else if (d < R1 + 3) put(this.sets[t.v].far!, t); } });
    const k = R1 / 95; each(210 * k, (c) => { for (const i of this.st[c]) { const t = this.small[i], s = this.ss[t.v]; if (Math.hypot(t.x - cam.x, t.z - cam.z) < s.d * k) put(s.m, t); } });
    for (const m of [...this.sets.flatMap((s) => [s.near, s.far!]), ...this.ss.map((s) => s.m)]) { m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true; m.visible = m.count > 0; }
  }
}
void LEAF;
