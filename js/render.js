// The renderer.  Built for tablets: nothing is lit live.  Every point already knows how much daylight, sunshine and
// lamp light reaches it, so a pixel costs one texture lookup and one multiply, and day turns to evening by changing
// three colours.  There are no shadow maps, no post-processing, and one shared set of textures.
import * as THREE from 'three';
import { LAYERS, SHEET_COLS, TILE_PX } from './surfaces.js';
import { SUN } from './plan.js';
import { LIGHT_SCALE } from './shell.js';

export const BONES = 10;                 // moving parts one animated thing can have
export const isTablet = matchMedia('(pointer: coarse)').matches || /Android|iPad|iPhone|Mobile/i.test(navigator.userAgent);

/* ---------- shared by every material ---------- */
export const U = {
  uTiles: { value: null }, uAmb: { value: new THREE.Vector3(1, 1, 1) }, uSun: { value: new THREE.Vector3() }, uLamp: { value: new THREE.Vector3() }, uFog: { value: new THREE.Vector3(1, 1, 1) },
  uFogR: { value: new THREE.Vector2(70, 260) }, uSunDir: { value: new THREE.Vector3(...SUN) }, uNight: { value: 0 }, uTime: { value: 0 }, uMask: { value: null }, uMaskC: { value: new THREE.Vector3(6, 2, 46) },
};
const HEAD = 'precision highp float; precision mediump sampler2DArray; uniform mat4 modelViewMatrix, projectionMatrix, modelMatrix; uniform vec3 uAmb, uSun, uLamp, uFog, uSunDir; uniform vec2 uFogR; uniform float uNight, uTime;\n';
const FOG = 'vFog = clamp((-mv.z - uFogR.x) / uFogR.y, 0.0, 0.92);';
const mat = (vertexShader, fragmentShader, o = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...U, ...(o.uniforms || {}) }, vertexShader: HEAD + vertexShader, fragmentShader: 'precision mediump float; precision highp int; precision mediump sampler2DArray;\n' + fragmentShader, ...o.opts });
const LIGHT = `vec4 l = light * vec4(${(LIGHT_SCALE / 255).toFixed(7)}, 0.0039216, ${(LIGHT_SCALE / 255).toFixed(7)}, 0.0039216);`;

