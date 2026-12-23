// Things you can place, move and delete; pets that wander; and saving it all.
import * as THREE from 'three';
import { DEF, part, grp } from './items.js';
import { modelOf, boundsOf, puppet, ghostOf, standing, patch, envAt, meltTree } from './model.js';
import { Batch, MAT, movingMesh, isTablet } from './render.js';
import { ROOMS, U as UP, G, roomAt } from './plan.js';
import { scene, meshes, addSolid, removeSolid, solidsAt, solidsIn, rayBoxes, sunlit, water, casters, panels, paint } from './world.js';
import { P, state, camera, wake, rayAt, pointer } from './player.js';

export const placed = new Map(); let nextKey = 1; const zones = new Map();
export const on = { change() {}, toast() {}, bars() {}, outdoors() {}, placed() {} };
const PI = Math.PI, sc = r => [Math.cos(r), Math.sin(r)];
// world box of a local box on an item turned by rot
function worldBox(b, x, y, z, rot) { const [c, s] = sc(rot); let x1 = 1e9, x2 = -1e9, z1 = 1e9, z2 = -1e9; for (const [px, pz] of [[b[0], b[2]], [b[3], b[2]], [b[0], b[5]], [b[3], b[5]]]) { const rx = px * c + pz * s, rz = -px * s + pz * c; x1 = Math.min(x1, rx); x2 = Math.max(x2, rx); z1 = Math.min(z1, rz); z2 = Math.max(z2, rz); } return [x + x1, y + b[1], z + z1, x + x2, y + b[4], z + z2]; }
export function boxOf(d, x, y, z, rot) { const b = boundsOf(d); return worldBox([b.minX, 0, b.minZ, b.maxX, b.h, b.maxZ], x, y, z, rot); }
function solidParts(d, x, y, z, rot) {
  if (d.cols) return d.cols.map(b => [worldBox(b, x, y, z, rot), { pen: b[6] === 'pen', surface: b[6] === 'surface' }]);
  if (!d.solid) return []; const b = boxOf(d, x, y, z, rot); return [[[b[0] + 0.03, y, b[2] + 0.03, b[3] - 0.03, y + (d.colH ?? boundsOf(d).h), b[5] - 0.03], {}]];
}
const E = 0.02, touching = (b, c) => b[3] - E > c.x1 && b[0] + E < c.x2 && b[5] - E > c.z1 && b[2] + E < c.z2 && b[4] - E > c.y1 && b[1] + E < c.y2;
const blocks = (d, c) => !(d.floats && (c.ground || c.poolBlock)) && !(d.pet && c.pen);
const hits = (b, d) => solidsIn(b[0], b[2], b[3], b[5], c => blocks(d, c) && touching(b, c));
const onYou = b => state.mode === 'walk' && P.pos.x + P.r > b[0] && P.pos.x - P.r < b[3] && P.pos.z + P.r > b[2] && P.pos.z - P.r < b[5] && P.pos.y < b[4] && P.pos.y + P.h > b[1];
export function fits(d, x, y, z, rot) { if (d.cols) { for (const [b, o] of solidParts(d, x, y, z, rot)) if (hits(b, d) || (!o.surface && onYou(b))) return false; return !(d.pen && onYou(boxOf(d, x, y, z, rot))); } const b = boxOf(d, x, y, z, rot); return !hits(b, d) && !(d.solid && onYou(b)); }
const overWater = (x, z) => x > water.x1 && x < water.x2 && z > water.z1 && z < water.z2;
// the highest thing under (x, z) that this item may stand on
export function supportAt(x, z, maxY, d) {
  if (d && d.floats && overWater(x, z) && water.y <= maxY + 0.2) return water.y; let best = null;
  for (const c of solidsAt(x, z)) { if (c.off || c.poolBlock || (c.item && !(d && d.small) && !c.surface)) continue; if (x < c.x1 || x > c.x2 || z < c.z1 || z > c.z2) continue; if (c.y2 <= maxY + 1e-3 && (best === null || c.y2 > best)) best = c.y2; } return best;
}

