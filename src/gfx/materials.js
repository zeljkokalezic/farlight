// Procedural PBR materials. Panel layouts are drawn on canvases, then a GPU pass turns the
// height map into normals and adds tileable wear, grime and scratches.
import * as THREE from 'three';
import { bakeTex } from './bake.js';
import { PNOISE, NOISE } from './glsl.js';
import { RNG } from './rng.js';

const gray = v => { const c = Math.max(0, Math.min(255, v * 255 | 0)); return `rgb(${c},${c},${c})`; };

function panelCanvases(size, seed, o) {
  const R = RNG(seed), mk = () => { const c = document.createElement('canvas'); c.width = c.height = size; return c.getContext('2d'); };
  const H = mk(), A = mk(), O = mk(); // height, albedo, rough(r) metal(g) dirt(b)
  H.fillStyle = gray(.5); H.fillRect(0, 0, size, size); A.fillStyle = gray(.8); A.fillRect(0, 0, size, size); O.fillStyle = 'rgb(118,0,0)'; O.fillRect(0, 0, size, size);
  const px = size / o.metres, gap = Math.max(1.5, o.gap * px);
  const leaf = (x, y, w, h) => {
    const tone = .8 + (R() - .5) * o.tone, lift = R.chance(o.lift) ? R.range(.04, .12) : 0, rough = R.range(-.1, .1);
    A.fillStyle = gray(tone); A.fillRect(x, y, w, h);
    H.fillStyle = gray(.5 + lift); H.fillRect(x + gap, y + gap, w - 2 * gap, h - 2 * gap);
    O.fillStyle = `rgb(${118 + rough * 255 | 0},${R.chance(o.bare) ? 200 : 0},0)`; O.fillRect(x, y, w, h);
    // gap groove
    H.strokeStyle = gray(.12); H.lineWidth = gap; H.strokeRect(x, y, w, h);
    A.strokeStyle = 'rgba(20,20,22,.75)'; A.lineWidth = gap * .9; A.strokeRect(x, y, w, h);
    // grime hugging the seams
    O.save(); O.globalCompositeOperation = 'lighter'; for (let i = 0; i < 4; i++) { O.strokeStyle = `rgba(0,0,255,${.10})`; O.lineWidth = gap * (2 + i * 3.2); O.strokeRect(x, y, w, h); } O.restore();
    const m = Math.min(w, h);
    // fasteners
    if (m > px * .5 && R.chance(o.bolts)) {
      const step = Math.max(px * .22, 9), r = Math.max(1, px * .014), ins = gap * 2.6;
      H.fillStyle = gray(.30); A.fillStyle = 'rgba(40,40,42,.6)';
      const dot = (a, b) => { H.beginPath(); H.arc(a, b, r, 0, 7); H.fill(); A.beginPath(); A.arc(a, b, r, 0, 7); A.fill(); };
      for (let a = x + ins; a < x + w - ins; a += step) { dot(a, y + ins); dot(a, y + h - ins); }
      for (let b = y + ins + step; b < y + h - ins; b += step) { dot(x + ins, b); dot(x + w - ins, b); }
    }
    const t = R();
    if (m > px * .7 && t < o.detail) {
      const cx = x + w * R.range(.3, .7), cy = y + h * R.range(.3, .7), s = m * R.range(.16, .3), k = R.int(0, 5);
      if (k === 0) { // louvres
        const n = 6; for (let i = 0; i < n; i++) { const yy = cy - s + i * 2 * s / n; H.fillStyle = gray(.16); H.fillRect(cx - s, yy, 2 * s, s / n * 1.1); A.fillStyle = 'rgba(15,15,18,.85)'; A.fillRect(cx - s, yy, 2 * s, s / n * 1.1); }
      } else if (k === 1) { // round hatch
        H.strokeStyle = gray(.15); H.lineWidth = gap; H.beginPath(); H.arc(cx, cy, s, 0, 7); H.stroke(); H.beginPath(); H.arc(cx, cy, s * .72, 0, 7); H.stroke(); A.strokeStyle = 'rgba(20,20,22,.6)'; A.lineWidth = gap; A.beginPath(); A.arc(cx, cy, s, 0, 7); A.stroke();
      } else if (k === 2) { // recessed bay
        H.fillStyle = gray(.24); H.fillRect(cx - s, cy - s * .6, 2 * s, 1.2 * s); A.fillStyle = 'rgba(70,73,78,.85)'; A.fillRect(cx - s, cy - s * .6, 2 * s, 1.2 * s); O.fillStyle = 'rgb(120,190,60)'; O.fillRect(cx - s, cy - s * .6, 2 * s, 1.2 * s);
        for (let i = 0; i < 5; i++) { H.fillStyle = gray(R.range(.35, .6)); H.fillRect(cx - s * .9 + i * s * .36, cy - s * .45, s * .26, s * R.range(.4, .9)); }
      } else if (k === 3) { // raised plate
        H.fillStyle = gray(.66); H.fillRect(cx - s, cy - s, 2 * s, 2 * s * R.range(.4, 1)); A.fillStyle = gray(tone * R.range(.72, 1.1)); A.fillRect(cx - s, cy - s, 2 * s, 2 * s * .7);
      } else if (k === 4 && o.stencil) { // stencils
        A.save(); A.translate(cx, cy); if (R.chance(.3)) A.rotate(-Math.PI / 2); A.fillStyle = R.chance(.2) ? 'rgba(190,60,30,.85)' : 'rgba(24,26,30,.7)'; A.font = `600 ${Math.max(9, px * .16) | 0}px sans-serif`; A.textAlign = 'center';
        A.fillText(R.pick(['NO STEP', 'VENT 04', 'ACCESS 12', 'CAUTION', 'COOLANT', 'A-7', 'LOX FILL', 'JACK PT', 'RCS HOT', 'PANEL 31-B']), 0, 0); A.fillRect(-s * .7, px * .06, s * 1.4, Math.max(1, px * .012)); A.restore();
      } else { // sub seams
        H.strokeStyle = gray(.3); H.lineWidth = gap * .6; H.beginPath(); H.moveTo(cx, y); H.lineTo(cx, y + h); H.moveTo(cx, cy); H.lineTo(x + w, cy); H.stroke(); A.strokeStyle = 'rgba(20,20,22,.4)'; A.lineWidth = gap * .5; A.beginPath(); A.moveTo(cx, y); A.lineTo(cx, y + h); A.moveTo(cx, cy); A.lineTo(x + w, cy); A.stroke();
      }
    }
  };
  const min = o.min * px, max = o.max * px;
  const split = (x, y, w, h, d) => {
    const can = Math.max(w, h) > min * 2, must = Math.max(w, h) > max;
    if (can && (must || R.chance(.72 - d * .07))) {
      const f = R.pick([.5, .5, .33, .67, .4, .6, .25, .75]);
      if (w > h * R.range(.75, 1.3)) { const a = Math.round(w * f); split(x, y, a, h, d + 1); split(x + a, y, w - a, h, d + 1); } else { const a = Math.round(h * f); split(x, y, w, a, d + 1); split(x, y + a, w, h - a, d + 1); }
    } else leaf(x, y, w, h);
  };
  split(0, 0, size, size, 0);
  return [H, A, O].map(c => { const t = new THREE.CanvasTexture(c.canvas); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; });
}

