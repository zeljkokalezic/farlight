// Asteroid fields: noise-sculpted rocks, triplanar PBR rock, endless deterministic chunks with LOD.
import * as THREE from 'three';
import { bakeTex } from '../gfx/bake.js';
import { PNOISE } from '../gfx/glsl.js';
import { RNG } from '../gfx/rng.js';
// CPU gradient noise for sculpting
const G = (() => { const R = RNG(99), p = new Uint8Array(512), g = []; for (let i = 0; i < 256; i++) { p[i] = i; const z = R() * 2 - 1, a = R() * 6.283, r = Math.sqrt(1 - z * z); g.push([r * Math.cos(a), r * Math.sin(a), z]); } for (let i = 255; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 256; i++) p[i + 256] = p[i]; const f = t => t * t * t * (t * (t * 6 - 15) + 10), L = (a, b, t) => a + (b - a) * t;
  return (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z; const u = f(x), v = f(y), w = f(z), d = (i, j, k) => { const q = g[p[p[p[(X + i) & 255] + ((Y + j) & 255)] + ((Z + k) & 255)]]; return q[0] * (x - i) + q[1] * (y - j) + q[2] * (z - k); }; return 1.5 * L(L(L(d(0, 0, 0), d(1, 0, 0), u), L(d(0, 1, 0), d(1, 1, 0), u), v), L(L(d(0, 0, 1), d(1, 0, 1), u), L(d(0, 1, 1), d(1, 1, 1), u), v), w); }; })();