/* ---------- putting things into the world ---------- */
function zone(room, x, z) { const k = room ? room.id : 'out' + Math.floor(x / 16) + ',' + Math.floor(z / 16); let q = zones.get(k); if (!q) { zones.set(k, q = new Batch(scene, MAT.world, 2)); q.room = room; if (!room) casters.add(q); } return q; }
function show(r) {
  const d = r.def, m = modelOf(d), room = roomAt(r.x, r.y + 0.1, r.z), b = m.bounds, sun = sunlit(r.x, r.y + b.h * 0.65 + 0.05, r.z), env = { room: room && room.id, sun: room ? sun * 0.8 : sun, h: b.h }; r.room = room; r.zone = zone(room, r.x, r.z);
  if (m.still) r.zone.add(r.key, standing(m.still, r.x, r.y, r.z, r.rot, env)); if (m.clear) meshes.soft.add('c' + r.key, standing(m.clear, r.x, r.y, r.z, r.rot, env, true));
  const w = b.maxX - b.minX, l = b.maxZ - b.minZ, [c, s] = sc(r.rot), cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2, px = r.x + cx * c + cz * s, pz = r.z - cx * s + cz * c;
  if (!d.pet && !d.floats && b.h > 0.06 && w < 5) meshes.soft.add('s' + r.key, patch(px, r.y + (d.small ? 0.006 : 0.03), pz, w * 0.62 + 0.09, l * 0.62 + 0.09, r.rot, [24, 20, 26], room ? 0.42 : 0.3));
  if (d.light) meshes.soft.add('l' + r.key, patch(px, r.y + 0.034, pz, d.light > 1 ? 1.7 : 0.8, d.light > 1 ? 1.7 : 0.8, 0, [255, 196, 112], 0.42, 255));
  if (m.moving) { if (!r.puppet) { r.puppet = puppet(d); r.mesh = movingMesh(m.moving, r.puppet.bones, [0.9, 0, 0.5]); r.mesh.renderOrder = 3; scene.add(r.mesh); } r.mesh.env = envAt(env.room, env.sun, r.x, r.y + b.h * 0.6, r.z); r.puppet.root.position.set(r.x, r.y, r.z); r.puppet.root.rotation.y = r.rot; r.puppet.root.updateMatrixWorld(true); }
  if (!room) on.outdoors();
}
function hide(r) { if (r.zone) r.zone.remove(r.key); for (const k of 'csl') meshes.soft.remove(k + r.key); if (!r.room) on.outdoors(); }
const solidify = r => { r.cols = solidParts(r.def, r.x, r.y, r.z, r.rot).map(([b, o]) => addSolid(b, { item: r, ...o })); }, unsolidify = r => { (r.cols || []).forEach(removeSolid); r.cols = []; };
export function spawn(d, x, y, z, rot) { const r = { key: nextKey++, def: d, x, y, z, rot }; if (d.pet) r.pet = { state: 'idle', timer: 1 + Math.random() * 3, home: { x, z }, heading: rot, y, phase: 0, seed: Math.random() * 6, jump: 0, excite: 0 }; show(r); solidify(r); placed.set(r.key, r); if (d.pet) findPen(r); return r; }
export function remove(r) { hide(r); unsolidify(r); if (r.mesh) scene.remove(r.mesh); placed.delete(r.key); if (r.def.pen) for (const q of placed.values()) if (q.pet) findPen(q); wake(); }
export function moveTo(r, x, y, z, rot) { const dx = x - r.x, dy = y - r.y, dz = z - r.z, inside = r.def.pen ? [...placed.values()].filter(q => q.pet && q.pet.pen === r) : []; hide(r); unsolidify(r); Object.assign(r, { x, y, z, rot }); if (r.pet) Object.assign(r.pet, { y, home: { x, z }, heading: rot, state: 'idle', timer: 1.5, follow: false }); show(r); solidify(r); inside.forEach(q => { const o = q.puppet.root.position; moveTo(q, o.x + dx, q.pet.y + dy, o.z + dz, q.pet.heading); }); if (r.pet) findPen(r); wake(); }
export function clearAll() { deselect(); for (const r of [...placed.values()]) remove(r); }

