// Melts an item (a tree of little shapes) down into plain lists of points, once per kind of item:
//   still  - the parts that never move, which join the big mesh of their room
//   clear  - glass and water you can see through
//   moving - parts that move, each point tagged with the part (bone) it belongs to
import * as THREE from 'three';
import { BONES } from './render.js';
import { LAMPS, OUT_LAMPS, SUN } from './plan.js';
import { LIGHT_SCALE } from './shell.js';

const cache = new Map(), M = new THREE.Matrix4(), N = new THREE.Matrix3(), v = new THREE.Vector3(), n = new THREE.Vector3();
const list = () => ({ pos: [], nor: [], uv: [], col: [], glow: [], bone: [], idx: [] });
const trs = o => [...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray()];

// The parts that move: a pet's body, legs, head...; or whatever an item's own tick() changes
function movers(root) {
  const u = root.userData;
  if (u.rig) return [root, u.rig, ...(u.legs || []), u.head, u.tail, ...(u.ears || []), ...(u.wings || [])].filter(Boolean);
  if (!u.tick) return [];
  const all = []; root.traverse(o => { if (o !== root) all.push(o); }); const before = all.map(trs), moved = new Set();
  for (const t of [0.37, 1.91]) { u.tick(t, 0.1); all.forEach((o, i) => { if (trs(o).some((q, k) => Math.abs(q - before[i][k]) > 1e-5)) moved.add(o); }); }
  all.forEach((o, i) => { const b = before[i]; o.position.fromArray(b, 0); o.quaternion.fromArray(b, 3); o.scale.fromArray(b, 7); });
  return all.filter(o => moved.has(o)).slice(0, BONES);
}
function addMesh(out, mesh, mtx, bone) {
  const g = mesh.geometry, m = mesh.material, P = g.attributes.position, Q = g.attributes.normal, T = g.attributes.uv, ix = g.index, flip = mtx.determinant() < 0; N.getNormalMatrix(mtx);
  const color = c => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
  const put = (i, c, s) => {
    v.fromBufferAttribute(P, i).applyMatrix4(mtx); n.fromBufferAttribute(Q, i).applyMatrix3(N).normalize().multiplyScalar(s); let k = m.metal ? 0.72 + 0.4 * Math.abs(n.y) + 0.1 * n.x : 1;
    out.pos.push(v.x, v.y, v.z); out.nor.push(n.x, n.y, n.z); out.uv.push(m.layer ? T.getX(i) * 1.2 / m.size : 0, m.layer ? -T.getY(i) * 2.1 / m.size : 0); out.col.push(...color(c).map(q => Math.min(255, q * k)), m.a ? m.a * 255 : m.layer || 0); out.glow.push((m.glow || 0) * 255); out.bone.push(bone);
    return out.pos.length / 3 - 1;
  };
  const count = ix ? ix.count : P.count, at = k => ix ? ix.getX(k) : k;
  for (const s of m.two ? [1, -1] : [1]) {
    const map = new Map(), one = (i, c) => { if (m.stripes) return put(i, c, s); let j = map.get(i); if (j === undefined) map.set(i, j = put(i, c, s)); return j; }, back = flip !== (s < 0);
    for (let k = 0; k < count; k += 3) { const a = at(k), b = at(k + 1), c = at(k + 2), col = m.stripes ? m.stripes[Math.floor((T.getX(a) + T.getX(b) + T.getX(c)) / 3 * m.stripes.length * 0.999) % m.stripes.length] : m.c ?? 0xffffff, q = [one(a, col), one(b, col), one(c, col)]; out.idx.push(q[0], back ? q[2] : q[1], back ? q[1] : q[2]); }
  }
}
const pack = o => o.idx.length ? { pos: new Float32Array(o.pos), nor: new Float32Array(o.nor), uv: new Float32Array(o.uv), col: new Uint8Array(o.col), glow: new Uint8Array(o.glow), idx: new Uint32Array(o.idx) } : null;
export function meltTree(root, nodes = movers(root)) {
  root.updateMatrixWorld(true); const still = list(), clear = list(), moving = list(), box = new THREE.Box3(), inv = nodes.map(o => o.matrixWorld.clone().invert());
  root.traverse(o => {
    if (!o.isMesh) return; o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
    let a = o; while (a && !nodes.includes(a)) a = a.parent; const b = a ? nodes.indexOf(a) : -1;
    if (b >= 0) addMesh(moving, o, M.multiplyMatrices(inv[b], o.matrixWorld), b); else addMesh(o.material.a && o.material.a < 1 ? clear : still, o, o.matrixWorld, 0);
  });
  let mv = null;
  if (moving.idx.length) { const k = moving.bone.length, nor = new Int8Array(k * 4), bone = new Uint8Array(k * 4), col = new Uint8Array(moving.col); for (let i = 0; i < k; i++) { for (let c = 0; c < 3; c++) nor[i * 4 + c] = Math.round(moving.nor[i * 3 + c] * 127); bone[i * 4] = moving.bone[i]; bone[i * 4 + 1] = moving.glow[i]; } mv = { pos: new Float32Array(moving.pos), nor, col, bone, idx: new Uint32Array(moving.idx) }; }
  return { still: pack(still), clear: pack(clear), moving: mv, bounds: { minX: box.min.x, maxX: box.max.x, minZ: box.min.z, maxZ: box.max.z, h: box.max.y } };
}
export function modelOf(d) { let m = cache.get(d.id); if (!m) { const root = d.build(); m = meltTree(root); root.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); m.wholeMoves = !!root.userData.rig; cache.set(d.id, m); } return m; }
export const boundsOf = d => modelOf(d).bounds;
// A living copy of an item whose parts move: the tree is kept only to work out where the parts are
export function puppet(d) { const root = d.build(), nodes = movers(root); root.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); root.updateMatrixWorld(true); return { root, bones: nodes.map(o => o.matrixWorld), tick: root.userData.tick || null, parts: root.userData }; }
// All of an item as one moving thing with a single bone, for the ghost shown while placing it
const ghosts = new Map();
export function ghostOf(d) { let g = ghosts.get(d.id); if (!g) { const root = d.build(); const all = meltTree(root, [root]); ghosts.set(d.id, g = all.moving); } return g; }

