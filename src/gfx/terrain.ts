import * as THREE from 'three';
import { clamp } from '../core/math.ts';
import type { Ground } from '../world/ground.ts';
import { WORLD } from '../world/layout.ts';
import { PARS_F, PARS_V, U } from './paint.ts';

const { n: N, cell: C, half: H, size: S } = WORLD;
/** 땅의 자료를 담은 질감들. 풀과 물도 함께 쓴다 */
export const G = { uH: { value: null as THREE.Texture | null }, uN: { value: null as THREE.Texture | null }, uM: { value: null as THREE.Texture | null }, uGround: { value: null as THREE.Texture | null }, uCam: { value: new THREE.Vector3() } };
export const GROUND_LAYERS = ['grass', 'forest', 'dirt', 'cliff', 'snow', 'shore', 'cobble'];
export const HEIGHT = /* glsl */ `
uniform highp sampler2D uH;
float hAt(vec2 w){vec2 u=clamp((w/${S.toFixed(1)}+.5)*${(N - 1).toFixed(1)},0.,${(N - 1.001).toFixed(3)});ivec2 i=ivec2(floor(u));vec2 f=u-vec2(i);
  return mix(mix(texelFetch(uH,i,0).r,texelFetch(uH,i+ivec2(1,0),0).r,f.x),mix(texelFetch(uH,i+ivec2(0,1),0).r,texelFetch(uH,i+ivec2(1,1),0).r,f.x),f.y);}
`;
export function groundTextures(g: Ground) {
  const h = new THREE.DataTexture(g.h, N, N, THREE.RedFormat, THREE.FloatType); h.needsUpdate = true; G.uH.value = h;
  // 넓은 주변보다 낮은 곳은 어둡게
  const blur = (src: Float32Array, r: number) => { const t = new Float32Array(N * N), o = new Float32Array(N * N), w = 1 / (2 * r + 1); for (let j = 0; j < N; j++) { let s = 0; for (let i = -r; i <= r; i++) s += src[j * N + clamp(i, 0, N - 1)]; for (let i = 0; i < N; i++) { t[j * N + i] = s * w; s += src[j * N + Math.min(N - 1, i + r + 1)] - src[j * N + Math.max(0, i - r)]; } } for (let i = 0; i < N; i++) { let s = 0; for (let j = -r; j <= r; j++) s += t[clamp(j, 0, N - 1) * N + i]; for (let j = 0; j < N; j++) { o[j * N + i] = s * w; s += t[Math.min(N - 1, j + r + 1) * N + i] - t[Math.max(0, j - r) * N + i]; } } return o; };
  const b1 = blur(g.h, 3), b2 = blur(g.h, 14), nd = new Uint8Array(N * N * 4), md = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const o = j * N + i, gx = (g.h[j * N + Math.min(N - 1, i + 1)] - g.h[j * N + Math.max(0, i - 1)]) / (2 * C), gz = (g.h[Math.min(N - 1, j + 1) * N + i] - g.h[Math.max(0, j - 1) * N + i]) / (2 * C), l = 1 / Math.hypot(gx, 1, gz);
    nd[o * 4] = (-gx * l * 0.5 + 0.5) * 255; nd[o * 4 + 1] = (-gz * l * 0.5 + 0.5) * 255; nd[o * 4 + 2] = clamp(1 - Math.max(0, b1[o] - g.h[o]) * 0.22 - Math.max(0, b2[o] - g.h[o]) * 0.035, 0.25, 1) * 255; nd[o * 4 + 3] = clamp(0.5 + (g.h[o] - b1[o]) * 0.25, 0, 1) * 255;
    md[o * 4] = g.road[o]; md[o * 4 + 1] = g.forest[o]; md[o * 4 + 2] = g.cobble[o]; md[o * 4 + 3] = g.sand[o];
  }
  const mk = (d: Uint8Array) => { const t = new THREE.DataTexture(d, N, N); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; };
  G.uN.value = mk(nd); G.uM.value = mk(md);
}
export const GROUND_COL = /* glsl */ `
uniform sampler2D uN,uM;uniform sampler2DArray uGround;
vec2 gUV(vec2 w){return (w/${S.toFixed(1)}+.5)*${((N - 1) / N).toFixed(6)}+${(0.5 / N).toFixed(8)};}
vec3 gT(float L,vec2 u,vec2 dx,vec2 dy){return textureGrad(uGround,vec3(u,L),dx,dy).rgb;}
/** 두 크기로 겹쳐 되풀이되는 무늬를 숨긴다 */
vec3 gL(float L,vec2 u,vec2 dx,vec2 dy,float n){vec3 a=gT(L,u,dx,dy);mat2 R=mat2(.82,.57,-.57,.82)*.37;vec3 b=gT(L,R*u+.37,R*dx,R*dy);return mix(a,b,.3+.4*n);}
/** 유화 물감의 풀빛 */
vec3 olive(vec3 a){float l=dot(a,vec3(.3,.55,.15));return mix(vec3(l),a,.74)*vec3(.92,.80,.98);}
struct Gr{vec3 c;float gloss;float grass;};
Gr groundCol(vec3 P,vec3 N,vec4 m,float n1,float n2){
  vec2 u=P.xz*.24,dx=dFdx(u),dy=dFdy(u);float st=1.-N.y;Gr g;g.gloss=0.;
  float sea=smoothstep(1.1,.2,P.y+n1*.5);
  float wR=smoothstep(.17,.30,st+(n1-.5)*.16)*(1.-m.b);
  float hi=smoothstep(130.,290.,P.y);float wS=smoothstep(116.,142.,P.y+(n2-.5)*46.)*(1.-smoothstep(mix(.30,.60,hi),mix(.40,.80,hi),st+(n1-.5)*.15));
  float wF=m.g*(1.-wR)*(1.-wS),wD=smoothstep(.28,.62,m.r+(n1-.5)*.35),wB=max(smoothstep(.3,.7,m.a+(n1-.5)*.4),sea),wC=smoothstep(.4,.6,m.b);
  vec3 c=vec3(0.);
  // 풀밭: 넓은 붓질로 노란 풀, 짙은 풀, 들꽃 카펫을 섞는다
  {vec3 a=gL(0.,u,dx,dy,n2)*vec3(.74,.74,.72);a=mix(a,a*vec3(1.32,1.12,.62),smoothstep(.42,.78,n2)*.75);a=mix(a,a*vec3(.72,.92,.78),smoothstep(.5,.2,n1)*.6);a=olive(a);
   vec2 q=floor(P.xz*2.6);float r=h21(q),fl=step(.80,r)*smoothstep(.52,.72,textureLod(uStrokes,P.xz*.011+.3,0.).r)*smoothstep(.32,.12,length(fract(P.xz*2.6)-.5));
   vec3 fc=r<.86?vec3(.95,.9,.82):r<.91?vec3(.92,.68,.12):r<.96?vec3(.62,.3,.62):vec3(.8,.18,.16);a=mix(a,fc,fl*.85*(1.-m.g));c=a;}
  if(wF>.01)c=mix(c,gL(1.,u,dx,dy,n1)*vec3(1.5,1.42,1.2),smoothstep(.15,.75,wF+(n1-.5)*.5));
  if(wD>.01)c=mix(c,gL(2.,u,dx,dy,n1),wD);
  if(wB>.01){vec3 a=gL(5.,u*1.2,dx*1.2,dy*1.2,n2);c=mix(c,a*mix(1.,.55,smoothstep(.25,-.6,P.y)),wB);}
  if(wS>.01){c=mix(c,gL(4.,u*.3,dx*.3,dy*.3,n1)*vec3(.70,.745,.83)*mix(.94,1.06,n2),wS);}
  if(wR>.01){vec2 a=P.zy*vec2(1.,-1.)*.105,b=P.xy*vec2(1.,-1.)*.105;float sd=smoothstep(.35,.65,abs(N.z)/(abs(N.x)+abs(N.z)+1e-3)),fr=smoothstep(40.,190.,length(P-cameraPosition));
   // 큰 바윗결을 휘어 깔고, 돌려 놓은 잔결을 그 위에 곱해 되풀이를 감춘다
   vec2 wv=vec2(textureLod(uStrokes,P.xz*.012+P.y*.015,2.5).r,textureLod(uStrokes,P.zx*.010+P.y*.013+.5,2.5).r)-.5,A=a*.37+wv*.62,B=b*.37+wv*.62+.4;vec3 r=mix(gT(3.,A,dFdx(A),dFdy(A)),gT(3.,B,dFdx(B),dFdy(B)),sd);
   if(fr<.99){vec2 a3=vec2(a.y*.93+a.x*.37,-a.x*.93+a.y*.37)*1.15+wv*.4,b3=vec2(b.y*.93+b.x*.37,-b.x*.93+b.y*.37)*1.15+wv*.4;float dl=dot(mix(gT(3.,a3,dFdx(a3),dFdy(a3)),gT(3.,b3,dFdx(b3),dFdy(b3)),sd),vec3(.333));r*=mix(1.,clamp(dl*2.1,.5,1.45),.6*(1.-fr));}
   if(fr>.01){vec2 a2=a*.13+n2*.2,b2=b*.13+n2*.2;vec3 q=mix(gT(3.,a2,dFdx(a2),dFdy(a2)),gT(3.,b2,dFdx(b2),dFdy(b2)),sd);r=mix(r,q*mix(.78,1.16,n1),fr);}
   r*=mix(vec3(.86,.84,.86),vec3(1.12,1.06,.96),n2);float ms=smoothstep(.55,.2,st)*(1.-smoothstep(90.,130.,P.y));r=mix(r,vec3(.24,.3,.12)*(.6+.8*n1),ms*.45);c=mix(c,r,wR);}
  if(wC>.01){vec2 a=P.xz*.42;c=mix(c,gT(6.,a,dx*1.75,dy*1.75)*vec3(1.05,1.,.95)*(.8+.35*n2),wC);}
  g.grass=(1.-wR)*(1.-wS)*(1.-wD)*(1.-wB)*(1.-wC);g.gloss=wB*smoothstep(.5,.0,P.y)*.8+wC*.12;g.c=c;return g;
}`;

