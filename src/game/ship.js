import * as THREE from 'three';
import { SHIPS, GUNS, SHIELDS, ARMOR, ENGINES } from './data.js';
import { shipModel, ENGINE_COL, DESIGNS } from '../ships/designs.js';
const V = THREE.Vector3, clamp = THREE.MathUtils.clamp; const _v = new V(), _w = new V(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _iq = new THREE.Quaternion();
let uid = 1;
export class Ship {
  constructor(game, design, faction, o = {}) {
    this.g = game; this.id = uid++; this.kind = 'ship'; this.design = design; this.faction = faction; this.d = SHIPS[design]; this.name = o.name ?? this.d.name; this.player = !!o.player; this.up = o.up ?? { shield: 0, armor: 0, engine: 0 }; this.gun = o.gun ?? (this.d.capital ? 'turret' : faction === 'pirate' ? 'cannon' : 'pulse'); this.skill = o.skill ?? .7;
    const { model, spec } = shipModel(game.M, design, o.livery ?? faction); this.obj = new THREE.Group(); this.obj.add(model); this.model = model; this.spec = spec; this.radius = spec.size.length() * .36; this.half = spec.size.clone().multiplyScalar(.5); this.ctr = spec.box.getCenter(new V());
    this.pl = game.fx.plumes(spec.engines, ENGINE_COL[o.livery ?? faction] ?? ENGINE_COL.freelance); this.obj.add(this.pl); this.pu = this.pl.userData.u; this.trails = []; if (!this.d.capital) { const e = [...spec.engines].sort((a, b) => Math.abs(b.x) - Math.abs(a.x)).slice(0, 2); for (const q of e) this.trails.push({ o: new V(q.x, q.y, q.z), r: game.fx.ribbon((ENGINE_COL[o.livery ?? faction] ?? ENGINE_COL.freelance).map(c => c * .9), Math.min(1.6, q.r * .5)) }); }
    this.navl = spec.lights.map(l => { const s = new THREE.Sprite(game.navMat(l.col)); s.position.set(l.x, l.y, l.z); s.userData = l; s.scale.setScalar((l.s ?? 1) * .1); this.obj.add(s); return s; });
    this.pos = new V(); this.quat = new THREE.Quaternion(); this.vel = new V(); this.ang = new V(); this.in = { p: 0, y: 0, r: 0, t: 0, sx: 0, sy: 0, b: 0 }; this.boost = 0; this.cd = 0; this.gi = 0; this.mcd = 0; this.lastHit = -99; this.dead = false; this.fa = true; this.cruise = 0; this.cruiseSt = 0; this.pips = [2, 2, 2];
    this.recalc(); this.hull = this.maxHull; this.shield = this.maxShield; this.energy = this.maxEnergy; this.missiles = this.d.missiles; this.fuel = 1; this.heat = 0; game.root.add(this.obj); game.ships.push(this); if (o.pos) this.pos.copy(o.pos); if (o.quat) this.quat.copy(o.quat); this.sync();
  }
  recalc() { const npc = this.player ? 1 : this.d.capital ? 1 : .62; this.maxHull = this.d.hull * ARMOR[this.up.armor].k * npc; this.maxShield = this.d.shield * SHIELDS[this.up.shield].k * npc; this.maxEnergy = this.d.energy; this.eng = ENGINES[this.up.engine].k; }
  get fwd() { return new V(0, 0, -1).applyQuaternion(this.quat); }
  get speed() { return this.vel.length(); }
  toLocal(p, out = new V()) { return out.copy(p).sub(this.pos).applyQuaternion(_iq.copy(this.quat).invert()); }
  physics(dt) {
    const d = this.d, i = this.in, pe = this.player ? .7 + this.pips[1] * .15 : 1, tn = this.cruiseSt === 2 ? .38 : 1; const k = 1 - Math.exp(-dt * (d.capital ? .6 : this.player ? 5.5 : 4)); const T = d.turn;
    this.ang.x += (clamp(i.p, -1, 1) * T[0] * tn - this.ang.x) * k; this.ang.y += (clamp(i.y, -1, 1) * T[1] * tn - this.ang.y) * k; this.ang.z += (clamp(i.r, -1, 1) * T[2] - this.ang.z) * k; _w.copy(this.ang).multiplyScalar(dt); this.quat.multiply(_q.setFromEuler(_e.set(_w.x, _w.y, _w.z, 'YXZ'))).normalize();
    // boost capacitor
    const wantB = i.b && this.fuel > .02 && !this.cruiseSt; this.boost += ((wantB ? 1 : 0) - this.boost) * Math.min(1, dt * 5); if (wantB) this.fuel = Math.max(0, this.fuel - dt * .17); else this.fuel = Math.min(1, this.fuel + dt * .10 * pe);
    if (this.cruiseSt === 1) { this.cruise += dt / 3.4; if (this.cruise >= 1) { this.cruiseSt = 2; this.g.onCruise?.(this); } } else if (!this.cruiseSt) this.cruise = 0;
    const max = d.speed * this.eng * pe, f = this.fwd; let acc = d.accel * this.eng * (1 + this.boost * 1.6);
    if (this.cruiseSt === 2) { const des = _v.copy(f).multiplyScalar(3000 * this.eng); const dv = des.sub(this.vel), l = dv.length(); this.vel.addScaledVector(dv, Math.min(1, dt * .75, 2600 * dt / Math.max(l, 1))); }
    else if (this.fa || this.boost > .3) { _v.copy(f).multiplyScalar(THREE.MathUtils.lerp(max * i.t, d.boost * this.eng, this.boost)); _w.set(i.sx, i.sy, 0).applyQuaternion(this.quat).multiplyScalar(max * .5); const dv = _v.add(_w).sub(this.vel), l = dv.length(); if (l > max * 3) acc = Math.max(acc, l * 1.1); this.vel.addScaledVector(dv, Math.min(1, dt * 2.1, acc * dt * 1.6 / Math.max(l, .001))); }
    else { _w.set(i.sx, i.sy, -i.t).applyQuaternion(this.quat).multiplyScalar(acc * dt * .8); this.vel.add(_w); const l = this.vel.length(); if (l > d.boost) this.vel.multiplyScalar(d.boost / l); }
    this.pos.addScaledVector(this.vel, dt);
    // regen
    const t = this.g.time, ps = this.player ? this.pips[0] * .5 : 1, pw = this.player ? .3 + this.pips[2] * .35 : 1; this.energy = Math.min(this.maxEnergy, this.energy + d.eregen * pw * dt); if (this.shieldOff && t - this.lastHit > 7) { this.shieldOff = false; this.shield = this.maxShield * .25; if (this.player) this.g.sound('shieldUp'); } if (!this.shieldOff && t - this.lastHit > 2.2) this.shield = Math.min(this.maxShield, this.shield + d.regen * ps * dt); this.cd -= dt; this.mcd -= dt;
  }
  sync(dt = 0) {
    this.obj.position.copy(this.pos); this.obj.quaternion.copy(this.quat); this.model.rotation.z = THREE.MathUtils.lerp(this.model.rotation.z, this.d.capital ? 0 : this.ang.y * .22, .1); this.pl.rotation.z = this.model.rotation.z;
    const thr = this.d.capital ? .5 : clamp(this.in.t * .8 + .06, 0, 1), k = this.cruiseSt === 2 ? 1.5 : this.cruiseSt === 1 ? .3 + this.cruise : thr; this.pu.uK.value += (k - this.pu.uK.value) * .12; this.pu.uB.value = Math.max(this.boost, this.cruiseSt === 2 ? .8 : 0);
    const cam = this.g.cam?.getWorldDistance ? 0 : 0; for (const s of this.navl) { const l = s.userData, b = l.blink ? (Math.sin(this.g.time * 5 + this.id) > .82 ? 1 : .03) : 1; s.scale.setScalar((l.s ?? 1) * 1.0 * b + .001); }
    if (dt) for (const t of this.trails) { _v.copy(t.o).applyQuaternion(this.quat).add(this.pos); t.r.push(_v, dt, clamp((this.speed - 40) / 160, 0, 1) * (.16 + this.boost * .55 + (this.cruiseSt === 2 ? .5 : 0))); }
  }
  setCruise(on) { if (on && !this.cruiseSt) { this.cruiseSt = 1; this.cruise = 0; if (this.player) this.g.sound('charge'); } else if (!on && this.cruiseSt) { if (this.player) this.g.sound('cruiseOff'); this.cruiseSt = 0; this.cruise = 0; } }
  fire(aim) { // aim: world point
    const G = GUNS[this.gun]; if (this.cd > 0 || this.cruiseSt === 2 || !this.spec.guns.length) return false; const n = this.d.capital ? 1 : Math.max(1, Math.ceil(this.spec.guns.length / 2)); if (this.player && this.energy < G.cost * n) return false; if (this.player) this.energy -= G.cost * n; this.cd = G.rate / (this.d.capital ? this.spec.guns.length : 1) * (this.player ? 1 : 1.45);
    for (let j = 0; j < n; j++) { const gp = this.spec.guns[this.gi++ % this.spec.guns.length], p = new V(...gp).applyQuaternion(this.quat).add(this.pos), dir = aim.clone().sub(p).normalize(); if (!this.d.capital) { const f = this.fwd, a = f.angleTo(dir), lim = .34; if (a > lim) dir.copy(f).lerp(dir, lim / a).normalize(); }
      this.g.bolts.push({ p, d: dir, v: dir.clone().multiplyScalar(G.speed).add(this.d.capital ? _v.set(0, 0, 0) : this.vel), col: G.col, w: G.w, len: G.len, t: G.life, dmg: G.dmg * (this.player ? 1 : this.d.capital ? .8 : .16 + this.skill * .16), G, o: this }); if (j === 0) { this.g.fx.emit(3, p, this.vel, .07, G.w * 14, G.w * 18, G.col); if (this.player) this.g.fx.flashLight(p, G.col, 500, 60, .09); } }
    this.g.soundAt(G.snd, this.pos, this.player ? 1 : .8); return true;
  }
  launch(target) { if (this.missiles <= 0 || this.mcd > 0) return false; this.missiles--; this.mcd = this.player ? .7 : 6; const s = this.missiles % 2 ? 1 : -1, p = new V(s * this.half.x * .4, -this.half.y * .5, 0).applyQuaternion(this.quat).add(this.pos); this.g.spawnMissile(p, this.fwd, this.vel, target, this); this.g.soundAt('missile', this.pos); return true; }
  damage(n, G, from, point) {
    if (this.dead || this.god) return; if (this.player && from?.d?.capital) n *= .3; const t = this.g.time, had = this.shield > 0 && !this.shieldOff; this.lastHit = t; if (from) this.lastFoe = from; let k = n;
    if (had) { const s = n * (G?.shieldK ?? 1); if (this.shield >= s) { this.shield -= s; k = 0; } else { k = (s - this.shield) / (G?.shieldK ?? 1); this.shield = 0; this.shieldOff = true; if (this.player) this.g.sound('shieldDown'); } const l = this.toLocal(point).divide(this.half); this.g.fx.shield(this.obj, _w.copy(this.half).multiplyScalar(1.32), l, this.faction === 'pirate' ? [1.6, .6, .3] : [.3, .75, 1.7]); }
    if (k > 0) this.hull -= k * (G?.hullK ?? 1); this.g.onDamage(this, from, n, had && k === 0, point); if (this.hull <= 0) this.die(from); return had;
  }
  die(from) { if (this.dead) return; this.dead = true; this.hull = 0; const g = this.g; if (this.d.capital) { g.fx.bigExplosion(this.pos.clone(), this.vel, this.half.z); setTimeout(() => this.remove(), 4300); } else { g.fx.explode(this.pos, this.vel.clone().multiplyScalar(.4), Math.min(26, this.radius * 1.15)); this.remove(); } g.soundAt('boom', this.pos, this.d.capital ? 2 : 1); g.onKill(this, from); }
  remove() { this.gone = true; this.g.root.remove(this.obj); for (const t of this.trails) t.r.dispose(); this.pl.children[0]?.material.dispose(); }
  // slab test against the (slightly padded) hull or shield box in local space
  hitTest(a, b, pad = 1) { const l0 = this.toLocal(a, _v).sub(this.ctr), l1 = this.toLocal(b, _w).sub(this.ctr); let t0 = 0, t1 = 1; for (const ax of ['x', 'y', 'z']) { const h = this.half[ax] * pad + (this.d.capital ? 0 : .9), o = l0[ax], d = l1[ax] - o; if (Math.abs(d) < 1e-6) { if (Math.abs(o) > h) return -1; continue; } let u = (-h - o) / d, v = (h - o) / d; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return -1; } return t0; }
}
export function leadPoint(from, vel, target, speed) { const r = target.pos.clone().sub(from), v = target.vel.clone().sub(vel); const a = v.lengthSq() - speed * speed, b = 2 * r.dot(v), c = r.lengthSq(); const D = b * b - 4 * a * c; let t = 0; if (D >= 0) { const s = Math.sqrt(D), x = (-b - s) / (2 * a), y = (-b + s) / (2 * a); t = x > 0 ? (y > 0 ? Math.min(x, y) : x) : Math.max(y, 0); } return target.pos.clone().addScaledVector(v, Math.min(t, 4)); }