export const noise3 = G;
function rockGeo(seed, detail) {
  const R = RNG('rock' + seed), g = new THREE.IcosahedronGeometry(1, detail), P = g.attributes.position, v = new THREE.Vector3(), o = seed * 13.7, st = [R.range(.75, 1.3), R.range(.6, 1), R.range(.8, 1.25)];
  const cr = [...Array(16)].map(() => ({ d: new THREE.Vector3(R() - .5, R() - .5, R() - .5).normalize(), r: .1 + .42 * R() * R() * R() + .05 })), cuts = [...Array(5)].map(() => ({ d: new THREE.Vector3(R() - .5, R() - .5, R() - .5).normalize(), h: R.range(.72, .98) }));
  const col = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i).normalize(); const { x, y, z } = v; let h = 1 + G(x * 1.1 + o, y * 1.1, z * 1.1) * .34 + G(x * 2.6 + o, y * 2.6 + 5, z * 2.6) * .15, a = .075, f = 5.2; for (let k = 0; k < 5; k++) { h += (k < 2 ? (1 - Math.abs(G(x * f + o, y * f, z * f)) * 2) * .6 : G(x * f + o, y * f, z * f)) * a; f *= 2.05; a *= .52; }
    for (const c of cuts) { const d = v.dot(c.d) * h; if (d > c.h) h -= (d - c.h) * .82 / Math.max(.4, v.dot(c.d)); } let cv = 0; for (const c of cr) { const t = Math.acos(Math.min(1, v.dot(c.d))) / c.r; if (t < 1.5) { const q = t < 1 ? (t * t - 1) * .32 : 0; const rim = Math.exp(-((t - 1) ** 2) * 14) * .1; h += (q + rim) * c.r; cv += q; } }
    P.setXYZ(i, x * h * st[0], y * h * st[1], z * h * st[2]); const t = .82 + G(x * 3 + 9, y * 3 + o, z * 3) * .4 + cv * .5; col[i * 3] = t; col[i * 3 + 1] = t; col[i * 3 + 2] = t;
  }
  // icosahedron is non-indexed: weld for smooth normals
  const map = new Map(), N = new Float32Array(P.count * 3), id = new Uint32Array(P.count); const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), acc = []; for (let i = 0; i < P.count; i++) { const k = `${Math.round(P.getX(i) * 1e4)},${Math.round(P.getY(i) * 1e4)},${Math.round(P.getZ(i) * 1e4)}`; let q = map.get(k); if (q === undefined) { q = acc.length; map.set(k, q); acc.push(new THREE.Vector3()); } id[i] = q; }
  for (let i = 0; i < P.count; i += 3) { a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1).sub(a); c.fromBufferAttribute(P, i + 2).sub(a); b.cross(c); for (let j = 0; j < 3; j++) acc[id[i + j]].add(b); } acc.forEach(q => q.normalize()); for (let i = 0; i < P.count; i++) acc[id[i]].toArray(N, i * 3);
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv'); g.computeBoundingSphere(); return g;
}
let shapes, rockTex;
export function initRocks(renderer) {
  if (shapes) return; shapes = [0, 1, 2, 3, 4].map(s => [36, 15, 6].map(d => rockGeo(s, d)));
  const h = PNOISE + `float R(vec2 u){ float a=pfbm(u,vec2(5.0),7,3); float r=1.0-abs(pfbm(u+a*0.05,vec2(11.0),5,9)*2.0-1.0); float p=(pfbm(u+0.31,vec2(23.0),4,21)-0.5)*0.35;return a*0.75+pow(r,4.0)*0.18+p; }`;
  rockTex = { nrm: bakeTex(renderer, 1024, h + `void main(){ float e=1.0/1024.0; float x=R(vUv-vec2(e,0))-R(vUv+vec2(e,0)),y=R(vUv-vec2(0,e))-R(vUv+vec2(0,e)); gl_FragColor=vec4(normalize(vec3(x*22.0,y*22.0,1.0))*0.5+0.5,R(vUv)); }`) };
}
export function rockMaterial({ color = 0x7a6d60, tint = 0x4a4038, ice = 0, scale = .05, rough = .95, inst = true } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: ice ? .42 : rough, metalness: ice ? 0 : .04, vertexColors: true, envMapIntensity: .8 }); const u = { tR: { value: rockTex.nrm }, uTint: { value: new THREE.Color(tint) }, uS: { value: scale }, uIce: { value: ice } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO,vON; varying mat3 vRot;').replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 sc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz)); vO=position*sc.x+instanceMatrix[3].xyz*0.013; vRot=mat3(modelViewMatrix)*mat3(instanceMatrix[0].xyz/sc.x,instanceMatrix[1].xyz/sc.y,instanceMatrix[2].xyz/sc.z);
      #else
        vO=position*length(modelMatrix[0].xyz); vRot=normalMatrix;
      #endif
      vON=normal;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO,vON; varying mat3 vRot; uniform sampler2D tR; uniform vec3 uTint; uniform float uS,uIce; vec4 gR; vec3 gN; vec3 un(vec4 t){ return t.xyz*2.0-1.0; }')
      .replace('#include <map_fragment>', `{ vec3 n=normalize(vON); vec3 w=pow(abs(n),vec3(5.0)); w/=w.x+w.y+w.z; vec3 acc=vec3(0.0); float hh=0.0; for(int i=0;i<2;i++){ float k=i==0?uS:uS*5.7; float a=i==0?0.95:0.6; vec4 X=texture2D(tR,vO.zy*k),Y=texture2D(tR,vO.xz*k),Z=texture2D(tR,vO.xy*k); acc+=(vec3(0.0,un(X).y,un(X).x)*w.x+vec3(un(Y).x,0.0,un(Y).y)*w.y+vec3(un(Z).x,un(Z).y,0.0)*w.z)*a; hh+=(X.a*w.x+Y.a*w.y+Z.a*w.z)*(i==0?0.6:0.4); }
        gN=normalize(n+acc); gR=vec4(hh); float c=smoothstep(0.25,0.62,hh); diffuseColor.rgb=mix(uTint,diffuseColor.rgb,c)*(0.62+0.7*hh); if(uIce>0.0){ diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.50,0.66,0.76),smoothstep(0.30,0.52,hh)*uIce); } }`)
      .replace('#include <normal_fragment_maps>', 'normal=normalize(vRot*gN);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(roughness+(gR.x-0.5)*-0.35,0.12,1.0);'); };
  m.customProgramCacheKey = () => 'rock' + (inst ? 1 : 0); return m;
}
export function singleRock(mat, shape, size) { const m = new THREE.Mesh(shapes[shape % shapes.length][0], mat); m.scale.setScalar(size); m.castShadow = m.receiveShadow = true; return m; }

