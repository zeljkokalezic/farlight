// Hard-surface modelling kit: every primitive yields non-indexed triangles which are merged per material.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
const v = (x, y, z) => new THREE.Vector3(x, y, z);
const TILE = { hull: 8, mech: 4, station: 60, stationMech: 30, stationWin: 60, solar: 1, glow: 1, glass: 1 };

export function triGeo(tris, crease = 0) {
  const g = new THREE.BufferGeometry(); const p = new Float32Array(tris.length * 3); tris.forEach((q, i) => { p[i * 3] = q.x; p[i * 3 + 1] = q.y; p[i * 3 + 2] = q.z; });
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.computeVertexNormals();
  return crease ? toCreasedNormals(g, crease) : g;
}
export const quad = (o, a, b, c, d) => o.push(a, b, c, a, c, d);

export function boxTris(w, h, d, c = 0) { // chamfered box; returns {main, edge}
  const x = w / 2, y = h / 2, z = d / 2, m = [], e = []; c = Math.min(c, x * .9, y * .9, z * .9);
  const P = (sx, sy, sz, ax) => v(sx * (ax === 0 ? x : x - c), sy * (ax === 1 ? y : y - c), sz * (ax === 2 ? z : z - c));
  const face = (ax, s) => { const [a, b] = [(ax + 1) % 3, (ax + 2) % 3]; const q = (i, j) => { const t = [0, 0, 0]; t[ax] = s; t[a] = i; t[b] = j; return P(t[0], t[1], t[2], ax); }; s > 0 ? quad(m, q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)) : quad(m, q(-1, -1), q(-1, 1), q(1, 1), q(1, -1)); };
  for (let a = 0; a < 3; a++) { face(a, 1); face(a, -1); }
  if (c > 0) {
    for (let ax = 0; ax < 3; ax++) { const a = (ax + 1) % 3, b = (ax + 2) % 3; for (const i of [-1, 1]) for (const j of [-1, 1]) { const q = (k, f) => { const t = [0, 0, 0]; t[ax] = k; t[a] = i; t[b] = j; return P(t[0], t[1], t[2], f); }; const A = q(-1, a), B = q(1, a), C = q(1, b), D = q(-1, b); i * j > 0 ? quad(e, A, D, C, B) : quad(e, A, B, C, D); } }
    for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) { const A = P(i, j, k, 0), B = P(i, j, k, 1), C = P(i, j, k, 2); i * j * k > 0 ? e.push(A, B, C) : e.push(A, C, B); }
  }
  // fix chamfer strip winding robustly: normals must point away from the centre
  for (let i = 0; i < e.length; i += 3) { const n = e[i + 1].clone().sub(e[i]).cross(e[i + 2].clone().sub(e[i])); if (n.dot(e[i]) < 0) { const t = e[i + 1]; e[i + 1] = e[i + 2]; e[i + 2] = t; } }
  return { main: m, edge: e };
}

