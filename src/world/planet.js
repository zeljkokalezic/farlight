// Planets: GPU-baked height/albedo/cloud cubemaps, detail synthesis, physically based atmosphere shell, rings.
import * as THREE from 'three';
import { bakeCube, bakeTex } from '../gfx/bake.js';
import { NOISE } from '../gfx/glsl.js';

const TERRA = NOISE + /* glsl */`
uniform float uSeed,uSea,uIce,uDry,uCrater; uniform vec3 cLow,cMid,cHigh,cVeg;
float craters(vec3 p){ float h=0.0,a=1.0; for(int i=0;i<4;i++){ vec3 q=p*(2.5*pow(2.1,float(i)))+uSeed; vec2 w=worley(q); float r=w.x*1.55; float k=hash13(ivec3(floor(q*0.5)))*0.5+0.5; h+=a*k*(smoothstep(0.0,0.75,r)*0.9-0.9+0.35*exp(-pow((r-0.8)*6.0,2.0)))*step(r,1.4); a*=0.55; } return h; }
float height(vec3 d){ vec3 p=d*1.35+uSeed; vec3 w=vfbm(p*0.9,5); float c=fbmG(p+w*0.75,8,0.54); float m=ridged(d*3.6+w*0.8+uSeed,8); float mk=smoothstep(-0.02,0.35,c+0.12*fbm(p*3.0,3)); float h=c*0.85+m*mk*0.48-0.10+fbm(d*22.0+uSeed,5)*0.05; h=mix(h,h*0.35,min(uCrater,1.0)); h+=craters(d)*uCrater*0.22; return h-uSea; }
`;
const TERRA_A = TERRA + /* glsl */`
vec4 bake(vec3 d){ float h=height(d); float hr=h+min(uSea,0.0); float lat=abs(d.y); vec3 w=vfbm(d*4.0+uSeed,4); float moist=fbm(d*2.1+uSeed*2.0+w*0.5,6)*0.9+0.30-uDry+0.35*exp(-pow((lat)/0.18,2.0))-0.30*exp(-pow((lat-0.42)/0.16,2.0)); float temp=1.0-lat*1.12-max(hr,0.0)*0.95+w.x*0.18-uIce;
  float n=fbmG(d*30.0+uSeed,6,0.6); vec3 land=mix(cLow,cMid,smoothstep(-0.15,0.32,hr+n*0.20)); land=mix(land,cVeg*(0.75+n*0.8),smoothstep(0.02,0.42,moist)*smoothstep(0.05,0.35,temp)); land=mix(land,cHigh,smoothstep(0.24,0.56,hr+n*0.12)); land*=0.80+0.55*n+0.25*w.y;
  land=mix(land,cLow*1.25,smoothstep(0.030,0.0,abs(h))*0.6); float snow=smoothstep(0.10,-0.02,temp+n*0.12-hr*0.1); land=mix(land,vec3(0.86,0.90,0.95),snow);
  vec3 sea=mix(vec3(0.012,0.075,0.095),vec3(0.004,0.018,0.050),smoothstep(0.0,-0.16,h)); sea=mix(sea,vec3(0.80,0.87,0.92),smoothstep(0.02,-0.05,temp+n*0.10+0.05));
  float land01=smoothstep(-0.0015,0.0015,h); return vec4(max(mix(sea,land,land01),0.0),h); }`;
