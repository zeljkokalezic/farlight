// Procedural spacecraft. Forward is -Z, units are metres.
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';
import { RNG } from '../gfx/rng.js';

const PI = Math.PI;
// eight-sided hard-surface cross section
const S = (z, w, hu, hd, { tw = .55, bw = .6, sh = .25, y = 0, x = 0 } = {}) => ({ z, p: [[w * tw, hu], [w, hu * sh], [w, -hd * sh], [w * bw, -hd], [-w * bw, -hd], [-w, -hd * sh], [-w, hu * sh], [-w * tw, hu]].map(q => [q[0] + x, q[1] + y]) });
const hex = c => { const k = new THREE.Color(c); return [k.r, k.g, k.b]; };

export const LIVERIES = {
  freelance: { base: hex(0xb9bcc0), dark: hex(0x33373d), accent: hex(0xc8511b), second: hex(0x5d646c) },
  navy: { base: hex(0x7d8b99), dark: hex(0x272d35), accent: hex(0x2c4f7c), second: hex(0x4a5663) },
  pirate: { base: hex(0x5a4a3f), dark: hex(0x1f1c1a), accent: hex(0x7a2a1f), second: hex(0x2f2a27) },
  trade: { base: hex(0xb8a27a), dark: hex(0x3b382f), accent: hex(0x3f625b), second: hex(0x6f6550) },
  corp: { base: hex(0xd8dade), dark: hex(0x2b2f36), accent: hex(0x14202e), second: hex(0x8b939c) },
  zealot: { base: hex(0x2a2d33), dark: hex(0x121316), accent: hex(0xb08a2e), second: hex(0x41454d) },
};

function kit(b, L, R, out) {
  return {
    engine(x, y, z, r, len = r * 2.2, col) {
      b.push(x, y, z);
      b.lathe('mech', [[r * .55, -len], [r * .95, -len * .8], [r * 1.06, -len * .45], [r * 1.06, -len * .2], [r * .98, -len * .15], [r * .98, 0], [r * .9, 0], [r * .72, -len * .3], [r * .3, -len * .42], [0, -len * .42]], { seg: 28, col: L.dark, crease: .5, metal: .6 });
      for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2; b.push(Math.cos(a) * r * 1.0, Math.sin(a) * r * 1.0, -len * .06, 0, 0, a); b.box('mech', 0, 0, 0, r * .07, r * .3, len * .26, { col: [.3, .28, .27], metal: .8 }); b.pop(); }
      b.lathe('mech', [[r * 1.02, -len * .62], [r * 1.14, -len * .6], [r * 1.14, -len * .5], [r * 1.02, -len * .48]], { seg: 28, col: L.second, metal: .5 });
      b.lathe('glow', [[r * .69, -len * .29], [r * .5, -len * .35]], { seg: 24, col: out.engineCol.map(q => q * .35) }); b.lathe('glow', [[r * .5, -len * .35], [r * .3, -len * .40]], { seg: 24, col: out.engineCol.map(q => q * .9) }); b.lathe('glow', [[r * .3, -len * .40], [0, -len * .40]], { seg: 24, col: out.engineCol.map(q => q * 2.4) });
      b.pop(); const e = new THREE.Vector3(x, y, z - len * .1).applyMatrix4(b.m); out.engines.push({ x: e.x, y: e.y, z: e.z, r: r * .82 });
    },
    gun(x, y, z, len, r) {
      b.box('mech', x, y, z + len * .42, r * 4.2, r * 4, len * .42, { col: L.dark, c: r }); b.cyl('mech', [x, y, z + len * .25], [x, y, z - len * .5], r, r * .85, { seg: 12, col: [.25, .26, .28], metal: .9 });
      b.cyl('mech', [x, y, z - len * .5], [x, y, z - len * .36], r * 1.5, r * 1.5, { seg: 12, col: [.16, .16, .17], metal: .9 }); b.cyl('mech', [x, y - r * 1.4, z + len * .3], [x, y - r * 1.4, z - len * .1], r * .5, r * .5, { seg: 8, col: [.4, .3, .2], metal: .8 });
      out.guns.push(new THREE.Vector3(x, y, z - len * .52).applyMatrix4(b.m).toArray());
    },
    // canopy: glass loft with frame ribs
    canopy(secs, ribs) {
      b.loft('glass', secs, { crease: .8 });
      const fr = L.dark; for (const i of ribs) { const s = secs[i], n = s.p.length; for (let j = 0; j < n; j++) { const a = s.p[j], q = s.p[(j + 1) % n]; b.cyl('mech', [...a, s.z], [...q, s.z], .045, .045, { seg: 6, col: fr }); } }
      for (const j of [0, 1, 6, 7]) for (let i = 0; i < secs.length - 1; i++) b.cyl('mech', [...secs[i].p[j], secs[i].z], [...secs[i + 1].p[j], secs[i + 1].z], .04, .04, { seg: 6, col: fr });
    },
    greeble(x0, x1, y, z0, z1, n, s, up = 1) {
      for (let i = 0; i < n; i++) { const x = R.range(x0, x1), z = R.range(z0, z1), w = s * R.range(.3, 1.2), d = s * R.range(.4, 1.8), h = s * R.range(.12, .5); const k = R(); if (k < .62) b.box('mech', x, y + up * h * .3, z, w, h, d, { col: R.pick([L.dark, L.second, L.second]), c: s * .05 }); else if (k < .82) b.cyl('mech', [x, y + up * h * .2, z - d * .5], [x, y + up * h * .2, z + d * .5], h * .4, h * .4, { seg: 10, col: L.dark, metal: .6 }); else b.cyl('mech', [x, y - up * h, z], [x, y + up * h * .7, z], w * .3, w * .22, { seg: 12, col: L.second, metal: .4 }); }
    },
    plates(secs, rows, facets, h, o = {}) { for (const [u0, u1] of rows) for (const f of facets) { if (R.chance(o.skip ?? .15)) continue; const a = R.range(.03, .12), c = R.range(.03, .12); b.plate('hull', secs, u0 + .03, u1 - .03, f + a, f + 1 - c, h * R.range(.6, 1.3), { col: R.chance(o.acc ?? .12) ? L.accent : R.chance(.25) ? L.second : L.base }); } },
    intake(x, y, z, w, h, d) { b.box('hull', x, y, z, w, h, d, { col: L.base, c: w * .12 }); b.box('mech', x, y, z - d * .5, w * .8, h * .76, d * .06, { col: [.03, .03, .035], c: 0 }); for (let i = -2; i <= 2; i++) b.box('mech', x, y + i * h * .14, z - d * .53, w * .8, h * .025, d * .06, { col: L.second, c: 0, metal: .7 }); },
    nav(x, y, z, col, blink = 0) { out.lights.push({ x, y, z, col, blink }); b.box('glow', x, y, z, .12, .12, .22, { c: 0, col: col.map(q => q * 6) }); },
    missile(x, y, z, s = 1) { b.cyl('hull', [x, y, z + 1.1 * s], [x, y, z - .9 * s], .13 * s, .13 * s, { seg: 14, col: [.8, .8, .78] }); b.cyl('hull', [x, y, z - .9 * s], [x, y, z - 1.35 * s], .13 * s, .02, { seg: 14, col: [.55, .1, .06] }); for (let i = 0; i < 4; i++) { b.push(x, y, z + .95 * s, 0, 0, i * PI / 2 + PI / 4); b.box('hull', .2 * s, 0, 0, .3 * s, .02, .35 * s, { col: L.dark, c: 0 }); b.pop(); } },
  };
}