export class Terrain {
  mesh: THREE.Mesh; mat: THREE.ShaderMaterial; private inst: THREE.InstancedBufferAttribute; private mm: Float32Array[] = []; range = [150, 320, 680, 1e6]; private fr = new THREE.Frustum(); private pm = new THREE.Matrix4(); private bx = new THREE.Box3();
  constructor(g: Ground) {
    const Q = 32, geo = new THREE.InstancedBufferGeometry(), v: number[] = [], ix: number[] = [];
    for (let j = 0; j <= Q; j++) for (let i = 0; i <= Q; i++) v.push(i, j, 0);
    for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { const a = j * (Q + 1) + i, b = a + 1, c = a + Q + 1, d = c + 1; if ((i + j) & 1) ix.push(a, c, b, b, c, d); else ix.push(a, c, d, a, d, b); }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setIndex(ix);
    this.inst = new THREE.InstancedBufferAttribute(new Float32Array(1200 * 4), 4); this.inst.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('inst', this.inst);
    // 마디마다 가장 낮은 곳과 높은 곳
    for (let L = 0; L < 5; L++) { const k = 32 >> L, a = new Float32Array(k * k * 2); for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) { let lo = 1e9, hi = -1e9; if (!L) { for (let j = 0; j <= 32; j++) for (let i = 0; i <= 32; i++) { const q = g.h[(y * 32 + j) * N + x * 32 + i]; lo = Math.min(lo, q); hi = Math.max(hi, q); } } else for (let q = 0; q < 4; q++) { const o = ((y * 2 + (q >> 1)) * k * 2 + x * 2 + (q & 1)) * 2; lo = Math.min(lo, this.mm[L - 1][o]); hi = Math.max(hi, this.mm[L - 1][o + 1]); } a[(y * k + x) * 2] = lo; a[(y * k + x) * 2 + 1] = hi; } this.mm.push(a); }
    this.mat = new THREE.ShaderMaterial({
      uniforms: { ...U, ...G, uMask: { value: 1 }, uRange: { value: new THREE.Vector4(...this.range) } },
      vertexShader: `${PARS_V}${HEIGHT}attribute vec4 inst;uniform vec3 uCam;uniform vec4 uRange;
void main(){float cell=inst.z/32.;vec2 w=inst.xy+position.xy*cell;float r=uRange[int(inst.w)];float m=clamp((distance(w,uCam.xz)-r*.7)/(r*.26),0.,1.);
  w-=fract(position.xy*.5)*2.*cell*m;float y=hAt(w);vP=vec3(w.x,y,w.y);vN=vec3(0.,1.,0.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
      fragmentShader: `${PARS_F}${GROUND_COL}
void main(){if(vP.y<uClip)discard;vec2 uv=gUV(vP.xz);vec4 t=texture2D(uN,uv);vec3 N;N.xz=t.xy*2.-1.;N.y=sqrt(max(.02,1.-dot(N.xz,N.xz)));N=normalize(N);vec4 m=texture2D(uM,uv);
  float n1=textureLod(uStrokes,vP.xz*.043+vP.y*.021,0.).r,n2=textureLod(uStrokes,vP.xz*.0072+.21,0.).r;
  Gr g=groundCol(vP,N,m,n1,n2);
  // 붓결로 표면을 살짝 울퉁불퉁하게
  float e=.35;vec2 bw=vP.xz*.16;float b0=textureLod(uStrokes,bw,0.).r,bx=textureLod(uStrokes,bw+vec2(.012,0.),0.).r,bz=textureLod(uStrokes,bw+vec2(0.,.012),0.).r;N=normalize(N+vec3(b0-bx,0.,b0-bz)*e*1.6);
  float fd=length(vP-cameraPosition);float cv=smoothstep(40.,260.,fd)*(t.a-.5)*mix(1.,.45,smoothstep(260.,760.,fd));g.c*=clamp(1.+cv*1.5,.6,1.3);t.z=mix(t.z,1.,.45*smoothstep(200.,800.,fd));
  vec3 c=paint(g.c,N,t.z,g.grass*.35,g.gloss);gl_FragColor=vec4(fogged(c,vP),uMask);}`,
    });
    this.mesh = new THREE.Mesh(geo, this.mat); this.mesh.frustumCulled = false; this.mesh.name = 'terrain';
  }
  update(cam: THREE.PerspectiveCamera, focus: THREE.Vector3) {
    G.uCam.value.copy(focus); this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.fr.setFromProjectionMatrix(this.pm); this.fill(this.fr, focus);
  }
  fill(fr: THREE.Frustum, c: THREE.Vector3) {
    const a = this.inst.array as Float32Array; let n = 0; const R = this.range;
    const go = (L: number, x: number, y: number) => {
      const sz = 51.2 * (1 << L), x0 = -H + x * sz, z0 = -H + y * sz, k = 32 >> L, o = (y * k + x) * 2; this.bx.min.set(x0, this.mm[L][o] - 1, z0); this.bx.max.set(x0 + sz, this.mm[L][o + 1] + 1, z0 + sz); if (!fr.intersectsBox(this.bx)) return;
      const dx = Math.max(x0 - c.x, 0, c.x - x0 - sz), dz = Math.max(z0 - c.z, 0, c.z - z0 - sz);
      if (L && Math.hypot(dx, dz) < R[L - 1]) { for (let q = 0; q < 4; q++) go(L - 1, x * 2 + (q & 1), y * 2 + (q >> 1)); return; }
      if (n < 1200) { a[n * 4] = x0; a[n * 4 + 1] = z0; a[n * 4 + 2] = sz; a[n * 4 + 3] = L; n++; }
    };
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) go(3, x, y);
    (this.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = n; this.inst.needsUpdate = true;
  }
}
/** 해가 움직이면 산과 언덕의 그림자를 땅 전체에 다시 그린다. 값은 그늘의 꼭대기 높이 */
export class TerrainShadow {
  rt = new THREE.WebGLRenderTarget(1024, 1024, { format: THREE.RedFormat, type: THREE.HalfFloatType, depthBuffer: false }); private q: THREE.Mesh; private s = new THREE.Scene(); private c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private last = new THREE.Vector3(); private m: THREE.ShaderMaterial;
  constructor() {
    this.m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uH: G.uH, uS: { value: new THREE.Vector3() } }, vertexShader: 'varying vec2 vU;void main(){vU=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `${HEIGHT}varying vec2 vU;uniform vec3 uS;void main(){vec2 w=(vU-.5)*${S.toFixed(1)};vec2 d=normalize(uS.xz);float sl=uS.y/max(.02,length(uS.xz)),m=-100.;for(int i=0;i<72;i++){float f=float(i)/71.,t=3.+f*f*760.;m=max(m,hAt(w+d*t)-t*sl);}gl_FragColor=vec4(m,0.,0.,1.);}` });
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m); this.q.frustumCulled = false; this.s.add(this.q); U.uTerSh.value = this.rt.texture; this.rt.texture.minFilter = this.rt.texture.magFilter = THREE.LinearFilter;
  }
  update(r: THREE.WebGLRenderer, sun: THREE.Vector3) { if (sun.distanceToSquared(this.last) < 6e-5) return; this.last.copy(sun); this.m.uniforms.uS.value.copy(sun); const p = r.getRenderTarget(); r.setRenderTarget(this.rt); r.render(this.s, this.c); r.setRenderTarget(p); }
}
