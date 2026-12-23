// Plants, trees and garden features that are always there.  Same models as the inventory, plus a few big shapes.
import * as THREE from 'three';
import { DEF, part, grp, bx, BX, CY, CO, TO, SP } from './items.js';
import { meltTree } from './model.js';
import { FOUNT, POND, FENCE } from './grounds.js';

const STONE = 0xc9c0b0, WOOD = 0x8a6442, HEDGE = 0x3a6b30, SOIL = 0x4a3728, DARK = 0x3a3d44, LEAF = 0x3f7a35;
let seed = 211; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const OCT = new THREE.OctahedronGeometry(1, 0), ROUND = (() => { const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position; g.setAttribute('normal', p.clone()); return g; })();
// smooth-looking 8-sided blob with 6 shared corners
const BLOB = (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1], 3)); g.setAttribute('normal', g.attributes.position.clone()); g.setIndex([0, 2, 4, 2, 1, 4, 1, 3, 4, 3, 0, 4, 2, 0, 5, 1, 2, 5, 3, 1, 5, 0, 3, 5]); return g; })();

// Returns [{ geo, x, z, h }] ready to be lit and put in a batch, and the boxes you cannot walk through
export function plantGarden() {
  const out = [], solid = [], box = (g, x1, y1, z1, x2, y2, z2, c, o = {}) => { bx(g, x2 - x1, y2 - y1, z2 - z1, c, (x1 + x2) / 2, y1, (z1 + z2) / 2, { rad: o.r ?? 0.02, round: !!o.r, mat: o.mat }); if (o.solid !== false) solid.push([x1, y1, z1, x2, y2, z2]); };
  const place = (g, x, z, o = {}) => { const m = meltTree(g, []); out.push({ geo: m.still, clear: m.clear, x, y: o.y || 0, z, rot: o.rot || 0, h: m.bounds.h, wide: Math.max(m.bounds.maxX - m.bounds.minX, m.bounds.maxZ - m.bounds.minZ) }); };
  const item = (id, x, z, rot = 0, col = null, y = 0) => { place(DEF[id].build(), x, z, { rot, y }); if (col) solid.push([x - col[0], y, z - col[0], x + col[0], y + col[1], z + col[0]]); };
  const made = (x, z, f, o) => { const g = grp(); f(g); place(g, x, z, o); };
  const blob = (g, x, y, z, r, sy, c) => part(g, BLOB, c, x, y, z, { s: [r, r * sy, r], ry: rnd() * 1.5 });

  // --- a hedge all the way round, with a white gate across the drive
  { const F = FENCE, h = 1.35, t = 0.8, run = (x1, z1, x2, z2) => { const L = Math.max(x2 - x1, z2 - z1), n = Math.ceil(L / 14), al = x2 - x1 > z2 - z1; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, X1 = al ? x1 + L * a : x1, X2 = al ? x1 + L * b : x2, Z1 = al ? z1 : z1 + L * a, Z2 = al ? z2 : z1 + L * b, cx = (X1 + X2) / 2, cz = (Z1 + Z2) / 2; made(cx, cz, g => bx(g, X2 - X1, h, Z2 - Z1, HEDGE, 0, 0, 0, { rad: 0.2 })); } solid.push([x1, 0, z1, x2, 3, z2]); };
    run(F.x1, F.z1, -3.6, F.z1 + t); run(3.6, F.z1, F.x2, F.z1 + t); run(F.x1, F.z2 - t, F.x2, F.z2); run(F.x1, F.z1, F.x1 + t, F.z2); run(F.x2 - t, F.z1, F.x2, F.z2);
    made(0, F.z1 + 0.4, g => { for (const s of [-1, 1]) { bx(g, 0.6, 2, 0.6, 0xf4f1ea, s * 3.3, 0, 0, { rad: 0.03 }); part(g, SP(0.26), 0xf4f1ea, s * 3.3, 2.2, 0); } for (let i = 0; i < 12; i++) bx(g, 0.16, 1.3, 0.05, 0xf4f1ea, -2.75 + i * 0.5, 0.12, 0, { round: false }); for (const y of [0.35, 1.1]) bx(g, 6, 0.12, 0.07, 0xf4f1ea, 0, y, 0, { round: false }); }); solid.push([-3.7, 0, F.z1, 3.7, 3, F.z1 + t]); }
  // --- trees and bushes
  const cypress = (x, z, h) => { made(x, z, g => { part(g, CY(0.1, 0.13, 0.7, 6), 0x5a4636, 0, 0.35, 0); part(g, CO(0.75, h - 0.5, 9), 0x2f5a30, 0, 0.5 + (h - 0.5) / 2, 0); }); solid.push([x - 0.4, 0, z - 0.4, x + 0.4, h, z + 0.4]); };
  const tree = (x, z, s) => { made(x, z, g => { part(g, CY(0.13 * s, 0.2 * s, 2.2 * s, 7), 0x5a4636, 0, 1.1 * s, 0); [[0, 3, 0, 1.55], [0.9, 2.6, 0.3, 1], [-0.8, 2.7, -0.4, 1.05]].forEach(([a, b, c, r], i) => part(g, ROUND, [0x3f7a38, 0x4a8a40, 0x376d32][i], a * s, b * s, c * s, { s: [r * s, r * 0.8 * s, r * s] })); }); solid.push([x - 0.3, 0, z - 0.3, x + 0.3, 2 * s, z + 0.3]); };
  const shrub = (x, z, s, y = 0, c = 0x4a7d3a) => { made(x, z, g => { part(g, ROUND, c, 0, 0.42 * s, 0, { s: [0.72 * s, 0.52 * s, 0.72 * s] }); part(g, BLOB, 0x5a8f46, 0.3 * s, 0.6 * s, 0.25 * s, { s: [0.34 * s, 0.3 * s, 0.34 * s] }); }, { y }); if (!y) solid.push([x - 0.55 * s, 0, z - 0.55 * s, x + 0.55 * s, 1.2, z + 0.55 * s]); };
  [[-24, -8], [-24.5, 0], [-24, 8], [-13, -20], [13, -20], [-13, -30], [13, -30], [19.5, -20]].forEach(([x, z], i) => cypress(x, z, 5.6 + i % 3 * 0.7));
  [[-28.5, 15], [-29, -15], [-22, -36], [22, -34], [36, -30], [-29, 3.5]].forEach(([x, z], i) => tree(x, z, 1.05 + i % 2 * 0.25));
  [[-19, -9], [-19.2, 1.5], [-18.8, 18.6], [17, 18.6], [16.9, -10.6], [-10.5, -12.6], [10.5, -12.6], [-6.4, -12.6], [6.4, -12.6]].forEach(([x, z]) => shrub(x, z, 1));
  [-4.6, 4.6].forEach(x => { made(x, -12.4, g => bx(g, 0.9, 0.55, 0.9, STONE, 0, 0, 0, { rad: 0.04 })); solid.push([x - 0.45, 0, -12.85, x + 0.45, 0.55, -11.95]); shrub(x, -12.4, 0.75, 0.5); });
  [[-22, 15.5, 0], [-25.5, 19, 2], [20.4, 19.5, 4], [43.4, -13, 1], [43.6, 12.5, 3], [-22, -13.5, 5]].forEach(([x, z, r]) => item('palm', x, z, r, [0.2, 3]));
  [[21, -11], [36, 0.6]].forEach(([x, z], i) => item('frangipani', x, z, i * 1.3, [0.15, 1.5])); item('banana', 27.2, -7.4, 1, [0.17, 1.5]); item('bamboo', 20, -15.4, 0, [0.45, 2.5]);
  // --- beds
  const bed = (x1, z1, x2, z2, kind) => {
    const veg = kind !== 'flowers', h = veg ? 0.5 : 0.42, W = x2 - x1, D = z2 - z1, y = h - 0.02;
    made((x1 + x2) / 2, (z1 + z2) / 2, g => {
      bx(g, W, h - 0.05, D, veg ? WOOD : STONE, 0, 0, 0, { rad: 0.03 }); bx(g, W - 0.16, 0.05, D - 0.16, SOIL, 0, h - 0.07, 0, { round: false }); const w = W / 2 - 0.16, d = D / 2 - 0.16;
      if (!veg) { const n = Math.round(W * D * 15), pal = [0xf2a7c3, 0xf5d26b, 0xffffff, 0xe86d6d, 0x9a6ac8, 0xf29a2e, 0xd8324a, 0x8fb8ec]; for (let i = 0; i < n; i++) { const x = (rnd() * 2 - 1) * w, z = (rnd() * 2 - 1) * d; blob(g, x, y + 0.08 + rnd() * 0.08, z, 0.1 + rnd() * 0.07, 0.9, rnd() < 0.5 ? LEAF : 0x4d8a3c); if (rnd() < 0.8) blob(g, x, y + 0.24 + rnd() * 0.14, z, 0.045 + rnd() * 0.03, 0.8, pal[Math.floor(rnd() * 8)]); } return; }
      const nx = 3, nz = Math.round(D / 0.4); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = -w + (i + 0.5) * 2 * w / nx, z = -d + (j + 0.5) * 2 * d / nz;
        if (kind === 'lettuce') blob(g, x, y + 0.08, z, 0.14, 0.7, rnd() < 0.5 ? 0x8fcf5a : 0x7fbf4a); else if (kind === 'cabbage') blob(g, x, y + 0.1, z, 0.16, 0.8, 0x6f9f8a);
        else if (kind === 'carrot') { blob(g, x, y + 0.12, z, 0.07, 2, 0x5f9f3a); blob(g, x, y + 0.01, z, 0.04, 0.7, 0xf28a2e); } else if (j % 2 === 0) { blob(g, x, y + 0.36, z, 0.15, 2.2, LEAF); for (let k = 0; k < 3; k++) blob(g, x + (rnd() - 0.5) * 0.2, y + 0.2 + rnd() * 0.35, z + (rnd() - 0.5) * 0.2, 0.045, 1, 0xd8322e); } }
    }); solid.push([x1, 0, z1, x2, h, z2]);
  };
  [[19.5, 8.2, 25.5, 9.4], [19.5, 2.6, 22.2, 3.8], [34.4, 8.2, 37.6, 9.4], [39.6, 8.2, 44.4, 9.4], [34.4, 2.6, 37.6, 3.8], [39.6, 2.6, 44.4, 3.8]].forEach(b => bed(...b, 'flowers'));
  [36.6, 38.6, 40.6, 42.6].forEach((x, i) => bed(x, -10.6, x + 1.2, -7.2, ['lettuce', 'tomato', 'cabbage', 'carrot'][i]));
  // --- path lights
  const light = (x, z) => made(x, z, g => { bx(g, 0.14, 0.55, 0.14, DARK, 0, 0, 0, { round: false }); bx(g, 0.12, 0.08, 0.12, 0, 0, 0.55, 0, { round: false, mat: { c: 0xffe9b8, glow: 1 } }); bx(g, 0.16, 0.03, 0.16, DARK, 0, 0.63, 0, { round: false }); });
  [19.5, 24, 36.5, 40.5].forEach(x => { light(x, 4.55); light(x, 7.45); }); [-14.5, -18].forEach(z => { light(-2.45, z); light(2.45, z); });
  // --- pond, fountain
  made(POND[0], POND[1], g => { const r = POND[2]; part(g, TO(r + 0.12, 0.24, 6, 36), STONE, 0, 0.1, 0, { rx: Math.PI / 2, s: [1, 1, 1.1] }); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + 0.2, q = r + 0.4 + i % 3 * 0.1, s = 0.2 + i * 7 % 5 * 0.06; part(g, OCT, 0xb3ab9d, Math.cos(a) * q, s * 0.35, Math.sin(a) * q, { s: [s, s * 0.6, s], ry: i }); }
    [[0.8, 0.6], [-1.1, 0.4], [0.2, -1.2], [-0.5, 1.3], [1.4, -0.4]].forEach(([x, z], i) => { part(g, new THREE.CircleGeometry(0.24 + i % 2 * 0.07, 12, 0.3, 5.8), 0x4f8f42, x, 0.262, z, { rx: -Math.PI / 2, rz: i }); if (i % 2 === 0) blob(g, x, 0.31, z, 0.09, 0.7, 0xf3a6c4); }); }); solid.push([POND[0] - 2.5, 0, POND[1] - 1.6, POND[0] + 2.5, 0.6, POND[1] + 1.6], [POND[0] - 1.6, 0, POND[1] - 2.5, POND[0] + 1.6, 0.6, POND[1] + 2.5]);
  made(FOUNT[0], FOUNT[1], g => { part(g, CY(1.65, 1.78, 0.42, 26, 1, true), STONE, 0, 0.21, 0); part(g, TO(1.64, 0.1, 5, 26), STONE, 0, 0.46, 0, { rx: Math.PI / 2 }); part(g, CY(0.16, 0.26, 0.95, 10), STONE, 0, 0.85, 0); part(g, new THREE.SphereGeometry(0.8, 18, 5, 0, 6.2832, Math.PI / 2, Math.PI / 2), STONE, 0, 1.43, 0, { s: [1, 0.42, 1] }); part(g, CY(0.07, 0.1, 0.4, 8), STONE, 0, 1.58, 0); part(g, SP(0.11), STONE, 0, 1.8, 0); }); solid.push([FOUNT[0] - 1.7, 0, FOUNT[1] - 1.7, FOUNT[0] + 1.7, 1, FOUNT[1] + 1.7]);
  // --- pergola with a bench, shed
  made(30, -12.75, g => { for (const x of [-2.6, 2.6]) for (const z of [-1.85, 1.85]) bx(g, 0.18, 2.55, 0.18, WOOD, x, 0, z, { rad: 0.02 }); for (const z of [-1.85, 1.85]) bx(g, 5.9, 0.2, 0.14, WOOD, 0, 2.55, z, { round: false }); for (let x = -2.8; x <= 2.81; x += 0.56) bx(g, 0.07, 0.1, 4.5, WOOD, x, 2.75, 0, { round: false }); bx(g, 3.4, 0.06, 0.5, WOOD, 0, 0.42, -1.45, { round: false }); bx(g, 3.4, 0.45, 0.08, WOOD, 0, 0.5, -1.7, { round: false }); for (const x of [-1.5, 1.5]) bx(g, 0.1, 0.42, 0.4, DARK, x, 0, -1.45, { round: false });
    for (let i = 0; i < 130; i++) { const x = (rnd() * 2 - 1) * 2.9, z = (rnd() * 2 - 1) * 2.2; blob(g, x, 2.92 + rnd() * 0.1, z, 0.2 + rnd() * 0.1, 0.5, rnd() < 0.5 ? LEAF : 0x4d8a3c); if (i % 2) blob(g, x, 2.6 + rnd() * 0.15, z, 0.075, 2.8, rnd() < 0.7 ? 0xa98ad8 : 0xc7b2ec); } });
  for (const x of [27.4, 32.6]) for (const z of [-14.6, -10.9]) solid.push([x - 0.1, 0, z - 0.1, x + 0.1, 2.6, z + 0.1]); solid.push([28.3, 0, -14.5, 31.7, 0.9, -13.95]);
  made(40.2, -15.2, g => { bx(g, 3, 2.2, 2.9, 0x6f8a7a, 0, 0, 0, { round: false }); bx(g, 0.9, 1.95, 0.04, 0xa47a52, 0, 0, 1.46, { round: false }); bx(g, 0.6, 0.5, 0.03, 0x23303a, -0.95, 1.2, 1.46, { round: false }); for (const s of [-1, 1]) part(g, BX(3.4, 0.07, 1.78), 0x5a4a42, 0, 2.52, s * 0.8, { rx: s * 0.42 }); part(g, CY(0.01, 1.05, 0.66, 4), 0x6f8a7a, 0, 2.5, 0, { ry: Math.PI / 4, s: [2.02, 1, 1.9] }); }); solid.push([38.7, 0, -16.7, 41.7, 3, -13.7]);
  // --- garden things from the inventory
  item('bench', 23.5, 18.7, Math.PI, [0.7, 0.8]); item('bench', 23.5, 1.2, 0, [0.6, 0.8]); item('arch', 18.6, 6, Math.PI / 2); solid.push([18.35, 0, 5.2, 18.85, 2.2, 5.3], [18.35, 0, 6.7, 18.85, 2.2, 6.8]);
  item('birdbath', 23.5, 14.5, 0, [0.3, 1]); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; item('roses', 23.5 + Math.cos(a) * 1.9, 14.5 + Math.sin(a) * 1.9, a); }
  [28.3, 31.7].forEach(x => item('topiary', x, -9.6, 0, [0.3, 1.2])); [35.6, 36.8].forEach((x, i) => item('sunflowers', x, -13.6, i)); item('wheelbarrow', 35.2, -9.2, 0.5, [0.4, 0.6]); item('wateringcan', 42.6, -12.4, 2); item('gnome', 26.2, 0.4, -0.6); item('birdhouse', 34.6, 14, Math.PI, [0.15, 1.6]); item('stones', 19.5, -0.8, Math.PI / 2);
  return { out, solid };
}
