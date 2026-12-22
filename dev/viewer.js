import * as THREE from 'three';
import { Pipeline } from '../src/gfx/pipeline.js'; import { initMaterials } from '../src/gfx/materials.js'; import { makeSky, makeEnv, makeSun } from '../src/world/sky.js'; import { makePlanet } from '../src/world/planet.js'; import { makeSun as makeSunLight } from '../src/gfx/sun-shadow.js'; import { shipModel } from '../src/ships/designs.js';
const Q = new URLSearchParams(location.search), g = (k, d) => Q.has(k) ? +Q.get(k) : d;
const r = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: false, powerPreference: 'high-performance' }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
const W = innerWidth, H = innerHeight; r.setSize(W, H); const P = new Pipeline(r, { msaa: 4, shafts: true }); P.setSize(W, H);
const M = initMaterials(r, { tex: 2048 });
const sunDir = new THREE.Vector3(g('sx', .7), g('sy', .5), g('sz', -.3)).normalize();
const sys = { seed: g('seed', 3), nebula: { a: +('0x' + (Q.get('na') || '2a5f86')), b: +('0x' + (Q.get('nb') || '8a3a2a')), c: +('0x' + (Q.get('nc') || 'c98a5a')), density: g('dens', .1), glow: g('glow', 1) }, sunDir, star: { color: 0xfff0dd }, bounceDir: new THREE.Vector3(0, -.3, -1), bounceCol: 0x5577aa };
const t0 = performance.now(); const sky = await makeSky(r, sys, 1536), far = new THREE.Scene(), near = new THREE.Scene(); far.add(sky.group);
const sun = makeSun(sys.star.color, .010); sun.position.copy(sunDir).multiplyScalar(5e5); sun.scale.multiplyScalar(5e5); far.add(sun);
const env = makeEnv(r, sky, sys); near.environment = env.texture; near.environmentIntensity = g('env', 1);
const L = makeSunLight(4096); L.position.copy(sunDir); L.color.set(sys.star.color); L.intensity = 5; near.add(L); near.add(new THREE.HemisphereLight(0x223, 0x4466aa, .5));
let pl; if (Q.get('planet')) { pl = await makePlanet(r, { type: Q.get('planet'), seed: g('pseed', 4), radius: 6000, ring: Q.has('ring') ? { r0: 1.35, r1: 2.4 } : null, tilt: g('tilt', .3), rot: g('rot', 0) }, sunDir, sys.star.color, 1024); pl.group.position.set(g('px', 0), g('py', -1000), -g('pd', 16000)); far.add(pl.group); }
if (Q.get('ship')) { const s = shipModel(M, Q.get('ship'), Q.get('liv') || 'freelance'); near.add(s.model); let t = 0; s.model.children.forEach(c => t += c.geometry.attributes.position.count / 3); console.log('tris', t, 'size', s.spec.size.toArray().map(x => x.toFixed(1)).join(), s.spec.engines.length, s.spec.guns.length); window.rad = s.spec.radius; }
if (Q.get('mod')) { const m = await import(/* @vite-ignore */'./' + Q.get('mod')); await m.demo({ near, far, r, M, Q, g, THREE, sunDir, sys }); }
const cam = new THREE.PerspectiveCamera(g('fov', 50), W / H, 1, 60000), fc = new THREE.PerspectiveCamera(g('fov', 50), W / H, 10, 2e6);
const d = g('d', 2.6) * (window.rad || 10), az = g('az', 35) * Math.PI / 180, el = g('el', 18) * Math.PI / 180; cam.position.set(Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, -Math.cos(az) * Math.cos(el) * d); cam.lookAt(g('lx', 0), g('ly', 0), g('lz', 0)); if (Q.has('fx')) cam.lookAt(g('fx'), g('fy', 0), g('fz', -1e4));
let n = 0; const loop = () => { requestAnimationFrame(loop); n++; const t = n / 60; M.time.value = t; window.onTick?.(t, cam); cam.updateMatrixWorld(); fc.quaternion.copy(cam.quaternion); fc.updateMatrixWorld(); pl?.update(t); sun.quaternion.copy(cam.quaternion);
  const v = sunDir.clone().multiplyScalar(1e4).project(fc); const on = v.z < 1 && Math.abs(v.x) < 1.2 && Math.abs(v.y) < 1.2; P.u.uSun.value.set(v.x * .5 + .5, v.y * .5 + .5); P.u.uSunVis.value = on ? g('flare', 1) : 0; P.u.uExposure.value = g('exp', 1.25); P.u.uTime.value = t; P.render([{ scene: far, camera: fc }, { scene: near, camera: cam }]); if (n === 3) { r.getContext().finish(); console.log('ready ms', performance.now() - t0 | 0); window.ready = 1; } };
loop();
