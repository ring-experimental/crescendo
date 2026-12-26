import * as THREE from 'three';
import { rng } from '../core/math.ts';
import { WORLD } from '../world/layout.ts';
import { PARS_F, U } from './paint.ts';
import { G, GROUND_COL, HEIGHT } from './terrain.ts';

/** 카메라를 따라다니는 풀밭. 자리는 세계에 고정된 격자에서 정점 셰이더가 계산한다 */
export class Grass {
  mesh: THREE.Mesh; mat: THREE.ShaderMaterial; private side = 0; private R = 0;
  constructor(radius: number, density: number) {
    this.R = radius; const S = (this.side = Math.round(radius * 2 * density)), geo = new THREE.InstancedBufferGeometry(), v: number[] = [], ix: number[] = [], R = rng(5);
    // 한 포기 = 휘어진 잎 네 장
    for (let b = 0; b < 4; b++) { const a = b * 1.7 + R() * 0.8, w = 0.024 + R() * 0.016, h = 0.62 + R() * 0.5, l = 0.18 + R() * 0.3, ox = (R() - 0.5) * 0.3, oz = (R() - 0.5) * 0.3, c = Math.cos(a), s = Math.sin(a), k = v.length / 4; for (const [t, ww] of [[0, 1], [0.45, 0.8], [1, 0]]) for (const e of ww ? [-1, 1] : [0]) v.push(ox + c * l * t * t - s * w * ww * e, h * t, oz + s * l * t * t + c * w * ww * e, a); ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4); }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 4)); geo.setIndex(ix); geo.instanceCount = S * S;
    this.mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { ...U, ...G, uMask: { value: 1 }, uS: { value: new THREE.Vector3(S, 1 / density, radius) }, uFwd: { value: new THREE.Vector2(0, 1) } },
      vertexShader: `${HEIGHT}uniform sampler2D uM,uStrokes;uniform vec3 uS,uCam,uHero,uWind;uniform vec2 uFwd;uniform float uTime;varying vec3 vP;varying vec3 vN;varying vec3 vG;
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){int S=int(uS.x);vec2 c=vec2(float(gl_InstanceID%S),float(gl_InstanceID/S));vec2 o=floor(uCam.xz/uS.y+uFwd*uS.x*.32);vec2 id=o+c-floor(uS.x*.5);vec2 rnd=vec2(h2(id),h2(id+17.3));vec2 w=(id+rnd)*uS.y;
  vec2 uv=(w/${WORLD.size.toFixed(1)}+.5)*${((WORLD.n - 1) / WORLD.n).toFixed(6)};vec4 m=textureLod(uM,uv,0.);float y=hAt(w);float e=1.2;vec3 n=normalize(vec3(hAt(w-vec2(e,0.))-hAt(w+vec2(e,0.)),2.*e,hAt(w-vec2(0.,e))-hAt(w+vec2(0.,e))));
  float d=distance(w,uCam.xz);float big=textureLod(uStrokes,w*.013,0.).r,sm=h2(id+3.1);
  float k=smoothstep(uS.z*1.0,uS.z*.72,distance(w,uCam.xz+uFwd*uS.z*.32))*step(m.r+m.b*2.+m.a*1.4,.32)*step(.80,n.y)*step(.35,y)*smoothstep(128.,108.,y)*(.55+.75*big)*(.6+.8*sm)*mix(1.,.34,smoothstep(.2,.7,m.g));
  if(k<.12){gl_Position=vec4(2.,2.,2.,1.);return;}
  float a=rnd.x*6.283;mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));vec3 p=position.xyz;p.xz=R*p.xz*mix(1.,2.,smoothstep(12.,45.,d));p*=k*vec3(1.,.62,1.);
  float t=position.y;float g=sin(uTime*1.7+dot(w,vec2(.21,.16)))+.6*sin(uTime*3.1+dot(w,vec2(.5,-.41)));p.xz+=uWind.xy*g*.075*t*t*uWind.z*k;
  vec2 hd=w-uHero.xz;float hl=length(hd);float pr=smoothstep(1.05,.2,hl)*step(abs(uHero.y-y),1.4);p.xz+=hd/max(hl,.05)*pr*.36*t;p.y*=1.-pr*.62;
  vP=vec3(w.x,y-.03,w.y)+p;vN=n;vG=vec3(t,sm,big);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
      fragmentShader: `#define SH_TAPS 4
${PARS_F}${GROUND_COL}varying vec3 vG;
void main(){vec2 uv=gUV(vP.xz);vec4 t=texture2D(uN,uv),m=texture2D(uM,uv);float n1=textureLod(uStrokes,vP.xz*.043+vP.y*.021,0.).r,n2=textureLod(uStrokes,vP.xz*.0072+.21,0.).r;
  vec3 a=textureLod(uGround,vec3(vP.xz*.24,0.),3.).rgb*vec3(.74,.74,.72);a=mix(a,a*vec3(1.32,1.12,.62),smoothstep(.42,.78,n2)*.75);a=mix(a,a*vec3(.72,.92,.78),smoothstep(.5,.2,n1)*.6);a=mix(a,textureLod(uGround,vec3(vP.xz*.24,1.),3.).rgb*vec3(1.3,1.5,.9),m.g*.6);
  a=olive(a);a*=mix(.62,1.3,vG.x)*mix(.86,1.16,vG.y);a=mix(a,a*vec3(1.25,1.1,.7),smoothstep(.75,1.,vG.y)*vG.x);
  vec3 N=normalize(vN+vec3(vG.y-.5,0.,vG.z-.5)*.35);vec3 c=paint(a,N,t.z*mix(.72,1.,vG.x),.75*vG.x,0.);gl_FragColor=vec4(fogged(c,vP),uMask);}`,
    });
    this.mesh = new THREE.Mesh(geo, this.mat); this.mesh.frustumCulled = false; this.mesh.name = 'grass';
  }
  update(cam: THREE.Camera) { cam.getWorldDirection(_d); const l = Math.hypot(_d.x, _d.z) || 1; this.mat.uniforms.uFwd.value.set(_d.x / l, _d.z / l); }
  dispose() { this.mesh.geometry.dispose(); this.mat.dispose(); }
}
const _d = new THREE.Vector3();
