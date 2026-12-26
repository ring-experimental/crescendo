import * as THREE from 'three';
import { clamp, lerp, smooth } from '../core/math.ts';
import { PARS_F, U } from './paint.ts';
import { texture } from './textures.ts';

type Key = { t: number; sun: number[]; sky: number[]; gnd: number[]; fa: number[]; fb: number[]; w: [number, number, number]; night: number; exp: number };
/** 시각마다 빛의 색 */
const KEYS: Key[] = [
  { t: 0, sun: [0.42, 0.55, 0.95], sky: [0.16, 0.24, 0.46], gnd: [0.07, 0.09, 0.15], fa: [0.07, 0.13, 0.24], fb: [0.16, 0.24, 0.38], w: [0, 0, 1], night: 1, exp: 1.25 },
  { t: 4.6, sun: [0.42, 0.55, 0.95], sky: [0.18, 0.26, 0.48], gnd: [0.08, 0.1, 0.16], fa: [0.1, 0.16, 0.28], fb: [0.24, 0.27, 0.38], w: [0, 0, 1], night: 1, exp: 1.25 },
  { t: 6, sun: [2.3, 1.15, 0.55], sky: [0.78, 0.7, 0.88], gnd: [0.46, 0.36, 0.28], fa: [0.46, 0.44, 0.52], fb: [1.15, 0.68, 0.42], w: [0, 1, 0], night: 0.35, exp: 1.08 },
  { t: 7.4, sun: [2.9, 1.95, 1.15], sky: [0.68, 0.7, 0.86], gnd: [0.44, 0.36, 0.26], fa: [0.55, 0.62, 0.72], fb: [1.15, 0.88, 0.62], w: [0.35, 0.65, 0], night: 0, exp: 1 },
  { t: 9.5, sun: [2.9, 2.5, 1.95], sky: [0.5, 0.63, 0.86], gnd: [0.36, 0.33, 0.24], fa: [0.52, 0.68, 0.86], fb: [0.92, 0.88, 0.78], w: [1, 0, 0], night: 0, exp: 0.95 },
  { t: 15.5, sun: [2.95, 2.5, 1.9], sky: [0.5, 0.62, 0.84], gnd: [0.36, 0.32, 0.24], fa: [0.54, 0.68, 0.84], fb: [0.98, 0.88, 0.72], w: [1, 0, 0], night: 0, exp: 0.95 },
  { t: 17.6, sun: [3.1, 1.75, 0.8], sky: [0.76, 0.68, 0.84], gnd: [0.5, 0.36, 0.24], fa: [0.6, 0.56, 0.62], fb: [1.3, 0.8, 0.46], w: [0.1, 0.9, 0], night: 0.05, exp: 1 },
  { t: 19, sun: [2.2, 0.95, 0.5], sky: [0.7, 0.56, 0.82], gnd: [0.42, 0.28, 0.26], fa: [0.42, 0.36, 0.48], fb: [1.1, 0.56, 0.36], w: [0, 0.9, 0.1], night: 0.55, exp: 1.1 },
  { t: 20.6, sun: [0.42, 0.55, 0.95], sky: [0.18, 0.26, 0.48], gnd: [0.08, 0.1, 0.16], fa: [0.1, 0.16, 0.28], fb: [0.2, 0.25, 0.38], w: [0, 0, 1], night: 1, exp: 1.25 },
  { t: 24, sun: [0.42, 0.55, 0.95], sky: [0.16, 0.24, 0.46], gnd: [0.07, 0.09, 0.15], fa: [0.07, 0.13, 0.24], fb: [0.16, 0.24, 0.38], w: [0, 0, 1], night: 1, exp: 1.25 },
];
export class Sky {
  mesh: THREE.Mesh; mat: THREE.ShaderMaterial; /** 0~24시 */ hour = 7.4; /** 게임의 하루: 초당 흐르는 시간 */ rate = 24 / (26 * 60); exposure = 1; storm = 0; private disc = new THREE.Vector3();
  constructor(t: Record<'day' | 'golden' | 'night' | 'silence' | 'pa' | 'pb', THREE.Texture>) {
    this.mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: true,
      uniforms: { ...U, uMask: { value: 1 }, uDay: { value: t.day }, uGold: { value: t.golden }, uNgt: { value: t.night }, uSil: { value: t.silence }, uPa: { value: t.pa }, uPb: { value: t.pb }, uW: { value: new THREE.Vector4(1, 0, 0, 0) }, uDisc: { value: new THREE.Vector3(0, 1, 0) }, uDiscC: { value: new THREE.Color(1, 1, 1) }, uDrift: { value: 0 } },
      vertexShader: 'varying vec3 vP;varying vec3 vN;varying vec3 vD;void main(){vD=position;vP=position*600.+cameraPosition;vN=vec3(0.,1.,0.);vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader: `${PARS_F}varying vec3 vD;uniform sampler2D uDay,uGold,uNgt,uSil,uPa,uPb;uniform vec4 uW;uniform vec3 uDisc,uDiscC;uniform float uDrift;
float mk=0.;
vec3 dome(sampler2D s,vec2 u,vec2 p,float k,vec2 dx,vec2 dy){vec3 a=textureGrad(s,u,dx,dy).rgb;if(mk>.003)a=mix(a,textureGrad(s,u+vec2(.5,0.),dx,dy).rgb,mk);if(k>.001)a=mix(a,textureLod(s,p,1.).rgb,k);return a;}
void main(){vec3 d=normalize(vD);float az=atan(d.z,d.x),e=asin(clamp(d.y,-1.,1.));
  float ua=az/3.14159265;vec2 u=vec2(ua+uDrift,1.-clamp(e/1.5708,.004,1.)*.97);
  // 뒤쪽 이음매에서 미분이 튀지 않게
  vec2 dx=dFdx(u),dy=dFdy(u);float ub=fract(ua*.5)*2.;dx.x=min(abs(dx.x),abs(dFdx(ub)));dy.x=min(abs(dy.x),abs(dFdy(ub)));
  // 거울처럼 맞닿는 곳은 그림의 다른 자리로 덮어 좌우가 같아 보이지 않게 한다
  mk=smoothstep(.235,.165,abs(fract(u.x+.5)-.5)+(textureLod(uStrokes,vec2(ua*2.,e*1.1),0.).r-.5)*.13+(textureLod(uStrokes,vec2(ua*5.,e*2.6)+.3,0.).r-.5)*.06);
  vec2 p=d.xz/(d.y+.55)*.55+vec2(.5+uDrift,.34);float k=smoothstep(.85,1.25,e);
  vec3 c=vec3(0.);
  if(uW.x>.003)c+=uW.x*dome(uDay,u,p,k,dx,dy);if(uW.y>.003)c+=uW.y*dome(uGold,u,p,k,dx,dy);if(uW.z>.003)c+=uW.z*dome(uNgt,u,p,k,dx,dy)*.8;
  if(uW.w>.003)c=mix(c,dome(uSil,u,p,k,dx,dy)*mix(.75,.35,uNight),uW.w);
  c=pow(c,vec3(1.22))*1.95;
  // 해와 달: 붓으로 찍은 원과 번지는 빛
  float m=dot(d,uDisc),br=textureLod(uStrokes,d.xy*1.4+d.z,0.).r-.5;
  c+=uDiscC*(smoothstep(.99935,.99972,m+br*.0004)*mix(9.,2.2,uNight)+pow(sat1(m),700.)*1.3+pow(sat1(m),60.)*.26*(1.-uNight*.6)+pow(sat1(m),8.)*.10)*(1.-uW.w*.8);
  // 지평선의 안개
  vec3 fc=mix(uFogA,uFogB,pow(sat1(dot(d,uSun)*.5+.5),7.));c=mix(c,fc,exp(-max(e,0.)*13.)*.72);if(d.y<0.)c=mix(c,fc,sat1(-d.y*14.));
  // 먼 산: 그림 두 장을 거울처럼 이어 한 바퀴
  {float t=az/1.5708,v=1.-(e+.075)/.345;if(v>0.&&v<1.05){float f=abs(t);vec2 q=vec2(f,clamp(v,.004,.996));vec2 gx=vec2(min(abs(dFdx(q.x)),.01),dFdx(q.y)),gy=vec2(min(abs(dFdy(q.x)),.01),dFdy(q.y));
    float s=smoothstep(-.05,.05,t)*(1.-smoothstep(1.95,2.,f)*.5*sign(t))+smoothstep(1.95,2.,f)*.5*step(t,0.);
    vec4 A=textureGrad(uPa,q,gx,gy),B=textureGrad(uPb,q,gx,gy);vec4 pk=mix(B,A,clamp(s,0.,1.));
    vec3 lit=uSunCol*.24+uSkyCol*.5;vec3 pc=pk.rgb*lit*1.05;pc=mix(pc,fc,.42+.38*smoothstep(.25,.95,v));c=mix(c,pc,pk.a*(1.-uW.w*.35));}}
  gl_FragColor=vec4(c,1.);}`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.name = 'sky';
  }
  static async load() { const o = { mirror: true }; const [day, golden, night, silence, pa, pb] = await Promise.all([texture('art/sky_day.webp', o), texture('art/sky_golden.webp', o), texture('art/sky_night.webp', o), texture('art/sky_silence.webp', o), texture('art/peaks_a.webp', o), texture('art/peaks_b.webp', o)]); return new Sky({ day, golden, night, silence, pa, pb }); }
  get night() { return U.uNight.value; }
  update(dt: number) {
    this.hour = (this.hour + dt * this.rate) % 24; const h = this.hour; let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1].t <= h) i++;
    const a = KEYS[i], b = KEYS[i + 1], t = smooth(0, 1, (h - a.t) / (b.t - a.t)), mix = (c: { setRGB(r: number, g: number, b: number): unknown }, x: number[], y: number[], k = 1) => c.setRGB(lerp(x[0], y[0], t) * k, lerp(x[1], y[1], t) * k, lerp(x[2], y[2], t) * k);
    const s = this.storm; mix(U.uSunCol.value, a.sun, b.sun, 1 - s * 0.62); mix(U.uSkyCol.value, a.sky, b.sky, 1 - s * 0.18); mix(U.uGndCol.value, a.gnd, b.gnd, 1 - s * 0.3); mix(U.uFogA.value, a.fa, b.fa); mix(U.uFogB.value, a.fb, b.fb);
    if (s > 0) { U.uFogA.value.lerp(_c.setRGB(0.2, 0.22, 0.28), s * 0.75); U.uFogB.value.lerp(_c.setRGB(0.3, 0.29, 0.32), s * 0.75); }
    U.uNight.value = Math.max(lerp(a.night, b.night, t), s * 0.45); this.exposure = lerp(a.exp, b.exp, t);
    this.mat.uniforms.uW.value.set(lerp(a.w[0], b.w[0], t), lerp(a.w[1], b.w[1], t), lerp(a.w[2], b.w[2], t), s);
    // 해는 동쪽 산 위에서 떠서 남쪽 하늘을 지나 서쪽으로 진다. 밤에는 달이 비춘다
    const day = h > 5.2 && h < 19.9, q = day ? (h - 5.2) / 14.7 : ((h + 24 - 19.9) % 24) / 9.3, el = Math.sin(q * Math.PI), az = lerp(0.12, Math.PI - 0.12, q) + 0.42 * Math.tanh((q - 0.52) * 14) * el;
    const y = day ? lerp(0.1, 0.64, el) : lerp(0.3, 0.72, el), r = Math.sqrt(1 - y * y); this.disc.set(Math.cos(az) * r, y, Math.sin(az) * r * 0.8 + 0.12).normalize(); this.mat.uniforms.uDisc.value.copy(this.disc); this.mat.uniforms.uDiscC.value.copy(U.uSunCol.value).multiplyScalar(day ? 0.55 : 1.1);
    U.uSun.value.copy(this.disc); if (U.uSun.value.y < 0.24) { U.uSun.value.y = 0.24; U.uSun.value.normalize(); }
    this.mat.uniforms.uDrift.value += dt * 0.00035 * (1 + s * 6);
  }
}
const _c = new THREE.Color();
export const isNight = () => U.uNight.value > 0.6;
export const hourName = (h: number) => (h < 5 || h >= 20.4 ? '밤' : h < 8.6 ? '아침' : h < 16.4 ? '낮' : '저녁');
void clamp;
