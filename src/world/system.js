// Builds a star system: far (planetary, 1 unit = 1 km) scene content and near (1 unit = 1 m) content.
import * as THREE from 'three';
import { makeSky, makeEnv, makeSun } from './sky.js';
import { makePlanet } from './planet.js';
import { makeStation, makeGate, makeLaneRing } from './station.js';
import { initRocks, AsteroidField, singleRock, rockMaterial } from './asteroids.js';
import { SYSTEMS } from '../game/data.js';
import { shipModel } from '../ships/designs.js';
const V = THREE.Vector3; const v3 = a => new V(...a);

export async function buildSystem(ctx, id, tick = async () => { }) {
  const { renderer: r, M, q, far, root, scene, sunLight, hemi } = ctx, def = SYSTEMS[id], sunDir = v3(def.sun).normalize(); initRocks(r);
  const S = { id, def, sunDir, bodies: [], stations: [], gates: [], fields: [], lanes: [], navs: [], solids: [], group: new THREE.Group(), farGroup: new THREE.Group() };
  await tick(.05, 'Charting background stars'); const sky = await makeSky(r, def, q.sky); S.farGroup.add(sky.group); S.sky = sky; sky.stars.material.uniforms.px.value = ctx.starPx ?? 1;
  const main = def.planets[0]; const bounceDir = v3(main.pos).normalize(); S.env = makeEnv(r, sky, { sunDir, star: def.star, bounceDir, bounceCol: def.bounce }); scene.environment = S.env.texture; scene.environmentIntensity = 1.0;
  S.sun = makeSun(def.star.color, def.star.size); S.sun.scale.multiplyScalar(2e5); S.farGroup.add(S.sun); sunLight.position.copy(sunDir); sunLight.color.set(def.star.color); sunLight.intensity = 5.2; hemi.position.copy(bounceDir); hemi.color.set(def.bounce); hemi.groundColor.set(0x05060a); hemi.intensity = .55;
  for (const [i, p] of def.planets.entries()) { await tick(.15 + i * .2, 'Resolving ' + p.name); const b = await makePlanet(r, p, sunDir, def.star.color, p.hi ? q.planet : q.planet >> 1); b.group.position.set(...p.pos); b.name = p.name; S.farGroup.add(b.group); S.bodies.push(b); }
  await tick(.55, 'Raising stations');
  const place = new Map(), rock = R => singleRock(rockMaterial({ inst: false, scale: .02 }), 1, R);
  for (const s of def.stations) { const st = makeStation(M, s.type, s.faction, def.seed + s.id.length, rock); const pos = v3(s.pos); st.group.position.copy(pos); st.group.rotation.y = s.ry; st.group.updateMatrixWorld(true); const quat = st.group.quaternion.clone(); const dockPos = v3(st.info.dock.pos).applyQuaternion(quat).add(pos), fwd = new V(0, 0, 1).applyQuaternion(quat);
    const e = { kind: 'station', id: s.id, name: s.name, def: s, faction: s.faction, pos, quat, group: st.group, info: st.info, radius: st.info.radius, dockPos, fwd, approach: dockPos.clone().addScaledVector(fwd, 620), update: st.update, blocks: st.info.solids.map(a => ({ p: v3(a).applyQuaternion(quat).add(pos), r: a[3] })) }; S.group.add(st.group); S.stations.push(e); S.navs.push(e); place.set(s.id, e);
    if (st.info.hulk) { const h = shipModel(M, 'leviathan', 'navy').model; h.scale.setScalar(.98); h.position.set(0, -8, -30); st.group.add(h); }
    await tick(.6, 'Raising stations'); }
  for (const g of def.gates) { const m = makeGate(M, 'corp'), pos = v3(g.pos); m.group.position.copy(pos); m.group.lookAt(0, 0, 0); m.group.updateMatrixWorld(true); const e = { kind: 'gate', id: 'gate:' + g.to, to: g.to, name: SYSTEMS[g.to].name + ' Gate', pos, group: m.group, film: m.film, radius: 215, fwd: new V(0, 0, 1).applyQuaternion(m.group.quaternion), quat: m.group.quaternion.clone() }; e.approach = pos.clone().addScaledVector(e.fwd, 700); S.group.add(m.group); S.gates.push(e); S.navs.push(e); place.set(e.id, e); }
  await tick(.72, 'Seeding asteroid fields');
  for (const f of def.fields) { const d = { ...f, pos: v3(f.pos), clear: [...S.stations.map(s => ({ p: s.pos, r: s.radius + 260 })), ...S.stations.map(s => ({ p: s.approach, r: 520 })), ...S.gates.map(s => ({ p: s.pos, r: 900 }))] }; const a = new AsteroidField(d, def.seed, q.rocks); a.name = f.name; S.fields.push(a); S.group.add(a.group); const e = { kind: 'field', id: 'field:' + f.name, name: f.name, pos: d.pos.clone().add(new V(f.radius * .55, f.thick * .2, 0)), radius: 300, ore: f.ore, field: a }; if (f.name === 'Oriel Rings') e.pos.set(-6000, 300, -5000); S.navs.push(e); }
  // trade lanes
  if (def.lanes.length) { const ring = makeLaneRing(M); for (const [a, b] of def.lanes) { const A = place.get(a), B = place.get(b); const dir = B.pos.clone().sub(A.pos).normalize(); const p0 = A.pos.clone().addScaledVector(dir, A.radius + 1500), p1 = B.pos.clone().addScaledVector(dir, -(B.radius + 1500)); p0.y += 420; p1.y += 420; const L = p0.distanceTo(p1), n = Math.max(3, Math.round(L / 3600)); const d = p1.clone().sub(p0).normalize(), quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new V(), d, new V(0, 1, 0))); const rings = []; for (let i = 0; i <= n; i++) { const p = p0.clone().lerp(p1, i / n), g = ring.clone(); g.position.copy(p); g.quaternion.copy(quat); S.group.add(g); rings.push(p); } const l = { a: A, b: B, p0, p1, d, L, rings }; S.lanes.push(l); for (const [p, dst, s] of [[p0, B, 1], [p1, A, -1]]) S.navs.push({ kind: 'lane', id: `lane:${a}:${b}:${s}`, name: 'Lane to ' + dst.name.replace(' Gate', ''), pos: p, radius: 40, lane: l, dirSign: s }); } }
  await tick(.82, 'Uploading geometry'); far.add(S.farGroup); root.add(S.group); S.farGroup.updateMatrixWorld(true);
  S.update = (dt, t, camFar) => { S.sun.position.copy(camFar.position).addScaledVector(sunDir, 2e5); S.sun.quaternion.copy(camFar.quaternion); S.sun.material.uniforms.uT.value = t; for (const b of S.bodies) b.update(t); for (const s of S.stations) s.update(dt); };
  S.dispose = () => { far.remove(S.farGroup); root.remove(S.group); sky.dispose(); S.env.dispose(); S.bodies.forEach(b => b.dispose()); S.fields.forEach(f => f.dispose()); S.group.traverse(o => { if (o.geometry && !o.isInstancedMesh && !o.userData.shared) o.geometry.dispose(); }); };
  return S;
}