export const MAT = {
  // walls, floors, furniture: everything that stands still
  world: mat(`in vec3 position; in vec2 uv; in vec4 color, light; out vec3 vCol; out highp vec2 vUv; flat out float vLayer; out float vFog;
    void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; ${LIGHT}
      vCol = color.rgb * 0.0039216 * mix(l.x * uAmb + l.y * uSun + l.z * uLamp, vec3(1.0), l.w); vUv = uv; vLayer = color.a; ${FOG} }`,
  `uniform sampler2DArray uTiles; uniform vec3 uFog; in vec3 vCol; in highp vec2 vUv; flat in float vLayer; in float vFog; out vec4 o;
    void main() { o = vec4(mix(texture(uTiles, vec3(vUv, vLayer)).rgb * vCol, uFog, vFog), 1.0); }`),
  // the ground also looks up the one drawn-once shadow picture
  ground: mat(`uniform vec3 uMaskC; in vec3 position; in vec2 uv; in vec4 color, light; out vec3 vCol, vSunC; out highp vec2 vUv; out highp vec2 vM; flat out float vLayer; out float vFog;
    void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; ${LIGHT} vec3 c = color.rgb * 0.0039216;
      vCol = c * (l.x * uAmb + l.z * uLamp); vSunC = c * l.y * uSun; vUv = uv; vM = (position.xz - uMaskC.xy) / uMaskC.z * 0.5 + 0.5; vLayer = color.a; ${FOG} }`,
  `uniform sampler2DArray uTiles; uniform sampler2D uMask; uniform vec3 uFog; in vec3 vCol, vSunC; in highp vec2 vUv; in highp vec2 vM; flat in float vLayer; in float vFog; out vec4 o;
    void main() { float s = texture(uMask, vM).r; o = vec4(mix(texture(uTiles, vec3(vUv, vLayer)).rgb * (vCol * (0.8 + 0.2 * s) + vSunC * s), uFog, vFog), 1.0); }`),
  water: mat(`in vec3 position; in vec2 uv; in vec4 color, light; out vec3 vCol; out highp vec2 vUv; flat out float vLayer; out float vFog; out float vSky;
    void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; ${LIGHT} vec3 n = normalize(mv.xyz);
      vCol = color.rgb * 0.0039216 * (l.x * uAmb + l.y * uSun * 0.8 + vec3(0.1, 0.32, 0.36) * uNight); vUv = uv + vec2(uTime * 0.03, sin(uTime * 0.5) * 0.03); vLayer = color.a; vSky = 0.55 * pow(1.0 - abs((modelViewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz * n).y, 4.0); ${FOG} }`,
  `uniform sampler2DArray uTiles; uniform vec3 uFog; in vec3 vCol; in highp vec2 vUv; flat in float vLayer; in float vFog; in float vSky; out vec4 o;
    void main() { o = vec4(mix(texture(uTiles, vec3(vUv, vLayer)).rgb * vCol, uFog, max(vFog, vSky)), 1.0); }`),
  // glass, soft shadows under furniture, and pools of lamp light (glow = 1: only after dark)
  clear: mat(`in vec3 position; in vec2 uv; in vec4 color, light; out vec4 vCol; out vec2 vUv;
    void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); float g = light.w * 0.0039216; vec3 li = min(vec3(1.2), light.x * ${(LIGHT_SCALE / 255).toFixed(7)} * uAmb + 0.3 * uSun + 0.25 * uLamp);
      vCol = vec4(color.rgb * mix(li, vec3(1.0), g), color.a * mix(1.0, uNight, g)) * 0.0039216; vUv = uv; }`,
  'in vec4 vCol; in vec2 vUv; out vec4 o; void main() { o = vec4(vCol.rgb, vCol.a * smoothstep(1.0, 0.2, length(vUv))); }', { opts: { transparent: true, depthWrite: false } }),
  sky: mat('in vec3 position; in vec2 uv; out vec2 vUv; void main() { vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0); gl_Position = p.xyww; vUv = uv; }',
    'uniform sampler2D uSky; in vec2 vUv; out vec4 o; void main() { o = vec4(texture(uSky, vUv).rgb, 1.0); }', { uniforms: { uSky: { value: null } }, opts: { side: THREE.BackSide, depthWrite: false } }),
  sign: mat('in vec3 position; in vec2 uv; out vec2 vUv; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); vUv = uv; }',
    'uniform sampler2D uSign; in vec2 vUv; out vec4 o; void main() { o = vec4(texture(uSign, vUv).rgb, 1.0); }', { uniforms: { uSign: { value: null } } }),
  // draws everything flat onto the ground along the sun's direction, once, to make the shadow picture
  flat: mat('uniform vec3 uMaskC; in vec3 position; void main() { vec2 q = position.xz - uSunDir.xz * max(position.y, 0.0) / uSunDir.y; gl_Position = vec4((q - uMaskC.xy) / uMaskC.z, 0.0, 1.0); }',
    'out vec4 o; void main() { o = vec4(0.0, 0.0, 0.0, 1.0); }', { opts: { side: THREE.DoubleSide, depthTest: false, depthWrite: false } }),
  // fountain drops (kind 0) and fireflies (kind 1), moved by the graphics chip alone
  drops: mat(`uniform float uPx; in vec3 position; in vec4 seed; out vec4 vCol;
    void main() { vec3 p = position; float fly = seed.w; if (fly > 0.5) { p += vec3(sin(uTime * 0.3 + seed.x * 9.0) * 1.2, sin(uTime * 0.8 + seed.y * 20.0) * 0.35, cos(uTime * 0.25 + seed.x * 9.0) * 1.2); vCol = vec4(0.92, 1.0, 0.45, uNight * (0.55 + 0.35 * sin(uTime * 2.2 + seed.y * 30.0))); }
      else { float jet = step(seed.z, 0.45), d = mix(0.44, 0.63, jet), t = mod(uTime + seed.y * d, d), a = seed.x * 6.2832, r = mix(0.79 + 0.3 * t, 0.5 * t, jet); p += vec3(cos(a) * r, mix(1.4 - 4.9 * t * t, 1.86 + 2.4 * t - 4.9 * t * t, jet), sin(a) * r); vCol = vec4(vec3(0.9, 0.97, 1.0) * mix(1.0, 0.75, uNight), 0.75); }
      vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp((fly > 0.5 ? 0.05 : 0.04) * uPx / -mv.z, 1.5, 9.0); }`,
  'in vec4 vCol; out vec4 o; void main() { o = vec4(vCol.rgb, vCol.a * smoothstep(0.5, 0.25, length(gl_PointCoord - 0.5))); }', { uniforms: { uPx: { value: 600 } }, opts: { transparent: true, depthWrite: false } }),
};
MAT.sky.depthFunc = THREE.LessEqualDepth;