export class Builder {
  constructor() { this.parts = {}; this.stack = [new THREE.Matrix4()]; this.mirror = false; }
  get m() { return this.stack[this.stack.length - 1]; }
  push(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) { const m = new THREE.Matrix4().compose(v(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), Array.isArray(s) ? v(...s) : v(s, s, s)); this.stack.push(this.m.clone().multiply(m)); return this; }
  pushM(m) { this.stack.push(this.m.clone().multiply(m)); return this; }
  pop() { this.stack.pop(); return this; }
  // run fn normally and mirrored across x
  sym(fn) { fn(1); this.stack.push(this.m.clone().multiply(new THREE.Matrix4().makeScale(-1, 1, 1))); fn(-1); this.stack.pop(); }
  add(mat, geo, col = [1, 1, 1], metal = 0) {
    if (Array.isArray(geo)) geo = triGeo(geo); if (geo.index) geo = geo.toNonIndexed();
    const flip = this.m.determinant() < 0, P = this.parts[mat] ??= { p: [], n: [], u: [], c: [] };
    const pa = geo.attributes.position, na = geo.attributes.normal, nm = new THREE.Matrix3().getNormalMatrix(this.m), a = [v(), v(), v()], n = [v(), v(), v()], f = v(), e1 = v(), e2 = v(), k = 1 / TILE[mat];
    const uvIn = mat === 'solar' && geo.attributes.uv;
    for (let i = 0; i < pa.count; i += 3) {
      for (let j = 0; j < 3; j++) { a[j].fromBufferAttribute(pa, i + j).applyMatrix4(this.m); n[j].fromBufferAttribute(na, i + j).applyMatrix3(nm).normalize(); }
      f.crossVectors(e1.subVectors(a[1], a[0]), e2.subVectors(a[2], a[0])); if (flip) f.negate();
      const X = Math.abs(f.x), Y = Math.abs(f.y), Z = Math.abs(f.z), ax = X >= Y && X >= Z ? 0 : Y >= Z ? 1 : 2;
      for (const j of flip ? [0, 2, 1] : [0, 1, 2]) {
        const q = a[j]; P.p.push(q.x, q.y, q.z); P.n.push(n[j].x, n[j].y, n[j].z);
        if (uvIn) P.u.push(uvIn.getX(i + j), uvIn.getY(i + j)); else ax === 0 ? P.u.push(q.z * k, q.y * k) : ax === 1 ? P.u.push(q.x * k, q.z * k) : P.u.push(q.x * k + .37, q.y * k + .13);
        P.c.push(col[0], col[1], col[2], metal);
      }
    }
    return this;
  }
  box(mat, x, y, z, w, h, d, { c = Math.min(w, h, d) * .08, col, metal = 0, edge, r = [0, 0, 0] } = {}) {
    const b = boxTris(w, h, d, c); this.push(x, y, z, ...r); this.add(mat, b.main, col, metal);
    if (b.edge.length) this.add(mat, b.edge, edge ?? (col ?? [1, 1, 1]).map(q => Math.min(1, q * 1.25 + .06)), Math.max(metal, .75)); return this.pop();
  }
  cyl(mat, a, b, r1, r2 = r1, { seg = 20, col, metal = 0, cap = true } = {}) {
    a = v(...a); b = v(...b); const L = a.distanceTo(b); let g = new THREE.CylinderGeometry(r2, r1, L, seg, 1, !cap); g = toCreasedNormals(g.toNonIndexed(), .7);
    const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), b.clone().sub(a).normalize()), v(1, 1, 1)); this.pushM(m); this.add(mat, g, col, metal); return this.pop();
  }
  // profile: [[radius, z]...], revolved around z
  lathe(mat, prof, { seg = 32, col, metal = 0, crease = .6, a0 = 0, a1 = Math.PI * 2 } = {}) {
    const t = []; for (let i = 0; i < seg; i++) { const p = a0 + (a1 - a0) * i / seg, q = a0 + (a1 - a0) * (i + 1) / seg; for (let j = 0; j < prof.length - 1; j++) { const [r0, z0] = prof[j], [r1, z1] = prof[j + 1]; const A = v(Math.cos(p) * r0, Math.sin(p) * r0, z0), B = v(Math.cos(q) * r0, Math.sin(q) * r0, z0), C = v(Math.cos(q) * r1, Math.sin(q) * r1, z1), D = v(Math.cos(p) * r1, Math.sin(p) * r1, z1); if (r0 > 1e-6) t.push(A, B, C); if (r1 > 1e-6) t.push(A, C, D); } }
    return this.add(mat, triGeo(t, crease), col, metal);
  }
  // sections: [{z, p:[[x,y]...]}] with equal point counts, clockwise seen from +z, ordered by increasing z
  loft(mat, secs, { col, metal = 0, crease = .35, caps = true, paint } = {}) {
    const n = secs[0].p.length, tri = {};
    const put = (key, ...q) => quad(tri[key] ??= [], ...q);
    for (let i = 0; i < secs.length - 1; i++) for (let j = 0; j < n; j++) { const a = secs[i], b = secs[i + 1], k = (j + 1) % n; put(paint ? paint(i, j) : 0, v(...a.p[k], a.z), v(...a.p[j], a.z), v(...b.p[j], b.z), v(...b.p[k], b.z)); }
    if (caps) for (const [s, f] of [[secs[0], 1], [secs[secs.length - 1], 0]]) { const c = v(0, 0, s.z); s.p.forEach(q => { c.x += q[0] / n; c.y += q[1] / n; }); const t = tri[0] ??= []; for (let j = 0; j < n; j++) { const a = v(...s.p[j], s.z), b = v(...s.p[(j + 1) % n], s.z); f ? t.push(c, a, b) : t.push(c, b, a); } }
    for (const k in tri) this.add(mat, triGeo(tri[k], crease), Array.isArray(col?.[0]) ? col[k] : col, metal);
    return this;
  }
  // point + normal on a loft: u along sections 0..len-1, w along the perimeter 0..n
  static surf(secs, u, w) {
    const at = (u, w) => { const i = Math.min(secs.length - 2, Math.floor(u)), f = u - i, n = secs[0].p.length; w = ((w % n) + n) % n; const j = Math.floor(w), g = w - j, k = (j + 1) % n; const L = s => v(s.p[j][0] + (s.p[k][0] - s.p[j][0]) * g, s.p[j][1] + (s.p[k][1] - s.p[j][1]) * g, s.z); return L(secs[i]).lerp(L(secs[i + 1]), f); };
    const p = at(u, w), e = 1e-3, j = Math.floor(w) + .5, g = w - Math.floor(w); const uu = Math.min(u, secs.length - 1.002);
    const du = at(uu + e, w).sub(at(uu, w)), dw = at(uu, Math.floor(w) + Math.min(g, .99) + e).sub(at(uu, Math.floor(w) + Math.min(g, .99))); return { p, n: du.cross(dw).normalize() };
  }
  // raised armour plate that hugs a loft facet
  plate(mat, secs, u0, u1, w0, w1, h, { col, metal = 0, bev = .5 } = {}) {
    const S = (u, w, o) => { const s = Builder.surf(secs, u, w); return s.p.addScaledVector(s.n, o); }; const main = [], edge = [];
    const c = [[u0, w0], [u0, w1], [u1, w1], [u1, w0]]; const um = (u0 + u1) / 2, wm = (w0 + w1) / 2; const lens = [S(u0, wm, 0).distanceTo(S(u1, wm, 0)), S(um, w0, 0).distanceTo(S(um, w1, 0))]; const bu = Math.min(.3, h * bev / Math.max(lens[0], .01)) * (u1 - u0), bw = Math.min(.3, h * bev / Math.max(lens[1], .01)) * (w1 - w0);
    const t = [[u0 + bu, w0 + bw], [u0 + bu, w1 - bw], [u1 - bu, w1 - bw], [u1 - bu, w0 + bw]].map(q => S(...q, h)), b = c.map(q => S(...q, -h * .4)); quad(main, ...t); for (let i = 0; i < 4; i++) { const k = (i + 1) % 4; quad(edge, b[i], b[k], t[k], t[i]); }
    const fix = (T) => { const ctr = S(um, wm, -h * 4 - .02); for (let i = 0; i < T.length; i += 3) { const n = T[i + 1].clone().sub(T[i]).cross(T[i + 2].clone().sub(T[i])); if (n.dot(T[i].clone().sub(ctr)) < 0) { const q = T[i + 1]; T[i + 1] = T[i + 2]; T[i + 2] = q; } } }; fix(main); fix(edge);
    this.add(mat, main, col, metal); return this.add(mat, edge, (col ?? [1, 1, 1]).map(q => Math.min(1, q * 1.3 + .05)), .7);
  }
  // flat polygon (x,z) extruded in y with tapered bevel – wings and fins. th(i) = half thickness per vertex
  wing(mat, poly, th, { col, metal = 0, bevel = .12, edgeCol, crease = .3 } = {}) {
    const c = poly.reduce((a, q) => [a[0] + q[0] / poly.length, a[1] + q[1] / poly.length], [0, 0]); const T = i => Array.isArray(th) ? th[i] : th; const inn = poly.map(q => { const dx = c[0] - q[0], dz = c[1] - q[1], l = Math.hypot(dx, dz); return [q[0] + dx / l * Math.min(bevel, l * .4), q[1] + dz / l * Math.min(bevel, l * .4)]; });
    const top = [], ed = [], n = poly.length; let area = 0; poly.forEach((q, i) => { const r = poly[(i + 1) % n]; area += q[0] * r[1] - r[0] * q[1]; }); const s = area > 0 ? -1 : 1;
    for (const y of [1, -1]) { const tm = poly.reduce((a, _, i) => a + T(i), 0) / n; for (let i = 0; i < n; i++) { const k = (i + 1) % n; const a = v(c[0], y * tm, c[1]), b = v(inn[i][0], y * T(i), inn[i][1]), d = v(inn[k][0], y * T(k), inn[k][1]); y * s > 0 ? top.push(a, b, d) : top.push(a, d, b); const e = v(poly[i][0], y * T(i) * .25, poly[i][1]), f = v(poly[k][0], y * T(k) * .25, poly[k][1]); y * s > 0 ? quad(ed, b, e, f, d) : quad(ed, b, d, f, e); if (y > 0) { const g = v(poly[i][0], -T(i) * .25, poly[i][1]), h = v(poly[k][0], -T(k) * .25, poly[k][1]); s > 0 ? quad(ed, e, g, h, f) : quad(ed, e, f, h, g); } } }
    this.add(mat, triGeo(top, crease), col, metal); return this.add(mat, triGeo(ed), edgeCol ?? (col ?? [1, 1, 1]).map(q => q * .8), .45);
  }
  // lattice girder between two points
  truss(mat, a, b, w, bays, { col = [.55, .56, .6], metal = .7, r = w * .05 } = {}) {
    const A = v(...a), B = v(...b), d = B.clone().sub(A), L = d.length(); this.pushM(new THREE.Matrix4().compose(A, new THREE.Quaternion().setFromUnitVectors(v(0, 0, 1), d.normalize()), v(1, 1, 1)));
    const k = w / 2, C = [[k, k], [-k, k], [-k, -k], [k, -k]], o = { seg: 6, col, metal, cap: false }; C.forEach(q => this.cyl(mat, [...q, 0], [...q, L], r, r, o));
    for (let i = 0; i <= bays; i++) { const z = L * i / bays; for (let j = 0; j < 4; j++) { const p = C[j], q = C[(j + 1) % 4]; this.cyl(mat, [...p, z], [...q, z], r * .8, r * .8, o); if (i < bays) this.cyl(mat, [...((i + j) % 2 ? p : q), z], [...((i + j) % 2 ? q : p), z + L / bays], r * .6, r * .6, o); } } return this.pop();
  }
  glow(x, y, z, w, h, d, col, k = 1) { return this.box('glow', x, y, z, w, h, d, { c: 0, col: col.map(q => q * k) }); }
  build(M, { shadow = true } = {}) {
    const g = new THREE.Group(); g.userData.tris = 0;
    for (const k in this.parts) { const P = this.parts[k], b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(P.p, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(P.n, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(P.u, 2)); b.setAttribute('color', new THREE.Float32BufferAttribute(P.c, 4)); if (k !== 'glow') b.setAttribute('uv1', b.attributes.uv); b.computeBoundingSphere(); g.userData.tris += P.p.length / 9; const m = new THREE.Mesh(b, M[k]); m.name = k; m.castShadow = shadow && k !== 'glow'; m.receiveShadow = k !== 'glow'; g.add(m); }
    return g;
  }
}