const D = {};
// --- light multirole fighter -------------------------------------------------------------
D.kestrel = (b, L, R, out) => {
  const k = kit(b, L, R, out);
  const f = [S(-10.2, .16, .10, .12, { y: -.32 }), S(-8.8, .62, .30, .32, { y: -.25 }), S(-6.2, 1.12, .62, .52, { y: -.1 }), S(-3, 1.5, .9, .72), S(.4, 1.8, 1.18, .85), S(3.6, 1.95, 1.2, .95), S(6.4, 1.55, .95, .85)];
  b.loft('hull', f, { col: { 0: L.base, 1: L.accent, 2: L.second }, paint: (i, j) => i === 0 ? 2 : (j === 7 && i < 3) ? 1 : (j === 3 ? 2 : 0) });
  k.plates(f, [[1.1, 1.9], [2, 2.8], [3, 3.9], [4, 4.9], [5, 5.9]], [0, 1, 2, 4, 5, 6], .06); k.plates(f, [[4.1, 4.9], [5.1, 5.8]], [7], .09, { skip: 0 });
  k.canopy([S(-5.6, .5, .12, .3, { y: .5 }), S(-4.4, .72, .62, .3, { y: .55, tw: .5 }), S(-2.6, .84, .92, .3, { y: .65, tw: .5 }), S(-.8, .82, .8, .3, { y: .8, tw: .55 }), S(.5, .66, .42, .3, { y: .95 })], [0, 1, 2, 3, 4]);
  b.loft('hull', [S(.2, .78, .55, .4, { y: 1.05 }), S(1.6, .7, .62, .4, { y: 1.1 }), S(4.6, .5, .42, .4, { y: 1.1 }), S(6.3, .3, .2, .3, { y: .9 })], { col: L.second }); k.greeble(-.35, .35, 1.62, 1.2, 4.6, 12, .42);
  k.gun(0, -.95, -5.2, 3.4, .09);
  b.sym(() => {
    // strake + main wing with cranked tip
    b.wing('hull', [[1.0, -5.4], [2.3, -1.4], [2.3, 3.8], [1.4, 3.8]], .11, { col: L.base });
    b.push(1.7, -.12, 0, 0, 0, -.12);
    b.wing('hull', [[0, -1.8], [3.4, 1.6], [3.4, 5.2], [0, 5.4]], [.26, .15, .13, .24], { col: L.base }); b.wing('hull', [[.6, 2.6], [3.0, 3.6], [3.0, 5.0], [.6, 5.05]], .27, { col: L.second, bevel: .2 });
    b.wing('hull', [[1.4, -.5], [2.2, .32], [2.2, 5.1], [1.4, 5.1]], .285, { col: L.accent, bevel: .06 });
    b.push(3.4, 0, 0, 0, 0, .42); b.wing('hull', [[0, 1.6], [2.9, 4.6], [2.9, 6.2], [0, 5.2]], [.15, .06, .05, .13], { col: L.base }); b.wing('hull', [[2.1, 3.9], [2.75, 4.55], [2.75, 6.05], [2.1, 5.8]], .115, { col: L.accent, bevel: .05 }); b.pop();
    k.gun(3.35, -.06, .9, 4.2, .1); k.gun(1.85, -.42, .2, 3.2, .085); k.missile(2.6, -.5, 2.6);
    b.pop();
    // intakes beside the cockpit and twin engine nacelles
    k.intake(1.72, -.05, -1.1, .85, 1.25, 2.6); b.box('hull', 1.72, .12, 2.3, 1.15, 1.35, 4.4, { col: L.base, c: .3 }); b.plate('hull', [S(0, 2.3, .8, .8), S(4, 2.3, .8, .8)], .1, .9, 0, .9, .06, { col: L.second });
    k.engine(1.35, .1, 7.7, .92, 2.3); k.greeble(1.2, 2.2, .82, .6, 4.2, 9, .38);
    b.push(1.9, .7, 3.4, 0, 0, -.42 + PI / 2); b.wing('hull', [[0, 0], [2.5, 2.3], [2.5, 3.5], [0, 3.0]], [.13, .05, .05, .11], { col: L.base }); b.wing('hull', [[1.7, 1.6], [2.4, 2.25], [2.4, 3.4], [1.7, 3.25]], .125, { col: L.accent, bevel: .05 }); b.pop();
    for (let i = 0; i < 5; i++) b.cyl('mech', [.95 + i * .07, -.72 - i * .02, -2 + i * .3], [1.0 + i * .08, -.86, 4.6], .035, .035, { seg: 6, col: L.dark });
  });
  k.greeble(-1, 1, -.93, -1, 5, 16, .5, -1); k.nav(7.55, -.02 + .55, 5.2, [.1, 1, .25]); k.nav(-7.55, .53, 5.2, [1, .08, .05]); k.nav(0, 1.55, 5.6, [1, 1, 1], 1);
  out.cockpit = [0, 1.15, -2.7];
};
// --- heavy fighter: twin boom, forward-swept ------------------------------------------------
D.halberd = (b, L, R, out) => {
  const k = kit(b, L, R, out);
  const f = [S(-9.5, .7, .25, .3, { y: -.2 }), S(-7.6, 1.35, .6, .6), S(-4.4, 1.85, 1.05, .9), S(-.5, 2.2, 1.5, 1.15), S(4, 2.3, 1.45, 1.25), S(8.2, 1.6, 1.1, 1.0)];
  b.loft('hull', f, { col: { 0: L.base, 1: L.accent, 2: L.second }, paint: (i, j) => i === 1 && j !== 3 ? 1 : (j === 3 || i === 0) ? 2 : 0 });
  k.plates(f, [[1.1, 1.9], [2.05, 2.5], [2.55, 2.95], [3, 3.5], [3.5, 3.95], [4.05, 4.9]], [0, 1, 2, 4, 5, 6], .09); k.plates(f, [[3.3, 3.95], [4.05, 4.5], [4.5, 4.95]], [7], .13, { skip: 0 });
  k.canopy([S(-6.4, .6, .15, .3, { y: .6 }), S(-5, .85, .7, .3, { y: .75, tw: .5 }), S(-3, .95, .95, .3, { y: .95 }), S(-1.2, .9, .72, .3, { y: 1.15 })], [0, 1, 2, 3]);
  b.box('hull', 0, 1.7, 2.6, 1.7, .8, 6.4, { col: L.second, c: .25 }); k.greeble(-.7, .7, 2.1, 0, 5.4, 18, .5);
  b.push(0, 2.4, 1.2); b.lathe('mech', [[.6, -.1], [.62, .1]], {}); b.box('hull', 0, .15, 0, 1.0, .5, 1.5, { col: L.dark, c: .15 }); b.pop(); k.gun(.24, 2.62, -.6, 3, .08); k.gun(-.24, 2.62, -.6, 3, .08);
  b.sym(() => {
    const n = [S(-6.6, .35, .45, .45, { x: 4.1, y: -.3 }), S(-5, .8, .8, .85, { x: 4.1, y: -.3 }), S(-1, 1.05, 1.1, 1.05, { x: 4.1, y: -.25 }), S(4.5, 1.1, 1.15, 1.05, { x: 4.1, y: -.2 }), S(7.6, .95, .95, .95, { x: 4.1, y: -.2 })];
    b.loft('hull', n, { col: { 0: L.base, 1: L.accent, 2: L.dark }, paint: (i, j) => i === 0 ? 2 : (i === 2 && j === 7) ? 1 : 0 }); k.plates(n, [[1.05, 1.95], [2.05, 2.5], [2.5, 2.95], [3.05, 3.9]], [0, 1, 2, 6, 7], .08);
    b.wing('hull', [[1.8, -2.6], [3.4, -3.2], [3.4, 5.6], [1.8, 6.2]], [.5, .4, .35, .45], { col: L.second }); k.greeble(2.1, 3.0, .45, -1.5, 5, 14, .42);
    b.push(5, -.2, 0, 0, 0, -.16); b.wing('hull', [[0, -1], [4.3, -4.2], [4.3, -1.8], [0, 5.2]], [.3, .12, .12, .26], { col: L.base }); b.wing('hull', [[2.6, -2.8], [3.6, -3.55], [3.6, -1.2], [2.6, .4]], .23, { col: L.accent, bevel: .06 }); k.gun(4.25, 0, -4.2, 4.4, .13); k.missile(1.6, -.5, .8, 1.2); k.missile(2.7, -.5, -.6, 1.2); b.pop();
    k.gun(4.1, -.4, -7.4, 3, .14); k.engine(4.1, -.2, 9.2, 1.02, 2.6); k.engine(.85, .1, 9.4, .72, 1.9);
    b.push(4.6, .9, 4.4, 0, 0, PI / 2 - .2); b.wing('hull', [[0, -.6], [2.8, 2.2], [2.8, 3.8], [0, 3]], [.18, .07, .06, .14], { col: L.accent }); b.pop();
  });
  k.greeble(-1.3, 1.3, -1.25, -2, 6, 22, .6, -1); k.nav(9.3, -.9, -2.6, [.1, 1, .25]); k.nav(-9.3, -.9, -2.6, [1, .08, .05]); k.nav(0, 2.3, 5.6, [1, 1, 1], 1);
  out.cockpit = [0, 1.5, -3.4];
};
// --- pirate raider: asymmetric, exposed structure ------------------------------------------
D.jackal = (b, L, R, out) => {
  const k = kit(b, L, R, out);
  const f = [S(-8.6, .3, .2, .5, { y: -.4 }), S(-6.4, .9, .5, .7, { y: -.2 }), S(-2.6, 1.3, .95, .8), S(1.6, 1.5, 1.0, .9), S(5.6, 1.2, .8, .8)];
  b.loft('hull', f, { col: { 0: L.base, 1: L.accent, 2: L.second }, paint: (i, j) => (i + j * 3) % 7 === 0 ? 1 : (i * 2 + j) % 3 === 0 ? 2 : 0 }); k.plates(f, [[1.05, 1.5], [1.5, 1.95], [2.05, 2.5], [2.5, 2.95], [3.05, 3.9]], [0, 1, 2, 4, 5, 6, 7], .12, { acc: .2, skip: .3 });
  k.canopy([S(-5.2, .45, .1, .3, { y: .4 }), S(-4, .62, .55, .3, { y: .5 }), S(-2.2, .7, .62, .3, { y: .75 }), S(-1.2, .55, .3, .3, { y: .9 })], [0, 1, 2, 3]);
  b.sym(() => {
    b.push(1.2, .1, 0, 0, 0, .3); b.wing('hull', [[0, -.6], [5.6, -5.4], [6.2, -5.2], [5.2, 1.2], [0, 4.6]], [.24, .08, .06, .14, .22], { col: L.base }); b.wing('hull', [[1.2, 0], [4.6, -3.4], [4.2, .2], [1.2, 2.8]], .25, { col: L.second, bevel: .25 }); k.gun(5.2, -.1, -4.4, 4.6, .1); k.missile(3, -.45, -.6); b.pop();
    b.push(1.2, -.3, 0, 0, 0, -.55); b.wing('hull', [[0, 1], [3.6, -1.6], [4, -1.3], [3.2, 2.6], [0, 4.6]], [.2, .07, .06, .1, .16], { col: L.accent }); k.gun(3.5, 0, -1.2, 3.2, .08); b.pop();
    k.engine(1.05, 0, 7.2, .86, 2.2); for (let i = 0; i < 4; i++) b.cyl('mech', [1.25 + i * .1, .5 - i * .16, -1.5], [1.5, .6 - i * .3, 5.2], .06, .06, { seg: 8, col: [.25, .16, .1], metal: .8 });
  });
  b.cyl('mech', [1.1, 1.2, 0], [1.1, 1.2, 4.6], .42, .42, { col: L.second }); b.truss('mech', [-.8, 1.0, 1], [-.8, 1.35, 5.4], .5, 5); k.greeble(-1, 1, .95, 0, 5, 20, .5); k.greeble(-.9, .9, -.85, -3, 5, 16, .5, -1);
  k.engine(0, 1.1, 6.6, .5, 1.5); k.nav(0, 1.7, 4.8, [1, .15, .05], 1); out.cockpit = [0, 1.0, -2.6];
};
// --- trader / medium freighter ---------------------------------------------------------------
D.mule = (b, L, R, out) => {
  const k = kit(b, L, R, out);
  const f = [S(-19, 2.6, 1.0, 1.4, { y: .1, tw: .7, bw: .75 }), S(-16.5, 3.6, 2.2, 2.2, { tw: .7, bw: .8 }), S(-11.5, 4.0, 2.9, 2.6, { tw: .72, bw: .8, sh: .5 }), S(-9.8, 3.2, 2.2, 2.0, { tw: .72, bw: .8, sh: .5 })];
  b.loft('hull', f, { col: { 0: L.base, 1: L.accent, 2: L.second }, paint: (i, j) => i === 0 ? 2 : i === 1 && (j === 0 || j === 6) ? 1 : 0 }); k.plates(f, [[.1, .9], [1.05, 1.5], [1.5, 1.95]], [0, 1, 2, 4, 5, 6, 7], .12);
  k.canopy([S(-18.6, 1.9, .3, .3, { y: 1.1, tw: .8 }), S(-17.2, 2.3, 1.1, .3, { y: 1.6, tw: .75 }), S(-14.8, 2.4, 1.3, .3, { y: 2.1, tw: .75 }), S(-13.4, 2.1, .7, .3, { y: 2.4, tw: .8 })], [0, 1, 2, 3]);
  b.box('mech', 0, 0, 1, 2.6, 2.6, 22, { col: L.dark, c: .3 }); b.sym(() => { b.truss('mech', [1.7, 1.7, -10], [1.7, 1.7, 11], .8, 14, { col: L.second }); b.truss('mech', [1.7, -1.7, -10], [1.7, -1.7, 11], .8, 14, { col: L.second }); });
  const cc = [L.accent, L.base, L.second, hex(0x8b5a2b), hex(0x4d6a7d), hex(0x7a2e22)];
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) for (const t of [-1, 1]) {
    const z = -6.6 + i * 5, x = s * 3.7, y = t * 1.75, c = R.pick(cc); b.box('hull', x, y, z, 3.4, 3.1, 4.5, { col: c, c: .14 });
    for (let q = -4; q <= 4; q++) b.box('hull', x + s * 1.72, y, z + q * .46, .12, 2.6, .2, { col: c.map(a => a * .8), c: .03 }); for (let q = -4; q <= 4; q++) b.box('hull', x, y + t * 1.57, z + q * .46, 2.9, .1, .2, { col: c.map(a => a * .8), c: .03 });
    b.box('mech', x, y, z + 2.38, 3.5, 3.3, .24, { col: L.dark, c: .05 });
  }
  const e = [S(11, 3.2, 2.4, 2.4, { tw: .7, bw: .7, sh: .5 }), S(12.4, 4.4, 3.3, 3.2, { tw: .7, bw: .7, sh: .5 }), S(17.5, 4.2, 3.1, 3.0, { tw: .7, bw: .7, sh: .5 }), S(18.6, 3.4, 2.5, 2.5, { tw: .7, bw: .7, sh: .5 })];
  b.loft('hull', e, { col: { 0: L.base, 1: L.accent }, paint: (i, j) => i === 0 ? 1 : 0 }); k.plates(e, [[1.05, 1.5], [1.5, 1.95]], [0, 1, 2, 3, 4, 5, 6, 7], .14); k.greeble(-2, 2, 3.2, 12.8, 17, 24, .9); k.greeble(-2, 2, -3.1, 12.8, 17, 20, .9, -1);
  b.sym(() => { k.engine(1.9, 1.15, 20.4, 1.25, 2.9); k.engine(1.9, -1.4, 20.4, 1.25, 2.9); b.wing('hull', [[4, 12.8], [7.8, 15], [7.8, 17.6], [4, 17.2]], [.35, .15, .15, .3], { col: L.base }); b.wing('hull', [[6.2, 14.2], [7.4, 14.9], [7.4, 17.4], [6.2, 17.3]], .28, { col: L.accent, bevel: .08 }); k.gun(3.4, -1.9, -14.5, 3.2, .13); });
  b.cyl('mech', [1.2, 3, 13], [1.2, 6, 13.4], .07, .03, { seg: 6 }); b.push(-1.2, 4, 14.4, -.7, .5, 0); b.lathe('hull', [[0, -.2], [.6, -.08], [1.1, .25], [1.05, .28], [.55, -.02], [0, -.12]], { col: [.8, .8, .8], seg: 24 }); b.pop(); b.cyl('mech', [-1.2, 3, 14.4], [-1.2, 4, 14.4], .1, .1, { seg: 8 });
  k.nav(7.8, 0, 16.5, [.1, 1, .25]); k.nav(-7.8, 0, 16.5, [1, .08, .05]); k.nav(0, 3.6, 16, [1, 1, 1], 1); k.nav(0, -3.4, 16, [1, 1, 1], 1);
  out.cockpit = [0, 2.6, -15.8];
};
// --- bulk hauler for the trade lanes -----------------------------------------------------------
D.atlas = (b, L, R, out) => {
  const k = kit(b, L, R, out); const o = { tw: .75, bw: .75, sh: .55 };
  const f = [S(-62, 5, 3, 4, o), S(-58, 7.5, 6, 6, o), S(-48, 8, 7.5, 6.5, o), S(-45, 6.5, 6, 5.5, o)]; b.loft('hull', f, { col: { 0: L.base, 1: L.accent }, paint: (i, j) => i === 0 ? 1 : 0 }); k.plates(f, [[.1, .9], [1.05, 1.35], [1.35, 1.65], [1.65, 1.95]], [0, 1, 2, 3, 4, 5, 6, 7], .25); b.box('hull', 0, 8.6, -52, 9, 3.6, 6, { col: L.base, c: .6 }); b.box('glow', 0, 9.2, -55.05, 7.6, .7, .1, { c: 0, col: [2.6, 2.1, 1.4] });
  b.sym(() => { b.truss('mech', [3, 3, -45], [3, 3, 42], 2.2, 26); b.truss('mech', [3, -3, -45], [3, -3, 42], 2.2, 26); }); b.cyl('mech', [0, 0, -45], [0, 0, 42], 1.8, 1.8, { col: L.dark });
  const cc = [L.accent, L.base, L.second, hex(0x8b5a2b), hex(0x35586e), hex(0x7a2e22), hex(0x9a8a3a)];
  for (let i = 0; i < 6; i++) { const z = -36 + i * 14; if (i % 3 === 1) b.sym(() => { b.push(9.4, 0, z); b.lathe('hull', [[0, -6], [3, -5.6], [4.4, -4], [4.4, 4], [3, 5.6], [0, 6]], { seg: 28, col: [.72, .72, .7] }); for (const q of [-3, 0, 3]) b.lathe('mech', [[4.42, q - .25], [4.62, q - .2], [4.62, q + .2], [4.42, q + .25]], { seg: 28, col: L.dark }); b.pop(); }); else for (const s of [-1, 1]) for (const t of [-1, 1]) { const c = R.pick(cc); b.box('hull', s * 8, t * 4.1, z, 7.4, 7.4, 12.4, { col: c, c: .3 }); for (let q = -6; q <= 6; q++) { b.box('hull', s * 11.8, t * 4.1, z + q * .92, .3, 6.4, .4, { col: c.map(a => a * .8), c: .06 }); b.box('hull', s * 8, t * 7.9, z + q * .92, 6.4, .3, .4, { col: c.map(a => a * .8), c: .06 }); } } }
  const e = [S(42, 7, 6, 6, o), S(45, 10, 8, 8, o), S(58, 9.5, 7.5, 7.5, o), S(61, 8, 6, 6, o)]; b.loft('hull', e, { col: L.base }); k.plates(e, [[1.05, 1.35], [1.35, 1.65], [1.65, 1.95]], [0, 1, 2, 3, 4, 5, 6, 7], .3); k.greeble(-5, 5, 7.8, 46, 57, 34, 1.8);
  b.sym(() => { k.engine(4.6, 3, 65, 2.9, 6); k.engine(4.6, -3.4, 65, 2.9, 6); }); k.nav(12, 0, -20, [.1, 1, .25]); k.nav(-12, 0, -20, [1, .08, .05]); k.nav(0, 11, -52, [1, 1, 1], 1); k.nav(0, 9, 56, [1, 1, 1], 1); out.guns.push([0, 9, -20]); out.cockpit = [0, 9.5, -54];
};
// --- interceptor / police --------------------------------------------------------------------------
D.warden = (b, L, R, out) => {
  const k = kit(b, L, R, out);
  const f = [S(-11.5, .1, .08, .1, { y: -.1 }), S(-8, .75, .4, .4), S(-3.5, 1.25, .85, .7), S(1, 1.5, 1.05, .85), S(6.5, 1.3, .9, .8)];
  b.loft('hull', f, { col: { 0: L.base, 1: L.accent, 2: L.second }, paint: (i, j) => i === 1 && (j === 1 || j === 5 || j === 7) ? 1 : j === 3 ? 2 : 0 }); k.plates(f, [[1.05, 1.5], [1.5, 1.95], [2.05, 2.95], [3.05, 3.9]], [0, 1, 2, 4, 5, 6], .05); k.plates(f, [[3.1, 3.5], [3.5, 3.9]], [7], .1, { skip: 0 });
  k.canopy([S(-6.4, .42, .1, .3, { y: .35 }), S(-5, .6, .52, .3, { y: .45 }), S(-3, .72, .75, .3, { y: .7 }), S(-1.2, .66, .5, .3, { y: .95 })], [0, 1, 2, 3]); k.greeble(-.6, .6, 1.02, 0, 5.4, 14, .4);
  b.sym(() => {
    b.wing('hull', [[1.1, -4.5], [6.6, 4.4], [6.6, 6.6], [4.4, 6.0], [1.1, 6.6]], [.22, .06, .06, .12, .24], { col: L.base }); b.wing('hull', [[1.5, -.6], [4.4, 3.9], [4.4, 5.8], [1.5, 6]], .235, { col: L.second, bevel: .2 }); b.wing('hull', [[4.7, 2.0], [5.4, 3.1], [5.4, 6.1], [4.7, 5.9]], .15, { col: L.accent, bevel: .05 });
    b.push(6.6, 0, 4.2, 0, 0, PI / 2 - .12); b.wing('hull', [[-.9, .4], [2.2, 1.8], [2.2, 2.9], [-.9, 2.6]], [.06, .05, .05, .06], { col: L.accent }); b.pop();
    k.intake(1.65, -.1, -1.6, .8, 1.0, 2); b.box('hull', 1.65, 0, 2.6, 1.05, 1.15, 6.6, { col: L.base, c: .28 }); k.engine(1.55, 0, 7.9, .84, 2.4); k.gun(2.9, -.25, -.6, 4.2, .09); k.gun(4.0, -.25, 1.2, 3.4, .08);
    b.box('glow', .55, 1.18, 1.6, .5, .14, .3, { c: 0, col: [.2, .5, 7] });
  });
  k.nav(6.6, .1, 6.2, [.1, 1, .25]); k.nav(-6.6, .1, 6.2, [1, .08, .05]); k.nav(0, 1.3, 4, [.2, .4, 1], 1); out.cockpit = [0, 1.05, -3.2];
};
// --- capital cruiser, about 420 m ----------------------------------------------------------------------
D.leviathan = (b, L, R, out) => {
  const k = kit(b, L, R, out), o = { tw: .5, bw: .62, sh: .3 }, H = 'station', ML = 'stationMech';
  const f = [S(-215, 5, 4, 5, o), S(-185, 15, 9, 10, o), S(-110, 25, 16, 16, o), S(-20, 33, 21, 20, o), S(70, 38, 24, 23, o), S(150, 34, 22, 22, o), S(178, 27, 18, 18, o)]; b.loft(H, f, { col: { 0: L.base, 1: L.accent, 2: L.second }, paint: (i, j) => i === 1 && j === 7 ? 1 : (j === 3 ? 2 : 0) });
  for (let i = 1; i < 6; i++) for (const j of [0, 1, 2, 3, 4, 5, 6]) for (let q = 0; q < 4; q++) for (let t = 0; t < 2; t++) if (R.chance(.75)) b.plate(R.chance(.16) ? 'stationWin' : H, f, i + q / 4 + .015, i + (q + 1) / 4 - .015, j + t / 2 + .03, j + t / 2 + .47, R.range(.6, 1.8), { col: R.chance(.08) ? L.accent : R.chance(.3) ? L.second : L.base });
  const box = (x, y, z, w, h, d, m = H, c = L.base) => b.box(m, x, y, z, w, h, d, { col: c, c: Math.min(w, h, d) * .12 });
  box(0, 26, 60, 26, 14, 130, H, L.second); box(0, 36, 84, 19, 10, 60); box(0, 46, 92, 14, 14, 34, 'stationWin'); box(0, 57, 96, 22, 7, 16, 'stationWin'); box(0, 62, 98, 9, 5, 11); for (const x of [-5, 0, 4]) b.cyl(ML, [x, 64, 98], [x, 84 - Math.abs(x) * 2, 99], .5, .15, { seg: 6 }); b.box('glow', 0, 57.4, 87.8, 19, 1.1, .3, { c: 0, col: [2.4, 2, 1.4] });
  for (let i = 0; i < 260; i++) { const z = R.range(-10, 120), s = R.range(1.5, 7); b.box(ML, R.range(-11, 11), 33 + s * .1, z, s, R.range(1, 4), s * R.range(.6, 2.4), { col: R.pick([L.dark, L.second, L.base]), c: .15 }); }
  const turret = (x, y, z, s, up = 1) => { b.push(x, y, z, up < 0 ? PI : 0, 0, 0, s); b.cyl(ML, [0, -1, 0], [0, 1.4, 0], 4.4, 4, { seg: 24, col: L.dark }); b.box(H, 0, 3, 1, 7.4, 3.6, 8.6, { col: L.base, c: 1 }); for (const q of [-1.7, 1.7]) { b.cyl(ML, [q, 3.2, -2], [q, 3.2, -15], .62, .5, { seg: 14, col: L.dark, metal: .8 }); b.cyl(ML, [q, 3.2, -13.4], [q, 3.2, -15.4], .85, .85, { seg: 14, col: L.dark, metal: .8 }); } b.pop(); out.guns.push([x, y + 3 * up * s, z - 15 * s]); };
  turret(0, 13.6, -140, 1); turret(0, 19, -70, 1.25); turret(0, 21.6, -28, 1.25); turret(0, -17, -90, 1.1, -1); turret(0, -21.5, 10, 1.25, -1);
  b.sym(() => {
    const s = [S(20, 5, 7, 7, { x: 42, ...o }), S(50, 9, 12, 12, { x: 45, ...o }), S(150, 9.5, 13, 13, { x: 46, ...o }), S(172, 7, 10, 10, { x: 46, ...o })]; b.loft(H, s, { col: { 0: L.base, 1: L.accent }, paint: i => i === 0 ? 1 : 0 }); for (let q = 0; q < 8; q++) for (const j of [0, 1, 2]) b.plate(H, s, 1 + q / 8 + .01, 1 + (q + 1) / 8 - .01, j + .06, j + .94, R.range(.5, 1.4), { col: R.chance(.2) ? L.second : L.base });
    // hangar slot with a lit interior
    box(34.5, 0, -6, 10, 13, 46, H, L.second); b.box(ML, 39.6, 0, -6, .4, 8, 38, { col: [.02, .02, .025], c: 0 }); b.box('glow', 39.9, 3.7, -6, .3, .3, 37, { c: 0, col: [1.2, 2.2, 3.6] }); b.box('glow', 39.9, -3.7, -6, .3, .3, 37, { c: 0, col: [1.2, 2.2, 3.6] });
    k.engine(46, 0, 184, 7.6, 16); k.engine(13, 7.5, 188, 6.4, 14); k.engine(13, -8, 188, 6.4, 14);
    for (let i = 0; i < 90; i++) { const z = R.range(-150, 150), t = R.range(1, 5); const u = 1 + (z + 185) / 75 * .9; const q = Builder.surf(f, Math.min(5.4, Math.max(1, u)), R.range(.1, 2.9)); b.box(ML, q.p.x, q.p.y, q.p.z, t, t * .7, t * R.range(1, 3), { col: R.pick([L.dark, L.second]), c: .15 }); }
    b.wing(H, [[40, 90], [66, 120], [66, 150], [40, 160]], [2, .8, .8, 1.8], { col: L.base, bevel: .8 });
  });
  for (const [x, y, z, c] of [[66, 0, 140, [.1, 1, .25]], [-66, 0, 140, [1, .08, .05]], [0, 84, 99, [1, .2, .1]], [0, -25, 60, [1, 1, 1]]]) { out.lights.push({ x, y, z, col: c, blink: 1, s: 6 }); b.box('glow', x, y, z, 1, 1, 1.5, { c: 0, col: c.map(q => q * 6) }); }
  out.cockpit = [0, 58, 86];
};

export const ENGINE_COL = { freelance: [.35, .72, 1.5], navy: [.3, .6, 1.6], pirate: [1.6, .55, .16], trade: [1.3, .85, .4], corp: [.5, .95, 1.2], zealot: [1.1, .35, 1.4] };
const cache = new Map();
export function shipModel(M, design, livery = 'freelance') {
  const key = design + livery; let c = cache.get(key);
  if (!c) {
    const b = new Builder(), out = { engines: [], guns: [], lights: [], engineCol: ENGINE_COL[livery] }; D[design](b, LIVERIES[livery], RNG(design + '7'), out);
    const g = b.build(M); const box = new THREE.Box3().setFromObject(g); out.size = box.getSize(new THREE.Vector3()); out.radius = out.size.length() * .5 * .72; out.box = box; c = { g, out }; cache.set(key, c);
  }
  return { model: c.g.clone(), spec: c.out };
}
export const DESIGNS = Object.keys(D);
