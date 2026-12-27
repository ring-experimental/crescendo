import * as THREE from 'three';
import { sagOf, type Zip } from '../world/landmarks.ts';
import { addBlend, U } from './paint.ts';

const CRV = /* glsl */ `uniform vec3 A,B;uniform float uL,uSag,uTime,uBeat,uPluck,uH;
vec3 crv(float k){vec3 p=mix(A,B,k);p.y-=4.*k*(1.-k)*uSag;return p;}
float pix(vec3 p){return length(cameraPosition-p)*2./(projectionMatrix[1][1]*uH);}
float wob(float k,float r){return sin(3.1416*k)*sin(k*uL*.42-uTime*(8.+r*1.7)+r)*(.010+.030*uBeat+.12*uPluck);}
`;
/** 하늘에 걸린 금빛 오선보. 음표가 내려가는 쪽으로 흐른다 */
export class ZipLines {
  group = new THREE.Group(); private L: { z: Zip; m: THREE.ShaderMaterial; n: THREE.ShaderMaterial; k: number; e: THREE.Mesh[] }[] = [];
  constructor(zips: Zip[]) {
    const N = 72, v: number[] = [], ix: number[] = []; for (let r = 0; r < 5; r++) for (let i = 0; i <= N; i++) { const o = v.length / 3; v.push(i / N, r, -1, i / N, r, 1); if (i < N) ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setIndex(ix);
    for (const z of zips) {
      const l = Math.hypot(z.b[0] - z.a[0], z.b[1] - z.a[1], z.b[2] - z.a[2]), uni = () => ({ A: { value: new THREE.Vector3(...z.a) }, B: { value: new THREE.Vector3(...z.b) }, uL: { value: l }, uSag: { value: sagOf(z) }, uTime: U.uTime, uBeat: U.uBeat, uNight: U.uNight, uPluck: { value: 0 }, uH: { value: 1080 } });
      const m = new THREE.ShaderMaterial({ ...addBlend, side: THREE.DoubleSide, uniforms: uni(), vertexShader: `${CRV}varying float vA,vK;void main(){float k=position.x;vec3 p=crv(k),t=normalize(crv(k+.003)-crv(k-.003));p.y+=position.y*.21+wob(k,position.y);vec3 s=normalize(cross(t,cameraPosition-p));float px=pix(p),r=max(.013,px*.62);vA=clamp(.013/r,.34,1.)*smoothstep(900.,300.,length(cameraPosition-p));vK=k;gl_Position=projectionMatrix*viewMatrix*vec4(p+s*r*position.z,1.);}`, fragmentShader: `uniform float uBeat,uNight,uPluck;varying float vA,vK;void main(){vec3 c=mix(vec3(.62,.36,.07),vec3(1.5,.95,.32),.35+.35*uBeat+.6*uPluck)*mix(1.,1.35,uNight);float a=vA*.95;gl_FragColor=vec4(c*a,a);}` });
      const q: number[] = [], c: number[] = [], qi: number[] = [], M = Math.max(6, Math.round(l / 5.5)); let s = (l * 7919) % 1; const rnd = () => (s = (s * 9301.7 + 0.2113) % 1); for (let i = 0; i < M; i++) { const o = q.length / 4, k0 = (i + rnd() * 0.6) / M, row = Math.floor(rnd() * 9) / 2, kind = Math.floor(rnd() * 3); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { q.push(k0, row, kind, 0); c.push(x, y, 0); } qi.push(o, o + 1, o + 2, o, o + 2, o + 3); }
      const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(c, 3)); g2.setAttribute('inst', new THREE.Float32BufferAttribute(q, 4)); g2.setIndex(qi);
      const n = new THREE.ShaderMaterial({ ...addBlend, side: THREE.DoubleSide, uniforms: uni(), vertexShader: `${CRV}attribute vec4 inst;varying vec2 vU;varying float vA;flat varying float vT;void main(){float k=fract(inst.x+uTime*1.1/uL);vec3 p=crv(k);p.y+=inst.y*.21+wob(k,2.)+.17;float e=smoothstep(0.,.03,k)*smoothstep(1.,.97,k),d=length(cameraPosition-p);vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);float z=.34*e*(1.+.12*uBeat)*max(1.,d*.012);vU=position.xy;vT=inst.z;vA=smoothstep(420.,160.,d)*smoothstep(1.2,2.6,d);gl_Position=projectionMatrix*viewMatrix*vec4(p+(R*position.x+vec3(0.,1.,0.)*position.y)*z,1.);}`, fragmentShader: `uniform float uBeat,uNight;varying vec2 vU;varying float vA;flat varying float vT;
float seg(vec2 p,vec2 a,vec2 b,float r){vec2 d=b-a;float t=clamp(dot(p-a,d)/dot(d,d),0.,1.);return length(p-a-d*t)-r;}
void main(){vec2 h=vU-vec2(vT>1.5?-.45:-.2,-.62);h=mat2(.9,-.43,.43,.9)*h;float d=length(h*vec2(1.,1.45))-.27;vec2 u=vU;float x=vT>1.5?-.21:.04;d=min(d,seg(u,vec2(x,-.55),vec2(x,.78),.045));
  if(vT>1.5){vec2 h2=u-vec2(.42,-.48);h2=mat2(.9,-.43,.43,.9)*h2;d=min(d,length(h2*vec2(1.,1.45))-.25);d=min(d,seg(u,vec2(.65,-.4),vec2(.65,.9),.045));d=min(d,seg(u,vec2(x,.74),vec2(.65,.88),.10));}
  else if(vT>.5){d=min(d,seg(u,vec2(.06,.74),vec2(.42,.3),.07));d=min(d,seg(u,vec2(.42,.3),vec2(.4,.02),.045));}
  float w=max(fwidth(d),.02),a=smoothstep(w,-w,d)*vA;if(a<.01)discard;vec3 c=vec3(1.15,.68,.16)*mix(1.,1.3,uNight)*(1.+.35*uBeat);gl_FragColor=vec4(c*a,a);}` });
      const es: THREE.Mesh[] = []; for (const [g, mt, o] of [[geo, m, 15], [g2, n, 16]] as const) { const e = new THREE.Mesh(g, mt); e.frustumCulled = false; e.renderOrder = o; this.group.add(e); es.push(e); } this.L.push({ z, m, n, k: 0, e: es });
    }
  }
  /** on: 주인공이 타고 있는 줄 */
  update(dt: number, h: number, on: Zip | null) { for (const l of this.L) { for (const e of l.e) e.visible = !l.z.off; l.k += ((l.z === on ? 1 : 0) - l.k) * Math.min(1, dt * 3); l.m.uniforms.uPluck.value = l.n.uniforms.uPluck.value = l.k; l.m.uniforms.uH.value = l.n.uniforms.uH.value = h; } }
}
