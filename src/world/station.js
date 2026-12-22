// Kilometre-scale stations and infrastructure, assembled from the modelling kit.
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';
import { RNG } from '../gfx/rng.js';
import { LIVERIES } from '../ships/designs.js';
const PI = Math.PI, TAU = PI * 2, H = 'station', K = 'stationMech', WN = 'stationWin';

function kit(b, L, R) {
  const o = {
    clutter(n, x0, x1, y, z0, z1, s, up = 1) { for (let i = 0; i < n; i++) { const w = s * R.range(.4, 1.6), d = s * R.range(.4, 2.2), h = s * R.range(.2, 1.1), k = R(); const x = R.range(x0, x1), z = R.range(z0, z1); if (k < .7) b.box(R.chance(.2) ? WN : K, x, y + up * h * .4, z, w, h, d, { col: R.pick([L.dark, L.second, L.base]), c: s * .05 }); else b.cyl(K, [x, y - up, z], [x, y + up * h * 1.6, z], w * .35, w * .3, { seg: 14, col: L.second }); } },
    dish(x, y, z, r, rx, ry) { b.push(x, y, z, rx, ry, 0); b.lathe(H, [[0, -.12 * r], [.4 * r, -.05 * r], [.75 * r, .12 * r], [r, .36 * r], [.98 * r, .39 * r], [.72 * r, .17 * r], [.38 * r, .0], [0, -.05 * r]], { seg: 36, col: [.75, .76, .78] }); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; b.cyl(K, [Math.cos(a) * r * .7, Math.sin(a) * r * .7, r * .15], [0, 0, r * .75], r * .02, r * .02, { seg: 5 }); } b.cyl(K, [0, 0, r * .68], [0, 0, r * .82], r * .07, r * .05, { seg: 10 }); b.cyl(K, [0, 0, -r * .5], [0, 0, -r * .1], r * .1, r * .16, { seg: 10 }); b.pop(); },
    solar(x, y, z, w, l, rows, dir = 1) { // panel wing stretching along +x*dir
      b.truss(K, [x, y, z], [x + dir * l, y, z], w * .05, Math.round(l / (w * .12)), { r: w * .004 });
      const g = new THREE.PlaneGeometry(1, 1); for (let i = 0; i < rows; i++) for (const s of [-1, 1]) { const pw = l / rows * .92, px = x + dir * (i + .5) * l / rows; b.push(px, y, z + s * (w * .5 * .5 + w * .04)); for (const f of [1, -1]) { const q = new THREE.PlaneGeometry(pw, w * .46); q.rotateX(-PI / 2 * f); q.translate(0, f * w * .003, 0); const uv = q.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j) * pw / 5, uv.getY(j) * w * .46 / 5); b.add('solar', q); } b.box(K, 0, 0, s * w * .235, pw, w * .012, w * .012, { c: 0, col: [.6, .6, .62] }); b.box(K, 0, 0, -s * w * .235, pw, w * .012, w * .012, { c: 0, col: [.6, .6, .62] }); b.pop(); }
    },
    radiator(x, y, z, w, h, n) { for (let i = 0; i < n; i++) { b.box(H, x, y, z + i * w * .16, w, h, w * .02, { col: [.82, .82, .8], c: 0 }); b.box('glow', x, y - h * .5 - .3, z + i * w * .16, w * .9, .25, w * .02, { c: 0, col: [1.0, .22, .06] }); } },
    beacon(x, y, z, c, s = 3) { b.box('glow', x, y, z, s, s, s, { c: 0, col: c.map(q => q * 8) }); },
    // ring segment with rectangular-ish profile, normal axis z
    ring(r, w, h, seg, mat = H) {
      for (let i = 0; i < seg; i++) { const a = i / seg * TAU, l = 2 * (r + h / 2) * Math.tan(PI / seg); b.push(0, 0, 0, 0, 0, a); const alt = i % 2; b.box(mat, r, 0, 0, h, l * 1.002, w, { col: alt ? L.base : L.base.map(q => q * .85), c: h * .16 });
        b.box(WN, r - h * .5 - .6, 0, 0, 1.6, l * .9, w * .72, { col: L.second, c: .3 }); b.box(WN, r, 0, w * .5 + .8, h * .6, l * .86, 2.4, { col: L.base, c: .4 }); b.box(WN, r, 0, -w * .5 - .8, h * .6, l * .86, 2.4, { col: L.base, c: .4 });
        b.box(K, r + h * .5 + 1, 0, R.range(-.2, .2) * w, 3, l * R.range(.3, .8), w * R.range(.2, .5), { col: R.pick([L.dark, L.second, L.accent]), c: .5 }); for (let q = 0; q < 5; q++) b.box(K, r + h * .5 + 1.5, R.range(-.45, .45) * l, R.range(-.45, .45) * w, R.range(2, 7), R.range(3, 12), R.range(3, 12), { col: R.pick([L.dark, L.second]), c: .4 }); b.box(H, r, l * .5, 0, h * 1.12, l * .06, w * 1.08, { col: L.second, c: 1 }); b.pop(); }
    },
    // docking module: open rectangular slot facing +z, lit from the inside
    dock(w, h, d, s) {
      const t = s; const wall = (x, y, ww, hh) => b.box(H, x, y, -d / 2, ww, hh, d, { col: L.base, c: s * .15 });
      wall(0, h / 2 + t / 2, w + 2 * t, t); wall(0, -h / 2 - t / 2, w + 2 * t, t); wall(w / 2 + t / 2, 0, t, h); wall(-w / 2 - t / 2, 0, t, h); b.box(K, 0, 0, -d - 1, w + 2 * t, h + 2 * t, 4, { col: L.dark });
      for (let i = 0; i < 9; i++) { const z = -d * (i + .5) / 9; for (const q of [-1, 1]) { b.box('glow', q * (w / 2 - .3), h * .36, z, .5, 1.1, d / 14, { c: 0, col: [2.6, 2.3, 1.7] }); b.box('glow', q * w * .32, h / 2 - .2, z, w * .05, .3, d / 16, { c: 0, col: [2.2, 2.4, 2.8] }); b.box(K, q * (w / 2 - 1), 0, z + d / 18, 2, h, 1.6, { col: L.second, c: .3 }); } b.box('glow', 0, -h / 2 + .2, z, 1.2, .3, d / 20, { c: 0, col: [.2, 2.2, 1.0] }); }
      b.box(K, 0, -h / 2 + 1, -d * .8, w * .5, 2, d * .22, { col: L.accent, c: .4 }); for (let i = 0; i < 7; i++) b.box(R.chance(.5) ? H : K, R.range(-.4, .4) * w, -h / 2 + 2.5, -d * R.range(.86, .96), R.range(3, 6), R.range(3, 7), 5, { col: R.pick([L.accent, L.second, L.base]), c: .3 });
      // chevron approach lighting around the mouth
      for (const [x, y, ww, hh] of [[0, h / 2 + .7, w, .8], [0, -h / 2 - .7, w, .8]]) b.box('glow', x, y, .4, ww, hh, .6, { c: 0, col: [.35, 1.8, 3.4] }); for (const q of [-1, 1]) { b.box('glow', q * (w / 2 + .7), 0, .4, .8, h, .6, { c: 0, col: q > 0 ? [.2, 3.2, .9] : [3.6, .35, .2] }); b.box(H, q * (w / 2 + t * .5), h / 2 + t * .5, 2, t * .5, t * .5, 5, { col: L.accent }); b.box(H, q * (w / 2 + t * .5), -h / 2 - t * .5, 2, t * .5, t * .5, 5, { col: L.accent }); }
    },
  }; return o;
}
const T = {};
T.orbis = (b, s, L, R, k, out) => { // spindle, two habitat rings, solar wings, docking head at +z
  b.lathe(H, [[0, -420], [34, -420], [46, -400], [46, -330], [30, -310], [30, -210], [58, -190], [58, -120], [38, -100], [38, 60], [70, 90], [84, 120], [84, 210], [70, 236], [0, 236]], { seg: 40, col: L.base, crease: .4 });
  for (const z of [-375, -160, 150, 180]) b.lathe(WN, [[z > 0 ? 84.6 : z < -300 ? 46.6 : 58.6, z - 9], [z > 0 ? 86 : z < -300 ? 48 : 60, z - 7], [z > 0 ? 86 : z < -300 ? 48 : 60, z + 7], [z > 0 ? 84.6 : z < -300 ? 46.6 : 58.6, z + 9]], { seg: 40, col: L.second });
  for (let i = 0; i < 260; i++) { const a = R() * TAU, z = R.range(-310, 90), r = z < -210 ? 30 : z < -190 ? 46 : z < -100 ? 58 : 38; b.push(0, 0, z, 0, 0, a); const q = R.range(3, 14); b.box(R.chance(.15) ? WN : K, r + 1, 0, 0, R.range(3, 9), q, q * R.range(.5, 2.2), { col: R.pick([L.dark, L.second, L.base]), c: .5 }); b.pop(); }
  b.push(0, 0, 262); k.dock(72, 30, 200, 16); b.pop(); b.lathe(K, [[48, 214], [92, 220], [92, 232], [48, 238]], { seg: 40, col: L.dark });
  for (let i = 0; i < 4; i++) { b.push(0, 0, 170, 0, 0, i * PI / 2 + PI / 4); b.truss(K, [84, 0, 0], [190, 0, 0], 12, 9); b.box(WN, 200, 0, 0, 34, 26, 60, { col: L.base, c: 4 }); b.box(H, 200, 0, 38, 22, 18, 22, { col: L.accent, c: 3 }); b.pop(); }
  for (const dir of [-1, 1]) { k.solar(dir * 46, 0, -365, 150, 420, 6, dir); } b.push(0, 0, 0, 0, 0, PI / 2); for (const dir of [-1, 1]) for (let i = 0; i < 3; i++) k.radiator(dir * (72 + i * 34), 0, -300, 30, 90, 3); b.pop();
  k.dish(0, 74, -140, 26, -1.1, .3); k.dish(-60, -40, -145, 18, 1.0, -.6); for (const [x, l] of [[0, 170], [14, 110], [-12, 80]]) b.cyl(K, [x, 0, -420], [x, 0, -420 - l], 1.6, .5, { seg: 8 }); k.beacon(0, 0, -592, [1, .1, .05], 3);
  const r = new Builder(), kr = kit(r, L, R); for (const z of [-45, 25]) { r.push(0, 0, z); kr.ring(330, 48, 30, 32); for (let i = 0; i < 6; i++) { r.push(0, 0, 0, 0, 0, i / 6 * TAU); r.cyl(H, [40, 0, 0], [318, 0, 0], 8, 8, { seg: 16, col: L.base }); r.truss(K, [44, 0, 12], [316, 0, 12], 6, 26); r.box(WN, 180, 0, 0, 26, 22, 22, { col: L.second, c: 3 }); r.pop(); } r.pop(); } for (let i = 0; i < 16; i++) { r.push(0, 0, -10, 0, 0, i / 16 * TAU); r.cyl(K, [330, 0, -22], [330, 0, 22], 5, 5, { seg: 12, col: L.second }); r.pop(); }
  r.lathe(K, [[40, -70], [52, -66], [52, 46], [40, 50]], { seg: 40, col: L.dark }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; kr.beacon(Math.cos(a) * 349, Math.sin(a) * 349, -10, i % 2 ? [1, .15, .08] : [1, 1, 1], 2.5); } out.spin.push([r, .035]);
  out.dock = { pos: [0, 0, 262], w: 72, h: 30, d: 200 }; out.radius = 400; out.solids = [[0, 0, -360, 52], [0, 0, -260, 48], [0, 0, -155, 62], [0, 0, -60, 46], [0, 0, 20, 46], [0, 0, 100, 74]]; out.torus = { r: 330, t: 34, z0: -72, z1: 52 };
};
T.platform = (b, s, L, R, k, out) => { // industrial outpost: decks, tanks and a gantry
  b.box(H, 0, 0, 0, 210, 26, 150, { col: L.base, c: 5 }); b.box(WN, 0, 0, 0, 214, 9, 154, { col: L.second, c: 2 }); k.clutter(120, -98, 98, 13, -70, 70, 13); k.clutter(90, -98, 98, -13, -70, 70, 12, -1);
  b.box(WN, -52, 46, -28, 46, 74, 46, { col: L.base, c: 5 }); b.box(H, -52, 88, -28, 58, 12, 58, { col: L.accent, c: 4 }); b.box(WN, -52, 100, -28, 40, 14, 40, { col: L.base, c: 3 }); for (const [x, l] of [[-60, 80], [-46, 52]]) b.cyl(K, [x, 106, -28], [x, 106 + l, -28], 1.4, .4, { seg: 6 }); k.beacon(-60, 187, -28, [1, .1, .05], 3); k.dish(-52, 118, -10, 13, -.7, .4);
  for (let i = 0; i < 4; i++) for (const j of [-1, 1]) { b.push(130 + 0, -8 + j * 26, -60 + i * 40, 0, PI / 2, 0); b.lathe(H, [[0, -30], [11, -27], [16, -18], [16, 18], [11, 27], [0, 30]], { seg: 28, col: i % 2 ? L.second : [.74, .74, .72] }); for (const q of [-12, 0, 12]) b.lathe(K, [[16.1, q - 1.2], [17, q - 1], [17, q + 1], [16.1, q + 1.2]], { seg: 28, col: L.dark }); b.pop(); } b.truss(K, [105, 0, -75], [105, 0, 75], 14, 12);
  b.truss(K, [0, -13, 0], [0, -150, 0], 26, 9); b.box(WN, 0, -160, 0, 70, 26, 70, { col: L.base, c: 6 }); k.clutter(24, -30, 30, -173, -30, 30, 10, -1); b.push(0, -70, 0); for (const d of [-1, 1]) k.solar(d * 14, 0, 0, 90, 230, 5, d); b.pop();
  b.push(-20, 38, 92, 0, 0, 0); k.dock(60, 28, 96, 11); b.pop(); b.box(H, -20, 12, 44, 90, 10, 80, { col: L.second, c: 3 }); b.truss(K, [60, 13, 60], [60, 110, 60], 9, 10); b.truss(K, [60, 108, 60], [150, 108, 60], 8, 9); b.box(K, 128, 96, 60, 10, 14, 10, { col: L.accent, c: 1 });
  out.dock = { pos: [-20, 38, 92], w: 60, h: 28, d: 96 }; out.radius = 230; out.solids = [[-70, 0, -30, 62], [0, 0, -30, 58], [70, 0, 0, 62], [-52, 70, -40, 46], [0, -160, 0, 46], [130, -8, 0, 46]];
};
T.shipyard = (b, s, L, R, k, out) => { // open lattice dry dock holding an unfinished cruiser
  const Lx = 150, Hh = 95, z0 = -300, z1 = 240; for (const x of [-Lx, Lx]) for (const y of [-Hh, Hh]) b.truss(K, [x, y, z0], [x, y, z1], 20, 27); const n = 7; for (let i = 0; i < n; i++) { const z = z0 + (z1 - z0) * i / (n - 1); for (const y of [-Hh, Hh]) b.truss(K, [-Lx, y, z], [Lx, y, z], 15, 15); for (const x of [-Lx, Lx]) b.truss(K, [x, -Hh, z], [x, Hh, z], 15, 10); for (const x of [-Lx, Lx]) { b.box(WN, x * 1.12, R.range(-60, 60), z + 30, 34, R.range(24, 46), 44, { col: L.base, c: 4 }); b.box('glow', x * .92, Hh * .9, z, 5, 2, 9, { c: 0, col: [5, 4.4, 3.4] }); b.box('glow', x * .92, -Hh * .9, z, 5, 2, 9, { c: 0, col: [5, 4.4, 3.4] }); } }
  for (let i = 0; i < 10; i++) { const z = R.range(-260, 200), x = R.sign(); b.truss(K, [x * Lx, R.range(-60, 70), z], [x * 52, R.range(-15, 20), z + R.range(-30, 30)], 6, 10); b.box(K, x * 50, 0, z, 9, 9, 9, { col: L.accent, c: 1 }); }
  b.box(H, 0, 150, -60, 120, 60, 190, { col: L.base, c: 9 }); b.box(WN, 0, 150, -60, 124, 26, 194, { col: L.second, c: 3 }); k.clutter(90, -55, 55, 180, -150, 30, 14); b.box(WN, 0, 208, -90, 44, 60, 50, { col: L.base, c: 5 }); b.box(H, 0, 242, -90, 60, 10, 66, { col: L.accent, c: 3 }); k.dish(26, 262, -100, 18, -.9, .5); k.beacon(0, 300, -90, [1, .1, .05], 3); b.cyl(K, [0, 246, -90], [0, 298, -90], 1.5, .6, { seg: 6 }); for (const d of [-1, 1]) k.solar(d * 60, 165, -120, 130, 300, 5, d);
  b.push(0, 150, 60); k.dock(68, 30, 110, 13); b.pop(); out.dock = { pos: [0, 150, 60], w: 68, h: 30, d: 110 }; out.radius = 380; out.hulk = true; out.solids = [[0, 150, -120, 64], [0, 205, -90, 44], [-60, 150, -80, 40], [60, 150, -80, 40]];
};
T.den = (b, s, L, R, k, out) => { // smugglers' warren bolted onto a hollowed asteroid
  out.rock = 140; b.push(0, 10, 196); k.dock(60, 28, 90, 12); b.pop(); b.box(H, 0, 10, 100, 110, 70, 60, { col: L.base, c: 8 }); b.box(WN, 0, 48, 110, 90, 16, 50, { col: L.second, c: 3 }); k.clutter(46, -48, 48, 56, 90, 134, 12);
  for (let i = 0; i < 12; i++) { const a = R() * TAU, e = R.range(-1, 1); b.push(0, 0, 0, e, a, 0); b.truss(K, [0, 0, 150], [0, 0, 245], 12, 7); b.box(R.chance(.6) ? WN : H, 0, 0, 238, R.range(30, 60), R.range(20, 40), R.range(24, 50), { col: R.pick([L.base, L.second]), c: 4 }); b.box(K, R.range(-20, 20), 15, 250, 14, 18, 20, { col: L.accent, c: 1 }); b.pop(); } for (const d of [-1, 1]) { b.push(d * 160, 40, 60, 0, 0, d * .4); k.solar(0, 0, 0, 70, 160, 4, d); b.pop(); } k.dish(40, 92, 100, 16, -1, .4); k.beacon(0, 120, 110, [1, .15, .05], 3);
  out.dock = { pos: [0, 10, 196], w: 60, h: 28, d: 90 }; out.radius = 270; out.solids = [[0, 0, 0, 150], [-50, 10, 85, 45], [50, 10, 85, 45]];
};
export const STATION_TYPES = Object.keys(T);
export function makeStation(M, type, livery, seed, rockMesh) {
  const b = new Builder(), R = RNG(seed + type), L = LIVERIES[livery], out = { spin: [], lights: [] }; T[type](b, null, L, R, kit(b, L, R), out);
  const g = b.build(M), spin = out.spin.map(([q, s]) => { const m = q.build(M); g.add(m); return [m, s]; });
  if (out.rock && rockMesh) { const m = rockMesh(out.rock); g.add(m); }
  const d = out.dock; const li = new THREE.PointLight(0xffe2b8, 9000, 260, 1.7); li.position.set(d.pos[0], d.pos[1], d.pos[2] - d.d * .45); g.userData.dockLight = li;
  return { group: g, info: out, update(dt) { for (const [m, s] of spin) m.rotation.z += s * dt; } };
}
// jump gate: segmented accelerator ring with an energised aperture
export function makeGate(M, livery = 'corp') {
  const b = new Builder(), L = LIVERIES[livery], R = RNG('gate'), r = 130;
  for (let i = 0; i < 12; i++) { b.push(0, 0, 0, 0, 0, i / 12 * TAU); b.box(H, r, 0, 0, 26, 52, 46, { col: i % 3 ? L.base : L.second, c: 5 }); b.box(K, r, 34, 0, 20, 18, 34, { col: L.dark, c: 2 }); b.box('glow', r - 13.4, 0, 0, .8, 40, 5, { c: 0, col: [.7, 2.6, 6] }); b.box('glow', r, 0, 23.4, 3, 34, .8, { c: 0, col: [.5, 1.6, 3.6] }); b.box('glow', r, 0, -23.4, 3, 34, .8, { c: 0, col: [.5, 1.6, 3.6] }); for (let q = 0; q < 7; q++) b.box(K, r + 13, R.range(-22, 22), R.range(-18, 18), R.range(3, 9), R.range(4, 14), R.range(4, 12), { col: R.pick([L.dark, L.second]), c: .6 }); if (i % 3 === 0) { b.wing(H, [[r + 10, -30], [r + 74, -8], [r + 82, 0], [r + 74, 8], [r + 10, 30]], [8, 3, 2, 3, 8], { col: L.base, bevel: 3 }); b.box('glow', r + 80, 0, 0, 3, 3, 3, { c: 0, col: [6, 1, .5] }); b.cyl(K, [r + 20, 0, -30], [r + 20, 0, 60], 5, 3, { seg: 14, col: L.dark }); b.box('glow', r + 20, 0, 62, 5, 5, 3, { c: 0, col: [1, 3.4, 8] }); } b.pop(); }
  const g = b.build(M);
  const m = new THREE.ShaderMaterial({ uniforms: { uT: M.time, uOn: { value: .35 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: `varying vec2 q; void main(){ q=position.xy/118.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`, fragmentShader: `varying vec2 q; uniform float uT,uOn; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); } float fb(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.1+3.; a*=.5; } return s; }
    void main(){ float r=length(q); if(r>1.0) discard; float a=atan(q.y,q.x)+uT*.25+3.0/(r+.35); vec2 p=vec2(cos(a),sin(a))*r*3.0; float f=fb(p+uT*.35),g=fb(p*2.0-uT*.5+f*2.0); float e=smoothstep(.62,1.0,r); float v=pow(g,2.2)*(1.4*uOn+.25)+e*e*1.5+pow(max(0.,1.-r*2.4),3.)*uOn*5.; vec3 c=mix(vec3(.05,.22,.75),vec3(.55,.95,1.5),v)*v; gl_FragColor=vec4(c*(1.0+uOn*2.2),1.0); }` });
  const film = new THREE.Mesh(new THREE.CircleGeometry(118, 96), m); film.name = 'film'; g.add(film); return { group: g, film: m, radius: 215 };
}
// trade-lane ring (Freelancer-style), instanced by the caller
export function makeLaneRing(M) {
  const b = new Builder(), L = LIVERIES.trade, n = 8, r = 34; for (let i = 0; i < n; i++) { b.push(0, 0, 0, 0, 0, (i + .5) / n * TAU); b.box('hull', r, 0, 0, 5, 27, 8, { col: i % 2 ? L.base : L.second, c: 1 }); b.box('glow', r - 2.7, 0, 0, .3, 20, 1.6, { c: 0, col: [.5, 2.6, 4.4] }); b.box('mech', r + 2.8, 0, 0, 2.6, 12, 5, { col: L.dark, c: .4 }); b.pop(); } for (const a of [0, PI]) { b.push(0, 0, 0, 0, 0, a + PI / 2); b.box('hull', r + 11, 0, 0, 16, 7, 7, { col: L.base, c: 1.2 }); b.box('mech', r + 22, 0, 0, 7, 13, 11, { col: L.dark, c: 1 }); b.box('glow', r + 26, 0, 0, 1, 2, 2, { c: 0, col: [6, 3, .8] }); b.cyl('mech', [r + 24, 0, 0], [r + 40, 0, 0], .5, .15, { seg: 6 }); b.pop(); } return b.build(M);
}