/* ---------- light for something standing at a place ---------- */
// env = { room, sun }: sun = how much of the sun reaches it (0..1)
export function lampsFor(room, x, z) { return room ? LAMPS.filter(l => l.room === room) : OUT_LAMPS.filter(l => Math.hypot(l[0] - x, l[2] - z) < 9).map(([x, y, z]) => ({ x, y, z, out: true })); }
export function envAt(room, sun, x, y, z) { let lamp = room ? 0.16 : 0.03; for (const l of lampsFor(room, x, z)) { const d2 = (l.x - x) ** 2 + (l.y - y) ** 2 + (l.z - z) ** 2; lamp += l.out ? 0.8 / (1 + 0.14 * d2) : 0.95 / (1 + 0.04 * d2); } return [room ? 0.9 : 0.96, sun, Math.min(1.2, lamp)]; }
const byte = q => q > 1 ? 255 : q < 0 ? 0 : q * 255;
// Turns a model's list into world positions with light, ready for a Batch
export function standing(g, x, y, z, rot, env, clear = false) {
  const k = g.pos.length / 3, pos = new Float32Array(k * 3), light = new Uint8Array(k * 4), c = Math.cos(rot), s = Math.sin(rot), lamps = lampsFor(env.room, x, z), base = env.room ? 0.97 : 0.98, hi = env.h || 1;
  for (let i = 0; i < k; i++) {
    const a = i * 3, px = g.pos[a] * c + g.pos[a + 2] * s + x, py = g.pos[a + 1] + y, pz = -g.pos[a] * s + g.pos[a + 2] * c + z, nx = g.nor[a] * c + g.nor[a + 2] * s, ny = g.nor[a + 1], nz = -g.nor[a] * s + g.nor[a + 2] * c; pos[a] = px; pos[a + 1] = py; pos[a + 2] = pz;
    let lamp = env.room ? 0.16 : 0.03; for (const l of lamps) { const dx = l.x - px, dy = l.y - py, dz = l.z - pz, d2 = dx * dx + dy * dy + dz * dz, q = Math.max(0, (dx * nx + dy * ny + dz * nz) / Math.sqrt(d2)); lamp += l.out ? 0.95 * q / (1 + 0.14 * d2) : (0.32 + 0.68 * q) / (1 + 0.04 * d2); }
    const low = 0.88 + 0.12 * Math.min(1, g.pos[a + 1] / Math.min(0.5, hi)), j = i * 4;
    light[j] = byte(base * low * (0.89 + 0.13 * ny + 0.05 * nx) / LIGHT_SCALE); light[j + 1] = byte(env.sun * Math.max(0, nx * SUN[0] + ny * SUN[1] + nz * SUN[2])); light[j + 2] = byte(Math.min(1.25, lamp * low) / LIGHT_SCALE); light[j + 3] = clear ? 0 : g.glow[i];
  }
  return { pos, uv: g.uv, col: g.col, light, idx: g.idx };
}
// A soft round patch on a surface: a shadow under furniture, or (night only) the light of a lamp
export function patch(x, y, z, rx, rz, rot, rgb, alpha, glow = 0) {
  const c = Math.cos(rot), s = Math.sin(rot), pos = [], uv = []; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x + a * rx * c + b * rz * s, y, z - a * rx * s + b * rz * c); uv.push(a, b); }
  const f = q => [0, 1, 2, 3].flatMap(() => q); return { pos: new Float32Array(pos), uv: new Float32Array(uv), col: new Uint8Array(f([...rgb, alpha * 255])), light: new Uint8Array(f([255 / LIGHT_SCALE, 0, 0, glow])), idx: [0, 2, 1, 0, 3, 2] };
}
