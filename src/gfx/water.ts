import * as THREE from 'three';
import { PARS_F, U } from './paint.ts';
import { G, HEIGHT } from './terrain.ts';

/** 호수와 강. 수면은 y=0 한 장이고, 비친 모습은 낮은 해상도로 따로 그린다 */
export class Water {
  mesh: THREE.Mesh; mat: THREE.ShaderMaterial; rt: THREE.WebGLRenderTarget; cam = new THREE.PerspectiveCamera(); on = true;
  /** 물결 고리: x, z, 태어난 때, 세기 */
  rings = Array.from({ length: 12 }, () => new THREE.Vector4(0, 0, -99, 0)); private k = 0;
  constructor() {
    this.rt = new THREE.WebGLRenderTarget(512, 256, { type: THREE.HalfFloatType }); this.rt.texture.generateMipmaps = false;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { ...U, ...G, uMask: { value: 1 }, uRef: { value: this.rt.texture }, uRefM: { value: new THREE.Matrix4() }, uRefOn: { value: 1 }, uRings: { value: this.rings }, uDeep: { value: new THREE.Color(0.02, 0.112, 0.165) }, uShal: { value: new THREE.Color(0.08, 0.36, 0.36) } },
      vertexShader: 'varying vec3 vP;varying vec3 vN;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=vec3(0.,1.,0.);gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `${PARS_F}${HEIGHT}uniform sampler2D uRef;uniform mat4 uRefM;uniform float uRefOn;uniform vec4 uRings[12];uniform vec3 uDeep,uShal;
void main(){
  float bed=hAt(vP.xz);if(max(abs(vP.x),abs(vP.z))>819.)bed=-14.;float dep=max(0.,-bed);if(dep<=0.)discard;
  vec3 V=cameraPosition-vP;float L=length(V);V/=L;
  vec2 a=vP.xz*.055+vec2(uTime*.011,uTime*.007),b=vP.xz*.021-vec2(uTime*.006,-uTime*.004);float far=smoothstep(30.,320.,L),lo=max(0.,log2(L/45.));
  float h0=textureLod(uStrokes,a,lo).r+textureLod(uStrokes,b,lo).r*1.3;vec2 g=vec2(textureLod(uStrokes,a+vec2(.006,0.),lo).r+1.3*textureLod(uStrokes,b+vec2(.006,0.),lo).r,textureLod(uStrokes,a+vec2(0.,.006),lo).r+1.3*textureLod(uStrokes,b+vec2(0.,.006),lo).r)-h0;
  float hi=smoothstep(60.,260.,L*abs(V.y));g*=mix(1.,.35,far)*(1.-hi*.75);float foam=0.;
  for(int i=0;i<12;i++){vec4 r=uRings[i];float t=uTime-r.z;if(t<0.||t>3.2)continue;vec2 d=vP.xz-r.xy;float l=length(d),q=l-t*2.6*(.6+r.w*.5);float w=exp(-q*q*9.)*r.w*(1.-t/3.2);g+=d/max(l,.01)*w*.5*sin(q*9.);foam+=w*.7;}
  vec3 N=normalize(vec3(-g.x*1.5,1.,-g.y*1.5));
  // 붓으로 칠한 듯 가로로 길게 늘어지는 반사
  vec4 q=uRefM*vec4(vP,1.);vec2 ru=q.xy/q.w+vec2(N.x*.05,N.z*.09)*mix(1.4,.55,far);vec3 sky=mix(uFogA,uSkyCol,.35);vec3 ref=uRefOn>.5?texture2D(uRef,clamp(ru,.002,.998)).rgb:sky;
  float fr=.04+.96*pow(1.-sat1(dot(N,V)),4.2);fr=clamp(fr,.05,.9);
  float sh=shadowAt(vP,vec3(0.,1.,0.),1.);
  vec3 wc=mix(uShal,uDeep,1.-exp(-dep*.33));vec3 lit=uSunCol*.42*mix(.35,1.,sh)*max(.2,uSun.y)+uSkyCol*.5;vec3 body=wc*lit*1.35;body+=uShal*uSunCol*.10*smoothstep(.62,.95,h0*.5)*(1.-far);
  vec3 c=mix(body,ref,fr);
  vec3 H=normalize(uSun+V);float sp=pow(sat1(dot(N,H)),220.);c+=uSunCol*smoothstep(.25,.75,sp+.18*(h0*.45-.5))*2.2*sh*(1.-uNight*.4);
  // 물가의 거품
  float e=dep+.32*sin(uTime*.7+vP.x*.11+vP.z*.13)+(h0-1.15)*1.1;foam+=smoothstep(.55,.12,e)*.65+smoothstep(.16,0.,abs(e-1.15))*.24*(1.-far);
  c=mix(c,(uSunCol*.3*mix(.4,1.,sh)+uSkyCol*.62),sat1(foam)*.8);
  float al=smoothstep(0.,.35,dep);gl_FragColor=vec4(fogged(c,vP),al);}`,
      transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    });
    const g = new THREE.PlaneGeometry(2600, 2600, 26, 26); g.rotateX(-Math.PI / 2); this.mesh = new THREE.Mesh(g, this.mat); this.mesh.name = 'water'; this.mesh.renderOrder = 10; this.mesh.frustumCulled = false;
  }
  ring(x: number, z: number, s: number) { this.rings[this.k++ % 12].set(x, z, U.uTime.value, s); }
  size(w: number, h: number) { this.rt.setSize(Math.max(64, w | 0), Math.max(64, h | 0)); }
  /** 거울처럼 뒤집은 카메라로 비친 모습을 그린다 */
  reflect(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, hide: THREE.Object3D[]) {
    const c = this.cam; if (!this.on || cam.position.y < 0.05) { this.mat.uniforms.uRefOn.value = 0; return; } this.mat.uniforms.uRefOn.value = 1;
    c.copy(cam, false); _r.makeRotationFromQuaternion(cam.quaternion); _f.set(0, 0, -1).applyMatrix4(_r); _u.set(0, 1, 0).applyMatrix4(_r); _f.y *= -1; _u.y *= -1;
    c.position.set(cam.position.x, -cam.position.y, cam.position.z); c.up.copy(_u); _t.copy(c.position).add(_f); c.lookAt(_t); c.updateMatrixWorld(); c.projectionMatrix.copy(cam.projectionMatrix); c.projectionMatrixInverse.copy(cam.projectionMatrixInverse); c.layers.set(0); c.layers.enable(2); c.layers.disable(3);
    // 뒤집힌 카메라의 화면에서 그대로 찾아 읽는다
    this.mat.uniforms.uRefM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const vis = hide.map((o) => o.visible); hide.forEach((o) => (o.visible = false)); this.mesh.visible = false; U.uClip.value = -0.12; const p = r.getRenderTarget(); r.setRenderTarget(this.rt); r.clear(); r.render(scene, c); r.setRenderTarget(p); U.uClip.value = -1e4; this.mesh.visible = true; hide.forEach((o, i) => (o.visible = vis[i]));
  }
}
const _r = new THREE.Matrix4(), _f = new THREE.Vector3(), _u = new THREE.Vector3(), _t = new THREE.Vector3();
