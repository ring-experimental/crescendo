import * as THREE from 'three';
import { WORLD } from '../world/layout.ts';
import { KIT, LEAF } from './layers.ts';

/** 모든 재질이 함께 쓰는 값 */
export const U = {
  uTime: { value: 0 }, uBeat: { value: 0 }, uNight: { value: 0 }, uWind: { value: new THREE.Vector3(0.8, 0.3, 1) },
  uSun: { value: new THREE.Vector3(0.5, 0.7, 0.5) }, uSunCol: { value: new THREE.Color(2.4, 2.1, 1.7) }, uSkyCol: { value: new THREE.Color(0.55, 0.65, 0.85) }, uGndCol: { value: new THREE.Color(0.36, 0.32, 0.26) },
  uFogA: { value: new THREE.Color(0.6, 0.72, 0.86) }, uFogB: { value: new THREE.Color(1, 0.85, 0.65) }, /** 짙기, 높이에 따른 옅어짐, 기준 높이, 최대 */ uFogD: { value: new THREE.Vector4(0.00072, 0.011, 20, 0.86) },
  uShA: { value: null as THREE.Texture | null }, uShB: { value: null as THREE.Texture | null }, uShMA: { value: new THREE.Matrix4() }, uShMB: { value: new THREE.Matrix4() }, /** 가까운 칸 크기, 먼 칸 크기, 켬, 부드러움 */ uShP: { value: new THREE.Vector4(1 / 2048, 1 / 2048, 1, 1) },
  uTerSh: { value: null as THREE.Texture | null }, uStrokes: { value: null as THREE.Texture | null }, uHero: { value: new THREE.Vector3() }, uClip: { value: -1e4 },
  /** 가로등 빛 그림과 그 자리: 왼쪽 위, 1/크기, 높이 단위 */ uLamp: { value: null as THREE.Texture | null }, uLampR: { value: new THREE.Vector4(0, 0, 0, 200) },
};
export type UMap = Record<string, { value: unknown }>;