const TERRA_B = TERRA + /* glsl */`uniform float uCity,uCloud;
vec4 bake(vec3 d){ // clouds, cirrus, city lights, ice/rough mask
  float lat=d.y; vec3 p=d; for(int i=0;i<5;i++){ vec3 v=curl(p*2.3+uSeed*3.0+float(i)*0.03)*0.022+curl(p*6.0+uSeed)*0.006+cross(vec3(0,1,0),p)*0.014*sin(p.y*7.0+uSeed); p=normalize(p+v); }
  vec3 w=vfbm(p*2.6+uSeed*2.0,5); float a=fbmG(p*vec3(2.2,3.6,2.2)+w*0.75+uSeed,8,0.58); float b=fbmG(p*9.0+w*2.2,6,0.6); float itcz=0.20*exp(-pow(lat/0.12,2.0))+0.16*exp(-pow((abs(lat)-0.72)/0.17,2.0))-0.15*exp(-pow((abs(lat)-0.36)/0.13,2.0));
  float cl=smoothstep(0.02,0.52,a*0.85+b*0.30+itcz+uCloud-0.12); float ci=smoothstep(0.1,0.7,fbmG(p*vec3(3.0,12.0,3.0)+w*2.5,6,0.62)+0.1+itcz)*0.35;
  float h=height(d); float pop=smoothstep(0.02,0.40,fbm(d*3.1+uSeed*5.0,4)+0.05)*smoothstep(0.002,0.02,h)*smoothstep(0.35,0.12,h)*smoothstep(0.85,0.6,abs(lat));
  float grid=pow(max(0.0,1.0-worley(d*70.0+vfbm(d*20.0,2)*1.5).x),7.0)+0.8*pow(max(0.0,1.0-abs(worley(d*46.0).y-worley(d*46.0).x)*7.0),3.0)*0.35+0.5*pow(max(0.0,gnoise(d*260.0)),2.0); return vec4(cl,ci,pop*grid*uCity,0.0); }`;
const GAS = NOISE + /* glsl */`uniform float uSeed,uTurb; uniform vec3 cLow,cMid,cHigh,cVeg;
float jet(float y){ return sin(y*17.0+uSeed)*0.6+sin(y*31.0+uSeed*2.3)*0.35+sin(y*7.0-uSeed)*0.3; }
vec4 bake(vec3 d){ vec3 p=d; vec3 sc=normalize(vec3(cos(uSeed),-0.36,sin(uSeed)));
  for(int i=0;i<26;i++){ float f=float(i); vec3 v=cross(vec3(0,1,0),p)*jet(p.y)*0.030; float sh=0.35+abs(cos(p.y*17.0+uSeed)); v+=curl(p*vec3(5.0,9.0,5.0)+uSeed)*0.0042*uTurb*sh; v+=curl(p*vec3(15.0,22.0,15.0)+uSeed*2.0)*0.0016*uTurb; 
    vec3 q=p-sc; q.y*=1.9; float r=length(q); v+=cross(sc,q)*1.6*exp(-r*r*46.0)*0.32; for(int k=0;k<5;k++){ float a=uSeed*1.7+float(k)*1.31; vec3 s2=normalize(vec3(cos(a),-0.52+0.03*sin(a*7.0),sin(a))); vec3 q2=p-s2; float r2=dot(q2,q2); v+=cross(s2,q2)*exp(-r2*420.0)*0.35; } p=normalize(p-v); }
  float y=p.y+fbm(p*vec3(3.0,14.0,3.0)+uSeed,4)*0.035; float b=fbmG(vec3(y*7.5,uSeed,0.3),5,0.62); float b2=fbmG(vec3(y*26.0,uSeed+4.0,0.9),4,0.6); float t=0.5+b*1.0+b2*0.35;
  vec3 c=mix(cLow,cMid,smoothstep(0.15,0.55,t)); c=mix(c,cHigh,smoothstep(0.52,0.88,t)); c=mix(c,cVeg,smoothstep(0.25,0.5,fbm(vec3(y*11.0,3.0,uSeed),3))*0.55); vec3 q=d-sc; q.y*=1.9; float r=length(q); c=mix(c,cVeg*1.15,smoothstep(0.20,0.10,r)*0.8); 
  float det=fbmG(p*vec3(18.0,46.0,18.0),6,0.62); c*=0.90+0.40*det; c=mix(c,c*vec3(0.55,0.62,0.78),smoothstep(0.68,1.0,abs(d.y))*0.75); return vec4(max(c,0.0),det*0.25); }`;