function finishPanel(renderer, size, [h, a, o], opt) {
  const u = { tH: { value: h }, tA: { value: a }, tO: { value: o }, uT: { value: 1 / size }, uB: { value: opt.bump }, uG: { value: opt.grime } };
  const head = PNOISE + `uniform sampler2D tH,tA,tO; uniform float uT,uB,uG;
   float scr(vec2 uv){ float s=0.0; for(int i=0;i<3;i++){ float a=float(i); vec2 p=vec2(6.0+a*4.0,190.0+a*60.0); vec2 q=(i==1)?uv.yx:uv; float n=pvn(q*p,p,40+i); s=max(s,smoothstep(0.90,0.985,n)*smoothstep(0.55,0.75,pfbm(uv+a*0.37,vec2(5.0),2,50+i))); } return s; }
   float H(vec2 uv){ return texture2D(tH,uv).r + pfbm(uv,vec2(24.0),4,3)*0.030 - scr(uv)*0.02 + pvn(uv*3.0*vec2(3.0),vec2(9.0),8)*0.06; }`;
  const map = bakeTex(renderer, size, head + `void main(){ float n=pfbm(vUv,vec2(6.0),6,11),m=pfbm(vUv,vec2(40.0,7.0),4,21); vec3 c=pow(texture2D(tA,vUv).rgb,vec3(2.2)); float d=texture2D(tO,vUv).b;
    float grime=clamp(d*(0.35+1.4*n)+smoothstep(0.52,0.8,m)*0.35,0.0,1.0)*uG; c*=mix(vec3(1.0),vec3(0.42,0.38,0.34),grime); c*=0.88+0.24*n; c=mix(c,vec3(0.62),scr(vUv)*0.35); gl_FragColor=vec4(pow(c,vec3(1.0/2.2)),1.0); }`, u);
  map.colorSpace = THREE.NoColorSpace; // decoded manually in the shader patch
  const normalMap = bakeTex(renderer, size, head + `void main(){ vec2 e=vec2(uT,0.0); float x=H(vUv-e)-H(vUv+e),y=H(vUv-e.yx)-H(vUv+e.yx); vec3 n=normalize(vec3(x*uB,y*uB,1.0)); gl_FragColor=vec4(n*0.5+0.5,1.0); }`, u);
  const orm = bakeTex(renderer, size, head + `void main(){ float n=pfbm(vUv,vec2(9.0),5,31); vec3 o=texture2D(tO,vUv).rgb; float s=scr(vUv); float h=texture2D(tH,vUv).r; float ao=smoothstep(0.05,0.45,h)*0.55+0.45; float r=clamp(o.r+(n-0.5)*0.55+o.b*0.22*uG-s*0.15,0.08,1.0); float m=clamp(o.g+s*0.8,0.0,1.0); gl_FragColor=vec4(ao,r,m,1.0); }`, u);
  [h, a, o].forEach(t => t.dispose());
  return { map, normalMap, orm };
}