export const PARS_V = /* glsl */ `
uniform float uTime,uClip; uniform vec3 uWind,uHero;
varying vec3 vP; varying vec3 vN;
`;
export const PARS_F = /* glsl */ `
uniform vec3 uSun,uSunCol,uSkyCol,uGndCol,uFogA,uFogB,uHero; uniform vec4 uFogD,uShP; uniform float uTime,uNight,uBeat,uMask,uClip;
uniform highp sampler2DShadow uShA,uShB; uniform mat4 uShMA,uShMB; uniform sampler2D uTerSh,uStrokes,uLamp; uniform vec4 uLampR;
varying vec3 vP; varying vec3 vN;
float sat1(float x){return clamp(x,0.,1.);}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float brush(vec3 P){return textureLod(uStrokes,P.xz*.19+P.y*vec2(.13,.21),0.).r-.5;}
#ifndef SH_TAPS
#define SH_TAPS 8
#endif
float shadowAt(vec3 P,vec3 N,float ndl){
  float s=1.;
  if(uShP.z>.5){
    vec3 q=(uShMA*vec4(P+N*(.035+.07*(1.-ndl)),1.)).xyz;
    if(max(abs(q.x-.5),abs(q.y-.5))<.488&&q.z<1.&&q.z>0.){
      float r=uShP.x*uShP.w*1.35;s=0.;float a=h21(floor(gl_FragCoord.xy))*6.283;vec2 e=vec2(cos(a),sin(a));mat2 R=mat2(e.x,e.y,-e.y,e.x);
      s+=textureLod(uShA,vec3(q.xy+R*vec2(-.94,-.4)*r,q.z),0.);s+=textureLod(uShA,vec3(q.xy+R*vec2(.94,-.77)*r,q.z),0.);
      s+=textureLod(uShA,vec3(q.xy+R*vec2(-.1,.93)*r,q.z),0.);s+=textureLod(uShA,vec3(q.xy+R*vec2(.35,.3)*r,q.z),0.);
#if SH_TAPS>4
      s+=textureLod(uShA,vec3(q.xy+R*vec2(-.8,1.4)*r,q.z),0.);s+=textureLod(uShA,vec3(q.xy+R*vec2(1.5,.6)*r,q.z),0.);
      s+=textureLod(uShA,vec3(q.xy+R*vec2(-1.6,.3)*r,q.z),0.);s+=textureLod(uShA,vec3(q.xy+R*vec2(.2,-1.5)*r,q.z),0.);
      s*=.125;
#else
      s*=.25;
#endif
    }else{
      q=(uShMB*vec4(P+N*(.22+.3*(1.-ndl)),1.)).xyz;
      if(max(abs(q.x-.5),abs(q.y-.5))<.495&&q.z<1.&&q.z>0.){float r=uShP.y;s=.25*(textureLod(uShB,vec3(q.xy+vec2(-.5,-.5)*r,q.z),0.)+textureLod(uShB,vec3(q.xy+vec2(.5,-.5)*r,q.z),0.)+textureLod(uShB,vec3(q.xy+vec2(-.5,.5)*r,q.z),0.)+textureLod(uShB,vec3(q.xy+vec2(.5,.5)*r,q.z),0.));}
    }
  }
  float h=textureLod(uTerSh,P.xz/${WORLD.size.toFixed(1)}+.5,0.).r;
  return min(s,smoothstep(-1.5,2.5,P.y-h));
}
/** 밤에 켜지는 가로등이 비춘 빛 */
vec3 lamps(vec3 P,vec3 N,float br){
  if(uNight<.03)return vec3(0.);vec2 u=(P.xz-uLampR.xy)*uLampR.z;if(min(u.x,u.y)<0.||max(u.x,u.y)>1.)return vec3(0.);
  vec4 m=textureLod(uLamp,u,0.);if(m.b<.004)return vec3(0.);
  vec3 L=vec3((m.r*2.-1.)*11.5,m.a*uLampR.w-P.y,(m.g*2.-1.)*11.5);float d2=dot(L,L);
  float k=m.b/(1.+d2*.055)*sat1(dot(N,L)/sqrt(d2+.3)*.8+.25)*smoothstep(-7.,-1.,L.y);
  return vec3(4.6,2.45,.86)*smoothstep(.0,.62,k+br*.16*step(.03,k))*smoothstep(.1,.85,uNight);
}
/** 유화풍 명암: 빛과 그늘의 경계를 붓 자국이 흩트리고, 그늘은 하늘빛으로 차갑게 물든다 */
vec3 paint(vec3 alb,vec3 N,float ao,float thin,float gloss){
  vec3 V=normalize(cameraPosition-vP);float br=brush(vP);
  float ndl=dot(N,uSun);float l=smoothstep(-.05,.36,(ndl+thin*.5)/(1.+thin*.5)+br*.34);
  float sh=shadowAt(vP,N,sat1(ndl));sh=smoothstep(.12,.88,sh+br*.22*step(.01,sh)*step(sh,.99));
  float lit=l*sh;
  vec3 amb=mix(uGndCol,uSkyCol,N.y*.5+.5)*mix(.45,1.,ao)*(1.+(1.-lit)*vec3(.55,.62,.80)*(1.-uNight*.45));
  vec3 c=alb*(uSunCol*lit*mix(.75,1.,ao)+amb);
  c+=alb*uSunCol*(.09*sat1(.6-N.y*.6)*ao);
  c+=alb*uSunCol*(thin*.55*pow(sat1(dot(-V,uSun)),4.)*sh);
  c+=alb*lamps(vP,N,br)*mix(.6,1.,ao);
  vec3 H=normalize(uSun+V);c+=uSunCol*(gloss*smoothstep(.0,.4,pow(sat1(dot(N,H)),36.)+br*.12)*lit*.35);
  return c;
}
vec3 fogged(vec3 c,vec3 P){
  vec3 d=P-cameraPosition;float L=length(d);d/=max(L,1e-3);
  float ha=max(P.y-uFogD.z,0.)*uFogD.y,hb=max(cameraPosition.y-uFogD.z,0.)*uFogD.y,hf=abs(ha-hb)<.02?exp(-ha):(exp(-ha)-exp(-hb))/(hb-ha);float f=1.-exp(-pow(L*uFogD.x,1.3)*mix(.3,1.,hf));f=min(f,uFogD.w);
  float g=pow(sat1(dot(d,uSun)*.5+.5),7.);return mix(c,mix(uFogA,uFogB,g),f);
}
`;
/** 인스턴스와 뼈대까지 아우르는 정점 변환. P, N에 세계 좌표를 돌려준다 */
export const XFORM = /* glsl */ `
  vec4 lp=vec4(position,1.);vec3 ln=normal;
#ifdef USE_SKINNING
  {mat4 a=getBoneMatrix(skinIndex.x),b=getBoneMatrix(skinIndex.y),c=getBoneMatrix(skinIndex.z),d=getBoneMatrix(skinIndex.w);
  mat4 sk=skinWeight.x*a+skinWeight.y*b+skinWeight.z*c+skinWeight.w*d;lp=bindMatrixInverse*(sk*(bindMatrix*lp));ln=(bindMatrixInverse*(sk*(bindMatrix*vec4(ln,0.)))).xyz;}
#endif
#ifdef USE_INSTANCING
  lp=instanceMatrix*lp;{mat3 m=mat3(instanceMatrix);ln=m*(ln/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])));}
#endif
  vec4 wp=modelMatrix*lp;{mat3 m=mat3(modelMatrix);ln=m*(ln/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])));}
  ln=normalize(ln);
`;
/** 표정(모프)까지 */
export const XFORM_M = XFORM.replace('vec4 lp=vec4(position,1.);', 'vec3 transformed=position;\n#include <morphtarget_vertex>\nvec4 lp=vec4(transformed,1.);');
const base = (): UMap => ({ ...U, uMask: { value: 1 } });
/** 물에 비친 모습을 그릴 때 수면 아래를 잘라 낸다 */
const CLIP = 'if(vP.y<uClip)discard;';