const VS = `varying vec3 vN,vW; varying vec3 vL; void main(){ vL=normalize(position); vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*position); gl_Position=projectionMatrix*viewMatrix*w; }`;
const RINGSH = /* glsl */`uniform vec3 uRingN; uniform vec2 uRingR; uniform sampler2D tRing; uniform float uHasRing; uniform vec3 uC; uniform float uR; uniform vec3 uSunDir; 
float ringShadow(vec3 P){ if(uHasRing<0.5) return 1.0; float dn=dot(uSunDir,uRingN); if(abs(dn)<1e-3) return 1.0; float t=-dot(P-uC,uRingN)/dn; if(t<0.0) return 1.0; float r=length(P+uSunDir*t-uC)/uR; float x=(r-uRingR.x)/(uRingR.y-uRingR.x); if(x<0.0||x>1.0) return 1.0; return 1.0-texture2D(tRing,vec2(x,0.5)).a*0.88; }`;
const SURF = NOISE + RINGSH + /* glsl */`varying vec3 vN,vW,vL; uniform samplerCube tA,tB; uniform vec3 uSunCol,uAtm; uniform float uHasB,uGas,uBump,uAtmK,uT,uDetail,uSeed,uCloudOn; uniform mat3 uInv;
void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition-vW),L=uSunDir; vec3 l=normalize(vL); vec4 A=textureCube(tA,l); vec3 alb=A.rgb; float h=A.a;
  float ndl0=dot(N,L); vec3 n=N; float spec=0.0,rough=0.6; vec4 B=vec4(0.0); float sh=1.0; vec3 emi=vec3(0.0); float dist=length(cameraPosition-vW)/uR;
  vec3 t1=normalize(cross(abs(l.y)>0.95?vec3(1,0,0):vec3(0,1,0),l)),t2=cross(l,t1); float e=0.0022;
  if(uGas<0.5){ float fw=length(fwidth(l)); float dk=smoothstep(0.004,0.0004,fw)*uDetail; float land=smoothstep(-0.0015,0.0015,h);
    float dx=max(textureCube(tA,normalize(l+t1*e)).a,0.0)-max(textureCube(tA,normalize(l-t1*e)).a,0.0),dy=max(textureCube(tA,normalize(l+t2*e)).a,0.0)-max(textureCube(tA,normalize(l-t2*e)).a,0.0);
    vec3 g=(t1*dx+t2*dy)/(2.0*e)*uBump; if(dk>0.01){ float q=0.0008; vec3 s=l*420.0+uSeed; float c0=fbm(s,4); g+=(t1*(fbm(s+t1*q*420.0,4)-c0)+t2*(fbm(s+t2*q*420.0,4)-c0))/q*0.0011*dk*land; alb*=1.0+c0*0.35*dk*land; }
    vec3 nl=normalize(l-g*land); n=normalize(transpose(uInv)*nl); 
    float ice=smoothstep(0.35,0.6,min(alb.r,alb.b)); float wat=(1.0-land)*(1.0-ice); vec3 H=normalize(L+V); float nh=max(dot(N,H),0.0); float wv=wat; spec=wv*(pow(nh,180.0)*2.6+pow(nh,28.0)*0.22)*(0.04+0.96*pow(1.0-max(dot(V,H),0.0),5.0))*9.0;
    if(uCloudOn>0.5){ mat3 cr=rotY(uT*0.0011); vec3 lc=cr*l; B=textureCube(tB,lc); vec3 Ll=uInv*L; vec3 off=(Ll-l*dot(Ll,l))*0.0075; float cs=textureCube(tB,cr*normalize(l+off)).r; sh=1.0-0.62*cs; }
    float night=smoothstep(0.05,-0.12,ndl0); emi=vec3(1.0,0.62,0.28)*textureCube(tB,l).b*uHasB*night*1.1*(1.0-B.r*0.85);
  } else { float c0=A.a; vec3 g=(t1*(textureCube(tA,normalize(l+t1*e)).a-c0)+t2*(textureCube(tA,normalize(l+t2*e)).a-c0))/e*0.010; n=normalize(transpose(uInv)*normalize(l-g)); }
  float rs=ringShadow(vW); float ndl=max(dot(n,L),0.0)*smoothstep(-0.05,0.12,ndl0); vec3 term=mix(vec3(1.0),vec3(1.0,0.55,0.30),(1.0-smoothstep(0.0,0.30,ndl0))*min(uAtmK,1.0)); vec3 sun=uSunCol*term*rs;
  if(uGas>0.5) ndl=mix(ndl,smoothstep(-0.12,1.0,ndl0),0.35); vec3 c=alb*(ndl*sh*sun+uAtm*0.010*uAtmK)+spec*sun*sh*smoothstep(0.0,0.1,ndl0);
  if(uCloudOn>0.5&&uGas<0.5){ mat3 cr=rotY(uT*0.0011); vec3 lc=cr*l; float ce=0.004; vec3 Ll=uInv*L; vec3 to=normalize(Ll-l*dot(Ll,l)+1e-5); float d2=textureCube(tB,cr*normalize(l+to*ce)).r; float relief=clamp(1.0+(B.r-d2)*2.1,0.45,1.5); float cw=smoothstep(-0.10,0.35,ndl0); vec3 cc=vec3(0.92,0.94,0.97)*(cw*relief*sun*0.95+uAtm*0.008); float ca=clamp(B.r*0.97+B.g*0.55,0.0,1.0); c=mix(c,cc,ca); }
  c+=emi; gl_FragColor=vec4(max(c,0.0),1.0); }`;