/* ---------- placing ---------- */
export let placing = null, selected = null; const ghostM = new THREE.Matrix4(), GQ = new THREE.Quaternion(), GY = new THREE.Vector3(0, 1, 0), GV = new THREE.Vector3(), G1 = new THREE.Vector3(1, 1, 1);
const turn = d => d.rot90 || d.solid ? PI / 2 : PI / 4, quarter = r => Math.round(r / (PI / 2)) * PI / 2;
export function startPlacing(d, from = null) {
  if (placing) cancelPlacing(); deselect(); const mesh = movingMesh(ghostOf(d), [ghostM], [1, 0.3, 0.4]); mesh.renderOrder = 7; scene.add(mesh);
  placing = { def: d, from, mesh, rot: from ? from.rot : quarter(P.yaw), turned: !!from, ok: false, pin: null, x: 0, y: 0, z: 0 }; if (from) { hide(from); unsolidify(from); if (from.mesh) from.mesh.visible = false; } updateGhost(); on.bars(); wake();
}
function aimPoint(d) {
  const [o, v] = placing.pin || rayAt(...(isTablet || !pointer.used ? [innerWidth / 2, innerHeight * 0.56] : [pointer.x, pointer.y])), skip = c => c.door || c.poolBlock || c === null || (c.item && !(d.small || c.surface)); let h = rayBoxes(o, v, 16, skip);
  if (d.floats && v[1] < 0) { const t = (water.y - o[1]) / v[1]; if (t > 0 && (!h || t < h.t + 0.3) && overWater(o[0] + v[0] * t, o[2] + v[2] * t)) return { x: o[0] + v[0] * t, y: water.y, z: o[2] + v[2] * t }; }
  const t = h ? h.t : 5, p = { x: o[0] + v[0] * t, y: o[1] + v[1] * t, z: o[2] + v[2] * t, wall: null }; if (h && h.axis !== 1) { const k = h.axis === 0 ? 'x' : 'z', s = v[h.axis] > 0 ? -1 : 1; p[k] += s * 0.05; p.wall = h.axis === 0 ? s * PI / 2 : s > 0 ? 0 : PI; if (Math.abs(p[k] - o[h.axis]) < 0.05) p.wall = null; } return p;
}
export function updateGhost() {
  const g = placing; if (!g) return; const d = g.def, p = aimPoint(d); if (p.wall !== null && p.wall !== undefined && !g.turned && !d.small && !d.pet) g.rot = p.wall; const y = supportAt(p.x, p.z, p.y + 0.06, d); let x = p.x, z = p.z, ok = y !== null;
  // if it overlaps a wall or something else, slide it out the shortest way
  if (ok && !d.pet) for (let i = 0; i < 5; i++) { const b = boxOf(d, x, y, z, g.rot); let c = null; if (!solidsIn(b[0], b[2], b[3], b[5], q => blocks(d, q) && !q.surface && touching(b, q) && (c = q))) break; const m = [c.x1 - b[3], c.x2 - b[0], c.z1 - b[5], c.z2 - b[2]], k = m.reduce((s, v, j) => Math.abs(v) < Math.abs(m[s]) ? j : s, 0); if (Math.abs(m[k]) > 1.6) break; if (k < 2) x += m[k]; else z += m[k]; }
  if (ok) { const y2 = supportAt(x, z, y + 0.06, d); ok = y2 !== null && Math.abs(y2 - y) < 0.05 && fits(d, x, y, z, g.rot); }
  Object.assign(g, { x, y: y ?? p.y, z, ok }); ghostM.compose(GV.set(x, g.y, z), GQ.setFromAxisAngle(GY, g.rot), G1); g.mesh.tint = ok ? [0.15, 0.85, 0.6, 0.22] : [0.95, 0.15, 0.1, 0.6];
}
export const pinGhost = (x, y) => { if (placing) { placing.pin = rayAt(x, y); updateGhost(); wake(); } };
export function turnGhost(k = 1) { if (placing) { placing.rot += k * turn(placing.def); placing.turned = true; updateGhost(); wake(); } }
export function commitPlacing() {
  const g = placing; if (!g) return false; updateGhost(); if (!g.ok) { on.toast('There is no room for it here. Try another spot.'); return false; } scene.remove(g.mesh); placing = null; let r;
  if (g.from) { r = g.from; if (r.mesh) r.mesh.visible = true; moveTo(r, g.x, g.y, g.z, g.rot); } else r = spawn(g.def, g.x, g.y, g.z, g.rot); on.bars(); on.change(); on.placed(r); wake(); return true;
}
export function cancelPlacing() { const g = placing; if (!g) return; scene.remove(g.mesh); placing = null; if (g.from) { if (g.from.mesh) g.from.mesh.visible = true; show(g.from); solidify(g.from); } on.bars(); wake(); }