export const TEX = { kit: { value: null as THREE.Texture | null }, leaf: { value: null as THREE.Texture | null } };

/** 건물·소품·바위 */
export function kitMaterial(opt: { mask?: number; glow?: number } = {}) {
  const m = new THREE.ShaderMaterial({
    uniforms: { ...base(), uKit: TEX.kit, uGlow: { value: opt.glow ?? 0 } },
    vertexShader: `${PARS_V}attribute vec4 lay;varying vec2 vUv;flat varying vec4 vL;void main(){${XFORM}vP=wp.xyz;vN=ln;vUv=uv;vL=lay;gl_Position=projectionMatrix*viewMatrix*wp;}`,
    fragmentShader: `${PARS_F}uniform sampler2DArray uKit;uniform float uGlow;varying vec2 vUv;flat varying vec4 vL;
void main(){${CLIP}
  vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;float L=floor(vL.x+.5);vec3 T=vL.yzw/255.;T*=T;
  vec3 a;float gl=.05;vec3 e=vec3(0.);
  vec3 tx=texture(uKit,vec3(vUv,L)).rgb;
  if(L==${KIT.plaster}.){float k=lum(tx)/.42;a=T*mix(1.,k,.9);a*=mix(vec3(1.),vec3(.8,.72,.66),smoothstep(.55,.9,textureLod(uStrokes,vP.xz*.06+vP.y*.09,0.).r));}
  else if(L==${KIT.glass}.){
    // 유리: 낮에는 하늘을 비추고 밤에는 군데군데 불이 켜진다
    vec3 V=normalize(cameraPosition-vP);float f=.25+.75*pow(1.-sat1(dot(N,V)),3.);a=mix(vec3(.05,.07,.1),uSkyCol*.5,f);gl=1.2;
    float r=h21(floor(vP.xz*.45)+floor(vP.y*.4)*7.);e=vec3(1.9,1.05,.38)*smoothstep(.2,.8,uNight)*step(.42,r)*(.8+.2*sin(uTime*1.7+r*40.));}
  else if(L==${KIT.tiles}.){a=tx*T;a*=.82+.36*textureLod(uStrokes,vP.xz*.045+vP.y*.03,0.).r;}
  else if(L==${KIT.ashlar}.){a=tx*T*.62;a*=mix(vec3(1.04,1.,.95),vec3(.84,.84,.9),smoothstep(.45,.85,textureLod(uStrokes,vP.xz*.05+vP.y*vec2(.045,.06),0.).r));}
  else a=tx*T;
  a*=.9+.2*brush(vP*.35+3.);
  if(L==${KIT.rocks}.||L==${KIT.pathrocks}.)a=mix(a,vec3(lum(a))*vec3(1.05,1.02,.98),.5)*2.3+vec3(.02,.021,.018);
  float ao=1.;
  vec3 c=paint(a,N,ao,0.,gl)+e+a*uGlow;
  gl_FragColor=vec4(fogged(c,vP),uMask);
}`,
  });
  if (opt.mask != null) m.uniforms.uMask = { value: opt.mask };
  return m;
}
const SWAY = /* glsl */ `
  // 바람: 잎과 가지가 높이에 따라 흔들린다
  {vec3 o=vec3(0.);
#ifdef USE_INSTANCING
  o=instanceMatrix[3].xyz;
#endif
  float hgt=max(0.,wp.y-o.y-uSwayY);float ph=dot(o.xz,vec2(.13,.17));float g=sin(uTime*1.1+ph)+.5*sin(uTime*2.3+ph*2.7);
  float k=hgt*hgt*.0011*uSway;wp.xz+=uWind.xy*g*k*uWind.z;
  if(uFlut>0.){float f=sin(uTime*4.3+dot(wp.xyz,vec3(1.7,2.3,1.9)))*uFlut*uWind.z;wp.xyz+=vec3(f,f*.4,-f*.7)*smoothstep(0.,1.5,hgt);}}
`;
/** 잎·꽃·풀 (구멍 뚫린 질감) */
export function leafMaterial(opt: { sway?: number; flutter?: number; swayY?: number; tints?: Record<number, [number, number, number]>; bend?: boolean } = {}) {
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...base(), uLeaf: TEX.leaf, uSway: { value: opt.sway ?? 0 }, uSwayY: { value: opt.swayY ?? 0 }, uFlut: { value: opt.flutter ?? 0 }, uFade: { value: new THREE.Vector2(1e5, 1e6) } },
    vertexShader: `${PARS_V}attribute vec4 lay;
uniform float uSway,uFlut,uSwayY;varying vec2 vUv;flat varying vec4 vL;varying vec3 vC;varying float vH;void main(){${XFORM}${SWAY}
  vC=vec3(1.);
#ifdef USE_INSTANCING_COLOR
  vC=instanceColor;
#endif
  vP=wp.xyz;vN=ln;vUv=uv;vL=lay;vH=position.y;gl_Position=projectionMatrix*viewMatrix*wp;}`,
    fragmentShader: `${PARS_F}uniform sampler2DArray uLeaf;uniform vec2 uFade;varying vec2 vUv;flat varying vec4 vL;varying vec3 vC;varying float vH;
${LEAF_COL}
void main(){${CLIP}
  float L=floor(vL.x+.5);vec4 t=texture(uLeaf,vec3(vUv,L));
  float dF=length(vP-cameraPosition);if(dF>uFade.x&&h21(gl_FragCoord.xy)<(dF-uFade.x)/(uFade.y-uFade.x))discard;
  if(L>2.5){float a=t.a;a=(a-.42)/max(fwidth(a),1e-3)+.5;if(a<.5)discard;
    // 카메라와 주인공 사이를 가리는 잎은 성글게 비운다
    vec3 ax=uHero+vec3(0.,1.15,0.)-cameraPosition;float al=length(ax);if(al<12.&&dF<al){ax/=al;float s=dot(vP-cameraPosition,ax);if(s<al-.5&&h21(gl_FragCoord.xy)>smoothstep(.5,1.3,length(vP-cameraPosition-ax*s)))discard;}}
  vec3 N=normalize(vN);float thin=0.,ao=1.;vec3 a=leafCol(L,t.rgb,vL.yzw/255.,vC,thin,ao);
  if(L>2.5){if(!gl_FrontFacing&&L!=${LEAF.leaf}.&&L!=${LEAF.leaf_pine}.&&L!=${LEAF.leaf_twist}.)N=-N;N=normalize(mix(N,vec3(0.,1.,0.),L>=${LEAF.plants}.?.55:.1));}else if(!gl_FrontFacing)N=-N;
  vec3 c=paint(a,N,ao,thin,0.);gl_FragColor=vec4(fogged(c,vP),uMask);
}`,
  });
  return m;
}
/** 잎의 색. 나무의 잎 그림은 흰색이라 여기서 물들인다 */
export const LEAF_COL = /* glsl */ `
vec3 leafCol(float L,vec3 t,vec3 T,vec3 C,inout float thin,inout float ao){
  float w=textureLod(uStrokes,vP.xz*.11+vP.y*.07,0.).r;
  if(L==${LEAF.leaf}.){thin=.85;return mix(vec3(.105,.175,.048),vec3(.31,.345,.085),w)*(.6+.55*t)*C;}
  if(L==${LEAF.leaf_twist}.){thin=.85;return mix(vec3(.38,.13,.04),vec3(.64,.33,.075),w)*(.6+.5*t)*C;}
  if(L==${LEAF.leaf_pine}.){thin=.35;return mix(vec3(.042,.112,.05),vec3(.145,.235,.075),w)*(.65+.5*t)*C;}
  if(L==${LEAF.vine}.){thin=.6;return T*mix(.75,1.4,w)*(.55+.6*t)*C;}
  if(L==${LEAF.grass}.){thin=.7;return vec3(.22,.32,.085)*C;}
  if(L<2.5){vec3 b=t*T*T;return mix(b,vec3(dot(b,vec3(.33)))*vec3(1.16,1.,.86),.62)*.92;}
  thin=.6;return t*C;
}`;