const ATM = RINGSH + /* glsl */`varying vec3 vN,vW,vL; uniform vec3 uSunCol,uBeta; uniform float uRa,uMie,uH;
vec2 sph(vec3 o,vec3 d,float r){ float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c; if(h<0.0) return vec2(1e9,-1e9); h=sqrt(h); return vec2(-b-h,-b+h); }
vec2 od(vec3 p,vec3 d,float L){ float s=L/5.0; vec2 a=vec2(0.0); for(int i=0;i<5;i++){ vec3 q=p+d*(float(i)+0.5)*s; float h=max(length(q)-1.0,0.0); a+=vec2(exp(-h/uH),exp(-h/(uH*0.35)))*s; } return a; }
void main(){ vec3 o=(cameraPosition-uC)/uR,d=normalize(vW-cameraPosition); vec2 a=sph(o,d,uRa); float t0=max(a.x,0.0),t1=a.y; if(t1<=t0) discard; vec2 g=sph(o,d,1.0); if(g.x>0.0) t1=min(t1,g.x);
  const int N=14; float st=(t1-t0)/float(N); vec2 dep=vec2(0.0); vec3 R=vec3(0.0),M=vec3(0.0); vec3 bm=vec3(uMie);
  for(int i=0;i<N;i++){ vec3 p=o+d*(t0+(float(i)+0.5)*st); float h=max(length(p)-1.0,0.0); vec2 r=vec2(exp(-h/uH),exp(-h/(uH*0.35)))*st; dep+=r; vec2 gs=sph(p,uSunDir,0.995); if(gs.x>0.0&&gs.x<1e8) continue; vec2 l=od(p,uSunDir,sph(p,uSunDir,uRa).y); vec3 T=exp(-(uBeta*(dep.x+l.x)+bm*1.1*(dep.y+l.y))); float rs=ringShadow(uC+p*uR); R+=T*r.x*rs; M+=T*r.y*rs; }
  float mu=dot(d,uSunDir),G=0.78; float pr=0.0597*(1.0+mu*mu),pm=0.1194*((1.0-G*G)*(1.0+mu*mu))/((2.0+G*G)*pow(1.0+G*G-2.0*G*mu,1.5)); vec3 c=uSunCol*(R*uBeta*pr+M*bm*pm)*4.4; vec3 T=exp(-(uBeta*dep.x+bm*dep.y)); gl_FragColor=vec4(c,1.0-dot(T,vec3(0.333))); }`;
const RING = /* glsl */`varying vec3 vN,vW,vL; uniform sampler2D tRing; uniform vec2 uRingR; uniform vec3 uC,uSunDir,uSunCol,uRingN; uniform float uR;
void main(){ float r=length(vW-uC)/uR; float x=(r-uRingR.x)/(uRingR.y-uRingR.x); if(x<0.0||x>1.0) discard; vec4 t=texture2D(tRing,vec2(x,0.5)); vec3 V=normalize(cameraPosition-vW); vec3 q=vW-uC; float b=dot(q,uSunDir); float d=length(q-uSunDir*b)/uR; float sh=b<0.0?smoothstep(0.985,1.02,d):1.0; float side=dot(V,uRingN)*dot(uSunDir,uRingN)>0.0?1.0:0.42; float mu=dot(-V,uSunDir); float ph=0.55+1.6*pow(max(mu,0.0),6.0)+0.5*pow(max(-mu,0.0),4.0);
  vec3 c=t.rgb*uSunCol*ph*side*sh*0.36+t.rgb*0.003; float va=abs(dot(V,uRingN)); float a=1.0-pow(1.0-t.a,1.0/max(va,0.12)*0.5+0.5); a*=smoothstep(3.0,48.0,length(cameraPosition-vW)); gl_FragColor=vec4(c*a,a); }`;

