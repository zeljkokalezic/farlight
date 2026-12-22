// Star-system backdrop: ray-marched nebula + galactic band baked to a cubemap, crisp point stars, HDR sun.
import * as THREE from 'three';
import { bakeCube } from '../gfx/bake.js';
import { NOISE } from '../gfx/glsl.js';
import { RNG } from '../gfx/rng.js';

const SKY = NOISE + /* glsl */`
uniform vec3 cA,cB,cC,uBand,uCenter; uniform float uSeed,uDens,uBandK; uniform vec3 uCore[4]; uniform vec3 uCoreCol[4];
float dens(vec3 p){ vec3 q=p*1.15+uSeed; vec3 w=vfbm(q*0.7,3); float n=fbmG(q+w*1.25,6,0.52); float mask=smoothstep(-0.25,0.55,fbm(p*0.33+uSeed*1.7,2)+uDens*0.6-0.05);
  float fil=ridged(q*1.6+w*1.8,4); float q2=max(0.0,n*1.5+fil*0.75-0.34); return q2*q2*mask*26.0; }
vec3 galaxy(vec3 d){ float h=dot(d,uBand); float along=dot(d,uCenter)*0.5+0.5; vec3 q=d*3.2+uSeed; float wob=fbm(q*0.6,4)*0.16; float b=exp(-pow((h+wob*0.5)/(0.11+0.13*pow(along,3.0)),2.0));
  float dust=fbmG(d*vec3(5.0)+vfbm(d*3.0+uSeed,3)*0.9+uSeed,7,0.55); float lane=smoothstep(-0.08,0.32,dust+0.42*exp(-pow((h+wob*0.4)/0.055,2.0))-0.10);
  vec3 warm=mix(vec3(0.42,0.52,0.75),vec3(1.0,0.80,0.58),pow(along,2.0)); float cl=0.65+0.7*fbm(d*14.0+uSeed,5);
  vec3 c=warm*b*cl*(0.18+0.95*pow(along,2.4)); c*=mix(vec3(1.0),vec3(0.16,0.09,0.06),lane*b); 
  // unresolved star grain
  float g=0.0; for(int i=0;i<3;i++){ vec3 p=d*(260.0+float(i)*210.0); vec2 w=worley(p); g+=smoothstep(0.16,0.0,w.x)*pow(hash13(ivec3(floor(p))+i),3.0); } c+=warm*g*(0.05+b*0.8*(1.0-lane*0.8))*0.85;
  return c*uBandK; }
vec4 bake(vec3 d){
  vec3 bg=galaxy(d)*0.26+vec3(0.0006,0.0008,0.0014); vec3 acc=vec3(0.0); vec3 tr=vec3(1.0); float st=0.95/44.0;
  float j=hash13(ivec3(d*4096.0));
  for(int i=0;i<44;i++){ float t=0.9+(float(i)+j)*st; vec3 p=d*t; float de=dens(p); if(de>0.002){
     vec3 L=vec3(0.0); for(int k=0;k<4;k++){ vec3 v=uCore[k]-p; float r2=dot(v,v); float sh=exp(-dens(p+normalize(v)*0.09)*1.5-dens(p+normalize(v)*0.24)*1.1); L+=uCoreCol[k]*sh*0.10/(r2+0.06); }
     float m=smoothstep(-0.3,0.3,fbm(p*0.8+uSeed*2.0,3)); vec3 em=mix(cA,cB,m); em=mix(em,cC,smoothstep(0.55,1.3,de)*0.8);
     vec3 src=em*(0.05+L)*de*4.2; vec3 ex=exp(-de*st*vec3(3.0,4.0,5.2)); acc+=tr*src*st; tr*=ex; } }
  return vec4(max(bg*tr+acc,0.0),1.0); }`;