/* ---------- choosing something already placed ---------- */
export function pick(o, v, max = 30) {
  let best = null; for (const r of placed.values()) { const p = r.pet ? r.puppet.root.position : r, rot = r.pet ? r.pet.heading : r.rot, b = boundsOf(r.def), [c, s] = sc(-rot), ox = o[0] - p.x, oz = o[2] - p.z, L = [ox * c + oz * s, o[1] - p.y, -ox * s + oz * c], D = [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c]; let lo = 0, hi = best ? best.t : max; const m = r.def.small || r.pet ? 0.06 : 0;
    for (const [i, a, e] of [[0, b.minX - m, b.maxX + m], [1, 0, b.h + m], [2, b.minZ - m, b.maxZ + m]]) { let t1 = (a - L[i]) / (D[i] || 1e-9), t2 = (e - L[i]) / (D[i] || 1e-9); if (t1 > t2) [t1, t2] = [t2, t1]; lo = Math.max(lo, t1); hi = Math.min(hi, t2); } if (lo <= hi && lo > 0) best = { t: lo, r }; } return best;
}
let ring = null; const ringM = new THREE.Matrix4(), hearts = { t: 0, m: null, at: null };
function makeMarks() {
  const g = grp(), geo = new THREE.RingGeometry(0.93, 1, 40); part(g, geo, 0, 0, 0, 0, { rx: -PI / 2, mat: { c: 0x3fd6ee, glow: 1, two: true } }); ring = movingMesh(meltTree(g, [g]).moving, [ringM], [1, 0, 0]); ring.visible = false; ring.renderOrder = 8; scene.add(ring);
  const s = new THREE.Shape(); s.moveTo(0, -0.09); s.bezierCurveTo(-0.16, 0.02, -0.1, 0.12, -0.045, 0.1); s.bezierCurveTo(-0.01, 0.09, 0, 0.06, 0, 0.05); s.bezierCurveTo(0, 0.06, 0.01, 0.09, 0.045, 0.1); s.bezierCurveTo(0.1, 0.12, 0.16, 0.02, 0, -0.09); const h = grp(), hs = [0, 1, 2].map(() => { const q = grp(); h.add(q); part(q, new THREE.ShapeGeometry(s, 5), 0, 0, 0, 0, { mat: { c: 0xff5a7a, glow: 1, two: true } }); return q; }); hearts.m = movingMesh(meltTree(h, hs).moving, hs.map(() => new THREE.Matrix4()), [1, 0, 0]); hearts.m.visible = false; scene.add(hearts.m);
}
export function select(r) { selected = r; if (r.pet) { r.pet.jump = 1; r.pet.excite = 2; hearts.t = 1.6; hearts.at = r; } on.bars(); wake(); }
export function deselect() { if (selected) { selected = null; on.bars(); wake(); } }
export function turnSelected(k = 1) { const r = selected; if (!r) return; if (r.pet) { r.pet.heading += k * PI / 4; wake(); return; } unsolidify(r); const rot = r.rot + k * turn(r.def), ok = fits(r.def, r.x, r.y, r.z, rot); solidify(r); if (ok) { moveTo(r, r.x, r.y, r.z, rot); on.change(); } else on.toast('There is no room to turn it here.'); }
export function toggleFollow() { const r = selected, s = r && r.pet; if (!s) return; s.follow = !s.follow; if (s.follow) s.pen = null; else { const o = r.puppet.root.position; Object.assign(r, { x: o.x, y: s.y, z: o.z }); s.home = { x: o.x, z: o.z }; findPen(r); on.change(); } on.toast(r.def.name + (s.follow ? ' is following you.' : ' will stay here.')); on.bars(); }

