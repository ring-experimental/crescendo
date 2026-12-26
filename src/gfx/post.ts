/** 화면 후처리 셰이더 모음 */
export const VS = 'varying vec2 vU;void main(){vU=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const DEPTH = `uniform highp sampler2D tDepth;uniform vec4 uNF;uniform vec2 uTan;
float linD(vec2 u){float z=textureLod(tDepth,u,0.).r;return uNF.x*uNF.y/(uNF.y-(uNF.y-uNF.x)*z);}
`;
/** 구석과 틈의 어둠 */
export const AO = `${DEPTH}varying vec2 vU;uniform vec2 uPx;
vec3 vp(vec2 u){float d=linD(u);return vec3((u*2.-1.)*uTan*d,-d);}
void main(){vec3 P=vp(vU);if(-P.z>240.){gl_FragColor=vec4(1.);return;}
  vec3 a=vp(vU+vec2(uPx.x,0.)),b=vp(vU-vec2(uPx.x,0.)),c=vp(vU+vec2(0.,uPx.y)),d=vp(vU-vec2(0.,uPx.y));
  vec3 dx=abs(a.z-P.z)<abs(b.z-P.z)?a-P:P-b,dy=abs(c.z-P.z)<abs(d.z-P.z)?c-P:P-d;vec3 N=normalize(cross(dx,dy));
  float R=mix(.75,3.4,smoothstep(8.,120.,-P.z));float sr=min(R/(-P.z*uTan.y)*.5,.12);vec2 q=mod(gl_FragCoord.xy,4.);float ph=(q.x*4.+q.y)*.3927+q.y*1.3;float o=0.;
  for(int i=0;i<10;i++){float f=(float(i)+.5)/10.;float an=ph+f*14.2;vec2 u=vU+vec2(cos(an)*uTan.y/uTan.x,sin(an))*f*sr;vec3 v=vp(u)-P;float vv=dot(v,v),vn=dot(v,N)-.012*-P.z*.4;float t=max(0.,R*R-vv)/(R*R);o+=t*t*t*max(0.,vn/(sqrt(vv)+.02));}
  // 옷깃 속처럼 좁은 틈도 새까맣게 지워지지 않고 제 색이 비치도록, 0.5 아래는 0.35에서 부드럽게 멈춘다
  float s=1.-o*.30;gl_FragColor=vec4(s<.5?.35+.15*exp((s-.5)/.15):min(s,1.),0.,0.,1.);}`;
export const AOBLUR = `${DEPTH}varying vec2 vU;uniform sampler2D tA;uniform vec2 uPx;void main(){float d=linD(vU),s=0.,w=0.;for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){vec2 u=vU+(vec2(x,y)+.5)*uPx;float k=max(.001,1.-abs(linD(u)-d)/(d*.04+.05));s+=textureLod(tA,u,0.).r*k;w+=k;}gl_FragColor=vec4(s/w,0.,0.,1.);}`;
export const BRIGHT = `varying vec2 vU;uniform sampler2D tA;uniform vec2 uPx;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(float(i&1)-.5,float(i>>1)-.5)*uPx;vec3 s=min(textureLod(tA,vU+o,0.).rgb,vec3(24.));float m=max(s.r,max(s.g,s.b));c+=s*smoothstep(1.05,2.6,m)/(1.+m*.12);}gl_FragColor=vec4(c*.25,1.);}`;
export const DOWN = `varying vec2 vU;uniform sampler2D tA;uniform vec2 uPx;void main(){vec3 c=textureLod(tA,vU,0.).rgb*4.;c+=textureLod(tA,vU+uPx*vec2(-1.,-1.),0.).rgb+textureLod(tA,vU+uPx*vec2(1.,-1.),0.).rgb+textureLod(tA,vU+uPx*vec2(-1.,1.),0.).rgb+textureLod(tA,vU+uPx,0.).rgb;gl_FragColor=vec4(c*.125,1.);}`;
export const UP = `varying vec2 vU;uniform sampler2D tA,tB;uniform vec2 uPx;uniform float uK;void main(){vec3 c=vec3(0.);c+=textureLod(tA,vU+uPx*vec2(-2.,0.),0.).rgb+textureLod(tA,vU+uPx*vec2(2.,0.),0.).rgb+textureLod(tA,vU+uPx*vec2(0.,2.),0.).rgb+textureLod(tA,vU+uPx*vec2(0.,-2.),0.).rgb;c+=2.*(textureLod(tA,vU+uPx*vec2(-1.,1.),0.).rgb+textureLod(tA,vU+uPx*vec2(1.,1.),0.).rgb+textureLod(tA,vU+uPx*vec2(1.,-1.),0.).rgb+textureLod(tA,vU+uPx*vec2(-1.,-1.),0.).rgb);gl_FragColor=vec4(c/12.*uK+textureLod(tB,vU,0.).rgb,1.);}`;

/** 침묵한 땅은 종이 위의 연필 스케치로, 되찾은 땅은 유화로 */
export const COMPOSE = `${DEPTH}varying vec2 vU;uniform sampler2D tScene,tAO,tBloom,uStrokes;uniform mat4 uInv;uniform vec3 uEye,uSunS;uniform vec2 uPx,uPan;uniform vec4 uZone[12];uniform vec4 uWave;uniform float uSil,uExp,uTime,uSat,uAOk,uRay;uniform vec3 uFlashC;
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec3 tone(vec3 x){x*=uExp*.5;x=(x*(2.36*x+.05))/(x*(2.3*x+.62)+.13);return clamp(x,0.,1.);}
vec3 enc(vec3 c){return mix(12.92*c,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));}
float silence(vec3 P){float e=(textureLod(uStrokes,P.xz*.0052+P.y*.0031,0.).r-.5)*62.+(textureLod(uStrokes,P.xz*.027+P.y*.021,0.).r-.5)*20.;float s=1.;
  for(int i=0;i<12;i++){vec4 z=uZone[i];if(z.z<=0.)continue;float k=min(1.,z.z/70.);s=min(s,smoothstep(z.z-9.*k,z.z+3.*k,distance(P.xz,z.xy)+e*k));}return s*uSil;}
