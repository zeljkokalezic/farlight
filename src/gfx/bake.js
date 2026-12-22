// Fullscreen / cubemap GPU baking helpers.
import * as THREE from 'three';
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const quad = new THREE.Mesh(geo); quad.frustumCulled = false;
const scene = new THREE.Scene(); scene.add(quad); scene.matrixAutoUpdate = false;
export const VERT = `varying vec2 vUv; void main(){ vUv=position.xy*0.5+0.5; gl_Position=vec4(position.xy,0.0,1.0); }`;

export function fsMaterial(fragmentShader, uniforms = {}, extra = {}) {
  return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
}
export function blit(renderer, material, target, face = 0) {
  const ac = renderer.autoClear; renderer.autoClear = false;
  quad.material = material; renderer.setRenderTarget(target, face); renderer.render(scene, cam); renderer.autoClear = ac;
}
// Bake materials are cached by source, because recompiling them stalls every jump.
const baked = new Map();
function bakeMaterial(src, uniforms) {
  let m = baked.get(src); if (!m) { baked.set(src, m = fsMaterial(src, uniforms)); return m; }
  for (const k in uniforms) m.uniforms[k].value = uniforms[k].value;
  return m;
}
const FACE = /* glsl */`
uniform int uFace;
vec3 faceDir(vec2 uv){ vec2 c=uv*2.0-1.0; 
 if(uFace==0) return normalize(vec3(1.0,-c.y,-c.x)); if(uFace==1) return normalize(vec3(-1.0,-c.y,c.x));
 if(uFace==2) return normalize(vec3(c.x,1.0,c.y)); if(uFace==3) return normalize(vec3(c.x,-1.0,-c.y));
 if(uFace==4) return normalize(vec3(c.x,-c.y,1.0)); return normalize(vec3(-c.x,-c.y,-1.0)); }
`;
// Resolves once the GPU has finished what was queued, so long bakes never block a frame.
function gpuDone(gl) {
  const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
  return new Promise(res => { const t0 = performance.now(); const poll = () => { if (!s || gl.isContextLost() || gl.getSyncParameter(s, gl.SYNC_STATUS) === gl.SIGNALED || performance.now() - t0 > 4000) { gl.deleteSync(s); res(); } else setTimeout(poll, 2); }; setTimeout(poll, 0); });
}
// `frag` must define: vec4 bake(vec3 dir)
export async function bakeCube(renderer, size, frag, uniforms = {}, { type = THREE.HalfFloatType, tiles = 1 } = {}) {
  const rt = new THREE.WebGLCubeRenderTarget(size, { type, format: THREE.RGBAFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  rt.texture.anisotropy = 8;
  const mat = bakeMaterial(`varying vec2 vUv;\n${FACE}\n${frag}\nvoid main(){ gl_FragColor=bake(faceDir(vUv)); }`, { ...Object.fromEntries(Object.entries(uniforms).map(([k, u]) => [k, { value: u.value }])), uFace: { value: 0 } });
  const gl = renderer.getContext(); rt.texture.mipmapsAutoUpdate = false; // mips once, with the last tile
  for (let f = 0; f < 6; f++) {
    mat.uniforms.uFace.value = f;
    if (tiles > 1) {
      rt.scissorTest = true;
      const s = size / tiles;
      for (let y = 0; y < tiles; y++) for (let x = 0; x < tiles; x++) { rt.scissorTest = true; rt.scissor.set(x * s, y * s, s, s); rt.texture.mipmapsAutoUpdate = f === 5 && x === tiles - 1 && y === tiles - 1; mat.uniforms.uFace.value = f; for (const k in uniforms) mat.uniforms[k].value = uniforms[k].value; blit(renderer, mat, rt, f); renderer.setRenderTarget(null); await gpuDone(gl); }
      rt.scissorTest = false;
    } else { rt.texture.mipmapsAutoUpdate = f === 5; blit(renderer, mat, rt, f); renderer.setRenderTarget(null); await gpuDone(gl); }
  }
  renderer.setRenderTarget(null);
  return rt;
}
export function bakeTex(renderer, size, frag, uniforms = {}, { type = THREE.UnsignedByteType, srgb = false, repeat = true, h = size } = {}) {
  const rt = new THREE.WebGLRenderTarget(size, h, { type, format: THREE.RGBAFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  rt.texture.wrapS = rt.texture.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  rt.texture.anisotropy = 16;
  const mat = bakeMaterial(`varying vec2 vUv;\n${frag}`, Object.fromEntries(Object.entries(uniforms).map(([k, u]) => [k, { value: u.value }])));
  blit(renderer, mat, rt); renderer.setRenderTarget(null);
  return rt.texture;
}