const CELL = 900, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Vector3();
export class AsteroidField { // def: {pos,radius,thick,density,size,ice,color}
  constructor(def, seed, q) {
    this.def = def; this.seed = seed; this.range = 5200 * q; this.cells = new Map(); this.group = new THREE.Group(); this.rot = new Map(); this.mat = rockMaterial(def.mat ?? {}); this.cap = [220, 900, 4200]; this.removed = new Set();
    this.inst = shapes.map(l => l.map((g, i) => { const m = new THREE.InstancedMesh(g, this.mat, this.cap[i]); m.frustumCulled = false; m.castShadow = i < 2; m.receiveShadow = i < 2; m.count = 0; this.group.add(m); return m; })); this.near = []; this.t = 0;
  }
  inside(p) { const d = this.def, x = p.x - d.pos.x, y = p.y - d.pos.y, z = p.z - d.pos.z; const r = Math.hypot(x, z); return r < d.radius && r > (d.inner ?? 0) && Math.abs(y) < d.thick; }
  dist(p) { const d = this.def; return Math.hypot(Math.max(0, Math.hypot(p.x - d.pos.x, p.z - d.pos.z) - d.radius), Math.max(0, Math.abs(p.y - d.pos.y) - d.thick)); }
  cell(i, j, k) {
    const key = i + ',' + j + ',' + k; let c = this.cells.get(key); if (c) return c; c = []; const d = this.def, R = RNG((i * 73856093 ^ j * 19349663 ^ k * 83492791 ^ this.seed * 7) >>> 0); const n = Math.floor(d.density * (.5 + R()) + R()); const p = new THREE.Vector3();
    for (let a = 0; a < n; a++) { p.set((i + R()) * CELL, (j + R()) * CELL, (k + R()) * CELL); const s = d.size * (.10 + Math.pow(R(), 5) * 1.9 + R() * .16); const sh = R.int(0, shapes.length - 1), ax = new THREE.Vector3(R() - .5, R() - .5, R() - .5).normalize(), sp = R.range(-.06, .06), ph = R() * 6.28, id = key + ':' + a; p.add(d.pos); if (!this.inside(p) || this.def.clear?.some(q => q.p.distanceTo(p) < q.r + s)) { p.sub(d.pos); continue; } c.push({ p: p.clone(), s, r: s * 1.02, sh, ax, sp, ph, id, ore: 40 + s * .8, hp: s * 13, hp0: s * 13, rich: R() < .35 }); }
    this.cells.set(key, c); return c;
  }
  update(p, t, origin) {
    const g = this.inst; this.near.length = 0; if (this.dist(p) > this.range) { if (this.vis) { g.flat().forEach(m => m.count = 0); this.vis = false; } return; } this.vis = true; const d = this.def, n = Math.ceil(this.range / CELL), cx = Math.floor((p.x - d.pos.x) / CELL), cy = Math.floor((p.y - d.pos.y) / CELL), cz = Math.floor((p.z - d.pos.z) / CELL), cnt = g.map(() => [0, 0, 0]); const ny = Math.ceil(d.thick / CELL);
    this.group.position.copy(d.pos); if (this.cells.size > 6000) this.cells.clear();
    for (let j = Math.max(-ny - 1, cy - n); j <= Math.min(ny, cy + n); j++) for (let i = cx - n; i <= cx + n; i++) for (let k = cz - n; k <= cz + n; k++) { const ddx = (i + .5) * CELL + d.pos.x - p.x, ddy = (j + .5) * CELL + d.pos.y - p.y, ddz = (k + .5) * CELL + d.pos.z - p.z; if (ddx * ddx + ddy * ddy + ddz * ddz > (this.range + CELL) ** 2) continue;
      for (const r of this.cell(i, j, k)) { if (this.removed.has(r.id)) continue; const D = r.p.distanceTo(p); if (D > this.range) continue; const fade = Math.min(1, (this.range - D) / 700); if (r.s < D * .0012) continue; const l = D < r.s * 9 + 60 ? 0 : D < r.s * 34 + 200 ? 1 : 2; const c = cnt[r.sh]; if (c[l] >= this.cap[l]) continue; _q.setFromAxisAngle(r.ax, r.ph + r.sp * t); _m.compose(_p.copy(r.p).sub(d.pos), _q, _s.setScalar(r.s * fade)); g[r.sh][l].setMatrixAt(c[l]++, _m); if (D < 700 + r.s) this.near.push(r); } }
    g.forEach((l, s) => l.forEach((m, i) => { m.count = cnt[s][i]; m.instanceMatrix.clearUpdateRanges(); if (m.count) { m.instanceMatrix.addUpdateRange(0, m.count * 16); m.instanceMatrix.needsUpdate = true; } }));
  }
  dispose() { this.inst.flat().forEach(m => m.dispose()); this.mat.dispose(); }
}
