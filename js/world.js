// Puts the house, the grounds and the garden on screen, and knows what is solid.
import * as THREE from 'three';
import { U, MAT, Batch, BONES, movingMesh, skyTexture } from './render.js';
import { G, U as UP, HOUSE, OUT, ROOMS, LAMPS, roomAt } from './plan.js';
import { buildShell, bakeShell, shellCode, makeLighter } from './shell.js';
import { buildGrounds, POOL, FOUNT, POND } from './grounds.js';
import { plantGarden } from './garden.js';
import { FINISH } from './surfaces.js';
import { meltTree, standing, patch, envAt } from './model.js';
import { grp, bx, part, SP, CO, RB, BX } from './items.js';

export const scene = new THREE.Scene(); scene.matrixWorldAutoUpdate = false;
const shell = buildShell(), lighter = makeLighter(1);
export const panels = shell.panels, meshes = {};

/* ---------- what is solid: boxes sorted into 4 m squares, so only a few are ever looked at ---------- */
const CELL = 4, grid = new Map(), ck = (i, k) => i * 4096 + k; let stamp = 0;
export function addSolid(b, o = {}) { const c = { x1: b[0], y1: b[1], z1: b[2], x2: b[3], y2: b[4], z2: b[5], off: false, seen: 0, cells: [], ...o }; for (let i = Math.floor((c.x1 - 0.5) / CELL); i <= Math.floor((c.x2 + 0.5) / CELL); i++) for (let k = Math.floor((c.z1 - 0.5) / CELL); k <= Math.floor((c.z2 + 0.5) / CELL); k++) { let a = grid.get(ck(i, k)); if (!a) grid.set(ck(i, k), a = []); a.push(c); c.cells.push(a); } all.add(c); return c; }
export function removeSolid(c) { for (const a of c.cells) { const i = a.indexOf(c); if (i >= 0) a.splice(i, 1); } all.delete(c); }
const all = new Set(), NONE = [];
export const solidsAt = (x, z) => grid.get(ck(Math.floor(x / CELL), Math.floor(z / CELL))) || NONE;
export function solidsIn(x1, z1, x2, z2, fn) { stamp++; for (let i = Math.floor(x1 / CELL); i <= Math.floor(x2 / CELL); i++) for (let k = Math.floor(z1 / CELL); k <= Math.floor(z2 / CELL); k++) for (const c of grid.get(ck(i, k)) || NONE) if (c.seen !== stamp) { c.seen = stamp; if (!c.off && fn(c)) return true; } return false; }
// first solid box along a ray: { t, c, axis } (axis 1 = top or bottom face)
export function rayBoxes(o, d, max, skip) {
  let best = null; const I = [1 / (d[0] || 1e-9), 1 / (d[1] || 1e-9), 1 / (d[2] || 1e-9)];
  for (const c of all) {
    if (c.off || (skip && skip(c))) continue; let lo = -1e9, hi = 1e9, ax = 0, a = (c.x1 - o[0]) * I[0], b = (c.x2 - o[0]) * I[0]; if (a > b) [a, b] = [b, a]; lo = a; hi = b;
    a = (c.y1 - o[1]) * I[1]; b = (c.y2 - o[1]) * I[1]; if (a > b) [a, b] = [b, a]; if (a > lo) { lo = a; ax = 1; } if (b < hi) hi = b; if (lo > hi) continue;
    a = (c.z1 - o[2]) * I[2]; b = (c.z2 - o[2]) * I[2]; if (a > b) [a, b] = [b, a]; if (a > lo) { lo = a; ax = 2; } if (b < hi) hi = b; if (lo > hi || lo < 0 || lo > max) continue;
    if (!best || lo < best.t) best = { t: lo, c, axis: ax };
  }
  return best;
}
// first wall or floor along a ray that can be decorated: { t, panel, a, b }
export function rayPanels(o, d, max) {
  let best = null;
  for (const p of Object.values(panels)) {
    const dn = d[0] * p.n[0] + d[1] * p.n[1] + d[2] * p.n[2]; if (dn > -1e-4) continue; const t = ((p.at[0] - o[0]) * p.n[0] + (p.at[1] - o[1]) * p.n[1] + (p.at[2] - o[2]) * p.n[2]) / dn; if (t < 0 || t > (best ? best.t : max)) continue;
    const q = [0, 1, 2].map(i => o[i] + d[i] * t - p.at[i]), a = q[0] * p.u[0] + q[1] * p.u[1] + q[2] * p.u[2], b = q[0] * p.v[0] + q[1] * p.v[1] + q[2] * p.v[2]; if (a < 0 || b < 0 || a > p.w || b > p.h || p.holes.some(h => a > h[0] && a < h[2] && b > h[1] && b < h[3])) continue;
    best = { t, panel: p, a, b };
  }
  return best;
}
export function sunlit(x, y, z) { return lighter.sunAt(x, y, z); }

