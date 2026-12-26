import * as THREE from 'three';
import { damp } from '../core/math.ts';
import { PARS_F, U } from './paint.ts';

const N = 40;
/** 돌려 만든 면. 옆모습은 [반지름, 높이, 흐름의 자리 0..1, 종류] */
function lathe(L: [number, number, number, number][][]) {
  const p: number[] = [], a: number[] = [], ix: number[] = []; for (const q of L) { const b = p.length / 3; for (let i = 0; i < q.length; i++) for (let j = 0; j <= N; j++) { const t = (j / N) * Math.PI * 2; p.push(Math.sin(t) * q[i][0], q[i][1], Math.cos(t) * q[i][0]); a.push(j / N, q[i][2], q[i][3]); } for (let i = 0; i < q.length - 1; i++) for (let j = 0; j < N; j++) { const k = b + i * (N + 1) + j; ix.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('flow', new THREE.Float32BufferAttribute(a, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** 포물선으로 떨어지는 물막 */
const arc = (r0: number, y0: number, r1: number, y1: number, up: number, kind: number, n = 9) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return [r0 + (r1 - r0) * t, y0 + (y1 - y0) * t * t + up * 4 * t * (1 - t), t, kind] as [number, number, number, number]; });
/** 분수의 물. 도시가 침묵에서 풀려나면 솟는다. 곡이 흐르면 박에 맞춰 높아진다 */
export class Jets {
  mesh: THREE.Mesh; private m: THREE.ShaderMaterial; private on = 0; private k = 0;
  constructor(at: THREE.Vector3) {
    const g = lathe([arc(0.05, 0, 0.72, -0.12, 1, 0, 13), arc(0.83, -0.05, 1.14, -1.32, 0.05, 1), arc(1.53, -1.32, 1.98, -2.74, 0.06, 2, 10)]);
    this.m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, uMask: { value: 1 }, uOn: { value: 0 }, uUp: { value: 1 } }, vertexShader: `uniform float uUp,uOn,uTime;attribute vec3 flow;varying vec3 vP,vN,vF;void main(){vec3 p=position;if(flow.z<.5){float a=4.*flow.y*(1.-flow.y);p.y+=a*(uUp*uOn-1.);p.xz*=1.+.12*sin(uTime*3.+flow.x*18.85);}vF=flow;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `${PARS_F}uniform float uOn;varying vec3 vF;void main(){
  float k=vF.z,n=k<.5?7.:k<1.5?13.:22.,x=vF.x*n,y=vF.y,sp=k<.5?.9:1.15;
  // 물줄기: 굵기가 다른 붓 자국이 아래로 흐른다
  float a=textureLod(uStrokes,vec2(x*.13,y*.16-uTime*sp*.34+k*.37),0.).r,b=textureLod(uStrokes,vec2(x*.31+.5,y*.27-uTime*sp*.52),0.).r;
  float col=abs(fract(x+(a-.5)*.5)-.5)*2.,w=(mix(.74,.4,y)+(a-.5)*1.1+(b-.5)*.8)*smoothstep(0.,.5,uOn);if(col>w)discard;float f=sat1((w-col)*1.5)*.6+b*.5;
  vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;float sh=shadowAt(vP,N,.6);
  vec3 c=mix(vec3(.26,.52,.66),vec3(.88,.97,1.),smoothstep(.2,.8,f));c*=uSkyCol*.85+uSunCol*sh*.34*(.6+.4*sat1(dot(N,uSun)*.5+.5));
  gl_FragColor=vec4(c,uMask);}` });
    this.mesh = new THREE.Mesh(g, this.m); this.mesh.position.copy(at); this.mesh.visible = false; this.mesh.name = 'jets';
  }
  update(dt: number, on: boolean, pulse: number) { this.on = damp(this.on, on ? 1 : 0, 0.9, dt); this.k = damp(this.k, pulse, pulse > this.k ? 16 : 4, dt); this.mesh.visible = this.on > 0.02; this.m.uniforms.uOn.value = this.on; this.m.uniforms.uUp.value = 0.85 + this.k * 0.75; }
}