export const PLANET_TYPES = {
  terran: { low: 0x9a7f52, mid: 0x6e5a38, high: 0x5d5248, veg: 0x2c4a1c, sea: .02, ice: .05, dry: .1, city: 1, cloud: .08, beta: [3.2, 7.4, 17], mie: 4, atm: 1 },
  ocean: { low: 0xb09a68, mid: 0x5f6e3c, high: 0x66605a, veg: 0x1f4a24, sea: .22, ice: .02, dry: -.1, city: .6, cloud: .16, beta: [3, 8, 18], mie: 5, atm: 1 },
  desert: { low: 0xb5814c, mid: 0x8e5a34, high: 0x57392a, veg: 0x7a5a36, sea: -.9, ice: -.25, dry: 1, city: .35, cloud: -.32, beta: [8, 6.5, 5], mie: 11, atm: .8, crater: .25 },
  ice: { low: 0xb8c8d4, mid: 0x8fa5b6, high: 0xe4ecf2, veg: 0x9fb4c0, sea: -.15, ice: .55, dry: 1, city: .3, cloud: -.12, beta: [3, 6.5, 13], mie: 3, atm: .7, crater: .2 },
  lava: { low: 0x2a211d, mid: 0x17120f, high: 0x3b2d27, veg: 0x1c1512, sea: -.9, ice: -1, dry: 1, city: 1.6, cloud: -.3, beta: [9, 4, 2], mie: 12, atm: .8, crater: .4 },
  moon: { low: 0x6c6862, mid: 0x8a857c, high: 0xaaa59b, veg: 0x5c5852, sea: -.9, ice: -1, dry: 1, city: 0, cloud: -1, atm: 0, crater: 1 },
  gasTan: { gas: 1, low: 0x7d5638, mid: 0xc9a273, high: 0xe9dcc3, veg: 0x9c4f2c, turb: 1, beta: [3, 4, 5.5], mie: 3, atm: .35 },
  gasBlue: { gas: 1, low: 0x1c3f7a, mid: 0x3f78b8, high: 0xa7cfe6, veg: 0x2a5aa0, turb: .6, beta: [2, 5, 11], mie: 2, atm: .6 },
  gasViolet: { gas: 1, low: 0x4c3560, mid: 0x9a7596, high: 0xe0c5c4, veg: 0x6d3f63, turb: 1.1, beta: [4, 3.4, 8], mie: 3, atm: .4 },
};
let sphere;
export async function makePlanet(renderer, def, sunDir, sunCol, size) {
  const T = PLANET_TYPES[def.type], C = c => new THREE.Color(c), seed = def.seed ?? 1; sphere ??= new THREE.SphereGeometry(1, 192, 128);
  const u = { uSeed: { value: seed * 2.37 % 50 }, uSea: { value: T.sea ?? 0 }, uIce: { value: T.ice ?? 0 }, uDry: { value: T.dry ?? 0 }, uCrater: { value: T.crater ?? 0 }, uCity: { value: T.city ?? 0 }, uCloud: { value: T.cloud ?? 0 }, uTurb: { value: T.turb ?? 1 }, cLow: { value: C(T.low) }, cMid: { value: C(T.mid) }, cHigh: { value: C(T.high) }, cVeg: { value: C(T.veg) } };
  const A = await bakeCube(renderer, size, T.gas ? GAS : TERRA_A, u, { tiles: 2 }); const hasB = !T.gas && (T.cloud > -1 || T.city); const B = hasB ? await bakeCube(renderer, size, TERRA_B, u, { tiles: 2, type: THREE.UnsignedByteType }) : null;
  const group = new THREE.Group(), body = new THREE.Group(); group.add(body); group.rotation.z = def.tilt ?? .2;
  const sc = C(sunCol).multiplyScalar(3.6); const beta = new THREE.Vector3(...(T.beta ?? [0, 0, 0])).multiplyScalar(T.atm ?? 0);
  const ringN = new THREE.Vector3(0, 1, 0), ringTex = def.ring ? bakeTex(renderer, 2048, NOISE + `uniform vec3 a,b; uniform float s; void main(){ float x=vUv.x; float n=fbmG(vec3(x*9.0,s,0.0),7,0.72); float f=fbmG(vec3(x*90.0,s,3.0),5,0.8); float d=smoothstep(-0.30,0.38,n+0.06)*(0.62+0.75*f); d*=smoothstep(0.0,0.06,x)*smoothstep(1.0,0.93,x); d*=1.0-0.93*smoothstep(0.018,0.010,abs(x-0.68)); d*=1.0-0.7*smoothstep(0.008,0.003,abs(x-0.40)); vec3 c=mix(a,b,clamp(0.5+n*0.9+f*0.3,0.0,1.0)); gl_FragColor=vec4(c,clamp(d,0.0,0.97)); }`, { a: { value: C(def.ring.a ?? 0x8a7458) }, b: { value: C(def.ring.b ?? 0xd8c7a6) }, s: { value: seed * 3.3 } }, { h: 4, repeat: false }) : null;
  const uni = { tA: { value: A.texture }, tB: { value: B?.texture ?? A.texture }, uSunDir: { value: sunDir }, uSunCol: { value: sc }, uAtm: { value: new THREE.Color(beta.x / 17, beta.y / 17, beta.z / 17) }, uGas: { value: T.gas ? 1 : 0 }, uHasB: { value: B ? 1 : 0 }, uBump: { value: T.atm ? .085 : .075 }, uAtmK: { value: T.atm ?? 0 }, uT: { value: 0 }, uDetail: { value: 1 }, uSeed: u.uSeed, uCloudOn: { value: hasB && T.cloud > -.9 ? 1 : 0 }, uInv: { value: new THREE.Matrix3() }, uRingN: { value: ringN }, uRingR: { value: new THREE.Vector2(def.ring?.r0 ?? 1.4, def.ring?.r1 ?? 2.3) }, tRing: { value: ringTex ?? A.texture }, uHasRing: { value: def.ring ? 1 : 0 }, uC: { value: new THREE.Vector3() }, uR: { value: def.radius } };
  if (!ringTex) { const d = new THREE.DataTexture(new Uint8Array(4), 1, 1); d.needsUpdate = true; uni.tRing.value = d; }
  const mesh = new THREE.Mesh(sphere, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: SURF, uniforms: uni })); mesh.scale.setScalar(def.radius); mesh.frustumCulled = false; body.add(mesh);
  if (T.atm) { const H = T.gas ? .006 : .0085, ra = 1 + H * 6.5; const m = new THREE.Mesh(sphere, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: ATM, uniforms: { ...uni, uBeta: { value: beta }, uRa: { value: ra }, uMie: { value: (T.mie ?? 4) * (T.atm) }, uH: { value: H } }, side: THREE.FrontSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); m.scale.setScalar(def.radius * ra * 1.002); m.renderOrder = 2; m.frustumCulled = false; group.add(m); }
  if (def.ring) { const g = new THREE.RingGeometry(def.ring.r0, def.ring.r1, 256, 1); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: RING, uniforms: uni, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); m.scale.setScalar(def.radius); m.renderOrder = 3; m.frustumCulled = false; group.add(m); }
  const m3 = new THREE.Matrix3();
  return { group, def, uni, update(t) { body.rotation.y = (def.spin ?? .002) * t + (def.rot ?? 0); group.updateMatrixWorld(true); m3.setFromMatrix4(mesh.matrixWorld); m3.elements.forEach((e, i) => { uni.uInv.value.elements[i] = e / def.radius; }); uni.uInv.value.transpose(); uni.uT.value = t; uni.uC.value.setFromMatrixPosition(group.matrixWorld); ringN.set(0, 1, 0).applyQuaternion(group.getWorldQuaternion(new THREE.Quaternion())); }, dispose() { A.dispose(); B?.dispose(); ringTex?.dispose(); } };
}