/** 그림자만 그리는 재질 */
export function depthMaterial(kind: 'solid' | 'leaf' | 'skin', src?: THREE.ShaderMaterial) {
  if (kind === 'skin') return new THREE.ShaderMaterial({ colorWrite: false, uniforms: {}, side: THREE.DoubleSide, vertexShader: `#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
void main(){${XFORM_M}gl_Position=projectionMatrix*viewMatrix*wp;}`, fragmentShader: 'void main(){gl_FragColor=vec4(1.);}' });
  if (kind === 'solid') return new THREE.ShaderMaterial({ colorWrite: false, uniforms: {}, side: THREE.DoubleSide, vertexShader: `varying vec3 vP;
${''}void main(){${XFORM}gl_Position=projectionMatrix*viewMatrix*wp;}`, fragmentShader: 'void main(){gl_FragColor=vec4(1.);}' });
  return new THREE.ShaderMaterial({
    colorWrite: false, side: THREE.DoubleSide, uniforms: { uTime: U.uTime, uWind: U.uWind, uHero: U.uHero, uClip: U.uClip, uLeaf: TEX.leaf, uSway: src!.uniforms.uSway, uSwayY: src!.uniforms.uSwayY, uFlut: src!.uniforms.uFlut },
    vertexShader: `${PARS_V}attribute vec4 lay;uniform float uSway,uFlut,uSwayY;varying vec2 vUv;flat varying float vLa;void main(){${XFORM}${SWAY}vUv=uv;vLa=lay.x;gl_Position=projectionMatrix*viewMatrix*wp;}`,
    fragmentShader: `uniform sampler2DArray uLeaf;varying vec2 vUv;flat varying float vLa;void main(){float L=floor(vLa+.5);if(L>2.5&&textureLod(uLeaf,vec3(vUv,L),1.).a<.4)discard;gl_FragColor=vec4(1.);}`,
  });
}
/** 옷자락이 뒤틀려 법선이 보는 쪽과 반대로 누운 곳에서는 화면에 보이는 실제 면의 방향을 쓴다. 그러지 않으면 가장자리 빛이 천 전체에 켜져 허옇게 뜬다. 깃털은 바로 그 빛으로 결이 보이므로 날개가 있는 인물에는 쓰지 않는다 */
const TWIST = '{vec3 W=normalize(cameraPosition-vP),G=cross(dFdx(vP),dFdy(vP));N=normalize(mix(N,G*sign(dot(G,W))/max(length(G),1e-12),sat1(dot(N,W)*-6.)*.98));}';
/** 뼈대가 있거나 없는 등장인물. cloth는 다리에 밀려 뒤틀리는 옷자락이 있다는 뜻 */
export function charMaterial(opt: { map?: THREE.Texture | null; color?: THREE.Color; rough?: number; glow?: THREE.Color | null; mask?: number; vcol?: boolean; side?: THREE.Side; alphaTest?: number; tint?: { value: THREE.Color }; cloth?: boolean }) {
  const m = new THREE.ShaderMaterial({
    side: opt.side ?? THREE.FrontSide,
    uniforms: { ...base(), uMask: { value: opt.mask ?? 0 }, uMap: { value: opt.map ?? null }, uCol: { value: opt.color ?? new THREE.Color(1, 1, 1) }, uGlow: { value: opt.glow ?? new THREE.Color(0, 0, 0) }, uGloss: { value: opt.rough != null ? (1 - opt.rough) * 1.2 : 0.25 }, uFlash: { value: new THREE.Vector4(1, 1, 1, 0) }, uTint: opt.tint ?? { value: new THREE.Color(1, 1, 1) }, uRim: { value: 1 }, uDis: { value: 0 } },
    vertexShader: `#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
${PARS_V}varying vec2 vUv;varying vec3 vC;${opt.vcol ? 'attribute vec3 color;' : ''}void main(){${XFORM_M}vP=wp.xyz;vN=ln;vUv=uv;vC=${opt.vcol ? 'color' : 'vec3(1.)'};gl_Position=projectionMatrix*viewMatrix*wp;}`,
    fragmentShader: `${PARS_F}${opt.map ? 'uniform sampler2D uMap;' : ''}uniform vec3 uCol,uGlow,uTint;uniform float uGloss,uRim,uDis;uniform vec4 uFlash;varying vec2 vUv;varying vec3 vC;
void main(){${CLIP}
  vec4 t=${opt.map ? 'texture2D(uMap,vUv)' : 'vec4(1.)'};${opt.alphaTest ? `if(t.a<${opt.alphaTest.toFixed(2)})discard;` : ''}
  float ed=0.;if(uDis>0.){float n=textureLod(uStrokes,vP.xy*.55+vP.z*.4,0.).r;float k=n*.8+.1-uDis*1.1;if(k<0.)discard;ed=smoothstep(.09,0.,k);}
  vec3 a=t.rgb*uCol*uTint*vC;vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;${opt.cloth ? TWIST : ''}
  vec3 c=paint(a,N,1.,.08,uGloss);c/=1.+max(0.,dot(c,vec3(.3,.59,.11))-.36)*.85;vec3 V=normalize(cameraPosition-vP);
  float fr=pow(1.-sat1(dot(N,V)),3.5);c+=(uSkyCol*.55+uSunCol*.22*sat1(dot(N,uSun)+.5))*fr*uRim*(.35+a);
  c+=uGlow*t.rgb;c+=vec3(1.6,.9,.3)*ed*2.;c=mix(c,uFlash.rgb,uFlash.a);
  gl_FragColor=vec4(fogged(c,vP),uMask);
}`,
  });
  return m;
}
/** 스스로 빛나는 것 (더하기). 알파 가면은 건드리지 않고 0쪽으로 끌어 색을 지킨다 */
export const addBlend = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, transparent: true, depthWrite: false } as const;
/** 겹쳐 칠하기 */
export const overBlend = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, transparent: true, depthWrite: false } as const;
