import { makeStation, makeGate, makeLaneRing } from '../src/world/station.js'; import { initRocks, AsteroidField, singleRock, rockMaterial } from '../src/world/asteroids.js';
export function demo({ near, far, r, M, Q, g, THREE }) {
  initRocks(r); const w = Q.get('what'); let up = [];
  if (w === 'gate') { near.add(makeGate(M).group); window.rad = 215; } else if (w === 'lane') { near.add(makeLaneRing(M)); window.rad = 50; }
  else if (w === 'field') { const f = new AsteroidField({ pos: new THREE.Vector3(), radius: 60000, thick: 1500, density: 3.2, size: 90, mat: Q.has('ice') ? { ice: 1, color: 0x8a9299, tint: 0x3c4348 } : {} }, 4, 1); near.add(f.group); window.rad = 10; const p = new THREE.Vector3(g('ax', 0), 0, 0); const a = performance.now(); f.update(p, 0); console.log('field ms', performance.now() - a, f.near.length); window.onTick = (t, c) => f.update(c.position, t); }
  else { const s = makeStation(M, w, Q.get('liv') || 'corp', 3, R => singleRock(rockMaterial({ inst: false, scale: .02 }), 1, R)); near.add(s.group); window.rad = s.info.radius; let t = 0; s.group.traverse(c => t += c.geometry ? c.geometry.attributes.position.count / 3 : 0); console.log('station tris', t); }
}