/* ---------- pets ---------- */
function penRect(r, k) { const a = r.def.pen[k], b = worldBox([a[0], 0, a[1], a[2], 0, a[3]], r.x, r.y, r.z, r.rot); return [b[0], b[2], b[3], b[5]]; }
function findPen(r) { const o = r.puppet.root.position; r.pet.pen = null; for (const q of placed.values()) if (q.def.pen && Math.abs(q.y - r.pet.y) < 0.6) { const a = penRect(q, 'area'); if (o.x > a[0] && o.x < a[2] && o.z > a[1] && o.z < a[3]) { r.pet.pen = q; return; } } }
function petFloor(x, z, y, r) { let best = -1e9; for (const c of solidsAt(x, z)) if (!c.off && !c.poolBlock && x + r > c.x1 && x - r < c.x2 && z + r > c.z1 && z - r < c.z2 && c.y2 <= y + 0.32 && c.y2 > best) best = c.y2; return best < y - 0.6 || (overWater(x, z)) ? null : best; }
const petStopped = (x, z, y, k, s) => solidsAt(x, z).some(c => !c.off && !(c.pen && s.follow) && c.y2 > y + 0.32 && c.y1 < y + k.h && x + k.r > c.x1 && x - k.r < c.x2 && z + k.r > c.z1 && z - k.r < c.z2);
function newTarget(r) {
  const s = r.pet, k = r.def.pet, o = r.puppet.root.position; let a = [s.home.x - k.roam, s.home.z - k.roam, s.home.x + k.roam, s.home.z + k.roam]; if (s.pen && placed.has(s.pen.key)) { const q = penRect(s.pen, 'roam'), m = k.r + 0.04; a = [q[0] + m, q[1] + m, q[2] - m, q[3] - m]; } if (a[2] > a[0] && a[3] > a[1]) for (let i = 0; i < 6; i++) { const x = a[0] + Math.random() * (a[2] - a[0]), z = a[1] + Math.random() * (a[3] - a[1]); if (Math.hypot(x - o.x, z - o.z) > (s.pen ? 0.25 : 0.5)) { s.target = { x, z }; s.state = 'walk'; s.walk = 0; return; } } s.timer = 1;
}
function petUpdate(r, dt, t) {
  const s = r.pet, k = r.def.pet, root = r.puppet.root, o = root.position; let go = false;
  if (s.follow && state.mode === 'walk') { const dx = P.pos.x - o.x, dz = P.pos.z - o.z, d = Math.hypot(dx, dz); s.stuck = d < 2.2 || d < (s.near ?? 99) - 0.3 ? 0 : (s.stuck || 0) + dt; if (!s.stuck) s.near = d; if (d > 12 || Math.abs(P.pos.y - s.y) > 2.5 || s.stuck > 1.6) { s.stuck = 0; s.near = 99; if (P.onGround) { o.x = P.pos.x + Math.sin(P.yaw) * 1.1; o.z = P.pos.z + Math.cos(P.yaw) * 1.1; s.y = o.y = petFloor(o.x, o.z, P.pos.y, k.r) ?? P.pos.y; } } else if (d > 1.7) { s.target = { x: P.pos.x - dx / d * 1.1, z: P.pos.z - dz / d * 1.1 }; s.state = 'walk'; s.walk = 0; } else if (s.state === 'walk') { s.state = 'idle'; s.timer = 1; } }
  else if (s.state === 'idle' && (s.timer -= dt) <= 0) newTarget(r);
  if (s.state === 'walk' && s.target) { s.walk += dt; const dx = s.target.x - o.x, dz = s.target.z - o.z, d = Math.hypot(dx, dz); if (d < 0.15 || s.walk > 12) { s.state = 'idle'; s.timer = 1.5 + Math.random() * 3.5; } else { let f = Math.atan2(dx, dz) - s.heading; f = Math.atan2(Math.sin(f), Math.cos(f)); s.heading += f * Math.min(1, dt * 6); const v = k.speed * (s.follow ? 2.4 : 1) * (Math.abs(f) > 1.2 ? 0.3 : 1) * dt, X = o.x + Math.sin(s.heading) * v, Z = o.z + Math.cos(s.heading) * v; let x = X, z = Z, y = petFloor(x, z, s.y, k.r), no = y === null || petStopped(x, z, y, k, s);
    // a pet that is following you slides along whatever is in its way
    if (no && s.follow) for (const [a, b] of [[X, o.z], [o.x, Z]]) { const q = petFloor(a, b, s.y, k.r); if (q !== null && !petStopped(a, b, q, k, s)) { x = a; z = b; y = q; no = false; break; } }
    if (no) { if (!s.follow) { s.state = 'idle'; s.timer = 0.3 + Math.random(); } } else { o.x = x; o.z = z; s.y = y; go = true; } } }
  o.y += (s.y - o.y) * Math.min(1, dt * 12); root.rotation.y = s.heading; const u = r.puppet.parts; if (go) s.phase += dt * k.step * (s.follow ? 1.5 : 1); const h = s.phase, e = Math.min(1, dt * 12); let up = 0;
  if (k.kind === 'quad') { u.legs.forEach((L, i) => { L.rotation.x += ((go ? Math.sin(h + (i === 0 || i === 3 ? 0 : PI)) * k.swing : 0) - L.rotation.x) * e; }); up = go ? Math.abs(Math.sin(h)) * 0.015 : 0; }
  else if (k.kind === 'hop') { up = go ? Math.abs(Math.sin(h * 0.5)) * 0.12 : 0; u.ears.forEach((q, i) => { q.rotation.x = Math.sin(t * 3 + i) * 0.12 - (go ? 0.35 : 0); }); }
  else if (k.kind === 'bird') { up = go ? Math.abs(Math.sin(h * 0.5)) * 0.06 : 0; u.wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * (go || s.jump > 0 ? 0.5 + Math.sin(t * 30) * 0.45 : 0.05); }); }
  else { u.rig.rotation.z = go ? Math.sin(h) * 0.14 : 0; u.legs.forEach((L, i) => { L.rotation.x = go ? Math.sin(h + i * PI) * 0.6 : 0; }); }
  if (u.tail) { const q = s.excite > 0 || s.follow; u.tail.rotation.y = Math.sin(t * (q ? 16 : k.wag || 3)) * (q ? 0.7 : 0.3); } if (u.head) u.head.rotation.y += ((go ? 0 : Math.sin(t * 0.6 + s.seed) * 0.45) - u.head.rotation.y) * Math.min(1, dt * 3);
  if (s.excite > 0) s.excite -= dt; if (s.jump > 0) { s.jump = Math.max(0, s.jump - dt * 1.8); up += Math.sin((1 - s.jump) * PI) * 0.28; } u.rig.position.y = up; root.updateMatrixWorld(true);
  if ((s.lit = (s.lit || 0) - dt) < 0) { s.lit = 0.6; const q = roomAt(o.x, o.y + 0.1, o.z); r.mesh.env = envAt(q && q.id, sunlit(o.x, o.y + 0.3, o.z) * (q ? 0.8 : 1), o.x, o.y + 0.3, o.z); r.floor = q ? q.y : null; }
}
// one step for everything that moves; view = what cull() said.  Returns true if any of it can be seen moving.
export function updateItems(dt, t, view) {
  let live = false; for (const z of zones.values()) z.show(!z.room ? true : !view.far && (view.floor === null || z.room.y === view.floor));
  for (const r of placed.values()) { if (!r.mesh || (placing && placing.from === r)) continue; const o = r.puppet.root.position, d2 = (o.x - camera.position.x) ** 2 + (o.z - camera.position.z) ** 2, fl = r.pet && r.floor !== undefined ? r.floor : r.room ? r.room.y : null, seen = d2 < (r.def.small ? 200 : 1100) && !(fl !== null && (view.far || (view.floor !== null && fl !== view.floor))); r.mesh.visible = seen; if (!seen && !(r.pet && r.pet.follow)) continue; live = true; if (r.pet) petUpdate(r, dt, t); else if (d2 < 500) { r.puppet.tick(t, dt); r.puppet.root.updateMatrixWorld(true); } }
  if (!ring) makeMarks(); ring.visible = !!selected && !placing; if (ring.visible) { const r = selected, b = boundsOf(r.def), p = r.pet ? r.puppet.root.position : r, [c, s] = sc(r.pet ? r.pet.heading : r.rot), cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2, k = 1 + Math.sin(t * 4) * 0.03; ringM.compose(GV.set(p.x + cx * c + cz * s, p.y + 0.045, p.z - cx * s + cz * c), GQ.setFromAxisAngle(GY, r.pet ? r.pet.heading : r.rot), G1.set(k * ((b.maxX - b.minX) * 0.62 + 0.14), 1, k * ((b.maxZ - b.minZ) * 0.62 + 0.14))); G1.set(1, 1, 1); live = true; }
  hearts.m.visible = hearts.t > 0; if (hearts.t > 0) { hearts.t -= dt; const p = hearts.at.puppet.root.position, h = boundsOf(hearts.at.def).h; hearts.m.bones.forEach((m, i) => { const a = 1.6 - hearts.t + i * 0.25, k = Math.max(0.01, Math.min(1, hearts.t * 1.5)) * 1.3; m.compose(GV.set(p.x + (i - 1) * 0.16, p.y + h + 0.15 + a * 0.35, p.z), GQ.setFromAxisAngle(GY, Math.atan2(camera.position.x - p.x, camera.position.z - p.z)), G1.set(k, k, k)); }); G1.set(1, 1, 1); live = true; }
  if (placing) updateGhost(); return live;
}