export async function makeSky(renderer, sys, size) {
  const R = RNG(sys.seed * 31 + 5), n = sys.nebula, V = () => new THREE.Vector3(R() - .5, (R() - .5) * .7, R() - .5).normalize();
  const band = new THREE.Vector3(R() - .5, 1.2, R() - .5).normalize(); const center = V(); center.addScaledVector(band, -center.dot(band)).normalize();
  const C = c => new THREE.Color(c); const cores = [0, 1, 2, 3].map(() => V().multiplyScalar(R.range(1.05, 1.75)));
  const rt = await bakeCube(renderer, size, SKY, {
    cA: { value: C(n.a) }, cB: { value: C(n.b) }, cC: { value: C(n.c) }, uBand: { value: band }, uCenter: { value: center }, uSeed: { value: (sys.seed * 3.17) % 40 }, uDens: { value: n.density }, uBandK: { value: n.band ?? 1 }, uCore: { value: cores }, uCoreCol: { value: cores.map((_, i) => C([n.a, n.b, n.core ?? 0xffe0c0, n.b][i]).multiplyScalar(R.range(1, 2.4) * (n.glow ?? 1))) },
  }, { tiles: 4 });
  const group = new THREE.Group();
  const mat = new THREE.ShaderMaterial({ uniforms: { t: { value: rt.texture }, k: { value: 1 } }, vertexShader: `varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.0); gl_Position=p.xyww; }`, fragmentShader: `varying vec3 d; uniform samplerCube t; uniform float k; void main(){ gl_FragColor=vec4(textureCube(t,d).rgb*k,1.0); }`, side: THREE.BackSide, depthWrite: false, depthTest: false });
  const box = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), mat); box.renderOrder = -100; box.frustumCulled = false; group.add(box);
  // point stars with blackbody tints and a power-law brightness distribution
  const N = 9000, p = new Float32Array(N * 3), c = new Float32Array(N * 3), s = new Float32Array(N), v = new THREE.Vector3(), col = new THREE.Color();
  for (let i = 0; i < N; i++) {
    v.set(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1).normalize(); if (R() < .5) v.addScaledVector(band, -v.dot(band) * R.range(.5, .95)).normalize(); v.toArray(p, i * 3);
    const m = Math.pow(R(), 26), t = R(); col.setRGB(...(t < .18 ? [1, .62, .38] : t < .42 ? [1, .84, .66] : t < .7 ? [1, .97, .93] : [.66, .78, 1])); const k = .03 + .5 * Math.pow(R(), 5) + m * 10; c[i * 3] = col.r * k; c[i * 3 + 1] = col.g * k; c[i * 3 + 2] = col.b * k; s[i] = 1.6 + m * 3;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('size', new THREE.BufferAttribute(s, 1));
  const stars = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { px: { value: 1 }, k: { value: 1 } }, vertexShader: `attribute float size; attribute vec3 color; varying vec3 vC; uniform float px; void main(){ vC=color; vec4 q=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.0); gl_Position=vec4(q.xy,q.w*0.999999,q.w); gl_PointSize=size*px; }`, fragmentShader: `varying vec3 vC; uniform float k; void main(){ vec2 q=gl_PointCoord*2.0-1.0; float r=dot(q,q); gl_FragColor=vec4(vC*exp(-r*3.2)*step(r,1.0)*k,1.0); }`, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  stars.frustumCulled = false; stars.renderOrder = -99; group.add(stars);
  return { group, cube: rt.texture, mat, stars, dispose() { rt.dispose(); g.dispose(); mat.dispose(); } };
}

let pmrem; // kept for the whole session: its blur shader takes seconds to compile
export function makeEnv(renderer, sky, sys) {
  const sc = new THREE.Scene(); const m = new THREE.ShaderMaterial({ vertexShader: sky.mat.vertexShader, fragmentShader: sky.mat.fragmentShader, uniforms: { t: { value: sky.cube }, k: { value: 3.2 } }, depthWrite: false, depthTest: false }); m.side = THREE.BackSide;
  const b = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), m); b.frustumCulled = false; b.renderOrder = -10; sc.add(b);
  // soft sun disc + planet bounce so metals have something to reflect
  const card = (dir, r, col, k) => { const q = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), toneMapped: false })); q.position.copy(dir).multiplyScalar(20); sc.add(q); };
  card(sys.sunDir, 1.8, sys.star.color, 26); if (sys.bounceDir) card(sys.bounceDir, 7.5, sys.bounceCol, .55);
  pmrem ??= new THREE.PMREMGenerator(renderer); const rt = pmrem.fromScene(sc, 0.012, .1, 100); m.dispose(); return rt;
}

export function makeSun(color, angular) { // billboard in the far scene at unit distance
  const m = new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Color(color) }, uT: { value: 0 } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    vertexShader: `varying vec2 q; void main(){ q=uv*2.0-1.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: NOISE + `varying vec2 q; uniform vec3 uC; uniform float uT; void main(){ float r=length(q)*12.0; vec2 a=normalize(q+1e-5); float n=fbm(vec3(a*2.6,uT*0.05),4), n2=fbm(vec3(a*7.0,uT*0.08+4.0),3);
      float mu=sqrt(max(0.0,1.0-r*r)); vec3 disc=uC*(0.45+0.55*mu)*260.0*smoothstep(1.0,0.97,r); float e=max(r-0.97,0.0); vec3 cor=uC*(9.0*exp(-e*3.2)*(1.0+n*0.9)+1.1*exp(-e*0.75)*(1.0+n*0.7+n2*0.5)+0.10*exp(-e*0.32)); cor*=smoothstep(12.0,6.0,r);
      gl_FragColor=vec4(disc+cor*step(0.97,r),1.0); }` });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); mesh.scale.setScalar(angular * 12); mesh.renderOrder = -50; return mesh;
}