// Things that move (pets, doors, a swinging seat, the item being placed): one draw each, parts moved by `bone`
export function movingMaterial() {
  const m = mat(`uniform mat4 uBones[${BONES}]; uniform vec3 uEnv; uniform vec4 uTint; in vec3 position; in vec4 normal; in vec4 color; in vec4 bone; out vec3 vCol; out float vFog;
    void main() { mat4 b = uBones[int(bone.x)]; vec4 mv = modelViewMatrix * (b * vec4(position, 1.0)); gl_Position = projectionMatrix * mv; vec3 n = normalize(mat3(b) * normal.xyz);
      vec3 li = uEnv.x * (0.78 + 0.22 * n.y) * uAmb + uEnv.y * max(0.0, dot(n, uSunDir)) * uSun + uEnv.z * (0.8 + 0.2 * n.y) * uLamp; vCol = mix(color.rgb * 0.0039216 * mix(li, vec3(1.0), bone.y * 0.0039216), uTint.rgb, uTint.a); ${FOG} }`,
  'uniform vec3 uFog; in vec3 vCol; in float vFog; out vec4 o; void main() { o = vec4(mix(vCol, uFog, vFog), 1.0); }',
  { uniforms: { uBones: { value: Array.from({ length: BONES }, () => new THREE.Matrix4()) }, uEnv: { value: new THREE.Vector3(1, 1, 0) }, uTint: { value: new THREE.Vector4() } } });
  return m;
}
const movingMat = movingMaterial();
// geo: {pos, nor, col, bone, idx}.  bones: live list of matrices.  env: [daylight, sunshine, lamp light] where it is.
export function movingMesh(geo, bones, env) {
  const m = new THREE.Mesh(geo.buffer || (geo.buffer = movingGeometry(geo)), movingMat);
  m.bones = bones; m.env = env; m.tint = null; m.matrixAutoUpdate = false; m.frustumCulled = false;
  m.onBeforeRender = () => { const u = movingMat.uniforms; for (let i = 0; i < m.bones.length; i++) u.uBones.value[i].copy(m.bones[i]); u.uEnv.value.fromArray(m.env); if (m.tint) u.uTint.value.fromArray(m.tint); else u.uTint.value.set(0, 0, 0, 0); movingMat.uniformsNeedUpdate = true; };
  return m;
}
function movingGeometry(g) {
  const b = new THREE.BufferGeometry(), A = (n, a, s, norm) => b.setAttribute(n, new THREE.BufferAttribute(a, s, norm));
  A('position', g.pos, 3); A('normal', g.nor, 4, true); A('color', g.col, 4); A('bone', g.bone, 4); b.setIndex(new THREE.BufferAttribute(g.idx, 1)); return b;
}