/* ---------- solid things ---------- */
{ const P = POOL, B = 90; for (const b of [[-B, -2, -B, B, 0, P.z1], [-B, -2, P.z2, B, 0, B], [-B, -2, P.z1, P.x1, 0, P.z2], [P.x2, -2, P.z1, B, 0, P.z2]]) addSolid(b, { ground: true });
  addSolid([P.x1, -2, P.z1, P.x2, P.deep, P.z2], { poolBlock: true }); addSolid([P.x1, -2, P.z1, P.x1 + 0.7, -0.35, P.z2], { poolBlock: true }); addSolid([P.x1 + 0.7, -2, P.z1, P.x1 + 1.4, -0.72, P.z2], { poolBlock: true }); }
export const water = { ...POOL, y: POOL.water };
shell.colliders.forEach(b => addSolid(b, { house: true }));

/* ---------- paint ---------- */
function setFinish(p, id, upload = true) {
  const f = FINISH[id], old = FINISH[p.finish], g = p.arr, k = (old.size || 1) / (f.size || 1), r = (f.tint >> 16) & 255, gr = (f.tint >> 8) & 255, b = f.tint & 255;
  for (let i = p.start; i < p.start + p.count; i++) { g.uv[i * 2] *= k; g.uv[i * 2 + 1] *= k; g.col[i * 4] = r; g.col[i * 4 + 1] = gr; g.col[i * 4 + 2] = b; g.col[i * 4 + 3] = f.layer; }
  p.finish = id; if (upload) { const a = p.mesh.geometry.attributes; a.uv.addUpdateRange(p.start * 2, p.count * 2); a.uv.needsUpdate = true; a.color.addUpdateRange(p.start * 4, p.count * 4); a.color.needsUpdate = true; }
}
export function paint(key, id) { const p = panels[key]; if (!p || !FINISH[id] || p.finish === id) return false; setFinish(p, id); return true; }
export const panelKeys = (room, side) => Object.values(panels).filter(p => p.room === room && (!side || p.side === side)).map(p => p.key);

