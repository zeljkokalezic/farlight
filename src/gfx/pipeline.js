// HDR render pipeline: far (planetary) scene -> world scene -> cockpit scene -> bloom, shafts, flare, grade.
import * as THREE from 'three';
import { blit, fsMaterial } from './bake.js';

const DOWN = /* glsl */`varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uFirst;
vec3 s(vec2 o){ vec3 c=texture2D(tSrc,vUv+o*uTexel).rgb; if(any(isnan(c))||any(isinf(c))) c=vec3(0.0); return min(max(c,0.0), vec3(uFirst>0.5?600.0:60000.0)); }
float k(vec3 c){ return 1.0/(1.0+max(c.r,max(c.g,c.b))*0.25); }
void main(){
 vec3 a=s(vec2(-2,2)),b=s(vec2(0,2)),c=s(vec2(2,2)),d=s(vec2(-2,0)),e=s(vec2(0)),f=s(vec2(2,0)),g=s(vec2(-2,-2)),h=s(vec2(0,-2)),i=s(vec2(2,-2)),j=s(vec2(-1,1)),l=s(vec2(1,1)),m=s(vec2(-1,-1)),n=s(vec2(1,-1));
 vec3 A=(j+l+m+n)*0.25,B=(a+b+d+e)*0.25,C=(b+c+e+f)*0.25,D=(d+e+g+h)*0.25,E=(e+f+h+i)*0.25; vec3 r;
 if(uFirst>0.5){ float wa=k(A)*0.5,wb=k(B)*0.125,wc=k(C)*0.125,wd=k(D)*0.125,we=k(E)*0.125; r=(A*wa+B*wb+C*wc+D*wd+E*we)/(wa+wb+wc+wd+we); r=max(r,0.0); }
 else r=A*0.5+(B+C+D+E)*0.125;
 gl_FragColor=vec4(r,1.0); }`;
const UP = /* glsl */`varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uW;
void main(){ vec2 t=uTexel; vec3 r=texture2D(tSrc,vUv).rgb*4.0;
 r+=(texture2D(tSrc,vUv+vec2(t.x,0)).rgb+texture2D(tSrc,vUv-vec2(t.x,0)).rgb+texture2D(tSrc,vUv+vec2(0,t.y)).rgb+texture2D(tSrc,vUv-vec2(0,t.y)).rgb)*2.0;
 r+=texture2D(tSrc,vUv+t).rgb+texture2D(tSrc,vUv-t).rgb+texture2D(tSrc,vUv+vec2(t.x,-t.y)).rgb+texture2D(tSrc,vUv+vec2(-t.x,t.y)).rgb;
 gl_FragColor=vec4(r/16.0*uW,1.0); }`;
const SHAFT = /* glsl */`varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uSun; uniform float uAspect;
void main(){ vec2 d=(uSun-vUv)/48.0; vec2 p=vUv; vec3 r=vec3(0.0); float w=1.0;
 float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))); p+=d*j;
 for(int i=0;i<48;i++){ p+=d; vec2 q=(p-uSun)*vec2(uAspect,1.0); float m=smoothstep(0.07,0.0,length(q)); r+=min(texture2D(tSrc,p).rgb,vec3(60.0))*m*w; w*=0.955; }
 gl_FragColor=vec4(r/48.0,1.0); }`;
const FINAL = /* glsl */`varying vec2 vUv; uniform sampler2D tScene,tBloom,tShaft,tSharp; uniform vec2 uRes; uniform vec2 uSun; uniform float uSunVis,uTime,uExposure,uBlur,uDamage,uFade,uBloomK,uFlareK,uSat; uniform vec3 uSunCol,uFadeCol;
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*0.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 aces(vec3 c){ const mat3 I=mat3(0.59719,0.07600,0.02840,0.35458,0.90834,0.13383,0.04823,0.01566,0.83777); const mat3 O=mat3(1.60475,-0.10208,-0.00327,-0.53108,1.10813,-0.07276,-0.07367,-0.00605,1.07602);
 c=I*c; vec3 a=c*(c+0.0245786)-0.000090537; vec3 b=c*(0.983729*c+0.4329510)+0.238081; return clamp(O*(a/b),0.0,1.0); }
vec3 scene(vec2 uv){
 vec2 c=uv-0.5; float r2=dot(c,c); vec2 ca=c*r2*0.0035;
 if(uBlur>0.002){ vec3 s=vec3(0.0); float w=0.0; float j=h(gl_FragCoord.xy+fract(uTime)*61.0); for(int i=0;i<10;i++){ float t=(float(i)+j)/10.0; vec2 q=0.5+c*(1.0-uBlur*t*smoothstep(0.0,0.25,r2)); s+=texture2D(tScene,q).rgb; w+=1.0; } return s/w; }
 return vec3(texture2D(tScene,uv+ca).r,texture2D(tScene,uv).g,texture2D(tScene,uv-ca).b); }
float ring(vec2 p,float r,float w){ float d=length(p); return smoothstep(w,0.0,abs(d-r)); }
void main(){
 vec2 uv=vUv; vec3 col=scene(uv);
 vec3 bl=texture2D(tBloom,uv).rgb*0.18; col=mix(col,bl,uBloomK);
 col+=texture2D(tShaft,uv).rgb*0.028;
 float asp=uRes.x/uRes.y;
 if(uSunVis>0.001){ // lens flare: streak, ghosts, halo
  vec2 c=(uv-uSun)*vec2(asp,1.0); vec2 ctr=(uv-0.5)*vec2(asp,1.0); vec2 sp=(uSun-0.5)*vec2(asp,1.0); vec3 f=vec3(0.0); float d=length(c);
  f+=uSunCol*exp(-abs(c.y)*210.0)*exp(-abs(c.x)*3.2)*0.20;
  float a=atan(c.y,c.x); f+=uSunCol*(0.55+0.45*sin(a*6.0+0.7))*pow(max(0.0,1.0-d*3.2),6.0)*0.22;
  f+=uSunCol*0.045*exp(-d*2.2);
  for(int i=0;i<6;i++){ float k=-0.35-float(i)*0.33; float r=0.030+0.032*fract(float(i)*2.7); vec2 q=ctr-sp*k; float g=smoothstep(r,r*0.82,length(q))*(0.35+0.65*smoothstep(0.0,r,length(q)));
   vec3 t=0.5+0.5*cos(6.283*(vec3(0.0,0.33,0.67)+float(i)*0.23)); f+=t*uSunCol*g*0.014; }
  f+=vec3(0.9,0.5,0.35)*ring(ctr+sp*0.6,0.42,0.05)*0.007*uSunCol;
  col+=f*uSunVis*uFlareK; }
 col*=uExposure;
 vec2 v=(uv-0.5)*vec2(min(asp,1.8)*0.62,1.0); float vig=1.0-dot(v,v)*0.62; col*=vig*vig*0.12+vig*0.88;
 col=mix(col,vec3(dot(col,vec3(0.6,0.3,0.1)),col.g*0.12,col.b*0.10)*1.4+vec3(0.10,0.0,0.0),uDamage*smoothstep(0.08,0.75,dot(v,v)*2.2));
 col=aces(col*1.12);
 float l=dot(col,vec3(0.2126,0.7152,0.0722)); col=mix(vec3(l),col,uSat);
 col=mix(col*vec3(0.955,1.0,1.05),col*vec3(1.03,1.0,0.965),smoothstep(0.0,0.7,l));
 col=mix(12.92*col,1.055*pow(max(col,1e-5),vec3(1.0/2.4))-0.055,step(0.0031308,col));
 float g=h(gl_FragCoord.xy+fract(uTime*7.13)*431.0)-0.5; col+=g*(0.018+0.012*(1.0-l));
 col=mix(col,uFadeCol,uFade);
 gl_FragColor=vec4(col,1.0); }`;