/* ---------- saving ---------- */
const KEY = 'casaLumen.layout.v2', OLD = 'casaLumen.layout.v1', r2 = v => Math.round(v * 100) / 100;
export function layout() { return { v: 2, items: [...placed.values()].map(r => { const o = r.pet ? r.puppet.root.position : r; return [r.def.id, r2(o.x), r2(r.pet ? r.pet.y : r.y), r2(o.z), r2(r.pet ? r.pet.heading : r.rot)]; }), paint: Object.fromEntries(Object.values(panels).filter(p => p.finish !== p.first).map(p => [p.key, p.finish])) }; }
export function save() { try { localStorage.setItem(KEY, JSON.stringify(layout())); return true; } catch (e) { return false; } }
export function load(data) {
  if (!data || !Array.isArray(data.items)) return false; clearAll(); const num = v => typeof v === 'number' && isFinite(v);
  for (const p of Object.values(panels)) paint(p.key, (data.paint && typeof data.paint[p.key] === 'string' && data.paint[p.key]) || p.first); const list = data.items.filter(i => Array.isArray(i) && DEF[i[0]] && i.slice(1, 5).every(num)); for (const pets of [false, true]) for (const [id, x, y, z, rot] of list) if (!!DEF[id].pet === pets) spawn(DEF[id], x, y, z, rot); return true;
}
export function stored() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 2) return s; } catch (e) { /* start fresh */ } return null; }
// Things placed outdoors in the first version of the villa are kept, where there is still room for them
export function bringOld() { let n = 0; try { const s = JSON.parse(localStorage.getItem(OLD)), list = s; if (!Array.isArray(list)) return 0; for (const i of list) { const { i: id, x, y, z, r: rot } = i || {}, d = DEF[id]; if (!d || ![x, y, z, rot].every(v => typeof v === 'number') || Math.abs(y) > 0.2 || (x > -17 && x < 17 && z > -14 && z < 9)) continue; const s = supportAt(x, z, y + 0.3, d); if (s !== null && fits(d, x, s, z, rot)) { spawn(d, x, s, z, rot); n++; } } } catch (e) { /* nothing to bring */ } return n; }