/* ---------- building the picture ---------- */
const life = { koi: null, flies: null, drops: null }, doorState = [], doorBones = Array.from({ length: BONES }, () => new THREE.Matrix4());
export async function buildWorld(renderer) {
  const grounds = buildGrounds(); Object.assign(shell.geos, grounds);
  // the saved light, or worked out here if the plan has changed since it was saved
  let light = null; const total = Object.values(shell.geos).reduce((s, g) => s + g.n * 4, 0);
  try { const b = await (await fetch('assets/light.bin')).arrayBuffer(); if (b.byteLength === total + 4 && new DataView(b).getUint32(0) === shellCode(shell)) light = new Uint8Array(b, 4); } catch (e) { /* worked out below */ }
  if (!light) { console.info('assets/light.bin is out of date: run "node tools/bake_light.mjs"'); light = bakeShell(shell, 16); }
  let at = 0;
  for (const [name, g] of Object.entries(shell.geos)) {
    const a = { pos: new Float32Array(g.pos), uv: new Float32Array(g.uv), col: new Uint8Array(g.col), light: light.slice(at, at += g.n * 4) }, b = new THREE.BufferGeometry(), A = (n, x, s) => b.setAttribute(n, new THREE.BufferAttribute(x, s));
    A('position', a.pos, 3); A('uv', a.uv, 2); A('color', a.col, 4); A('light', a.light, 4); b.setIndex(new THREE.BufferAttribute(new Uint16Array(g.idx), 1)); b.computeBoundingSphere();
    const m = meshes[name] = new THREE.Mesh(b, name === 'land' ? MAT.ground : name === 'water' ? MAT.water : MAT.world); m.matrixAutoUpdate = false; m.renderOrder = name === 'land' ? 5 : name === 'outside' ? 1 : name === 'water' ? 4 : 2; scene.add(m);
    for (const p of Object.values(panels)) if (p.geo === name) { p.arr = a; p.mesh = m; p.finish = p.room === 'outside' ? 'white' : ROOMS[p.room][p.side]; }
  }
  for (const p of Object.values(panels)) p.first = p.finish;
  glass(); signs(); doors(); garden(); sky(); shadowPicture(renderer);
}
function glass() {
  const b = meshes.glass = new Batch(scene, MAT.clear, 20);
  shell.glass.forEach(([x1, y1, z1, x2, y2, z2], i) => { const w = x1 === x2, pos = w ? [x1, y1, z1, x1, y1, z2, x1, y2, z2, x1, y2, z1] : [x1, y1, z1, x2, y1, z1, x2, y2, z1, x1, y2, z1]; b.add(i, { pos: new Float32Array(pos), uv: null, col: new Uint8Array([0, 1, 2, 3].flatMap(k => [205, 228, 240, k > 1 ? 74 : 40])), light: new Uint8Array([0, 1, 2, 3].flatMap(() => [185, 0, 0, 0])), idx: [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2] }); });
}
function signs() {
  const uniq = [...new Map(shell.signs.map(s => [s.text + s.color, s])).values()], cv = document.createElement('canvas'), W = 256, H = 64; cv.width = W * 4; cv.height = H * 8; const x = cv.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle';
  uniq.forEach((s, i) => { const px = i % 4 * W, py = Math.floor(i / 4) * H; x.fillStyle = '#' + s.color.toString(16).padStart(6, '0'); x.fillRect(px, py, W, H); x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 3; x.strokeRect(px + 5, py + 5, W - 10, H - 10); x.fillStyle = '#fff'; let f = 34; do x.font = `800 ${f--}px Manrope, system-ui, sans-serif`; while (x.measureText(s.text).width > W - 34); x.fillText(s.text, px + W / 2, py + H / 2 + 2); });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; MAT.sign.uniforms.uSign.value = t;
  const pos = [], uv = [], idx = []; for (const s of shell.signs) { const i = uniq.findIndex(q => q.text === s.text && q.color === s.color), w = s.big ? 0.72 : 0.62, h = w / 4, r = [s.n[2], 0, -s.n[0]], k = pos.length / 3, u = i % 4 / 4, v = 1 - Math.floor(i / 4) / 8; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(s.p[0] + r[0] * a * w, s.p[1] + b * h, s.p[2] + r[2] * a * w); uv.push(u + (a + 1) / 8, v - (1 - b) / 16); } idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); const m = meshes.signs = new THREE.Mesh(g, MAT.sign); m.matrixAutoUpdate = false; m.renderOrder = 3; scene.add(m);
}
// Every outside door is a pair of solid coloured leaves with brass handles that swing outwards as you walk up
function doors() {
  const root = grp(), nodes = [];
  shell.doors.forEach(d => { const w = (d.b - d.a) / 2, h = d.y2 - d.y1, c = new THREE.Color(d.color).convertLinearToSRGB().getHex(), dark = ((c >> 16 & 255) * 0.74 << 16) | ((c >> 8 & 255) * 0.74 << 8) | (c & 255) * 0.74, base = d.color; const dk = ((base >> 16 & 255) * 0.72 << 16) | ((base >> 8 & 255) * 0.72 << 8) | ((base & 255) * 0.72);
    const leaves = [-1, 1].map(s => { const g = grp(); root.add(g); nodes.push(g); const cx = -s * w / 2; bx(g, w - 0.01, h - 0.03, 0.06, base, cx, 0.015, 0, { round: false }); for (const z of [-0.033, 0.033]) { bx(g, w * 0.62, h * 0.34, 0.012, dk, cx, h * 0.12, z, { round: false }); bx(g, w * 0.62, h * 0.38, 0.012, dk, cx, h * 0.52, z, { round: false }); bx(g, 0.035, 0.42, 0.05, 0xe2b862, -s * (w - 0.12), h * 0.36, z * 2, { round: false }); } return g; });
    const col = addSolid([d.a, d.y1, d.mid - 0.05, d.b, d.y2, d.mid + 0.05], { door: true }); doorState.push({ d, w, col, x: (d.a + d.b) / 2, z: d.mid, t: 0, i: nodes.length - 2 }); });
  const mesh = movingMesh(meltTree(root, nodes).moving, doorBones, [0.95, 0.42, 0.45]); mesh.renderOrder = 2; scene.add(mesh); meshes.doors = mesh; setDoors();
}
const Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
function setDoors() { for (const s of doorState) { const e = s.t * s.t * (3 - 2 * s.t); [-1, 1].forEach((k, j) => doorBones[s.i + j].compose(V.set(s.x + k * s.w, s.d.y1, s.z), Q.setFromAxisAngle(Y, k * s.d.dir * -1.75 * e), ONE)); } }
// returns true while something is moving
export function updateDoors(dt, p) {
  let moved = false;
  for (const s of doorState) { const near = p && Math.abs(p.y - s.d.y1) < 1.5 && Math.hypot(p.x - s.x, p.z - s.z) < 2.6, to = near ? 1 : 0; if (s.t === to) continue; s.t += Math.sign(to - s.t) * Math.min(Math.abs(to - s.t), dt * 2.4); s.col.off = s.t > 0.25; moved = true; if (s.t === to && meshes.onDoor) meshes.onDoor(near); }
  if (moved) setDoors(); return moved;
}
function garden() {
  // in patches of 24 m, so that those out of view are never drawn
  const { out, solid } = plantGarden(), parts = {}, soft = meshes.soft = new Batch(scene, MAT.clear, 12); meshes.garden = parts;
  const join = l => { let v = 0, i = 0; for (const g of l) { v += g.pos.length / 3; i += g.idx.length; } const o = { pos: new Float32Array(v * 3), uv: new Float32Array(v * 2), col: new Uint8Array(v * 4), light: new Uint8Array(v * 4), idx: new Uint32Array(i) }; v = i = 0; for (const g of l) { o.pos.set(g.pos, v * 3); o.uv.set(g.uv, v * 2); o.col.set(g.col, v * 4); o.light.set(g.light, v * 4); for (let k = 0; k < g.idx.length; k++) o.idx[i + k] = g.idx[k] + v; v += g.pos.length / 3; i += g.idx.length; } return o; }, lists = {};
  for (const o of out) (lists[Math.floor((o.x + 4) / 24) + ',' + Math.floor((o.z + 12) / 24)] ||= []).push(standing(o.geo, o.x, o.y, o.z, o.rot, { room: null, sun: sunlit(o.x, o.y + o.h * 0.75, o.z), h: o.h }));
  for (const k in lists) { parts[k] = new Batch(scene, MAT.world, 3); parts[k].add('fixed', join(lists[k])); } solid.forEach(b => addSolid(b, { garden: true }));
  // koi and butterflies: one draw each, whatever their number
  const fish = grp(), fn = [0xf26b1d, 0xfafafa, 0xf2a03d, 0xe8e2d4, 0xf26b1d, 0xd83a2a].map((c, i) => { const f = grp(); fish.add(f); part(f, SP(0.1, 8, 6), c, 0, 0, 0, { s: [0.55, 0.12, 1.6] }); if (i % 2) part(f, SP(0.06, 6, 4), 0xf26b1d, 0, 0.008, 0.04, { s: [0.7, 0.12, 1.3] }); part(f, CO(0.07, 0.12, 4), c, 0, 0, -0.2, { rx: -Math.PI / 2, s: [1, 1, 0.12] }); return f; });
  life.koi = movingMesh(meltTree(fish, fn).moving, fn.map(() => new THREE.Matrix4()), [1, 0.8, 0.2]); life.koi.renderOrder = 6; scene.add(life.koi);
  const fl = grp(), wn = []; for (let i = 0; i < 4; i++) for (const s of [1, -1]) { const w = grp(); fl.add(w); wn.push(w); const g = new THREE.CircleGeometry(0.07, 6); g.scale(1, 1.3, 1); g.translate(0.07, 0, 0); g.rotateX(-Math.PI / 2); if (s < 0) g.scale(-1, 1, 1); part(w, g, 0, 0, 0, 0, { mat: { c: [0xf29a2e, 0xf5d26b, 0x52c8e0, 0xe86d6d][i], two: true } }); }
  life.flies = movingMesh(meltTree(fl, wn).moving, wn.map(() => new THREE.Matrix4()), [1, 0.5, 0]); scene.add(life.flies);
  const n = 150 + 60, pos = new Float32Array(n * 3), seed = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const fly = i >= 150; pos.set(fly ? [i % 3 ? 19 + Math.random() * 25 : -32 + Math.random() * 12, 0.4 + Math.random() * 1.4, -15 + Math.random() * 36] : [FOUNT[0], 0, FOUNT[1]], i * 3); seed.set([Math.random(), Math.random(), Math.random(), fly ? 1 : 0], i * 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 4)); life.drops = new THREE.Points(g, MAT.drops); life.drops.frustumCulled = false; life.drops.matrixAutoUpdate = false; life.drops.renderOrder = 25; scene.add(life.drops);
}
const E3 = new THREE.Euler();
// returns true if any garden animals are close enough to see
export function updateLife(t, cam, day) {
  const near = (x, z, r) => (cam.x - x) ** 2 + (cam.z - z) ** 2 < r * r, k = life.koi.visible = near(POND[0], POND[1], 26), f = life.flies.visible = day && near(31, 2, 34), d = near(FOUNT[0], FOUNT[1], 34); life.drops.visible = d || !day; life.drops.geometry.setDrawRange(d ? 0 : 150, d ? (day ? 150 : 210) : 60);
  if (k) life.koi.bones.forEach((m, i) => { const s = i % 2 ? 1 : -1, a = t * (0.22 + i % 3 * 0.07) * s + i * 1.3, r = 0.5 + i * 0.25; m.compose(V.set(POND[0] + Math.cos(a) * r, 0.25, POND[1] + Math.sin(a) * r), Q.setFromAxisAngle(Y, Math.atan2(-Math.sin(a) * s, Math.cos(a) * s) + Math.sin(t * 6 + i) * 0.1), ONE); });
  if (f) for (let i = 0; i < 4; i++) { const [cx, cz] = [[22.5, 6.6], [37, 6], [24, 13], [40, 1.5]][i], a = t * (0.35 + i % 3 * 0.12) + i * 2.3, x = cx + Math.cos(a) * 1.5 + Math.sin(a * 2.3) * 0.5, z = cz + Math.sin(a * 1.3) * 1.1, h = Math.atan2(-Math.sin(a) * 1.5, Math.cos(a * 1.3) * 1.43), w = Math.sin(t * 22 + i) * 0.95; for (const s of [0, 1]) life.flies.bones[i * 2 + s].compose(V.set(x, 0.9 + Math.sin(t * 1.7 + i) * 0.3, z), Q.setFromEuler(E3.set(0, h, s ? -w : w, 'YXZ')), ONE); }
  return k || f || life.drops.visible;
}
let skies = {};
function sky() { const g = new THREE.SphereGeometry(500, 28, 14), m = meshes.sky = new THREE.Mesh(g, MAT.sky); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = 10; scene.add(m); }
/* ---------- day and evening ---------- */
export function setTime(evening) {
  const k = evening ? 'e' : 'd'; MAT.sky.uniforms.uSky.value = skies[k] || (skies[k] = skyTexture(evening)); U.uNight.value = evening ? 1 : 0;
  if (evening) { U.uAmb.value.set(0.24, 0.28, 0.44); U.uSun.value.set(0.10, 0.11, 0.19); U.uLamp.value.set(0.70, 0.55, 0.37); U.uFog.value.set(0.46, 0.38, 0.47); }
  else { U.uAmb.value.set(0.80, 0.83, 0.88); U.uSun.value.set(0.50, 0.44, 0.33); U.uLamp.value.set(0.16, 0.14, 0.10); U.uFog.value.set(0.80, 0.89, 0.93); }
}
/* ---------- the shadow picture on the ground, drawn once and again only when something outdoors changes ---------- */
const flatScene = new THREE.Scene(), flatCam = new THREE.Camera(); let maskRT = null; export const casters = new Set();
export function shadowPicture(renderer) {
  if (!maskRT) { maskRT = new THREE.WebGLRenderTarget(1024, 1024, { depthBuffer: false, samples: 4, generateMipmaps: false }); U.uMask.value = maskRT.texture; }
  while (flatScene.children.length) flatScene.remove(flatScene.children[0]);
  const put = g => { const m = new THREE.Mesh(g, MAT.flat); m.frustumCulled = false; flatScene.add(m); }; put(meshes.outside.geometry); for (const b of Object.values(meshes.garden)) if (b.mesh) put(b.mesh.geometry); for (const b of casters) if (b.mesh && b.recs.size) put(b.mesh.geometry);
  const col = new THREE.Color(); renderer.getClearColor(col); renderer.setRenderTarget(maskRT); renderer.setClearColor(0xffffff, 1); renderer.clear(); renderer.render(flatScene, flatCam); renderer.setRenderTarget(null); renderer.setClearColor(col, 1);
}
// Only draw what can be seen from here: upstairs rooms are hidden while you are downstairs, and the other way round,
// except from the hall and landing (the stairs are open) and from outside.
export function cull(cam) { const r = roomAt(cam.x, cam.y - 1, cam.z), open = !r || r.id === 'hall' || r.id === 'landing', far = !r && Math.hypot(Math.max(0, HOUSE.x1 - cam.x, cam.x - HOUSE.x2), Math.max(0, HOUSE.z1 - cam.z, cam.z - HOUSE.z2)) > 24; meshes.ground.visible = open || r.y === G; meshes.upper.visible = open || r.y === UP; return { room: r, floor: open ? null : r.y, far }; }