/* ---------- one big mesh that things can be added to and taken out of ---------- */
export class Batch {
  constructor(scene, material, order = 0) { this.scene = scene; this.material = material; this.order = order; this.recs = new Map(); this.v = this.i = this.dead = 0; this.capV = this.capI = 0; this.mesh = null; this.min = [1e9, 1e9, 1e9]; this.max = [-1e9, -1e9, -1e9]; this.visible = true; }
  grow(nv, ni) {
    this.capV = Math.max(nv, Math.ceil(this.capV * 1.5)); this.capI = Math.max(ni, Math.ceil(this.capI * 1.5));
    const old = this.arr, a = { pos: new Float32Array(this.capV * 3), uv: new Float32Array(this.capV * 2), col: new Uint8Array(this.capV * 4), light: new Uint8Array(this.capV * 4), idx: new Uint32Array(this.capI) };
    if (old) { for (const k of ['pos', 'uv', 'col', 'light']) a[k].set(old[k].subarray(0, this.v * a[k].length / this.capV)); a.idx.set(old.idx.subarray(0, this.i)); }
    this.arr = a; const g = new THREE.BufferGeometry(), at = (n, x, s) => { const q = new THREE.BufferAttribute(x, s); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, q); };
    at('position', a.pos, 3); at('uv', a.uv, 2); at('color', a.col, 4); at('light', a.light, 4); g.setIndex(new THREE.BufferAttribute(a.idx, 1)); g.boundingSphere = new THREE.Sphere();
    if (this.mesh) { this.mesh.geometry.dispose(); this.mesh.geometry = g; } else { this.mesh = new THREE.Mesh(g, this.material); this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = this.order; this.mesh.visible = this.visible; this.scene.add(this.mesh); }
    this.fresh = true;
  }
  touch(name, off, n) { if (this.fresh) return; const q = name === 'idx' ? this.mesh.geometry.index : this.mesh.geometry.attributes[name]; q.addUpdateRange(off, n); q.needsUpdate = true; }
  add(key, g) {
    const nv = g.pos.length / 3, ni = g.idx.length; if (!nv) return;
    if (this.v + nv > this.capV || this.i + ni > this.capI) { if (this.dead > this.i * 0.3) this.pack(); if (this.v + nv > this.capV || this.i + ni > this.capI) this.grow(this.v + nv + 512, this.i + ni + 1024); }
    const a = this.arr, v = this.v, i = this.i; a.pos.set(g.pos, v * 3); if (g.uv) a.uv.set(g.uv, v * 2); else a.uv.fill(0, v * 2, (v + nv) * 2); a.col.set(g.col, v * 4); a.light.set(g.light, v * 4);
    for (let k = 0; k < ni; k++) a.idx[i + k] = g.idx[k] + v;
    for (let k = 0; k < nv; k++) for (let c = 0; c < 3; c++) { const q = g.pos[k * 3 + c]; if (q < this.min[c]) this.min[c] = q; if (q > this.max[c]) this.max[c] = q; }
    this.recs.set(key, { v, nv, i, ni }); this.v += nv; this.i += ni; this.touch('position', v * 3, nv * 3); this.touch('uv', v * 2, nv * 2); this.touch('color', v * 4, nv * 4); this.touch('light', v * 4, nv * 4); this.touch('idx', i, ni); this.after();
  }
  remove(key) { const r = this.recs.get(key); if (!r) return; this.recs.delete(key); this.arr.idx.fill(0, r.i, r.i + r.ni); this.dead += r.ni; this.touch('idx', r.i, r.ni); if (!this.recs.size) { this.v = this.i = this.dead = 0; this.min.fill(1e9); this.max.fill(-1e9); } this.after(); }
  pack() {   // squeeze out the gaps left by removed things
    const a = this.arr; let v = 0, i = 0;
    for (const r of [...this.recs.values()].sort((p, q) => p.v - q.v)) { const d = v - r.v; a.pos.copyWithin(v * 3, r.v * 3, (r.v + r.nv) * 3); a.uv.copyWithin(v * 2, r.v * 2, (r.v + r.nv) * 2); a.col.copyWithin(v * 4, r.v * 4, (r.v + r.nv) * 4); a.light.copyWithin(v * 4, r.v * 4, (r.v + r.nv) * 4); for (let k = 0; k < r.ni; k++) a.idx[i + k] = a.idx[r.i + k] + d; r.v = v; r.i = i; v += r.nv; i += r.ni; }
    this.v = v; this.i = i; this.dead = 0; this.touch('position', 0, v * 3); this.touch('uv', 0, v * 2); this.touch('color', 0, v * 4); this.touch('light', 0, v * 4); this.touch('idx', 0, i);
  }
  after() { const g = this.mesh.geometry, s = g.boundingSphere; g.setDrawRange(0, this.i); if (this.recs.size) { s.center.set((this.min[0] + this.max[0]) / 2, (this.min[1] + this.max[1]) / 2, (this.min[2] + this.max[2]) / 2); s.radius = Math.hypot(this.max[0] - this.min[0], this.max[1] - this.min[1], this.max[2] - this.min[2]) / 2 + 0.01; } this.mesh.visible = this.visible && this.recs.size > 0; }
  show(on) { if (this.visible === on) return; this.visible = on; if (this.mesh) this.mesh.visible = on && this.recs.size > 0; }
}

