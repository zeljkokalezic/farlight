// SunLight with a tighter first cascade so ships get crisp self-shadowing while
// kilometre-scale stations still shadow themselves.
import { SunLight } from 'three/addons/lights/SunLight.js';
export function makeSun(size) {
  const sun = new SunLight(0xffffff, 4);
  sun.castShadow = true;
  const sh = sun.shadow;
  sh.mapSize.set(size, size); sh.camera.near = 1; sh.camera.far = 2600;
  sh.bias = -0.0004; sh.normalBias = 0.12; sh.radius = 1.5;
  // The library averages uniform and log splits; pull the split towards the camera instead.
  const orig = sh.updateMatrices;
  const splits = sh._cascadeSplits;
  sh.nearSplit = 170;
  const proxy = new Proxy(splits, { set(t, k, v) { t[k] = (k === '1') ? Math.min(v, sh.nearSplit) : v; return true; } });
  sh._cascadeSplits = proxy;
  sh.updateMatrices = function (l, c) { return orig.call(this, l, c); };
  return sun;
}