export const Mats = {};
export function initMaterials(renderer, q) {
  const S = q.tex;
  const T = Mats.tex = {
    ship: finishPanel(renderer, S, panelCanvases(S, 'ship', { metres: 8, gap: .014, tone: .16, lift: .3, bare: .05, bolts: .6, detail: .55, stencil: true, min: .55, max: 2.6 }), { bump: 5, grime: .8 }),
    station: finishPanel(renderer, S, panelCanvases(S, 'station', { metres: 60, gap: .13, tone: .16, lift: .4, bare: .05, bolts: .25, detail: .5, stencil: false, min: 3, max: 16 }), { bump: 6, grime: .9 }),
  };
  T.dust = null;
  const common = (tex, tile, { rough = 1, metal = .15, name, windows = 0, env = 1, scale = 1, grimeScale = .22 } = {}) => {
    const m = new THREE.MeshStandardMaterial({ map: tex.map, normalMap: tex.normalMap, roughnessMap: tex.orm, metalnessMap: tex.orm, aoMap: tex.orm, vertexColors: true, roughness: rough, metalness: 1, envMapIntensity: env, name });
    m.normalScale.set(.9, .9);
    m.defines.HULL = 1; if (windows) m.defines.WINDOWS = windows;
    m.userData.tile = tile;
    m.onBeforeCompile = sh => {
      sh.uniforms.uMetal = { value: metal }; sh.uniforms.uTime = Mats.time; sh.uniforms.uGrime = { value: grimeScale };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj=position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vObj; uniform float uMetal,uTime,uGrime; float gBig; ${NOISE}
        float wh(vec2 p){ vec3 q=fract(vec3(p.xyx)*0.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }`)
        .replace('#include <map_fragment>', `vec4 texel=texture2D(map,vMapUv); texel.rgb=pow(texel.rgb,vec3(2.2)); gBig=fbm(vObj*uGrime,3); float sm=fbm(vec3(vObj.x*uGrime*5.0,vObj.y*uGrime*5.0,vObj.z*uGrime*0.8),2);
          diffuseColor.rgb*=texel.rgb*(1.0+gBig*0.45)*(1.0-smoothstep(0.05,0.45,sm)*0.35);`)
        .replace('#include <roughnessmap_fragment>', `vec4 orm=texture2D(roughnessMap,vRoughnessMapUv); float roughnessFactor=clamp(roughness*orm.g+gBig*0.22,0.10,1.0);`)
        .replace('#include <metalnessmap_fragment>', `float bare=clamp(vColor.a,0.0,1.0); float metalnessFactor=clamp(max(uMetal+orm.b*0.8,bare),0.0,1.0); roughnessFactor=mix(roughnessFactor,roughnessFactor*0.72,bare);`)
        .replace('#include <emissivemap_fragment>', `
        #ifdef WINDOWS
        { vec2 wu=vMapUv*${(tile / 3.2).toFixed(3)}; vec2 id=floor(wu),f=fract(wu); vec2 fw=fwidth(wu); float blk=wh(floor(id/vec2(9.0,3.0))+7.0); float lit=step(0.42,wh(id+3.1))*step(0.45,blk);
          vec2 e=smoothstep(vec2(0.22,0.26)-fw,vec2(0.22,0.26)+fw,f)*smoothstep(vec2(0.22,0.30)-fw,vec2(0.22,0.30)+fw,1.0-f); float w=e.x*e.y;
          float far=clamp(max(fw.x,fw.y)*0.9-0.25,0.0,1.0); vec3 tint=mix(vec3(1.0,0.72,0.42),vec3(0.72,0.86,1.0),step(0.72,wh(id*1.7+floor(blk*9.0))));
          float inside=0.55+0.45*wh(floor(wu*vec2(4.0,3.0))); vec3 on=tint*(0.35+1.3*wh(id+9.7))*inside;
          vec3 em=mix(on*w*lit,vec3(1.0,0.8,0.58)*0.15*step(0.45,blk),far); totalEmissiveRadiance+=em*float(WINDOWS)*0.55; diffuseColor.rgb*=mix(1.0,0.12,w*(1.0-far)*step(0.45,blk)); roughnessFactor=mix(roughnessFactor,0.12,w*(1.0-far)); }
        #endif`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <aomap_fragment>', `float ambientOcclusion=orm.r; reflectedLight.indirectDiffuse*=ambientOcclusion; reflectedLight.indirectSpecular*=ambientOcclusion; reflectedLight.directDiffuse*=0.5+0.5*ambientOcclusion;`);
    };
    m.customProgramCacheKey = () => 'hull' + windows + tile;
    return m;
  };
  Mats.time = { value: 0 };
  Mats.hull = common(T.ship, 8, { name: 'hull', metal: .25, grimeScale: .35 });
  Mats.mech = common(T.ship, 4, { name: 'mech', metal: .7, rough: .9, grimeScale: .5 });
  Mats.station = common(T.station, 60, { name: 'station', metal: .15, grimeScale: .012 });
  Mats.stationMech = common(T.station, 30, { name: 'stationMech', metal: .6, grimeScale: .02 });
  Mats.stationWin = common(T.station, 60, { name: 'stationWin', metal: .2, windows: 4, grimeScale: .012 });
  Mats.glow = new THREE.MeshBasicMaterial({ vertexColors: true, name: 'glow', toneMapped: false });
  Mats.glass = new THREE.MeshPhysicalMaterial({ color: 0x0a0d12, metalness: .0, roughness: .06, envMapIntensity: 2.2, clearcoat: 1, clearcoatRoughness: .03, name: 'glass' });
  Mats.solar = new THREE.MeshStandardMaterial({ color: 0x16254f, metalness: .75, roughness: .28, name: 'solar' });
  Mats.solar.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vS;').replace('#include <map_fragment>', `vec2 g=vS*0.5; vec2 f=abs(fract(g)-0.5); vec2 w=fwidth(g); float ln=max(smoothstep(0.47-w.x,0.49+w.x,f.x),smoothstep(0.47-w.y,0.49+w.y,f.y)); vec2 g2=vS*vec2(4.0,1.0); vec2 w2=fwidth(g2); float l2=smoothstep(0.44,0.5,abs(fract(g2.x)-0.5))*(1.0-clamp(w2.x*2.0,0.0,1.0));
      float cell=fract(sin(dot(floor(g),vec2(12.99,78.23)))*43758.5); diffuseColor.rgb*=0.7+0.6*cell; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.55,0.56,0.6),max(ln*0.8,l2*0.25));`);
  };
  return Mats;
}