/* ---------- textures ---------- */
export async function loadTiles(url, renderer) {
  const blob = await (await fetch(url)).blob(), img = await createImageBitmap(blob), S = TILE_PX, data = new Uint8Array(S * S * 4 * LAYERS), cv = document.createElement('canvas'); cv.width = cv.height = S;
  const x = cv.getContext('2d', { willReadFrequently: true });
  for (let i = 0; i < LAYERS; i++) { x.drawImage(img, (i % SHEET_COLS) * S, Math.floor(i / SHEET_COLS) * S, S, S, 0, 0, S, S); data.set(x.getImageData(0, 0, S, S).data, i * S * S * 4); if (i % 6 === 5) await new Promise(r => setTimeout(r)); }
  img.close(); const t = new THREE.DataArrayTexture(data, S, S, LAYERS); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true;
  renderer.initTexture(t); t.image.data = null;      // 40 MB that only the graphics chip needs from here on
  U.uTiles.value = t; return t;
}
export function skyTexture(night) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const x = cv.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256);
  (night ? [[0, '#0b1230'], [0.45, '#1b2757'], [0.75, '#4a4a86'], [0.92, '#b06f7e'], [1, '#e79a6c']] : [[0, '#2f7fcf'], [0.45, '#6fb0e6'], [0.8, '#b5daf2'], [1, '#e2f1f8']]).forEach(([p, c]) => g.addColorStop(p, c));
  x.fillStyle = g; x.fillRect(0, 0, 1024, 257); x.fillStyle = night ? '#8d6b74' : '#dcebf0'; x.fillRect(0, 256, 1024, 256);
  let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  if (night) for (let i = 0; i < 420; i++) { x.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.7})`; const z = r() < 0.12 ? 2 : 1; x.fillRect(r() * 1024, r() * 185, z, z); }
  else for (let i = 0; i < 15; i++) { const cx = r() * 1024, cy = 120 + r() * 100, w = 40 + r() * 70; for (let k = 0; k < 16; k++) { const px = cx + (r() - 0.5) * w * 2, py = cy + (r() - 0.5) * 12 - 4, R = 9 + r() * 17; for (const o of [-1024, 0, 1024]) { const q = x.createRadialGradient(px + o, py, 0, px + o, py, R); q.addColorStop(0, 'rgba(255,255,255,.42)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(px + o - R, py - R, R * 2, R * 2); } } }
  // three lines of hills on the horizon, part of the same picture
  for (const [c, h, k, ph] of night ? [['#6a5a8a', 26, 3, 1.3], ['#4b4470', 17, 5, 4.1], ['#2f3352', 9, 9, 7.7]] : [['#a9c4d8', 26, 3, 1.3], ['#8fb3bd', 17, 5, 4.1], ['#7ea98a', 9, 9, 7.7]]) { x.fillStyle = c; x.beginPath(); x.moveTo(0, 262); for (let i = 0; i <= 1024; i += 4) { const a = i / 1024 * 6.28319; x.lineTo(i, 256 - h * (0.55 + 0.25 * Math.sin(a * k + ph) + 0.14 * Math.sin(a * (k * 2 + 1) + ph * 2) + 0.06 * Math.sin(a * (k * 5 + 2)))); } x.lineTo(1024, 262); x.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t;
}

/* ---------- picture size: 720p on tablets, less if the frame rate drops ---------- */
export const QUALITY = { auto: ['Auto', 'Starts at 720p on tablets and adjusts itself'], sharp: ['Sharp', 'Full size picture, for fast computers'], fast: ['Fastest', 'Smaller picture, for older tablets'] };
export class Screen {
  constructor(renderer, camera) { this.r = renderer; this.camera = camera; this.mode = 'auto'; this.scale = 1; this.slow = this.quick = 0; this.sum = this.n = 0; }
  budget() { return this.mode === 'sharp' ? 3.2e6 : this.mode === 'fast' ? 0.52e6 : isTablet ? 1280 * 720 : 2.1e6; }
  fit() {
    const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2), k = Math.min(dpr, Math.sqrt(this.budget() / (w * h))) * this.scale, W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k));
    this.r.setPixelRatio(1); this.r.setSize(W, H, false); this.camera.aspect = w / h; this.camera.fov = w > h ? 68 : 82; this.camera.updateProjectionMatrix(); MAT.drops.uniforms.uPx.value = H / (2 * Math.tan(this.camera.fov * Math.PI / 360)) ; this.w = W; this.h = H;
  }
  set(mode) { this.mode = mode; this.scale = 1; this.slow = this.quick = 0; this.fit(); }
  rest() { this.sum = this.n = 0; }
  // ms = time since the last frame, while frames are being drawn as fast as the screen allows
  measure(ms) {
    if (ms > 250) return; this.sum += ms; if (++this.n < 45) return; const avg = this.sum / this.n; this.sum = this.n = 0; if (this.mode === 'sharp') return;
    if (avg > 24) { this.quick = 0; if (++this.slow >= 2 && this.scale > 0.62) { this.scale = Math.max(0.6, this.scale * 0.86); this.slow = 0; this.fit(); } }
    else { this.slow = 0; if (avg < 17.8 && this.scale < 1) { if (++this.quick >= 14) { this.scale = Math.min(1, this.scale * 1.1); this.quick = 0; this.fit(); } } else this.quick = 0; }
  }
}