export class Pipeline {
  constructor(renderer, q) {
    this.r = renderer; this.q = q;
    this.down = fsMaterial(DOWN, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 0 } });
    this.up = fsMaterial(UP, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uW: { value: 1 } }, { blending: THREE.AdditiveBlending, transparent: true });
    this.shaft = fsMaterial(SHAFT, { tSrc: { value: null }, uSun: { value: new THREE.Vector2() }, uAspect: { value: 1 } });
    this.u = { tScene: { value: null }, tBloom: { value: null }, tShaft: { value: null }, uRes: { value: new THREE.Vector2() }, uSun: { value: new THREE.Vector2(.5, .5) }, uSunVis: { value: 0 }, uTime: { value: 0 }, uExposure: { value: 1 }, uBlur: { value: 0 }, uDamage: { value: 0 }, uFade: { value: 0 }, uFadeCol: { value: new THREE.Color(0, 0, 0) }, uBloomK: { value: .14 }, uFlareK: { value: 1 }, uSat: { value: 1.06 }, uSunCol: { value: new THREE.Color(1, 1, 1) } };
    this.final = fsMaterial(FINAL, this.u);
    this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true;
  }
  setSize(w, h) {
    this.w = w; this.h = h; this.dispose();
    const o = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.main = new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, samples: this.q.msaa });
    this.mips = []; let mw = w, mh = h;
    for (let i = 0; i < 7 && Math.min(mw, mh) > 12; i++) { mw = Math.max(1, mw >> 1); mh = Math.max(1, mh >> 1); this.mips.push(new THREE.WebGLRenderTarget(mw, mh, o)); }
    this.shaftRT = new THREE.WebGLRenderTarget(w >> 2, h >> 2, o);
    this.u.uRes.value.set(w, h);
  }
  dispose() { this.main?.dispose(); this.mips?.forEach(m => m.dispose()); this.shaftRT?.dispose(); }
  // passes: [{scene,camera}], depth is cleared between them
  render(passes) {
    const r = this.r, u = this.u; r.autoClear = false;
    r.setRenderTarget(this.main); r.setClearColor(0, 1); r.clear(true, true, true);
    passes.forEach((p, i) => { if (i) { r.setRenderTarget(this.main); r.clearDepth(); } r.setRenderTarget(this.main); r.render(p.scene, p.camera); });
    let src = this.main;
    this.mips.forEach((m, i) => { const d = this.down.uniforms; d.tSrc.value = src.texture; d.uTexel.value.set(1 / src.width, 1 / src.height); d.uFirst.value = i ? 0 : 1; blit(r, this.down, m); src = m; });
    const sunOn = u.uSunVis.value > 0.0001 && this.q.shafts;
    if (sunOn) { const s = this.shaft.uniforms; s.tSrc.value = this.mips[1].texture; s.uSun.value.copy(u.uSun.value); s.uAspect.value = this.w / this.h; blit(r, this.shaft, this.shaftRT); }
    for (let i = this.mips.length - 1; i > 0; i--) { const a = this.mips[i], d = this.up.uniforms; d.tSrc.value = a.texture; d.uTexel.value.set(1 / a.width, 1 / a.height); d.uW.value = 0.92; blit(r, this.up, this.mips[i - 1]); }
    u.tScene.value = this.main.texture; u.tBloom.value = this.mips[0].texture; u.tShaft.value = sunOn ? this.shaftRT.texture : this.black;
    // the additive upsample sums levels, so normalise in the mix
    blit(r, this.final, null); r.setRenderTarget(null);
  }
}