void main(){
  vec4 sc=textureLod(tScene,vU,0.);float z=textureLod(tDepth,vU,0.).r;float d=linD(vU);
  vec4 wp=uInv*vec4(vU*2.-1.,z*2.-1.,1.);vec3 P=wp.xyz/wp.w;vec3 dir=normalize(P-uEye);bool sky=z>=.99999;if(sky)P=uEye+dir*620.;
  float s=silence(P)*sc.a;float ao=mix(1.,textureLod(tAO,vU,0.).r,uAOk*(sky?0.:1.));
  vec3 c=sc.rgb*mix(vec3(ao),vec3(1.),ao*.0);
  // 소리의 물결이 지나가는 자리
  float wv=0.;if(uWave.w>0.){float q=distance(P.xz,uWave.xy)-uWave.z;wv=exp(-q*q/(q<0.?520.:14.))*uWave.w;}
  c+=textureLod(tBloom,vU,0.).rgb*.085;
  // 해에서 뻗는 빛줄기
  if(uRay>0.&&uSunS.z>0.){vec2 dl=(uSunS.xy-vU)/14.;float g=0.;float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5);for(int i=0;i<14;i++){vec2 q=vU+dl*(float(i)+j)*.85;g+=step(.99999,textureLod(tDepth,clamp(q,0.,1.),0.).r)*(1.-float(i)/14.);}float f=pow(max(0.,1.-length((uSunS.xy-vU)*vec2(uTan.x/uTan.y,1.))*.85),2.);c+=uFlashC*(g/14.)*f*uRay*(1.-s);}
  vec3 col=enc(tone(c));
  // 형광빛 도는 풀색을 유화 물감의 올리브빛으로 끌어내린다
  {float gx=max(0.,col.g-max(col.r*.9,col.b));col.g-=gx*.30;col.r+=gx*.05;col.b+=gx*.10;}
  col=mix(col,col*col*(3.-2.*col),.30);float sat=lum(col);col=mix(vec3(sat),col,uSat);
  // 그림자는 조금 차갑게, 밝은 곳은 따뜻하게
  col=mix(col,col*vec3(.93,.97,1.07),smoothstep(.42,.0,sat)*.6);col=mix(col,col*vec3(1.035,1.0,.94),smoothstep(.5,1.,sat)*.6);
  if(s>.002){
    float L=lum(enc(tone(sc.rgb*1.12)));if(sky)L=mix(.92,L,.42);else{L=mix(L,L*ao*ao,.8);L=mix(L,smoothstep(.10,.80,L),.7);}
    // 윤곽: 깊이의 꺾임과 밝기의 경계
    vec2 w=uPx*mix(1.35,.9,smoothstep(20.,200.,d));float i0=1./d,i1=1./linD(vU+vec2(w.x,0.)),i2=1./linD(vU-vec2(w.x,0.)),i3=1./linD(vU+vec2(0.,w.y)),i4=1./linD(vU-vec2(0.,w.y));
    float e=max(abs(i1+i2-2.*i0),abs(i3+i4-2.*i0))/i0;e=sky?smoothstep(.02,.4,max(max(i1,i2),max(i3,i4))*300.):smoothstep(.018,.085,e);
    #define LT(o) lum(enc(tone(textureLod(tScene,vU+o,0.).rgb)))
    float l1=LT(vec2(w.x,0.)),l2=LT(vec2(-w.x,0.)),l3=LT(vec2(0.,w.y)),l4=LT(vec2(0.,-w.y));float ce=length(vec2(l1-l2,l3-l4));e=max(e,smoothstep(.085,.34,ce)*(sky?.2:.7));
    vec2 hp=(gl_FragCoord.xy+uPan)*(1080.*uPx.y);float wob=(textureLod(uStrokes,hp*.0021,0.).r-.5);
    float n=textureLod(uStrokes,hp*.0043+.4,0.).r;vec3 paper=vec3(.925,.885,.805)*(.95+.09*n);
    float h1=smoothstep(.62,.2,abs(fract(dot(hp,vec2(.105,.081))+wob*1.6)-.5)*2.+(L-.30)*2.6),h2=smoothstep(.62,.2,abs(fract(dot(hp,vec2(-.075,.118))+wob*1.3)-.5)*2.+(L-.15)*3.4),h3=smoothstep(.6,.2,abs(fract(dot(hp,vec2(.02,.15))+wob)-.5)*2.+(L-.50)*2.2);
    float fd=smoothstep(520.,40.,d);float hat=max(max(h1*.62,h2*.7),h3*.34)*(sky?.25:mix(.45,1.,fd));
    vec3 inkc=mix(vec3(.17,.15,.17),vec3(.40,.38,.40),smoothstep(60.,600.,d));vec3 k=paper*mix(.80,1.03,smoothstep(.02,.62,L));k=mix(k,inkc,hat*.62);k=mix(k,inkc,e*mix(.62,.95,n)*(sky?.35:1.));
    // 색이 아주 조금만 남아 있다
    k=mix(k,k*mix(vec3(1.),col/max(.08,lum(col)),.5),.16);
    // 되찾은 땅과 닿는 자리: 젖은 물감의 테두리
    float rim=smoothstep(0.,.35,s)*smoothstep(1.,.45,s);col=mix(col,k,smoothstep(.25,.75,s));col=mix(col,col*vec3(.80,.72,.62),rim*.55);
  }
  col+=vec3(1.,.78,.36)*wv*.75;
  gl_FragColor=vec4(clamp(col,0.,1.),mix(.32,1.,sc.a)*(1.-.45*s));}`;
export const TENSOR = `varying vec2 vU;uniform sampler2D tA;uniform vec2 uPx;void main(){
  #define T(x,y) textureLod(tA,vU+vec2(x,y)*uPx,0.).rgb
  vec3 a=T(-1.,-1.),b=T(0.,-1.),c=T(1.,-1.),d=T(-1.,0.),e=T(1.,0.),f=T(-1.,1.),g=T(0.,1.),h=T(1.,1.);vec3 sx=(c+2.*e+h-a-2.*d-f)*.25,sy=(f+2.*g+h-a-2.*b-c)*.25;gl_FragColor=vec4(dot(sx,sx),dot(sy,sy),dot(sx,sy),1.);}`;
export const TBLUR = `varying vec2 vU;uniform sampler2D tA;uniform vec2 uPx;uniform float uLast;void main(){vec3 g=vec3(0.);float w=0.;for(int i=-4;i<=4;i++){float k=exp(-float(i*i)*.11);g+=textureLod(tA,vU+uPx*float(i)*1.35,0.).rgb*k;w+=k;}g/=w;if(uLast<.5){gl_FragColor=vec4(g,1.);return;}
  float q=sqrt(max(0.,(g.y-g.x)*(g.y-g.x)+4.*g.z*g.z)),l1=.5*(g.y+g.x+q),l2=.5*(g.y+g.x-q);vec2 v=vec2(l1-g.x,-g.z);vec2 t=length(v)>1e-7?normalize(v):vec2(0.,1.);gl_FragColor=vec4(t,-atan(t.y,t.x),(l1+l2>1e-7)?(l1-l2)/(l1+l2):0.);}`;
/** 결을 따라가는 붓질 필터 (비등방 구와하라) */
export const KUWA = `varying vec2 vU;uniform sampler2D tA,tT;uniform vec2 uPx;uniform float uR;void main(){
  vec4 o0=textureLod(tA,vU,0.);vec4 t=textureLod(tT,vU,0.);float R=max(2.,uR*o0.a);float a=R*clamp(1.+t.w,.1,2.),b=R*clamp(1./(1.+t.w),.1,2.);float cp=cos(t.z),sp=sin(t.z);
  mat2 SR=mat2(cp*.5/a,sp*.5/b,-sp*.5/a,cp*.5/b);int mx=int(sqrt(a*a*cp*cp+b*b*sp*sp)),my=int(sqrt(a*a*sp*sp+b*b*cp*cp));
  float zt=2./R*.75,zc=.58,ss=sin(zc),et=(zt+cos(zc))/(ss*ss);vec4 m[8];vec3 s[8];for(int k=0;k<8;k++){m[k]=vec4(0.);s[k]=vec3(0.);}
  for(int y=-my;y<=my;y++)for(int x=-mx;x<=mx;x++){vec2 v=SR*vec2(x,y);float vv=dot(v,v);if(vv>.25)continue;vec3 c=textureLod(tA,vU+vec2(x,y)*uPx,0.).rgb;float w[8];
    float vx=zt-et*v.x*v.x,vy=zt-et*v.y*v.y;w[0]=max(0.,v.y+vx);w[2]=max(0.,-v.x+vy);w[4]=max(0.,-v.y+vx);w[6]=max(0.,v.x+vy);vec2 u=.70710678*vec2(v.x-v.y,v.x+v.y);vx=zt-et*u.x*u.x;vy=zt-et*u.y*u.y;w[1]=max(0.,u.y+vx);w[3]=max(0.,-u.x+vy);w[5]=max(0.,-u.y+vx);w[7]=max(0.,u.x+vy);
    float sm=0.;for(int k=0;k<8;k++){w[k]*=w[k];sm+=w[k];}float g=exp(-3.125*vv)/max(sm,1e-5);for(int k=0;k<8;k++){float q=w[k]*g;m[k]+=vec4(c*q,q);s[k]+=c*c*q;}}
  vec4 o=vec4(0.);for(int k=0;k<8;k++){float iw=1./max(m[k].w,1e-5);vec3 c=m[k].rgb*iw;vec3 v=abs(s[k]*iw-c*c);float g=v.r+v.g+v.b;float w=1./(1.+pow(900.*g,4.));o+=vec4(c*w,w);}
  gl_FragColor=vec4(o.rgb/o.w,o0.a);}`;
/** 가벼운 붓질 필터 (네 갈래 구와하라). 침묵한 땅의 펜 선은 건드리지 않는다 */
export const KUWA4 = `varying vec2 vU;uniform sampler2D tA;uniform vec2 uPx;uniform float uR;void main(){vec4 o0=textureLod(tA,vU,0.);int R=o0.a>.74?int(uR):o0.a>.62?min(2,int(uR)):o0.a>.4?0:1;if(R==0){gl_FragColor=o0;return;}float n=float((R+1)*(R+1));vec3 best=o0.rgb;float bv=1e9;for(int q=0;q<4;q++){vec2 sg=vec2(q&1,q>>1)*2.-1.;vec3 m=vec3(0.),s=vec3(0.);for(int y=0;y<=R;y++)for(int x=0;x<=R;x++){vec3 c=textureLod(tA,vU+vec2(x,y)*sg*uPx,0.).rgb;m+=c;s+=c*c;}m/=n;s=abs(s/n-m*m);float v=s.r+s.g+s.b;if(v<bv){bv=v;best=m;}}gl_FragColor=vec4(best,o0.a);}`;
/** 마무리: 물감의 두께, 캔버스 결, 가장자리 어둠, 화면 효과 */
export const FINAL = `varying vec2 vU;uniform sampler2D tA,uStrokes;uniform vec2 uPx,uPan;uniform float uTime,uImp,uVig,uFade,uBeatF,uHurt,uSharp;uniform vec3 uFadeC,uTintC;uniform vec2 uShake;
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
void main(){vec2 u=vU+uShake;vec4 A=textureLod(tA,u,0.);vec3 c=A.rgb;
  vec3 r=textureLod(tA,u+vec2(uPx.x,0.),0.).rgb,l=textureLod(tA,u-vec2(uPx.x,0.),0.).rgb,t=textureLod(tA,u+vec2(0.,uPx.y),0.).rgb,b=textureLod(tA,u-vec2(0.,uPx.y),0.).rgb;
  c=clamp(c+(c*4.-r-l-t-b)*.25*uSharp,0.,1.);
  vec2 q=(vU/uPx+uPan)*(1080.*uPx.y);vec2 k=q*.0024;float h=textureLod(uStrokes,k,0.).r,hx=textureLod(uStrokes,k+vec2(.0022,0.),0.).r,hy=textureLod(uStrokes,k+vec2(0.,.0022),0.).r;
  vec2 g=vec2(lum(r)-lum(l),lum(t)-lum(b))*.62+vec2(hx-h,hy-h)*.17*smoothstep(.15,.6,A.a);float rel=dot(g,vec2(-.62,.78));float str=uImp*mix(.35,1.,A.a);
  c*=1.+clamp(rel,-.22,.22)*str*1.15;c+=max(0.,rel-.05)*str*.35;
  float wv=(sin(q.x*1.55)*sin(q.y*1.55))*.5;c*=1.+wv*.018*str;
  vec2 p=vU*2.-1.;float vg=dot(p*vec2(.82,.95),p*vec2(.82,.95));c*=1.-uVig*smoothstep(.35,1.9,vg);
  c=mix(c,c*vec3(1.16,.55,.5),uHurt*smoothstep(.25,1.5,vg));c+=uTintC*uBeatF*smoothstep(.5,1.9,vg);
  c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)-.5)/255.;
  gl_FragColor=vec4(mix(c,uFadeC,uFade),1.);}`;