/* ---------- the furniture the house starts with ---------- */
// ['item', wall, along] stands with its back to a wall; ['item', x, z, turn] stands free; small things go on whatever is below
const START = {
  bath1: [['shower', -9.28, -9.38, 0], ['toilet', 'w', -7.6], ['vanity', 'w', -6.1], ['bath', 's', -7.4], ['towelrail', 'e', -5.4], ['bathmat', -8.6, -6.1, PI / 2]],
  laundry: [['washer', 'n', -15.5], ['washer', 'n', -14.8], ['counter', 'n', -13.8], ['sink', 'n', -12.5], ['cabinet', 'e', -9], ['laundry', 'w', -8.4]],
  kitchen: [['pantry', 'n', -11.6], ['fridge', 'n', -10.8], ['counter', 'n', -9.75], ['sink', 'n', -8.5], ['cooker', 'n', -7.4], ['counter', 'n', -6.3], ['counterS', 'n', -5.35], ['island', -7.9, -0.3, 0], ['stool', -8.5, 0.6, 0], ['stool', -7.3, 0.6, 0], ['dining', -13.2, 0.8, 0], ['chair', -13.7, 0, 0], ['chair', -12.7, 0, 0], ['chair', -13.7, 1.6, PI], ['chair', -12.7, 1.6, PI], ['kettle', -9.9, -2.6, 0], ['fruit', -13.2, 0.8, 0], ['toaster', -6.3, -2.6, 0]],
  living: [['rug', 8.5, 0.4, 0], ['tv', 'n', 8.5], ['sofa', 8.5, 1.9, PI], ['coffee', 8.5, 0.5, 0], ['armchair', 11.2, 0.4, -PI / 2], ['shelf', 'n', 5.6], ['floorlamp', 13.4, -2.4, 0], ['tallplant', 15.4, 3.4, 0], ['books', 8.8, 0.5, 0.4]],
  guest: [['bed2', 'e', -6.6], ['bedside', 'e', -5.35], ['bedside', 'e', -7.85], ['wardrobe', 's', 6], ['drawers', 'n', 5.1], ['tablelamp', 10.65, -5.35, 0]],
  study: [['desk', 'e', -6.5], ['deskchair', 14.7, -6.5, PI / 2], ['shelf', 'w', -8.6], ['shelf', 'w', -7.6], ['rugRound', 13.4, -6.5, 0], ['laptop', 15.6, -6.4, -PI / 2], ['globe', 15.6, -7, 0]],
  hall: [['sideboard', 'e', -3.4], ['flowers', 3.65, -3.4, 0], ['rugRunner', 0, -7.4, PI / 2]],
  landing: [['loveseat', 'e', -3.2], ['monstera', 3.3, 3.3, 0]],
  bath2: [['shower', -9.28, -9.38, 0], ['toilet', 'w', -7.6], ['vanity', 'w', -6.1], ['bath', 's', -7.4], ['rubberduck', -4.6, -4, 1], ['bathmat', -8.6, -6.1, PI / 2]],
  bath3: [['tubfree', -12.9, -8.4, 0], ['vanity2', 'w', -6.4], ['toilet', 'e', -5], ['shower', -10.76, -9.38, 0], ['mirror', 'w', -4.2], ['bathmat', -12.9, -7.5, 0]],
  master: [['bed2', 'w', 0.5], ['bedside', 'w', -0.75], ['bedside', 'w', 1.75], ['wardrobe', 'n', -8], ['wardrobe', 'n', -9.25], ['drawers', 'n', -6.2], ['rug', -11.6, 0.6, PI / 2], ['armchair', -5.2, 3.2, PI + 0.0], ['tablelamp', -15.7, 1.75, 0]],
  playroom: [['rugStripe', 10, -6.4, 0], ['toybox', 'n', 5], ['teepee', 14.8, -4.4, 0], ['beanbag', 8.2, -5, 2], ['beanbag', 11.6, -5, -2], ['shelf', 'e', -8], ['bigteddy', 15.2, -6.2, -PI / 2], ['dino', 9.6, -6.5, 0.6], ['whale', 10.6, -6.3, -0.4]],
  kids: [['bunk', 'e', -1.7], ['bed1', 'n', 7], ['bedside', 'n', 6], ['desk', 'n', 10], ['deskchair', 10, -1.9, PI], ['rugRound', 10.5, 1.4, 0], ['wardrobe', 'n', 12.6], ['teddy', 7, -2.2, 0], ['unicorn', 10.4, 1.4, 0.3]],
  out: [['lounger', -5.5, 18.8, PI], ['lounger', -3.9, 18.8, PI], ['parasol', -4.7, 19.2, 0], ['lounger', 4, 18.8, PI], ['lounger', 5.6, 18.8, PI], ['pooldining', -5, 6.1, 0], ['bbq', -14.2, 6, 0], ['flamingo', 5, 13.5, 0.6], ['donut', 1.5, 15, 0], ['dog', 3.5, 8.6, 0], ['cat', 7.4, -0.6, 0], ['bunny', 21, 11.5, 0]],
};
export function starter() {
  const missed = []; for (const [id, list] of Object.entries(START)) { const R = ROOMS[id], y = R ? R.y : G; for (const [item, a, b, c = 0] of list) { const d = DEF[item], q = boundsOf(d); let x = a, z = b, rot = c; if (typeof a === 'string') { const back = -q.minZ + 0.02; if (a === 'n') [x, z, rot] = [b, R.z1 + back, 0]; else if (a === 's') [x, z, rot] = [b, R.z2 - back, PI]; else if (a === 'w') [x, z, rot] = [R.x1 + back, b, PI / 2]; else [x, z, rot] = [R.x2 - back, b, -PI / 2]; }
    const s = supportAt(x, z, d.small ? y + 1.3 : y + 0.1, d); if (s === null || !fits(d, x, s, z, rot)) { missed.push(id + ':' + item); continue; } spawn(d, x, s, z, rot); } } return missed;
}
export const upstairs = y => y > UP - 0.5;
