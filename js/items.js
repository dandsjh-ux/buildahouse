// Everything you can place: furniture, plants, pets and their homes.  Each builder puts simple shapes together; the
// result is melted down into one small model (see js/model.js), so a sofa costs one entry in a list, not thirty draws.
import * as THREE from 'three';

const COL = { oak: 0xb48a5e, walnut: 0x6e4a32, char: 0x2e3036, linen: 0xe4ddd0, sage: 0x8a9a7e, terra: 0xc0704e, white: 0xf2efe9, brass: 0xc9a45c, steel: 0xc3c8cd, black: 0x1b1c20 };
// A material is only a colour (c), how see-through it is (a), how much it glows (glow), and whether it has two sides
const SHADE = { c: 0xffdfae, glow: 0.8, two: true }, LED = { c: 0xffe9b8, glow: 1 }, GLASSY = { c: 0xdff0ff, a: 0.26 }, WATERY = { c: 0x4fb3d6, a: 0.6 }, TILED = { c: 0xffffff, layer: 32, size: 1.2 }, cloth = c => ({ c, two: true });
const BALL = { stripes: [0xe94b3c, 0xffffff, 0xf4c430, 0xffffff, 0x2f80ed, 0xffffff] };
const mt = (c, m = 0, e = 0, ei = 1) => ({ c: e ? e : c, metal: m, glow: e ? Math.min(1, ei * 0.8) : 0 });
export function part(g, geo, c, x, y, z, o = {}) {
  const m = new THREE.Mesh(geo, o.mat || mt(c, o.m, o.e, o.ei)); m.position.set(x, y, z);
  if (o.rx) m.rotation.x = o.rx; if (o.ry) m.rotation.y = o.ry; if (o.rz) m.rotation.z = o.rz; if (o.s) m.scale.set(o.s[0], o.s[1], o.s[2]);
  g.add(m); return m;
}
export const grp = () => new THREE.Group();
export const BX = (w, h, d) => new THREE.BoxGeometry(w, h, d);
// A box with its edges cut off at 45 degrees: 24 corners, the same as a plain box, but it catches the light like a rounded one
export const RB = (w, h, d, r = 0.03) => {
  const m = Math.min(w, h, d); r = Math.min(r * 0.8, 0.45 * m); if (m < 0.03 || r < 0.004) return BX(w, h, d);
  const pos = [], nor = [], idx = [], H = [w / 2, h / 2, d / 2], id = (c, a) => c * 3 + a, n = Math.SQRT1_2 * 0.55;
  for (let c = 0; c < 8; c++) for (let a = 0; a < 3; a++) for (let k = 0; k < 3; k++) { const s = c >> k & 1 ? 1 : -1; pos.push(s * (H[k] - (k === a ? 0 : r))); nor.push(k === a ? s : s * n * 0.35); }
  const P = i => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], tri = (i, j, k) => { const A = P(i), B = P(j), C = P(k), u = B.map((v, q) => v - A[q]), v = C.map((q, z) => q - A[z]), x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], o = [0, 1, 2].reduce((t, q) => t + x[q] * (A[q] + B[q] + C[q]), 0); idx.push(...(o >= 0 ? [i, j, k] : [i, k, j])); };
  const quad = (a, b, c, e) => { tri(a, b, c); tri(a, c, e); };
  for (let a = 0; a < 3; a++) { const u = 1 << (a + 1) % 3, v = 1 << (a + 2) % 3; for (const s of [0, 1 << a]) quad(id(s, a), id(s | u, a), id(s | u | v, a), id(s | v, a)); for (const s of [0, u, v, u | v]) quad(id(s, (a + 1) % 3), id(s | 1 << a, (a + 1) % 3), id(s | 1 << a, (a + 2) % 3), id(s, (a + 2) % 3)); }
  for (let c = 0; c < 8; c++) tri(id(c, 0), id(c, 1), id(c, 2));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); g.computeBoundingBox(); return g;
};
// round things get only as many sides as their size needs
const sides = (r, max, k = 46) => Math.max(5, Math.min(max, Math.round(5 + r * k)));
const SPH = (r, a = 16, b = 12, ...rest) => { const n = Math.min(a, sides(r, 20, 40)); return new THREE.SphereGeometry(r, n, Math.max(3, Math.round(n * 0.55 * Math.min(1, b / a * 1.5))), ...rest); };
export const SP = (r, a = 16, b = 12) => SPH(r, a, b);
export const CY = (t, b, h, s = 16, ...rest) => new THREE.CylinderGeometry(t, b, h, Math.min(s, sides(Math.max(t, b), 26)), ...rest);
export const CO = (r, h, s = 12, ...rest) => new THREE.ConeGeometry(r, h, Math.min(s, sides(r, 20)), ...rest);
export const TO = (r, t, a = 6, b = 24, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, Math.min(a, t > 0.08 ? 9 : 5), Math.min(b, Math.max(7, Math.round((8 + r * 26) * arc / 6.28))), arc);
// box resting on y0 (its bottom), centred on x/z
export const bx = (g, w, h, d, c, x, y0, z, o = {}) => part(g, o.round === false ? BX(w, h, d) : RB(w, h, d, o.rad ?? 0.03), c, x, y0 + h / 2, z, o);
export function legs4(g, w, d, h, c, rad = 0.025, inset = 0.06) { for (const sx of [-1, 1]) for (const sz of [-1, 1]) part(g, CY(rad, rad * 0.8, h, 6), c, sx * (w / 2 - inset), h / 2, sz * (d / 2 - inset)); }
// Wire, bars and pickets are thin real strips, not see-through pictures, which are slow on tablets
const WIRE = { kind: 'wire', c: 0xaab0b6, two: true }, BARS = { kind: 'bars', c: 0xb9bec3, two: true }, PICKETS = { kind: 'pickets', c: 0xf4f1ea, two: true };
function meshPanel(g, mat, w, h, x, y, z, ry = 0, cell = 0.1) {
  const pos = [], idx = [], strip = (x1, y1, x2, y2, z = 0) => { const n = pos.length / 3; pos.push(x1, y1, z, x2, y1, z, x2, y2, z, x1, y2, z); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  if (mat.kind === 'pickets') { const n = Math.max(1, Math.round(w / 0.13)); for (let i = 0; i < n; i++) { const c = -w / 2 + (i + 0.5) * w / n, k = pos.length / 3; strip(c - 0.045, -h / 2, c + 0.045, h / 2 - 0.05); pos.push(c, h / 2, 0); idx.push(k + 3, k + 2, k + 4); } strip(-w / 2, -h * 0.32, w / 2, -h * 0.22, 0.012); strip(-w / 2, h * 0.14, w / 2, h * 0.24, 0.012); }
  else { const step = Math.max(cell, mat.kind === 'bars' ? 0.055 : 0.16, Math.max(w, h) / 26), t = mat.kind === 'bars' ? 0.004 : 0.0035, nx = Math.max(1, Math.round(w / step)), ny = Math.max(1, Math.round(h / step)); for (let i = 0; i <= nx; i++) { const c = -w / 2 + i * w / nx; strip(c - t, -h / 2, c + t, h / 2); } if (mat.kind === 'wire') for (let i = 0; i <= ny; i++) { const c = -h / 2 + i * h / ny; strip(-w / 2, c - t, w / 2, c + t); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); return part(g, geo, 0, x, y, z, { mat, ry });
}
function eyes(g, sep, y, z, r = 0.012, c = 0x111111) { for (const s of [-1, 1]) part(g, SP(r, 8, 6), c, s * sep, y, z, { r: 0.2 }); }
let seedN = 7;
const rnd = () => { seedN = (seedN * 16807) % 2147483647; return (seedN - 1) / 2147483646; };
function tailStick(tail, r, len, tilt, c) { const tt = grp(); tt.rotation.x = tilt; tail.add(tt); part(tt, CY(r * 0.6, r, len, 8), c, 0, len / 2, 0, { r: 0.9 }); }
/* ---------- furniture ---------- */
function sofaLike(w, c, c2, seats) {
  const g = grp();
  bx(g, w, 0.4, 0.92, c, 0, 0.06, 0, { rad: 0.06, r: 1 });
  bx(g, w, 0.5, 0.24, c, 0, 0.4, -0.34, { rad: 0.08, r: 1 });
  for (const s of [-1, 1]) bx(g, 0.2, 0.62, 0.92, c, s * (w / 2 - 0.1), 0.06, 0, { rad: 0.08, r: 1 });
  const sw = (w - 0.44) / seats;
  for (let i = 0; i < seats; i++) bx(g, sw - 0.02, 0.14, 0.64, c2, -w / 2 + 0.22 + sw * (i + 0.5), 0.44, 0.1, { rad: 0.06, r: 1 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) part(g, CY(0.025, 0.02, 0.06, 8), COL.char, sx * (w / 2 - 0.08), 0.03, sz * 0.38);
  return g;
}
function sofa() { const g = sofaLike(2.1, 0x7d8794, 0x949dab, 3); bx(g, 0.42, 0.36, 0.12, 0xd9c7a8, -0.6, 0.55, -0.15, { rad: 0.05, rx: -0.2, r: 1 }); bx(g, 0.42, 0.36, 0.12, COL.terra, 0.6, 0.55, -0.15, { rad: 0.05, rx: -0.2, r: 1 }); return g; }
function armchair() { return sofaLike(0.95, 0xb9a58a, 0xcbb89c, 1); }
function coffeeTable() { const g = grp(); bx(g, 1.2, 0.05, 0.62, COL.walnut, 0, 0.38, 0, { rad: 0.015, r: 0.5 }); bx(g, 1.05, 0.03, 0.5, COL.walnut, 0, 0.12, 0, { rad: 0.01 }); legs4(g, 1.2, 0.62, 0.38, COL.char, 0.02, 0.08); return g; }
function diningTable() { const g = grp(); bx(g, 1.8, 0.05, 0.92, COL.oak, 0, 0.72, 0, { rad: 0.015, r: 0.5 }); legs4(g, 1.8, 0.92, 0.72, COL.oak, 0.035, 0.12); return g; }
function chair() {
  const g = grp(); legs4(g, 0.44, 0.44, 0.45, COL.oak, 0.018, 0.04);
  bx(g, 0.46, 0.05, 0.46, COL.oak, 0, 0.45, 0, { rad: 0.01 });
  bx(g, 0.4, 0.04, 0.4, COL.linen, 0, 0.5, 0.01, { rad: 0.015, r: 1 });
  for (const s of [-1, 1]) bx(g, 0.035, 0.45, 0.035, COL.oak, s * 0.2, 0.5, -0.2, { rad: 0.008 });
  bx(g, 0.44, 0.2, 0.035, COL.oak, 0, 0.72, -0.2, { rad: 0.01 });
  return g;
}
function bed(w, duvet) {
  const g = grp();
  bx(g, w, 0.28, 2.1, COL.oak, 0, 0, 0, { rad: 0.03 });
  bx(g, w - 0.08, 0.22, 2.0, COL.white, 0, 0.28, 0.02, { rad: 0.06, r: 1 });
  bx(g, w - 0.02, 0.07, 1.35, duvet, 0, 0.47, 0.35, { rad: 0.03, r: 1 });
  const pw = Math.min(0.6, (w - 0.2) / (w > 1.2 ? 2 : 1));
  (w > 1.2 ? [-w / 4, w / 4] : [0]).forEach(x => bx(g, pw, 0.12, 0.36, COL.linen, x, 0.49, -0.72, { rad: 0.05, r: 1 }));
  bx(g, w + 0.06, 1.0, 0.08, 0x9aa48f, 0, 0, -1.06, { rad: 0.03, r: 1 });
  return g;
}
function bedside() { const g = grp(); bx(g, 0.48, 0.48, 0.4, COL.oak, 0, 0.02, 0, { rad: 0.02 }); legs4(g, 0.44, 0.36, 0.04, COL.char, 0.015, 0.04); bx(g, 0.42, 0.005, 0.005, 0x7a5a3a, 0, 0.3, 0.2, { round: false }); part(g, SP(0.015, 8, 6), COL.brass, 0, 0.39, 0.205, { m: 0.8, r: 0.3 }); return g; }
function wardrobe() { const g = grp(); bx(g, 1.2, 2.1, 0.6, COL.white, 0, 0, 0, { rad: 0.02, r: 0.6 }); bx(g, 0.006, 2.0, 0.01, 0x999999, 0, 0.05, 0.3, { round: false }); for (const s of [-1, 1]) bx(g, 0.02, 0.32, 0.03, COL.brass, s * 0.06, 0.85, 0.31, { m: 0.8, r: 0.3, rad: 0.008 }); return g; }
function bookshelf() {
  const g = grp(); seedN = 11;
  for (const s of [-1, 1]) bx(g, 0.03, 1.9, 0.34, COL.oak, s * 0.485, 0, 0, { rad: 0.006 });
  bx(g, 0.97, 1.9, 0.01, 0x8a6a48, 0, 0, -0.165, { round: false });
  const pal = [0x7d4e57, 0x3f6e8c, 0xd1a95b, 0x5b7f5b, 0xc8c1b4, 0x2f3c55, 0xb0573f];
  for (let i = 0; i < 5; i++) {
    const y0 = 0.02 + i * 0.46;
    bx(g, 0.94, 0.03, 0.34, COL.oak, 0, y0, 0, { rad: 0.006 });
    if (i === 4) break;
    let x = -0.44;
    while (x < 0.38) {
      const w = 0.025 + rnd() * 0.04, h = 0.2 + rnd() * 0.14;
      if (rnd() < 0.08) { x += 0.08; continue; }
      bx(g, w, h, 0.22, pal[Math.floor(rnd() * pal.length)], x + w / 2, y0 + 0.03, 0.03, { round: false, r: 0.8 });
      x += w + 0.004;
    }
  }
  return g;
}
function tvUnit() {
  const g = grp(); bx(g, 1.6, 0.45, 0.42, COL.walnut, 0, 0.04, 0, { rad: 0.02 }); legs4(g, 1.5, 0.36, 0.04, COL.char, 0.015, 0.05);
  bx(g, 0.3, 0.06, 0.2, COL.char, 0, 0.49, 0, { rad: 0.01 }); bx(g, 0.06, 0.1, 0.04, COL.char, 0, 0.55, 0, { round: false });
  bx(g, 1.3, 0.76, 0.05, COL.black, 0, 0.62, 0, { rad: 0.01, r: 0.2 });
  part(g, BX(1.25, 0.71, 0.004), 0x0d1018, 0, 1.0, 0.026, { e: 0x2a4a7a, ei: 0.7, r: 0.2 });
  return g;
}
function desk() { const g = grp(); bx(g, 1.3, 0.04, 0.65, COL.white, 0, 0.72, 0, { rad: 0.01 }); for (const s of [-1, 1]) bx(g, 0.04, 0.72, 0.6, COL.oak, s * 0.6, 0, 0, { rad: 0.01 }); bx(g, 0.4, 0.15, 0.5, COL.oak, 0.38, 0.55, 0, { rad: 0.01 }); return g; }
function deskChair() {
  const g = grp();
  for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; part(g, BX(0.3, 0.03, 0.04), COL.char, Math.cos(a) * 0.15, 0.06, Math.sin(a) * 0.15, { ry: -a }); part(g, SP(0.025, 8, 6), COL.black, Math.cos(a) * 0.29, 0.025, Math.sin(a) * 0.29); }
  part(g, CY(0.025, 0.025, 0.36, 10), COL.steel, 0, 0.25, 0, { m: 0.7, r: 0.3 });
  bx(g, 0.48, 0.08, 0.46, COL.char, 0, 0.42, 0, { rad: 0.035, r: 0.9 });
  bx(g, 0.46, 0.5, 0.06, COL.char, 0, 0.55, -0.22, { rad: 0.04, rx: -0.12, r: 0.9 });
  return g;
}
function island() { const g = grp(); bx(g, 2.0, 0.88, 0.9, COL.white, 0, 0, 0, { rad: 0.02, r: 0.6 }); bx(g, 2.1, 0.05, 1.0, 0x3a3c42, 0, 0.88, 0, { rad: 0.01, r: 0.3 }); for (const x of [-0.6, 0, 0.6]) bx(g, 0.3, 0.02, 0.02, COL.steel, x, 0.74, 0.46, { m: 0.8, r: 0.3, round: false }); return g; }
function stool() { const g = grp(); part(g, CY(0.19, 0.17, 0.06, 20), COL.oak, 0, 0.75, 0); part(g, CY(0.025, 0.025, 0.72, 10), COL.steel, 0, 0.36, 0, { m: 0.7, r: 0.3 }); part(g, CY(0.2, 0.22, 0.03, 20), COL.char, 0, 0.015, 0); part(g, TO(0.15, 0.012, 6, 24), COL.steel, 0, 0.3, 0, { rx: Math.PI / 2, m: 0.7, r: 0.3 }); return g; }
function fridge() { const g = grp(); bx(g, 0.75, 1.85, 0.7, COL.steel, 0, 0, 0, { rad: 0.03, r: 0.3, m: 0.6 }); bx(g, 0.74, 0.008, 0.01, 0x777777, 0, 1.15, 0.352, { round: false }); bx(g, 0.025, 0.4, 0.03, COL.char, -0.3, 1.25, 0.37, { rad: 0.01 }); bx(g, 0.025, 0.4, 0.03, COL.char, -0.3, 0.55, 0.37, { rad: 0.01 }); return g; }
// Rugs: each layer sits a few millimetres above the one below so nothing flickers or sinks into the floor
function rugLayers(w, d, cols) { const g = grp(); cols.forEach((c, i) => bx(g, w - i * 0.2, 0.012, d - i * 0.2, c, 0, i * 0.006, 0, { round: false, r: 1 })); return g; }
function rug() { const g = grp(); bx(g, 2.4, 0.012, 1.7, 0xa8755a, 0, 0, 0, { round: false, r: 1 }); bx(g, 2.2, 0.012, 1.5, 0xe2d6c0, 0, 0.006, 0, { round: false, r: 1 }); bx(g, 1.6, 0.012, 0.9, 0xc99b78, 0, 0.012, 0, { round: false, r: 1 }); return g; }
function roundRug(c1 = 0x6f8796, c2 = 0xdcd5c6) { const g = grp(); part(g, CY(1, 1, 0.012, 48), c1, 0, 0.006, 0, { r: 1 }); part(g, CY(0.78, 0.78, 0.012, 48), c2, 0, 0.012, 0, { r: 1 }); part(g, CY(0.42, 0.42, 0.012, 48), c1, 0, 0.018, 0, { r: 1 }); return g; }
function beanbag() { const g = grp(); part(g, SP(0.45, 20, 14), 0xe0a43a, 0, 0.28, 0, { s: [1, 0.62, 1], r: 1 }); part(g, SP(0.3, 16, 12), 0xe0a43a, 0, 0.45, -0.18, { s: [1, 0.7, 0.75], r: 1 }); return g; }
function piano() {
  const g = grp(); const pat = [1, 1, 0, 1, 1, 1, 0];
  bx(g, 1.5, 1.25, 0.6, COL.black, 0, 0, -0.05, { rad: 0.02, r: 0.15 });
  bx(g, 1.42, 0.08, 0.26, COL.black, 0, 0.68, 0.3, { rad: 0.01, r: 0.15 });
  bx(g, 1.32, 0.025, 0.17, 0xf5f3ee, 0, 0.76, 0.32, { round: false, r: 0.3 });
  for (let i = 0; i < 35; i++) if (pat[i % 7]) bx(g, 0.016, 0.02, 0.09, COL.black, -0.64 + i * 0.0367 + 0.018, 0.785, 0.29, { round: false, r: 0.2 });
  for (const s of [-1, 1]) bx(g, 0.06, 0.68, 0.06, COL.black, s * 0.68, 0, 0.36, { rad: 0.01, r: 0.15 });
  bx(g, 0.5, 0.25, 0.02, 0x2a2a2e, 0, 0.92, 0.2, { round: false, rx: -0.2 });
  return g;
}
function bathtub() {
  const g = grp(), c = COL.white;
  bx(g, 1.7, 0.15, 0.8, c, 0, 0, 0, { rad: 0.06, r: 0.3 });
  for (const s of [-1, 1]) { bx(g, 1.7, 0.42, 0.08, c, 0, 0.12, s * 0.36, { rad: 0.035, r: 0.3 }); bx(g, 0.1, 0.42, 0.66, c, s * 0.8, 0.12, 0, { rad: 0.035, r: 0.3 }); }
  part(g, BX(1.5, 0.02, 0.62), 0x7fc8d8, 0, 0.42, 0, { r: 0.1 });
  part(g, CY(0.02, 0.02, 0.22, 10), COL.steel, -0.78, 0.64, 0, { m: 0.8, r: 0.25 });
  part(g, CY(0.015, 0.015, 0.14, 10), COL.steel, -0.72, 0.74, 0, { rz: Math.PI / 2, m: 0.8, r: 0.25 });
  return g;
}

/* ---------- accessories ---------- */
function floorLamp() { const g = grp(); part(g, CY(0.17, 0.19, 0.03, 24), COL.char, 0, 0.015, 0); part(g, CY(0.012, 0.012, 1.45, 8), COL.brass, 0, 0.75, 0, { m: 0.8, r: 0.3 }); part(g, CY(0.16, 0.23, 0.32, 24, 1, true), 0, 0, 1.5, 0, { mat: SHADE }); part(g, SP(0.05, 10, 8), 0, 0, 1.44, 0, { mat: LED }); return g; }
function tableLamp() { const g = grp(); part(g, SP(0.1, 16, 12), 0x9fb6a8, 0, 0.1, 0, { s: [1, 1.1, 1], r: 0.3 }); part(g, CY(0.012, 0.012, 0.12, 8), COL.brass, 0, 0.25, 0, { m: 0.8, r: 0.3 }); part(g, CY(0.1, 0.15, 0.18, 20, 1, true), 0, 0, 0.38, 0, { mat: SHADE }); part(g, SP(0.03, 8, 6), 0, 0, 0.35, 0, { mat: LED }); return g; }
function pottedPlant() {
  const g = grp(); part(g, CY(0.2, 0.15, 0.36, 20), COL.terra, 0, 0.18, 0, { r: 0.9 }); part(g, CY(0.18, 0.18, 0.02, 20), 0x3b2b20, 0, 0.355, 0);
  for (let i = 0; i < 9; i++) { const a = i * 2.4; part(g, SP(0.16, 10, 8), i % 2 ? 0x3f7a3a : 0x356b32, Math.cos(a) * 0.12, 0.5 + (i % 3) * 0.08, Math.sin(a) * 0.12, { s: [0.6, 1.4, 0.35], ry: -a, rz: 0.35, r: 0.8 }); }
  return g;
}
function tallPlant() {
  const g = grp(); part(g, CY(0.24, 0.2, 0.46, 20), COL.white, 0, 0.23, 0, { r: 0.5 }); part(g, CY(0.025, 0.03, 1.0, 8), COL.walnut, 0, 0.9, 0);
  for (let i = 0; i < 14; i++) { const a = i * 2.2, y = 0.85 + i * 0.065; part(g, SP(0.13, 10, 8), i % 3 ? 0x2f6b34 : 0x3d7e3e, Math.cos(a) * 0.16, y, Math.sin(a) * 0.16, { s: [1.3, 0.25, 1.0], ry: -a, rz: 0.3, r: 0.7 }); }
  return g;
}
function flowers() {
  const g = grp(); part(g, CY(0.07, 0.05, 0.26, 16), 0x7aa7c7, 0, 0.13, 0, { r: 0.15, m: 0.1 });
  const cols = [0xf2a7c3, 0xf5d26b, 0xffffff, 0xe86d6d];
  for (let i = 0; i < 7; i++) { const a = i * 0.9; part(g, CY(0.005, 0.005, 0.3, 5), 0x4a7a3a, Math.cos(a) * 0.025, 0.38, Math.sin(a) * 0.025, { rx: Math.sin(a) * 0.25, rz: -Math.cos(a) * 0.25 }); part(g, SP(0.035, 10, 8), cols[i % 4], Math.cos(a) * 0.065, 0.52 + (i % 2) * 0.03, Math.sin(a) * 0.065, { r: 0.8 }); }
  return g;
}
function books() { const g = grp(); [0x7d4e57, 0x3f6e8c, 0xd1a95b, 0x5b7f5b].forEach((c, i) => bx(g, 0.25 - i * 0.012, 0.045, 0.18, c, 0.008 * (i % 2), i * 0.045, 0, { rad: 0.004, ry: (i - 1.5) * 0.09, r: 0.8 })); return g; }
function laptop() {
  const g = grp(); bx(g, 0.34, 0.018, 0.24, 0x9da3aa, 0, 0, 0, { rad: 0.006, m: 0.6, r: 0.3 }); part(g, BX(0.3, 0.002, 0.11), 0x2b2d31, 0, 0.019, 0.02);
  const h = grp(); h.position.set(0, 0.018, -0.115); h.rotation.x = -0.3; g.add(h);
  bx(h, 0.34, 0.22, 0.012, 0x9da3aa, 0, 0, 0, { rad: 0.004, m: 0.6, r: 0.3 }); part(h, BX(0.31, 0.19, 0.002), 0x111318, 0, 0.11, 0.007, { e: 0x4a7ab8, ei: 0.9 });
  return g;
}
function globe() {
  const g = grp(); part(g, CY(0.08, 0.1, 0.02, 20), COL.brass, 0, 0.01, 0, { m: 0.8, r: 0.3 }); part(g, CY(0.01, 0.01, 0.12, 8), COL.brass, 0, 0.08, 0, { m: 0.8, r: 0.3 });
  const tilt = grp(); tilt.position.y = 0.3; tilt.rotation.z = 0.4; g.add(tilt);
  const spin = grp(); tilt.add(spin);
  part(spin, SP(0.15, 24, 16), 0x3c78b8, 0, 0, 0, { r: 0.4 });
  [[1, 0.3, 0.2], [-0.6, 0.5, 0.6], [0.2, -0.4, -0.9], [-0.9, -0.1, -0.3], [0.5, 0.7, -0.4], [0, -0.8, 0.5]].forEach(v => { const n = new THREE.Vector3(...v).normalize().multiplyScalar(0.125); part(spin, SP(0.055, 8, 6), 0x5c9c4c, n.x, n.y, n.z, { r: 0.8 }); });
  part(tilt, TO(0.17, 0.006, 6, 40, Math.PI * 1.2), COL.brass, 0, 0, 0, { rz: -Math.PI * 0.6, m: 0.8, r: 0.3 });
  g.userData.tick = (t, dt) => { spin.rotation.y += dt * 0.4; };
  return g;
}
function guitar() {
  const g = grp(); bx(g, 0.3, 0.02, 0.25, COL.char, 0, 0, 0, { rad: 0.008 });
  const b = grp(); b.position.set(0, 0.02, 0); b.rotation.x = -0.22; g.add(b);
  part(b, SP(0.19, 20, 12), 0xc8844a, 0, 0.22, 0, { s: [1, 1, 0.26], r: 0.4 });
  part(b, SP(0.15, 20, 12), 0xc8844a, 0, 0.46, 0, { s: [1, 1, 0.26], r: 0.4 });
  part(b, CY(0.05, 0.05, 0.01, 20), 0x221510, 0, 0.42, 0.046, { rx: Math.PI / 2 });
  bx(b, 0.12, 0.02, 0.012, COL.walnut, 0, 0.2, 0.048, { round: false });
  bx(b, 0.055, 0.5, 0.03, COL.walnut, 0, 0.58, 0, { rad: 0.008 });
  bx(b, 0.08, 0.15, 0.03, COL.char, 0, 1.06, 0, { rad: 0.01 });
  return g;
}
function beachBall() { const g = grp(); part(g, SP(0.22, 24, 16), 0, 0, 0.22, 0, { mat: BALL }); return g; }
function candles() {
  const g = grp(); part(g, CY(0.16, 0.16, 0.02, 24), COL.brass, 0, 0.01, 0, { m: 0.8, r: 0.3 });
  const flames = [];
  [[-0.07, 0.18, -0.02], [0.05, 0.13, 0.05], [0.06, 0.1, -0.07]].forEach(([x, h, z]) => { part(g, CY(0.035, 0.035, h, 16), 0xf4efe4, x, 0.02 + h / 2, z, { r: 0.9 }); flames.push(part(g, CO(0.014, 0.045, 8), 0, x, 0.045 + h, z, { mat: LED })); });
  g.userData.tick = t => flames.forEach((f, i) => { f.scale.y = 0.85 + Math.sin(t * 13 + i * 2) * 0.12 + Math.sin(t * 29 + i) * 0.06; });
  return g;
}
function fishBowl() {
  const g = grp();
  part(g, SP(0.2, 24, 16), 0, 0, 0.2, 0, { mat: GLASSY });
  part(g, SPH(0.185, 24, 16, 0, Math.PI * 2, Math.PI * 0.32, Math.PI * 0.68), 0, 0, 0.2, 0, { mat: WATERY });
  part(g, new THREE.CircleGeometry(0.156, 24), 0, 0, 0.299, 0, { mat: WATERY, rx: -Math.PI / 2 });
  for (let i = 0; i < 6; i++) part(g, SP(0.025, 6, 4), [0xd7c9a7, 0x9a8f7a, 0xe8e2d4][i % 3], Math.cos(i) * 0.08, 0.035, Math.sin(i) * 0.08, { s: [1, 0.6, 1] });
  const fish = [0xf08a24, 0xf5c242].map((c, i) => { const f = grp(); g.add(f); part(f, SP(0.028, 10, 8), c, 0, 0, 0, { s: [0.6, 0.85, 1.4], r: 0.4 }); part(f, CO(0.024, 0.035, 6), c, 0, 0, -0.05, { rx: -Math.PI / 2, s: [0.4, 1, 1] }); return f; });
  g.userData.tick = t => fish.forEach((f, i) => { const a = t * (0.8 + i * 0.35) + i * 3; f.position.set(Math.cos(a) * 0.09, 0.15 + i * 0.05 + Math.sin(t * 2 + i) * 0.012, Math.sin(a) * 0.09); f.rotation.y = -a; });
  return g;
}
function mug() { const g = grp(); part(g, CY(0.045, 0.04, 0.1, 20), 0xe9e4da, 0, 0.05, 0, { r: 0.4 }); part(g, TO(0.03, 0.008, 8, 16), 0xe9e4da, 0.05, 0.05, 0, { r: 0.4 }); part(g, CY(0.04, 0.04, 0.004, 20), 0x4a2c1a, 0, 0.096, 0, { r: 0.2 }); return g; }

/* ---------- soft toys ---------- */
function teddy(s = 1, c = 0xa8743f) {
  const g = grp(), lt = 0xe0c39a, P_ = { r: 1 };
  part(g, SP(0.13 * s), c, 0, 0.14 * s, 0, { s: [1, 1.1, 0.9], r: 1 });
  part(g, SP(0.08 * s), lt, 0, 0.13 * s, 0.085 * s, { s: [1, 1.2, 0.5], r: 1 });
  part(g, SP(0.1 * s), c, 0, 0.33 * s, 0.01 * s, P_);
  part(g, SP(0.045 * s), lt, 0, 0.31 * s, 0.09 * s, { s: [1, 0.8, 0.8], r: 1 });
  part(g, SP(0.015 * s, 8, 6), 0x1a1a1a, 0, 0.325 * s, 0.13 * s, { r: 0.3 });
  eyes(g, 0.035 * s, 0.36 * s, 0.085 * s, 0.013 * s);
  for (const k of [-1, 1]) {
    part(g, SP(0.035 * s), c, k * 0.07 * s, 0.42 * s, 0, { s: [1, 1, 0.6], r: 1 });
    part(g, SP(0.04 * s), c, k * 0.13 * s, 0.18 * s, 0.03 * s, { s: [1, 1.6, 1], rz: k * 0.5, r: 1 });
    part(g, SP(0.05 * s), c, k * 0.07 * s, 0.04 * s, 0.08 * s, { s: [1, 0.8, 1.5], r: 1 });
  }
  part(g, TO(0.06 * s, 0.012 * s, 6, 20), 0xc0392b, 0, 0.245 * s, 0.01 * s, { rx: Math.PI / 2 });
  return g;
}
function plushBunny() {
  const g = grp(), c = 0xf3e3e8, pk = 0xf2a9bd;
  part(g, SP(0.11), c, 0, 0.11, 0, { s: [1, 1.05, 0.9], r: 1 }); part(g, SP(0.085), c, 0, 0.27, 0.01, { r: 1 });
  for (const k of [-1, 1]) { bx(g, 0.045, 0.18, 0.02, c, k * 0.035, 0.32, 0, { rz: -k * 0.15, rad: 0.012, r: 1 }); bx(g, 0.024, 0.13, 0.008, pk, k * 0.035, 0.345, 0.012, { rz: -k * 0.15, rad: 0.004, r: 1 }); part(g, SP(0.04, 8, 6), c, k * 0.05, 0.03, 0.08, { s: [1, 0.7, 1.4], r: 1 }); }
  eyes(g, 0.035, 0.29, 0.08, 0.012); part(g, SP(0.012, 6, 4), pk, 0, 0.265, 0.093); part(g, SP(0.035, 8, 6), 0xffffff, 0, 0.08, -0.1, { r: 1 });
  return g;
}
function penguin() {
  const g = grp(), o = 0xf29a2e;
  part(g, SP(0.12), 0x24262c, 0, 0.15, 0, { s: [1, 1.3, 0.95], r: 1 }); part(g, SP(0.1), 0xffffff, 0, 0.14, 0.05, { s: [0.85, 1.15, 0.6], r: 1 });
  eyes(g, 0.035, 0.27, 0.095, 0.014); part(g, CO(0.022, 0.05, 8), o, 0, 0.245, 0.115, { rx: Math.PI / 2 });
  for (const k of [-1, 1]) { part(g, SP(0.035, 8, 6), o, k * 0.05, 0.012, 0.07, { s: [1, 0.35, 1.5] }); bx(g, 0.02, 0.13, 0.08, 0x24262c, k * 0.12, 0.08, 0, { rz: k * 0.25, rad: 0.009, r: 1 }); }
  return g;
}
function elephant() {
  const g = grp(), c = 0x9aa3ad;
  part(g, SP(0.13), c, 0, 0.15, -0.02, { s: [1, 0.9, 1.1], r: 1 }); part(g, SP(0.1), c, 0, 0.26, 0.1, { r: 1 });
  for (const k of [-1, 1]) { part(g, SP(0.08), c, k * 0.11, 0.27, 0.07, { s: [0.25, 1, 1], r: 1 }); part(g, SP(0.06), 0xe8b4c0, k * 0.125, 0.27, 0.075, { s: [0.15, 0.8, 0.8], r: 1 }); for (const z of [-0.1, 0.06]) part(g, CY(0.035, 0.04, 0.08, 10), c, k * 0.07, 0.04, z, { r: 1 }); }
  [[0.2, 0.2, 0.042], [0.15, 0.235, 0.036], [0.1, 0.25, 0.03]].forEach(([y, z, r]) => part(g, SP(r, 10, 8), c, 0, y, z, { r: 1 }));
  eyes(g, 0.045, 0.3, 0.19, 0.012);
  return g;
}
function dino() {
  const g = grp(), c = 0x6cbf5b;
  part(g, SP(0.12), c, 0, 0.13, 0, { s: [1, 0.85, 1.3], r: 1 }); part(g, SP(0.09), 0xc8e6a0, 0, 0.11, 0.07, { s: [0.8, 0.8, 0.6], r: 1 });
  part(g, SP(0.08), c, 0, 0.27, 0.15, { s: [1, 0.9, 1.2], r: 1 }); eyes(g, 0.04, 0.3, 0.23, 0.013);
  part(g, CO(0.07, 0.25, 10), c, 0, 0.1, -0.24, { rx: -Math.PI / 2 - 0.25, r: 1 });
  for (let i = 0; i < 5; i++) part(g, CO(0.025, 0.06, 6), 0xf29a2e, 0, 0.22 + Math.sin(i * 0.7) * 0.03 - i * 0.015, 0.12 - i * 0.07, { r: 1 });
  for (const k of [-1, 1]) for (const z of [-0.08, 0.08]) part(g, SP(0.04, 8, 6), c, k * 0.08, 0.03, z, { s: [1, 0.8, 1.2], r: 1 });
  return g;
}
function octopus() {
  const g = grp(), c = 0x9a6ac8;
  part(g, SP(0.13), c, 0, 0.2, 0, { s: [1, 1.1, 1], r: 1 });
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; [[0.1, 0.06, 0.04], [0.16, 0.035, 0.032], [0.2, 0.05, 0.026]].forEach(([d, y, r]) => part(g, SP(r, 8, 6), c, Math.cos(a) * d, y, Math.sin(a) * d, { r: 1 })); }
  for (const k of [-1, 1]) { part(g, SP(0.03, 10, 8), 0xffffff, k * 0.05, 0.22, 0.11); part(g, SP(0.016, 8, 6), 0x111111, k * 0.05, 0.22, 0.135); part(g, SP(0.02, 8, 6), 0xf2a9bd, k * 0.08, 0.17, 0.1, { s: [1, 0.6, 0.4] }); }
  return g;
}
function whale() {
  const g = grp(), c = 0x4f86c6;
  part(g, SP(0.15), c, 0, 0.13, 0, { s: [1, 0.8, 1.6], r: 1 }); part(g, SP(0.13), 0xeef3f8, 0, 0.09, 0.04, { s: [0.85, 0.55, 1.45], r: 1 });
  bx(g, 0.26, 0.025, 0.08, c, 0, 0.17, -0.27, { rad: 0.012, rx: 0.4, r: 1 });
  for (const k of [-1, 1]) bx(g, 0.1, 0.02, 0.06, c, k * 0.15, 0.06, 0.06, { rad: 0.009, rz: k * 0.4, r: 1 });
  eyes(g, 0.1, 0.15, 0.17, 0.013);
  return g;
}
function unicorn() {
  const g = grp(), c = 0xfbf8f4, pastel = [0xf2a9bd, 0xb6a8f0, 0x9ed8e8, 0xf5d26b];
  part(g, SP(0.12), c, 0, 0.16, 0, { s: [1, 0.9, 1.3], r: 1 });
  for (const k of [-1, 1]) for (const z of [-0.09, 0.09]) part(g, CY(0.03, 0.032, 0.09, 10), c, k * 0.06, 0.045, z, { r: 1 });
  part(g, SP(0.08), c, 0, 0.3, 0.13, { r: 1 }); part(g, SP(0.05), 0xf6dfe6, 0, 0.28, 0.2, { s: [1, 0.85, 1], r: 1 });
  part(g, CO(0.02, 0.11, 10), 0xe8c25a, 0, 0.41, 0.15, { rx: 0.35, m: 0.4, r: 0.4 });
  eyes(g, 0.045, 0.32, 0.19, 0.012);
  pastel.forEach((pc, i) => { part(g, SP(0.035, 8, 6), pc, 0, 0.36 - i * 0.045, 0.06 - i * 0.04, { r: 1 }); part(g, SP(0.035, 8, 6), pc, 0, 0.2 - i * 0.03, -0.16 - i * 0.02, { r: 1 }); });
  return g;
}

/* ---------- pets (rigged so they can walk) ---------- */
function quad(o) {
  const g = grp(), rig = grp(); g.add(rig);
  const [bw, bh, bl] = o.body, y = o.legH + bh / 2;
  part(rig, RB(bw, bh, bl, Math.min(bw, bh) * 0.45), o.c, 0, y, 0, { r: 0.9 });
  const legs = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const L = grp(); L.position.set(sx * (bw / 2 - o.legR * 1.3), o.legH + 0.02, sz * (bl / 2 - o.legR * 1.8)); rig.add(L);
    part(L, CY(o.legR, o.legR * 0.85, o.legH + 0.02, 8), o.legC || o.c, 0, -(o.legH + 0.02) / 2, 0, { r: 0.9 });
    part(L, SP(o.legR * 1.1, 8, 6), o.pawC || o.legC || o.c, 0, -o.legH - 0.02 + o.legR * 0.6, o.legR * 0.4, { s: [1, 0.6, 1.3], r: 0.9 });
    legs.push(L);
  }
  const head = grp(); head.position.set(0, y + bh * 0.35, bl / 2 + o.neck); rig.add(head);
  const tail = grp(); tail.position.set(0, y + bh * 0.25, -bl / 2 + 0.02); rig.add(tail);
  Object.assign(g.userData, { rig, legs, head, tail });
  return g;
}
function dog(c = 0xd4a25a, ear = 0x9c6a2c, muzzle = 0xedcf9c, s = 1) {
  const g = quad({ body: [0.3, 0.28, 0.62], c, legH: 0.26, legR: 0.045, neck: 0.02 });
  const { head, tail, rig } = g.userData;
  part(head, RB(0.22, 0.22, 0.24, 0.08), c, 0, 0.08, 0.06, { r: 0.9 });
  part(head, RB(0.13, 0.1, 0.14, 0.04), muzzle, 0, 0.02, 0.21, { r: 0.9 });
  part(head, SP(0.026, 8, 6), 0x1a1a1a, 0, 0.06, 0.28, { r: 0.3 });
  eyes(head, 0.06, 0.12, 0.175, 0.018);
  for (const k of [-1, 1]) part(head, RB(0.05, 0.16, 0.11, 0.02), ear, k * 0.125, 0.04, 0.04, { rz: k * 0.18, r: 0.9 });
  part(head, RB(0.05, 0.012, 0.06, 0.005), 0xe46a7a, 0, -0.03, 0.26);
  part(rig, RB(0.24, 0.05, 0.1, 0.02), 0xc0392b, 0, 0.5, 0.28);
  tailStick(tail, 0.028, 0.3, -0.7, c);
  if (s !== 1) g.scale.setScalar(s);
  return g;
}
function cat(c = 0xe08f4a, stripe = 0xb8652a, eye = 0x6fbf4a, muzzle = 0xf6e2c8) {
  const g = quad({ body: [0.19, 0.19, 0.44], c, legH: 0.2, legR: 0.03, neck: 0.0 });
  const { head, tail, rig } = g.userData;
  part(head, SP(0.1, 16, 12), c, 0, 0.07, 0.05, { s: [1.05, 0.92, 0.95], r: 0.9 });
  part(head, SP(0.045, 10, 8), muzzle, 0, 0.04, 0.13, { s: [1, 0.7, 0.7], r: 0.9 });
  for (const s of [-1, 1]) part(head, CO(0.035, 0.07, 4), c, s * 0.055, 0.17, 0.04, { rz: -s * 0.25, r: 0.9 });
  eyes(head, 0.04, 0.09, 0.135, 0.016, eye);
  part(head, SP(0.012, 6, 4), 0xe58a9a, 0, 0.06, 0.155);
  if (stripe !== null) for (let i = 0; i < 3; i++) part(rig, RB(0.2, 0.02, 0.04, 0.01), stripe, 0, 0.385, -0.12 + i * 0.1);
  tailStick(tail, 0.02, 0.38, -0.45, c);
  return g;
}
function tortoise() {
  const c = 0x8c8a5a, g = quad({ body: [0.28, 0.07, 0.36], c, legH: 0.06, legR: 0.045, neck: 0.04 });
  const { head, tail, rig } = g.userData;
  part(rig, SPH(0.22, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0x5d6b33, 0, 0.1, 0, { s: [1, 0.75, 1.15], r: 0.8 });
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; part(rig, SP(0.05, 8, 6), 0x3e4a22, Math.cos(a) * 0.11, 0.235, Math.sin(a) * 0.13, { s: [1, 0.35, 1] }); }
  part(rig, SP(0.06, 8, 6), 0x3e4a22, 0, 0.262, 0, { s: [1, 0.35, 1] });
  part(head, SP(0.055, 12, 10), c, 0, 0, 0.05, { s: [0.9, 0.85, 1.2], r: 0.8 });
  eyes(head, 0.03, 0.02, 0.1, 0.01);
  tailStick(tail, 0.015, 0.06, -2.2, c);
  return g;
}
function bunny() {
  const g = grp(), rig = grp(); g.add(rig); const c = 0xf4f1ec, pk = 0xf2b8c6;
  part(rig, SP(0.13, 16, 12), c, 0, 0.13, -0.02, { s: [1, 0.95, 1.25], r: 1 });
  const head = grp(); head.position.set(0, 0.24, 0.14); rig.add(head);
  part(head, SP(0.085, 14, 10), c, 0, 0, 0, { r: 1 });
  eyes(head, 0.045, 0.02, 0.06, 0.014);
  part(head, SP(0.012, 6, 4), pk, 0, -0.01, 0.085);
  const ears = [];
  for (const s of [-1, 1]) { const e = grp(); e.position.set(s * 0.035, 0.06, -0.01); e.rotation.z = -s * 0.15; head.add(e); part(e, RB(0.045, 0.17, 0.025, 0.012), c, 0, 0.085, 0, { r: 1 }); part(e, RB(0.025, 0.13, 0.01, 0.004), pk, 0, 0.08, 0.013, { r: 1 }); ears.push(e); }
  part(rig, SP(0.04, 8, 6), 0xffffff, 0, 0.14, -0.18, { r: 1 });
  for (const s of [-1, 1]) { part(rig, SP(0.045, 8, 6), c, s * 0.07, 0.03, 0, { s: [0.8, 0.6, 1.6], r: 1 }); part(rig, SP(0.025, 8, 6), c, s * 0.04, 0.025, 0.13, { s: [1, 0.8, 1.3], r: 1 }); }
  Object.assign(g.userData, { rig, head, ears });
  return g;
}
function parrot() {
  const g = grp(), rig = grp(); g.add(rig);
  part(rig, SP(0.08, 14, 10), 0x2fa84f, 0, 0.19, 0, { s: [1, 1.35, 1], r: 0.6 });
  part(rig, SP(0.06, 12, 8), 0xf2d04a, 0, 0.17, 0.04, { s: [0.9, 1.2, 0.6], r: 0.6 });
  const head = grp(); head.position.set(0, 0.32, 0.02); rig.add(head);
  part(head, SP(0.065, 14, 10), 0xd8322e, 0, 0, 0, { r: 0.6 });
  part(head, CO(0.025, 0.06, 8), 0x3a3a3a, 0, -0.01, 0.07, { rx: Math.PI / 2 + 0.5 });
  for (const s of [-1, 1]) { part(head, SP(0.016, 8, 6), 0xffffff, s * 0.04, 0.015, 0.045); part(head, SP(0.009, 6, 4), 0x111111, s * 0.046, 0.016, 0.055); }
  const wings = [];
  for (const s of [-1, 1]) { const w = grp(); w.position.set(s * 0.075, 0.26, 0); rig.add(w); part(w, RB(0.025, 0.17, 0.13, 0.012), 0x2d6fc4, 0, -0.07, -0.01, { rx: 0.2, r: 0.6 }); wings.push(w); }
  part(rig, RB(0.06, 0.02, 0.22, 0.008), 0xd8322e, 0, 0.11, -0.13, { rx: -0.6, r: 0.6 });
  for (const s of [-1, 1]) part(rig, CY(0.008, 0.008, 0.1, 5), 0x777777, s * 0.03, 0.05, 0);
  Object.assign(g.userData, { rig, head, wings });
  return g;
}
function duck(c = 0xfbfaf5, o = 0xf29a2e) {
  const g = grp(), rig = grp(); g.add(rig);
  part(rig, SP(0.12, 16, 12), c, 0, 0.17, 0, { s: [1, 0.85, 1.4], r: 0.9 });
  part(rig, CO(0.05, 0.1, 8), c, 0, 0.23, -0.17, { rx: -0.9, r: 0.9 });
  for (const s of [-1, 1]) part(rig, SP(0.06, 10, 8), 0xeeece4, s * 0.1, 0.19, -0.02, { s: [0.35, 0.7, 1.3], r: 0.9 });
  const head = grp(); head.position.set(0, 0.32, 0.12); rig.add(head);
  part(head, SP(0.07, 14, 10), c, 0, 0, 0, { r: 0.9 });
  part(head, RB(0.06, 0.02, 0.08, 0.008), o, 0, -0.015, 0.08);
  eyes(head, 0.04, 0.015, 0.05, 0.011);
  const legs = [];
  for (const s of [-1, 1]) { const L = grp(); L.position.set(s * 0.05, 0.08, 0.02); rig.add(L); part(L, CY(0.01, 0.01, 0.07, 6), o, 0, -0.035, 0); part(L, RB(0.05, 0.01, 0.07, 0.004), o, 0, -0.075, 0.025); legs.push(L); }
  Object.assign(g.userData, { rig, head, legs });
  return g;
}

/* ---------- shared looks for the new models ---------- */
const CER = 0xf6f6f2;   // ceramic white
const MIRROR = { c: 0xd3e4ee };
const chrome = o => Object.assign({ m: 0.95, r: 0.12 }, o);
function leafy(g, x, y, z, r, n, cols, spread = 1) { for (let i = 0; i < n; i++) { const a = rnd() * Math.PI * 2, d = rnd() * r * 0.6 * spread; part(g, new THREE.IcosahedronGeometry(r * (0.45 + rnd() * 0.35), 0), cols[i % cols.length], x + Math.cos(a) * d, y + (rnd() - 0.4) * r * 0.6, z + Math.sin(a) * d, { r: 0.95, rx: rnd() * 3, ry: rnd() * 3 }); } }
function blooms(g, x, y, z, r, n, cols, size = 0.035) { for (let i = 0; i < n; i++) { const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * r; part(g, new THREE.IcosahedronGeometry(size * (0.8 + rnd() * 0.5), 0), cols[i % cols.length], x + Math.cos(a) * d, y + rnd() * size * 2, z + Math.sin(a) * d, { r: 0.7 }); } }
function pot(g, r = 0.18, h = 0.3, c = COL.terra) { part(g, CY(r, r * 0.78, h, 20), c, 0, h / 2, 0, { r: 0.85 }); part(g, CY(r * 0.92, r * 0.92, 0.02, 20), 0x3b2b20, 0, h - 0.01, 0); return h; }

/* ---------- more furniture ---------- */
function loveseat() { const g = sofaLike(1.55, 0xa86a5a, 0xbd8070, 2); bx(g, 0.4, 0.34, 0.12, 0xe8dcc6, -0.35, 0.55, -0.15, { rad: 0.05, rx: -0.2, r: 1 }); return g; }
function bunkBed() {
  const g = grp(), w = 1.0, c = COL.white;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(g, 0.07, 1.75, 0.07, c, sx * (w / 2 + 0.02), 0, sz * 1.0, { rad: 0.015 });
  [0.18, 1.12].forEach((y, i) => {
    bx(g, w + 0.06, 0.12, 2.06, c, 0, y, 0, { rad: 0.02 });
    bx(g, w - 0.04, 0.16, 1.96, 0xf4f1ea, 0, y + 0.12, 0, { rad: 0.05, r: 1 });
    bx(g, w - 0.02, 0.06, 1.3, i ? 0x7fb0d8 : 0xf2b84b, 0, y + 0.28, 0.32, { rad: 0.03, r: 1 });
    bx(g, 0.55, 0.1, 0.32, COL.linen, 0, y + 0.29, -0.75, { rad: 0.04, r: 1 });
  });
  bx(g, w + 0.06, 0.06, 0.06, c, 0, 1.6, 1.0, { rad: 0.01 }); bx(g, w + 0.06, 0.06, 0.06, c, 0, 1.6, -1.0, { rad: 0.01 });
  for (const sx of [-1, 1]) bx(g, 0.05, 0.05, sx > 0 ? 1.45 : 2.0, c, sx * (w / 2 + 0.02), 1.6, sx > 0 ? -0.27 : 0, { rad: 0.01 });
  for (let i = 0; i < 5; i++) bx(g, 0.04, 0.03, 0.4, c, w / 2 + 0.06, 0.3 + i * 0.3, 0.75, { rad: 0.01 });
  for (const z of [0.55, 0.95]) bx(g, 0.05, 1.75, 0.05, c, w / 2 + 0.06, 0, z, { rad: 0.01 });
  return g;
}
function drawers() { const g = grp(); bx(g, 0.9, 0.95, 0.48, COL.oak, 0, 0.06, 0, { rad: 0.015 }); legs4(g, 0.86, 0.44, 0.06, COL.char, 0.015, 0.04); for (let i = 0; i < 4; i++) { bx(g, 0.86, 0.004, 0.004, 0x7a5a3a, 0, 0.1 + i * 0.23, 0.241, { round: false }); part(g, SP(0.016, 8, 6), COL.brass, 0, 0.21 + i * 0.23, 0.25, chrome({})); } return g; }
function sideboard() { const g = grp(); bx(g, 1.8, 0.62, 0.45, COL.walnut, 0, 0.16, 0, { rad: 0.015, r: 0.5 }); legs4(g, 1.7, 0.4, 0.16, COL.char, 0.015, 0.05); for (const x of [-0.3, 0.3]) bx(g, 0.004, 0.56, 0.004, 0x3a2618, x, 0.19, 0.226, { round: false }); for (const x of [-0.6, 0, 0.6]) bx(g, 0.16, 0.012, 0.02, COL.brass, x, 0.7, 0.235, chrome({ round: false })); return g; }
function runnerRug() { return rugLayers(3.0, 0.8, [0x3e5a73, 0xd8cdb6, 0xb85c45]); }
function stripeRug() { const g = grp(); [0xe9e2d2, 0x5a7d8c, 0xe9e2d2, 0xd9a441, 0xe9e2d2, 0x5a7d8c, 0xe9e2d2].forEach((c, i) => bx(g, 2.0, 0.012, 0.2, c, 0, 0, -0.6 + i * 0.2, { round: false, r: 1 })); return g; }
function toyBox() { const g = grp(); bx(g, 0.8, 0.45, 0.45, 0x6fb3d9, 0, 0, 0, { rad: 0.03, r: 0.6 }); bx(g, 0.84, 0.06, 0.48, 0xf2c14e, 0, 0.45, 0, { rad: 0.02, r: 0.6 }); for (const [c, x] of [[0xe94b3c, -0.2], [0x6cbf5b, 0.05], [0x9a6ac8, 0.25]]) bx(g, 0.12, 0.12, 0.12, c, x, 0.12, 0.23, { rad: 0.02 }); return g; }
function teepee() {
  const g = grp(), h = 1.7;
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; part(g, CY(0.015, 0.015, 1.95, 6), COL.oak, Math.cos(a) * 0.38, h / 2 + 0.05, Math.sin(a) * 0.38, { rx: Math.sin(a) * 0.34, rz: -Math.cos(a) * 0.34 }); }
  const cone = CO(0.72, h * 0.85, 5, 1, true, Math.PI * 0.3, Math.PI * 1.65);
  part(g, cone, 0xf1e6d2, 0, h * 0.42, 0, { r: 1, mat: cloth(0xf1e6d2) });
  bx(g, 1.0, 0.05, 1.0, 0x9fc3c9, 0, 0, 0, { rad: 0.02, r: 1 });
  return g;
}

/* ---------- kitchen ---------- */
function counter(w = 1.2, top = 0x3a3c42, body = COL.white) {
  const g = grp();
  bx(g, w - 0.02, 0.1, 0.54, COL.char, 0, 0, -0.03, { round: false });
  bx(g, w, 0.78, 0.6, body, 0, 0.1, 0, { rad: 0.008, r: 0.6 });
  bx(g, w + 0.01, 0.04, 0.64, top, 0, 0.88, 0.02, { rad: 0.006, r: 0.35 });
  bx(g, w - 0.02, 0.004, 0.004, 0x9a9a9a, 0, 0.62, 0.301, { round: false });
  if (w > 0.8) bx(g, 0.004, 0.5, 0.004, 0x9a9a9a, 0, 0.11, 0.301, { round: false });
  for (const x of (w > 0.8 ? [-w / 4, w / 4] : [0])) bx(g, 0.22, 0.014, 0.02, COL.steel, x, 0.7, 0.31, chrome({ round: false }));
  return g;
}
function sinkUnit() {
  const g = counter(1.2);
  part(g, BX(0.56, 0.012, 0.4), COL.steel, -0.1, 0.915, 0.02, chrome({ r: 0.3 }));
  part(g, BX(0.5, 0.004, 0.34), 0x6c7278, -0.1, 0.923, 0.02, { m: 0.6, r: 0.35 });
  part(g, CY(0.018, 0.022, 0.32, 10), COL.steel, -0.1, 1.06, -0.22, chrome({}));
  part(g, TO(0.085, 0.012, 8, 16, Math.PI), COL.steel, -0.1, 1.22, -0.135, chrome({ ry: Math.PI / 2 }));
  part(g, BX(0.3, 0.012, 0.3), 0xbfc4c8, 0.38, 0.905, 0.0, { m: 0.4, r: 0.4 });
  return g;
}
function cooker() {
  const g = counter(0.9);
  part(g, BX(0.6, 0.008, 0.5), 0x111216, 0, 0.904, 0.02, { r: 0.08 });
  [[-0.14, -0.1], [0.14, -0.1], [-0.14, 0.13], [0.14, 0.13]].forEach(([x, z], i) => part(g, TO(i % 2 ? 0.07 : 0.09, 0.006, 6, 28), 0x553333, x, 0.91, z + 0.02, { rx: Math.PI / 2, r: 0.4 }));
  part(g, BX(0.62, 0.44, 0.012), 0x15171b, 0, 0.36, 0.305, { r: 0.08, e: 0x1a0a04, ei: 0.4 });
  bx(g, 0.5, 0.02, 0.03, COL.steel, 0, 0.62, 0.32, chrome({ round: false }));
  for (let i = 0; i < 4; i++) part(g, CY(0.018, 0.018, 0.02, 12), COL.char, -0.24 + i * 0.16, 0.8, 0.31, { rx: Math.PI / 2 });
  return g;
}
function pantry() { const g = grp(); bx(g, 0.6, 2.2, 0.6, COL.white, 0, 0, 0, { rad: 0.01, r: 0.6 }); bx(g, 0.004, 2.1, 0.004, 0x9a9a9a, 0, 0.05, 0.301, { round: false }); bx(g, 0.58, 0.004, 0.004, 0x9a9a9a, 0, 1.45, 0.301, { round: false }); for (const s of [-1, 1]) bx(g, 0.014, 0.36, 0.02, COL.steel, s * 0.04, 0.9, 0.31, chrome({ round: false })); return g; }
function microwave() { const g = grp(); bx(g, 0.5, 0.3, 0.38, 0x2b2d31, 0, 0, 0, { rad: 0.015, r: 0.35 }); part(g, BX(0.34, 0.22, 0.01), 0x0e1014, -0.06, 0.15, 0.19, { r: 0.05, m: 0.3 }); bx(g, 0.09, 0.22, 0.01, 0x44474d, 0.19, 0.04, 0.19, { round: false }); part(g, BX(0.06, 0.02, 0.005), 0x3a6a4a, 0.19, 0.22, 0.197, { e: 0x2adf8a, ei: 1.2 }); return g; }
function kettle() { const g = grp(); part(g, CY(0.09, 0.1, 0.02, 20), COL.char, 0, 0.01, 0); part(g, CY(0.075, 0.09, 0.2, 20), COL.steel, 0, 0.12, 0, chrome({ r: 0.2 })); part(g, TO(0.06, 0.012, 8, 16, Math.PI * 1.1), COL.char, -0.08, 0.15, 0, { rz: -Math.PI / 2 }); part(g, CO(0.025, 0.08, 10), COL.steel, 0.1, 0.18, 0, chrome({ rz: -1.1 })); part(g, SP(0.02, 8, 6), COL.char, 0, 0.23, 0); return g; }
function toaster() { const g = grp(); bx(g, 0.28, 0.2, 0.16, 0xd8473a, 0, 0, 0, { rad: 0.04, r: 0.3 }); for (const x of [-0.055, 0.055]) part(g, BX(0.03, 0.005, 0.12), 0x222222, x, 0.2, 0); bx(g, 0.02, 0.03, 0.03, COL.char, 0.15, 0.13, 0, { round: false }); return g; }
function fruitBowl() { const g = grp(); part(g, SPH(0.16, 24, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0xe8e2d4, 0, 0.12, 0, { s: [1, 0.7, 1], r: 0.3, mat: cloth(0xe8e2d4) }); [[0.05, 0.1, 0.02, 0xe94b3c], [-0.05, 0.1, -0.03, 0x6cbf5b], [0, 0.11, 0.06, 0xf29a2e], [-0.02, 0.16, -0.01, 0xe94b3c], [0.06, 0.15, -0.05, 0xf5d26b]].forEach(([x, y, z, c]) => part(g, SP(0.045, 12, 10), c, x, y, z, { r: 0.4 })); return g; }
function coffeeMachine() { const g = grp(); bx(g, 0.26, 0.36, 0.32, 0x2b2d31, 0, 0, 0, { rad: 0.02, r: 0.3 }); bx(g, 0.2, 0.04, 0.12, COL.steel, 0, 0.02, 0.18, chrome({ rad: 0.01 })); part(g, CY(0.035, 0.03, 0.07, 14), 0xf2efe9, 0, 0.095, 0.19, { r: 0.3 }); bx(g, 0.12, 0.05, 0.08, COL.steel, 0, 0.24, 0.17, chrome({ rad: 0.01 })); return g; }

/* ---------- bathroom ---------- */
function toilet() {
  const g = grp();
  part(g, CY(0.12, 0.15, 0.34, 20), CER, 0, 0.17, 0.06, { r: 0.15 });
  part(g, SP(0.2, 24, 12), CER, 0, 0.34, 0.1, { s: [0.92, 0.42, 1.18], r: 0.15 });
  part(g, TO(0.15, 0.03, 8, 28), CER, 0, 0.41, 0.11, { rx: Math.PI / 2, s: [0.96, 1.22, 1], r: 0.25 });
  bx(g, 0.36, 0.025, 0.44, CER, 0, 0.415, 0.1, { rad: 0.012, r: 0.2 });
  bx(g, 0.4, 0.42, 0.18, CER, 0, 0.38, -0.2, { rad: 0.03, r: 0.15 });
  part(g, CY(0.035, 0.035, 0.012, 16), COL.steel, 0, 0.806, -0.2, chrome({}));
  return g;
}
function vanity(double = false) {
  const g = grp(), w = double ? 1.6 : 1.0;
  bx(g, w, 0.48, 0.48, COL.oak, 0, 0.32, 0, { rad: 0.012, r: 0.6 });
  bx(g, w + 0.02, 0.03, 0.5, 0xf0eee8, 0, 0.8, 0, { rad: 0.008, r: 0.25 });
  bx(g, w - 0.04, 0.004, 0.004, 0x6b4e33, 0, 0.56, 0.241, { round: false });
  (double ? [-0.4, 0.4] : [0]).forEach(x => {
    part(g, CY(0.2, 0.14, 0.13, 28), CER, x, 0.895, 0.03, { r: 0.15 });
    part(g, CY(0.175, 0.175, 0.004, 28), 0xd8e4ea, x, 0.958, 0.03, { r: 0.1 });
    part(g, CY(0.014, 0.017, 0.28, 10), COL.steel, x, 0.97, -0.18, chrome({}));
    part(g, CY(0.011, 0.011, 0.13, 8), COL.steel, x, 1.1, -0.12, chrome({ rx: Math.PI / 2 }));
  });
  bx(g, w * 0.9, 0.78, 0.025, 0, 0, 1.22, -0.225, { mat: MIRROR, round: false });
  bx(g, w * 0.9 + 0.04, 0.82, 0.015, COL.char, 0, 1.2, -0.24, { round: false });
  bx(g, w * 0.9, 0.02, 0.02, 0, 0, 2.04, -0.22, { mat: LED, round: false });
  return g;
}
function shower() {
  const g = grp();
  bx(g, 1.2, 0.04, 1.2, 0xd5d6d6, 0, 0, 0, { rad: 0.01, r: 0.4 });
  part(g, CY(0.05, 0.05, 0.005, 16), COL.steel, 0, 0.043, 0, chrome({}));
  bx(g, 1.2, 2.1, 0.04, 0, 0, 0.04, -0.58, { mat: TILED, round: false });
  part(g, BX(0.016, 2.0, 0.9), 0, -0.59, 1.04, -0.15, { mat: GLASSY });
  bx(g, 0.03, 2.0, 0.03, COL.steel, -0.59, 0.04, 0.3, chrome({ round: false }));
  bx(g, 0.03, 0.03, 0.9, COL.steel, -0.59, 2.04, -0.15, chrome({ round: false }));
  part(g, CY(0.012, 0.012, 0.44, 8), COL.steel, 0, 1.98, -0.34, chrome({ rx: Math.PI / 2 }));
  part(g, CY(0.15, 0.15, 0.012, 28), COL.steel, 0, 1.97, -0.12, chrome({}));
  part(g, CY(0.012, 0.012, 1.0, 8), COL.steel, 0.36, 1.45, -0.545, chrome({}));
  part(g, CY(0.04, 0.04, 0.05, 14), COL.steel, 0.36, 1.05, -0.535, chrome({ rx: Math.PI / 2 }));
  bx(g, 0.3, 0.02, 0.1, COL.steel, -0.2, 1.2, -0.51, chrome({ rad: 0.005 }));
  return g;
}
function tubFree() {
  const g = grp();
  part(g, CY(0.42, 0.36, 0.58, 40), CER, 0, 0.29, 0, { s: [2.0, 1, 1], r: 0.12 });
  part(g, CY(0.37, 0.37, 0.01, 40), 0x9ad0de, 0, 0.586, 0, { s: [2.0, 1, 1], r: 0.05 });
  part(g, CY(0.018, 0.022, 0.95, 10), COL.steel, 0.98, 0.48, 0, chrome({}));
  part(g, TO(0.08, 0.014, 8, 16, Math.PI), COL.steel, 0.9, 0.95, 0, chrome({}));
  part(g, CY(0.06, 0.06, 0.012, 16), COL.steel, 0.98, 0.006, 0, chrome({}));
  return g;
}
function towelRail() { const g = grp(); for (const s of [-1, 1]) { part(g, CY(0.012, 0.012, 0.9, 8), COL.steel, s * 0.3, 0.45, 0, chrome({})); bx(g, 0.04, 0.02, 0.3, COL.steel, s * 0.3, 0, 0, chrome({ rad: 0.005 })); } [0.4, 0.85].forEach(y => part(g, CY(0.01, 0.01, 0.6, 8), COL.steel, 0, y, 0, chrome({ rz: Math.PI / 2 }))); bx(g, 0.45, 0.5, 0.04, 0x8fbfc6, 0, 0.4, 0, { rad: 0.015, r: 1 }); bx(g, 0.3, 0.3, 0.035, 0xf2efe9, 0.05, 0.62, 0.02, { rad: 0.012, r: 1 }); return g; }
function bathMat() { return rugLayers(0.8, 0.5, [0x9cc6cc, 0xe7f0ef]); }
function laundryBasket() { const g = grp(); part(g, CY(0.22, 0.19, 0.5, 18), 0xc9a878, 0, 0.25, 0, { r: 1 }); for (let i = 0; i < 4; i++) part(g, TO(0.205 + i * 0.006, 0.008, 6, 24), 0xa88a5a, 0, 0.08 + i * 0.12, 0, { rx: Math.PI / 2 }); part(g, CY(0.23, 0.23, 0.04, 18), 0xb8976a, 0, 0.52, 0, { r: 1 }); return g; }
function washer() { const g = grp(); bx(g, 0.6, 0.85, 0.6, CER, 0, 0, 0, { rad: 0.02, r: 0.3 }); part(g, TO(0.18, 0.03, 10, 32), 0xbfc4c8, 0, 0.4, 0.3, chrome({ r: 0.3 })); part(g, CY(0.17, 0.17, 0.01, 32), 0x2d3a44, 0, 0.4, 0.3, { rx: Math.PI / 2, r: 0.05, m: 0.4 }); bx(g, 0.6, 0.1, 0.01, 0xdcdcdc, 0, 0.72, 0.3, { round: false }); part(g, CY(0.03, 0.03, 0.02, 14), 0x888888, 0.18, 0.77, 0.31, { rx: Math.PI / 2 }); return g; }
function standMirror() { const g = grp(); part(g, SP(0.3, 24, 16), 0, 0, 1.1, 0, { mat: MIRROR, s: [1, 1.9, 0.04] }); part(g, TO(0.3, 0.02, 8, 40), COL.brass, 0, 1.1, 0, chrome({ s: [1, 1.9, 1], m: 0.8, r: 0.3 })); for (const s of [-1, 1]) part(g, CY(0.015, 0.015, 1.3, 8), COL.brass, s * 0.25, 0.62, -0.1, chrome({ rx: -0.12, rz: s * 0.05 })); return g; }
function toiletries() { const g = grp(); [[-0.07, 0.16, 0x7fb3c4], [0, 0.2, 0xe9e4da], [0.07, 0.13, 0xd88aa0]].forEach(([x, h, c]) => { part(g, CY(0.03, 0.032, h, 14), c, x, h / 2, 0, { r: 0.25 }); part(g, CY(0.012, 0.012, 0.03, 8), COL.char, x, h + 0.015, 0); }); bx(g, 0.08, 0.025, 0.05, 0xf3e6b5, 0.02, 0, 0.08, { rad: 0.01, r: 0.6 }); return g; }
function rubberDuck() { const g = grp(), y = 0xf6cf2a; part(g, SP(0.07, 16, 12), y, 0, 0.055, 0, { s: [1, 0.75, 1.25], r: 0.25 }); part(g, SP(0.045, 14, 10), y, 0, 0.12, 0.05, { r: 0.25 }); part(g, CO(0.022, 0.045, 10), 0xf29a2e, 0, 0.115, 0.1, { rx: Math.PI / 2, s: [1, 1, 0.5] }); eyes(g, 0.02, 0.135, 0.085, 0.008); part(g, CO(0.03, 0.05, 8), y, 0, 0.1, -0.09, { rx: -0.9 }); return g; }
function bathCabinet() { const g = grp(); bx(g, 0.45, 1.7, 0.35, COL.white, 0, 0, 0, { rad: 0.012, r: 0.5 }); bx(g, 0.43, 0.6, 0.01, 0, 0, 1.0, 0.176, { mat: MIRROR, round: false }); [0x9cc6cc, 0xf2efe9, 0xe8b4c0].forEach((c, i) => bx(g, 0.34, 0.12, 0.24, c, 0, 0.15 + i * 0.13, 0.04, { rad: 0.04, r: 1 })); return g; }

/* ---------- decor ---------- */
function leaningArt() {
  const g = grp(), b = grp(); b.rotation.x = -0.12; g.add(b);
  bx(b, 0.84, 1.04, 0.04, COL.walnut, 0, 0.02, 0, { rad: 0.01 });
  const pl = (w, h, c, x, y, z) => part(b, new THREE.PlaneGeometry(w, h), c, x, y, z); pl(0.76, 0.96, 0xf3efe6, 0, 0.56, 0.022); part(b, new THREE.CircleGeometry(0.18, 20), 0xd9a441, 0.08, 0.7, 0.024); pl(0.6, 0.23, 0x3f6e8c, 0, 0.35, 0.025); pl(0.24, 0.12, 0xc0704e, -0.08, 0.5, 0.027);
  return g;
}
function grandClock() {
  const g = grp(); bx(g, 0.5, 2.0, 0.3, COL.walnut, 0, 0, 0, { rad: 0.02, r: 0.5 }); bx(g, 0.56, 0.1, 0.34, COL.walnut, 0, 2.0, 0, { rad: 0.02 });
  part(g, CY(0.17, 0.17, 0.02, 32), 0xf4efe2, 0, 1.65, 0.15, { rx: Math.PI / 2, r: 0.5 });
  const hands = grp(); hands.position.set(0, 1.65, 0.165); g.add(hands);
  const hr = grp(), mn = grp(); hands.add(hr, mn);
  bx(hr, 0.012, 0.09, 0.004, COL.black, 0, 0, 0, { round: false }); bx(mn, 0.008, 0.14, 0.004, COL.black, 0, 0, 0.003, { round: false });
  part(g, BX(0.3, 0.9, 0.01), 0x1d150f, 0, 0.85, 0.151, { r: 0.1, m: 0.2 });
  const pend = grp(); pend.position.set(0, 1.25, 0.12); g.add(pend);
  part(pend, CY(0.006, 0.006, 0.6, 6), COL.brass, 0, -0.3, 0, chrome({ m: 0.8, r: 0.3 })); part(pend, CY(0.07, 0.07, 0.02, 20), COL.brass, 0, -0.62, 0, chrome({ rx: Math.PI / 2, m: 0.8, r: 0.3 }));
  g.userData.tick = t => { pend.rotation.z = Math.sin(t * Math.PI) * 0.18; mn.rotation.z = -t * 0.1; hr.rotation.z = -t * 0.1 / 12; };
  return g;
}
function floorVase() { const g = grp(); part(g, CY(0.1, 0.16, 0.7, 24), 0x2f4b55, 0, 0.35, 0, { r: 0.2, s: [1, 1, 1] }); part(g, SP(0.16, 20, 12), 0x2f4b55, 0, 0.6, 0, { s: [1, 0.6, 1], r: 0.2 }); for (let i = 0; i < 6; i++) { const a = i * 1.1; part(g, CY(0.006, 0.008, 1.0, 5), 0x8a6a48, Math.cos(a) * 0.05, 1.15, Math.sin(a) * 0.05, { rx: Math.sin(a) * 0.3, rz: -Math.cos(a) * 0.3 }); } seedN = 5; blooms(g, 0, 1.6, 0, 0.3, 14, [0xe8d7b0, 0xd9c49a], 0.03); return g; }
function monstera() { const g = grp(); seedN = 31; pot(g, 0.22, 0.4, 0xe8e2d4); for (let i = 0; i < 9; i++) { const f = grp(); f.position.set(0, 0.42, 0); f.rotation.y = i * 2.4; g.add(f); const st = grp(); st.rotation.x = 0.4 + (i % 3) * 0.22; f.add(st); part(st, CY(0.008, 0.01, 0.6, 5), 0x3f6e35, 0, 0.3, 0); part(st, SP(0.2, 12, 8), i % 2 ? 0x2c6a35 : 0x347a3c, 0, 0.62, 0.08, { s: [1, 0.1, 1.25], rx: 0.9, r: 0.6 }); } return g; }

/* ---------- pool & terrace ---------- */
function sunLounger() {
  const g = grp(), al = 0xdfe2e4;
  bx(g, 0.68, 0.06, 1.95, al, 0, 0.26, 0, { rad: 0.02, m: 0.5, r: 0.35 });
  for (const s of [-1, 1]) { bx(g, 0.05, 0.26, 0.05, al, s * 0.3, 0, -0.85, { m: 0.5, r: 0.35 }); part(g, CY(0.06, 0.06, 0.04, 14), COL.char, s * 0.31, 0.06, 0.85, { rz: Math.PI / 2 }); }
  bx(g, 0.64, 0.08, 1.2, 0xf2efe9, 0, 0.32, 0.35, { rad: 0.03, r: 1 });
  const back = grp(); back.position.set(0, 0.34, -0.25); back.rotation.x = 0.75; g.add(back);
  bx(back, 0.64, 0.08, 0.72, 0xf2efe9, 0, 0, -0.36, { rad: 0.03, r: 1 });
  bx(back, 0.5, 0.08, 0.2, 0x1fa9c2, 0, 0.07, -0.6, { rad: 0.04, r: 1 });
  return g;
}
function parasol(c = 0xf2efe9, c2 = 0x1fa9c2) {
  const g = grp();
  part(g, CY(0.28, 0.32, 0.12, 24), 0x8c8c88, 0, 0.06, 0, { r: 0.8 });
  part(g, CY(0.025, 0.025, 2.45, 10), COL.oak, 0, 1.3, 0, { r: 0.6 });
  const can = CO(1.45, 0.48, 8, 1, true);
  part(g, can, 0, 0, 2.3, 0, { mat: cloth(c) });
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2; bx(g, 0.5, 0.1, 0.02, i % 2 ? c : c2, Math.cos(a) * 1.36, 1.97, Math.sin(a) * 1.36, { round: false, ry: -a + Math.PI / 2, r: 0.9 }); }
  part(g, SP(0.04, 10, 8), COL.oak, 0, 2.56, 0);
  return g;
}
function dayBed() {
  const g = grp(), w = 2.0;
  bx(g, w, 0.32, w, 0x8a6442, 0, 0, 0, { rad: 0.03 });
  bx(g, w - 0.1, 0.16, w - 0.1, 0xf2efe9, 0, 0.32, 0, { rad: 0.06, r: 1 });
  [[-0.5, 0x1fa9c2], [0.1, 0xf2efe9], [0.6, 0xe0a43a]].forEach(([x, c]) => bx(g, 0.45, 0.4, 0.14, c, x, 0.48, -0.85, { rad: 0.06, rx: -0.2, r: 1 }));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(g, 0.07, 2.1, 0.07, 0x8a6442, sx * (w / 2 - 0.04), 0.32, sz * (w / 2 - 0.04), { rad: 0.01 });
  bx(g, w, 0.06, w, 0x8a6442, 0, 2.4, 0, { rad: 0.01 });
  const sheer = { c: 0xffffff, a: 0.45 };
  for (const sx of [-1, 1]) part(g, BX(0.02, 2.0, 0.5), 0, sx * (w / 2 - 0.02), 1.38, -w / 2 + 0.3, { mat: sheer });
  return g;
}
function poolDining() {
  const g = grp();
  part(g, CY(0.55, 0.55, 0.04, 32), 0xf2efe9, 0, 0.74, 0, { r: 0.3 });
  part(g, CY(0.04, 0.05, 0.72, 10), COL.char, 0, 0.36, 0); part(g, CY(0.3, 0.3, 0.03, 24), COL.char, 0, 0.015, 0);
  for (let i = 0; i < 4; i++) {
    const c = grp(); const a = i / 4 * Math.PI * 2 + Math.PI / 4; c.position.set(Math.cos(a) * 0.95, 0, Math.sin(a) * 0.95); c.rotation.y = -a - Math.PI / 2; g.add(c);
    legs4(c, 0.46, 0.46, 0.44, COL.char, 0.014, 0.04);
    bx(c, 0.48, 0.05, 0.48, 0x1fa9c2, 0, 0.44, 0, { rad: 0.02, r: 0.9 });
    bx(c, 0.48, 0.42, 0.04, 0x1fa9c2, 0, 0.5, -0.24, { rad: 0.02, rx: -0.12, r: 0.9 });
  }
  part(g, CY(0.025, 0.025, 2.0, 8), COL.oak, 0, 1.75, 0);
  part(g, CO(1.2, 0.4, 8, 1, true), 0, 0, 2.6, 0, { mat: cloth(0xe9e2d2) });
  return g;
}
function barCart() {
  const g = grp();
  for (const y of [0.25, 0.72]) bx(g, 0.8, 0.03, 0.45, COL.brass, 0, y, 0, chrome({ rad: 0.01, m: 0.8, r: 0.3 }));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) part(g, CY(0.012, 0.012, 0.85, 8), COL.brass, sx * 0.38, 0.45, sz * 0.2, chrome({ m: 0.8, r: 0.3 }));
  for (const sx of [-1, 1]) part(g, CY(0.09, 0.09, 0.03, 18), COL.char, sx * 0.38, 0.09, 0.21, { rz: Math.PI / 2 });
  [[-0.25, 0x6a8f3a, 0.3], [-0.1, 0xb8442e, 0.26], [0.05, 0xe8d7b0, 0.32]].forEach(([x, c, h]) => { part(g, CY(0.04, 0.04, h, 14), c, x, 0.75 + h / 2, -0.05, { r: 0.1, m: 0.1 }); part(g, CY(0.015, 0.015, 0.06, 8), c, x, 0.75 + h + 0.03, -0.05, { r: 0.1 }); });
  for (const x of [0.2, 0.3]) part(g, CY(0.035, 0.03, 0.1, 14), 0, x, 0.8, 0.08, { mat: GLASSY });
  return g;
}
function towels() { const g = grp(); [[0, 0, 0x1fa9c2], [0.17, 0, 0xf2efe9], [0.085, 0.14, 0xf29a2e]].forEach(([x, y, c]) => { part(g, CY(0.075, 0.075, 0.4, 18), c, x - 0.085, 0.075 + y, 0, { rz: Math.PI / 2, r: 1 }); part(g, CY(0.077, 0.077, 0.05, 18), 0xffffff, x - 0.085, 0.075 + y, 0, { rz: Math.PI / 2, r: 1 }); }); return g; }
function drinks() { const g = grp(); part(g, CY(0.2, 0.2, 0.02, 28), COL.oak, 0, 0.01, 0, { r: 0.5 }); [[-0.08, 0xff6f61], [0.08, 0x52c8e0]].forEach(([x, c]) => { part(g, CY(0.008, 0.008, 0.1, 6), 0, x, 0.07, 0, { mat: GLASSY }); part(g, CO(0.06, 0.09, 16), 0, x, 0.165, 0, { mat: GLASSY, rx: Math.PI }); part(g, CO(0.05, 0.07, 16), c, x, 0.165, 0, { rx: Math.PI, r: 0.2 }); part(g, CY(0.004, 0.004, 0.18, 6), 0xe94b3c, x + 0.02, 0.24, 0, { rz: 0.3 }); part(g, SP(0.018, 8, 6), 0xf5d26b, x - 0.04, 0.2, 0); }); return g; }
function bobber(g, rate = 1) { const b = grp(); g.add(b); const ph = Math.random() * 6; g.userData.tick = (t) => { b.position.y = Math.sin(t * 1.3 * rate + ph) * 0.02; b.rotation.z = Math.sin(t * 0.9 + ph) * 0.04; b.rotation.y = Math.sin(t * 0.13 + ph) * 0.5; }; return b; }
function floatFlamingo() {
  const g = grp(), b = bobber(g), pk = 0xf48fb1;
  part(b, TO(0.42, 0.17, 14, 32), pk, 0, 0.12, 0, { rx: Math.PI / 2, r: 0.35 });
  [[0, 0.3, -0.42, 0.13], [0, 0.48, -0.47, 0.1], [0, 0.66, -0.45, 0.09], [0, 0.82, -0.38, 0.09]].forEach(([x, y, z, r]) => part(b, SP(r, 14, 10), pk, x, y, z, { r: 0.35 }));
  part(b, SP(0.12, 14, 10), pk, 0, 0.9, -0.28, { r: 0.35 });
  part(b, CO(0.05, 0.16, 10), 0x2b2b2b, 0, 0.86, -0.13, { rx: 2.0, r: 0.4 });
  eyes(b, 0.07, 0.95, -0.22, 0.018);
  part(b, SP(0.2, 12, 8), pk, 0, 0.18, 0.45, { s: [1, 0.6, 0.6], r: 0.35 });
  return g;
}
function floatDonut() {
  const g = grp(), b = bobber(g, 0.8);
  part(b, TO(0.45, 0.18, 14, 36), 0xe3b27a, 0, 0.13, 0, { rx: Math.PI / 2, r: 0.5 });
  part(b, TO(0.45, 0.175, 14, 36), 0xf3a6c4, 0, 0.24, 0, { rx: Math.PI / 2, s: [1, 1, 0.45], r: 0.3 });
  seedN = 9; const cols = [0xffffff, 0x52c8e0, 0xf5d26b, 0x6cbf5b];
  for (let i = 0; i < 28; i++) { const a = rnd() * Math.PI * 2, r = 0.33 + rnd() * 0.24; bx(b, 0.05, 0.012, 0.014, cols[i % 4], Math.cos(a) * r, 0.315, Math.sin(a) * r, { round: false, ry: rnd() * 3 }); }
  return g;
}
function floatLilo() { const g = grp(), b = bobber(g, 0.7); for (let i = 0; i < 6; i++) part(b, CY(0.09, 0.09, 0.7, 16), i % 2 ? 0xf2efe9 : 0x2f80ed, 0, 0.09, -0.75 + i * 0.27, { rz: Math.PI / 2, r: 0.4 }); part(b, CY(0.12, 0.12, 0.7, 16), 0x2f80ed, 0, 0.13, -0.98, { rz: Math.PI / 2, r: 0.4 }); return g; }
function outdoorShower() { const g = grp(); bx(g, 0.7, 0.05, 0.7, 0x8a6442, 0, 0, 0, { rad: 0.01 }); for (let i = 0; i < 6; i++) bx(g, 0.1, 0.01, 0.68, 0xa07a54, -0.3 + i * 0.12, 0.05, 0, { round: false }); part(g, CY(0.025, 0.025, 2.3, 10), COL.steel, 0, 1.2, -0.3, chrome({})); part(g, CY(0.012, 0.012, 0.32, 8), COL.steel, 0, 2.32, -0.15, chrome({ rx: Math.PI / 2 })); part(g, CY(0.12, 0.12, 0.015, 24), COL.steel, 0, 2.3, 0.0, chrome({})); part(g, CY(0.03, 0.03, 0.05, 12), COL.steel, 0, 1.1, -0.27, chrome({ rx: Math.PI / 2 })); return g; }
function bbq() {
  const g = grp();
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; part(g, CY(0.015, 0.015, 0.75, 8), COL.char, Math.cos(a) * 0.18, 0.36, Math.sin(a) * 0.18, { rx: Math.sin(a) * 0.15, rz: -Math.cos(a) * 0.15 }); }
  part(g, SPH(0.3, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), COL.black, 0, 0.82, 0, { r: 0.4, m: 0.3 });
  part(g, SPH(0.3, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), COL.black, 0, 0.84, 0, { r: 0.4, m: 0.3, s: [1, 0.8, 1] });
  part(g, SP(0.03, 8, 6), COL.char, 0, 1.09, 0); part(g, CY(0.06, 0.06, 0.12, 12), COL.steel, 0.3, 0.6, 0, { rz: Math.PI / 2 });
  return g;
}
function firePit() {
  const g = grp();
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; bx(g, 0.26, 0.28, 0.16, 0x8c847a, Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55, { rad: 0.03, ry: -a, r: 0.95 }); }
  part(g, CY(0.48, 0.48, 0.04, 24), 0x2a2420, 0, 0.02, 0);
  for (let i = 0; i < 4; i++) part(g, CY(0.05, 0.05, 0.6, 8), 0x5a3b22, 0, 0.12, 0, { rz: Math.PI / 2, ry: i * 0.8 });
  const flames = [];
  [[0, 0.32, 0, 0.12], [0.1, 0.26, 0.06, 0.08], [-0.09, 0.25, -0.05, 0.08]].forEach(([x, h, z, r]) => flames.push(part(g, CO(r, h * 2, 8), 0, x, 0.18 + h, z, { mat: LED })));
  g.userData.tick = t => flames.forEach((f, i) => { f.scale.y = 0.8 + Math.sin(t * 11 + i * 2) * 0.15 + Math.sin(t * 23 + i) * 0.08; f.rotation.y = t * (1 + i * 0.3); });
  return g;
}
function eggChair() {
  const g = grp();
  part(g, CY(0.35, 0.38, 0.06, 24), COL.char, 0, 0.03, 0);
  part(g, TO(0.8, 0.03, 8, 32, Math.PI * 0.62), COL.char, 0.0, 1.06, 0, { rz: Math.PI * 0.32, r: 0.4 });
  part(g, CY(0.03, 0.03, 1.1, 8), COL.char, -0.22, 0.6, 0, { rz: 0.18 });
  const sw = grp(); sw.position.set(0.32, 1.85, 0); g.add(sw);
  part(sw, CY(0.006, 0.006, 0.35, 6), COL.steel, 0, -0.17, 0);
  part(sw, SPH(0.45, 24, 16, Math.PI * 0.25, Math.PI * 1.5), 0xd9c08f, 0, -0.85, -0.02, { s: [1, 1.3, 1], r: 1, mat: cloth(0xc9a878) });
  part(sw, CY(0.32, 0.32, 0.12, 24), 0xf2efe9, 0, -1.08, 0.03, { r: 1 });
  g.userData.tick = t => { sw.rotation.z = Math.sin(t * 0.8) * 0.04; sw.rotation.y = Math.sin(t * 0.4) * 0.12; };
  return g;
}

/* ---------- garden ---------- */
function palm(h = 5.2) {
  const g = grp(); seedN = 17 + Math.round(h * 7);
  let x = 0, y = 0, lean = 0.05; const segs = 7, sh = h / segs;
  for (let i = 0; i < segs; i++) {
    const r = 0.17 - i * 0.011;
    part(g, CY(r * 0.9, r, sh + 0.03, 7), i % 2 ? 0x8a7357 : 0x7d6850, x + Math.sin(lean) * sh / 2, y + Math.cos(lean) * sh / 2, 0, { rz: -lean, r: 1 });
    x += Math.sin(lean) * sh; y += Math.cos(lean) * sh; lean += 0.022;
  }
  for (let i = 0; i < 3; i++) part(g, SP(0.1, 7, 5), 0x6b4f2a, x + Math.cos(i * 2.1) * 0.13, y - 0.12, Math.sin(i * 2.1) * 0.13, { r: 0.8 });
  for (let i = 0; i < 10; i++) {
    const f = grp(); f.position.set(x, y, 0); f.rotation.y = i / 10 * Math.PI * 2 + rnd() * 0.35; g.add(f);
    const p = grp(); p.rotation.x = 0.3 + rnd() * 0.55; f.add(p);
    part(p, SP(1, 10, 2), i % 2 ? 0x3d7d34 : 0x4b8f3c, 0, 0, 1.25, { s: [0.3, 0.04, 1.3], r: 0.8 });
    const tip = grp(); tip.position.set(0, 0, 2.3); tip.rotation.x = 0.55; p.add(tip);
    part(tip, SP(1, 8, 2), i % 2 ? 0x3d7d34 : 0x4b8f3c, 0, 0, 0.4, { s: [0.2, 0.03, 0.55], r: 0.8 });
  }
  return g;
}
function frangipani() {
  const g = grp(); seedN = 41;
  part(g, CY(0.08, 0.12, 1.2, 8), 0x8a7a6a, 0, 0.6, 0, { r: 1 });
  for (let i = 0; i < 5; i++) {
    const yaw = grp(); yaw.position.set(0, 1.1, 0); yaw.rotation.y = i / 5 * Math.PI * 2; g.add(yaw);
    part(yaw, CY(0.04, 0.06, 0.9, 6), 0x8a7a6a, 0, 0.36, 0.25, { rx: 0.6, r: 1 });
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; part(yaw, SP(0.14, 8, 2), 0x3e7a3a, Math.cos(a) * 0.17, 0.78, 0.52 + Math.sin(a) * 0.17, { s: [0.5, 0.14, 1.4], ry: -a + Math.PI / 2, rx: 0.15, r: 0.7 }); }
    for (let k = 0; k < 5; k++) { part(yaw, SP(0.045, 6, 2), 0xfffaf0, (rnd() - 0.5) * 0.16, 0.86, 0.52 + (rnd() - 0.5) * 0.16, { s: [1, 0.5, 1], r: 0.6 }); part(yaw, SP(0.02, 4, 2), 0xf5d26b, (rnd() - 0.5) * 0.12, 0.89, 0.52 + (rnd() - 0.5) * 0.12, { r: 0.6 }); }
  }
  return g;
}
function banana() {
  const g = grp(); seedN = 53;
  part(g, CY(0.09, 0.13, 1.5, 10), 0x7a8a4a, 0, 0.75, 0, { r: 0.9 });
  for (let i = 0; i < 8; i++) {
    const f = grp(); f.position.set(0, 1.4 + (i % 3) * 0.12, 0); f.rotation.y = i * 2.4; g.add(f);
    const p = grp(); p.rotation.x = -0.9 + (i % 4) * 0.35; f.add(p);
    part(p, CY(0.015, 0.02, 0.5, 5), 0x6a8f3a, 0, 0.0, 0.25, { rx: Math.PI / 2 });
    part(p, SP(1, 10, 2), i % 2 ? 0x4f9a3a : 0x5aa844, 0, 0, 1.05, { s: [0.32, 0.03, 0.75], r: 0.7 });
  }
  return g;
}
function bamboo() {
  const g = grp(); seedN = 61;
  for (let i = 0; i < 11; i++) {
    const a = rnd() * Math.PI * 2, d = rnd() * 0.38, h = 2.6 + rnd() * 1.8, x = Math.cos(a) * d, z = Math.sin(a) * d;
    part(g, CY(0.03, 0.036, h, 5), 0x9aac55, x, h / 2, z, { r: 0.5, rx: (rnd() - 0.5) * 0.08, rz: (rnd() - 0.5) * 0.08 });
    for (let k = 1; k < 5; k++) part(g, CY(0.04, 0.04, 0.03, 5), 0x7a8a44, x, h * k / 5, z, { r: 0.5 });
    leafy(g, x, h - 0.2, z, 0.35, 4, [0x5f8f3a, 0x6fa344]);
  }
  part(g, CY(0.5, 0.55, 0.06, 16), 0x4a3324, 0, 0.03, 0);
  return g;
}
function hedgeBlock() { const g = grp(); seedN = 71; bx(g, 1.2, 1.0, 0.6, 0x3a6b30, 0, 0, 0, { rad: 0.12, r: 1 }); for (let i = 0; i < 10; i++) part(g, new THREE.IcosahedronGeometry(0.12, 0), 0x427a36, (rnd() - 0.5) * 1.1, 0.2 + rnd() * 0.8, 0.29 * (rnd() < 0.5 ? -1 : 1), { r: 1 }); return g; }
function topiary() { const g = grp(); pot(g, 0.22, 0.4, 0x7a7d80); part(g, CY(0.02, 0.025, 0.7, 6), 0x5a4030, 0, 0.75, 0); part(g, new THREE.IcosahedronGeometry(0.32, 2), 0x356b30, 0, 0.75, 0, { r: 1 }); part(g, new THREE.IcosahedronGeometry(0.24, 2), 0x356b30, 0, 1.3, 0, { r: 1 }); return g; }
function flowerBox() { const g = grp(); seedN = 81; bx(g, 1.2, 0.32, 0.45, COL.oak, 0, 0, 0, { rad: 0.02 }); bx(g, 1.1, 0.02, 0.36, 0x4a3324, 0, 0.3, 0, { round: false }); leafy(g, 0, 0.42, 0, 0.5, 12, [0x3f7a3a, 0x4a8a40], 1.6); blooms(g, 0, 0.5, 0, 0.5, 26, [0xf2a7c3, 0xf5d26b, 0xffffff, 0xe86d6d, 0x9a6ac8]); g.children.forEach(m => { if (Math.abs(m.position.z) > 0.2) m.position.z *= 0.6; }); return g; }
function stonePlanter() { const g = grp(); seedN = 83; bx(g, 0.6, 0.6, 0.6, 0xbdb5a6, 0, 0, 0, { rad: 0.03, r: 0.95 }); leafy(g, 0, 0.85, 0, 0.42, 9, [0x356b30, 0x427a36]); return g; }
function roseBush() { const g = grp(); seedN = 91; leafy(g, 0, 0.45, 0, 0.5, 14, [0x2f5f2a, 0x3a6b30]); blooms(g, 0, 0.55, 0, 0.42, 18, [0xd8324a, 0xe94b6a, 0xf2a7c3], 0.05); return g; }
function sunflowers() { const g = grp(); [[-0.15, 1.6, 0.0], [0.12, 1.85, -0.08], [0.02, 1.4, 0.14]].forEach(([x, h, z]) => { part(g, CY(0.015, 0.02, h, 6), 0x4f7f2f, x, h / 2, z); part(g, SP(0.12, 8, 6), 0x4f8a35, x + 0.08, h * 0.55, z, { s: [1, 0.1, 0.6], rz: 0.5 }); const hd = grp(); hd.position.set(x, h, z + 0.02); hd.rotation.x = 0.35; g.add(hd); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; part(hd, SP(0.05, 6, 4), 0xf5c518, Math.cos(a) * 0.13, Math.sin(a) * 0.13, 0, { s: [0.6, 1.3, 0.3], rz: a - Math.PI / 2 }); } part(hd, CY(0.09, 0.09, 0.04, 16), 0x5a3a1a, 0, 0, 0.01, { rx: Math.PI / 2 }); }); return g; }
function lavender() { const g = grp(); seedN = 97; pot(g, 0.2, 0.28, 0xc9b9a0); for (let i = 0; i < 26; i++) { const a = rnd() * Math.PI * 2, d = rnd() * 0.14, h = 0.3 + rnd() * 0.2; const x = Math.cos(a) * d, z = Math.sin(a) * d; part(g, CY(0.004, 0.004, h, 4), 0x7a9a6a, x, 0.28 + h / 2, z, { rx: (rnd() - 0.5) * 0.4, rz: (rnd() - 0.5) * 0.4 }); part(g, CY(0.014, 0.01, 0.09, 6), 0x8b6cc8, x * 1.4, 0.28 + h + 0.02, z * 1.4, { r: 0.8 }); } return g; }
function cactus() { const g = grp(); pot(g, 0.16, 0.22, COL.terra); const c = 0x4f8a4a; part(g, CY(0.09, 0.1, 0.7, 12), c, 0, 0.57, 0, { r: 0.7 }); part(g, SP(0.09, 12, 8), c, 0, 0.92, 0, { r: 0.7 }); for (const s of [-1, 1]) { part(g, CY(0.05, 0.05, 0.16, 10), c, s * 0.13, 0.55 + (s > 0 ? 0.1 : 0), 0, { rz: Math.PI / 2, r: 0.7 }); part(g, CY(0.05, 0.05, 0.22, 10), c, s * 0.2, 0.66 + (s > 0 ? 0.1 : 0), 0, { r: 0.7 }); part(g, SP(0.05, 10, 8), c, s * 0.2, 0.77 + (s > 0 ? 0.1 : 0), 0, { r: 0.7 }); } part(g, SP(0.035, 8, 6), 0xf06292, 0, 1.0, 0); return g; }
function fern() { const g = grp(); pot(g, 0.2, 0.3, 0x5a6a72); for (let i = 0; i < 12; i++) { const f = grp(); f.position.set(0, 0.3, 0); f.rotation.y = i * 0.52; g.add(f); const p = grp(); p.rotation.x = 0.7 + (i % 3) * 0.25; f.add(p); part(p, SP(1, 8, 2), 0x4a8a3a, 0, 0, 0.3, { s: [0.09, 0.02, 0.36], r: 0.8 }); } return g; }
function gardenBench() {
  const g = grp();
  for (let i = 0; i < 4; i++) bx(g, 1.5, 0.035, 0.09, 0x9b7048, 0, 0.42, -0.18 + i * 0.12, { rad: 0.01 });
  for (let i = 0; i < 3; i++) bx(g, 1.5, 0.09, 0.03, 0x9b7048, 0, 0.55 + i * 0.13, -0.27, { rad: 0.01, rx: -0.15 });
  for (const s of [-1, 1]) { bx(g, 0.05, 0.45, 0.5, COL.char, s * 0.68, 0, 0, { rad: 0.01, m: 0.4, r: 0.5 }); bx(g, 0.05, 0.5, 0.05, COL.char, s * 0.68, 0.45, -0.25, { rad: 0.01, m: 0.4, r: 0.5 }); bx(g, 0.05, 0.04, 0.45, COL.char, s * 0.68, 0.62, -0.02, { rad: 0.01, m: 0.4, r: 0.5 }); }
  return g;
}
function birdBath() { const g = grp(); part(g, CY(0.2, 0.25, 0.08, 20), 0xbdb5a6, 0, 0.04, 0, { r: 0.95 }); part(g, CY(0.08, 0.12, 0.7, 14), 0xbdb5a6, 0, 0.42, 0, { r: 0.95 }); part(g, CY(0.36, 0.12, 0.12, 24), 0xbdb5a6, 0, 0.82, 0, { r: 0.95 }); part(g, CY(0.32, 0.32, 0.01, 24), 0, 0, 0.875, 0, { mat: WATERY }); const bird = grp(); bird.position.set(0.3, 0.9, 0); g.add(bird); part(bird, SP(0.045, 10, 8), 0x8a6a48, 0, 0.04, 0, { s: [1, 0.9, 1.4] }); part(bird, SP(0.03, 8, 6), 0x8a6a48, 0, 0.08, 0.04); part(bird, CO(0.008, 0.02, 6), 0xf29a2e, 0, 0.08, 0.075, { rx: Math.PI / 2 }); part(bird, SP(0.028, 8, 6), 0xd8603a, 0, 0.035, 0.035, { s: [1, 0.8, 0.6] }); g.userData.tick = t => { bird.rotation.y = Math.sin(t * 0.7) * 0.6; bird.position.y = 0.9 + Math.max(0, Math.sin(t * 5)) * 0.008; }; return g; }
function birdHouse() { const g = grp(); part(g, CY(0.03, 0.035, 1.5, 8), COL.oak, 0, 0.75, 0); bx(g, 0.24, 0.26, 0.22, 0x5fa8c2, 0, 1.5, 0, { rad: 0.015 }); for (const s of [-1, 1]) bx(g, 0.18, 0.02, 0.3, 0xc0704e, s * 0.07, 1.78, 0, { rad: 0.005, rz: -s * 0.6 }); part(g, CY(0.035, 0.035, 0.02, 14), 0x1d150f, 0, 1.66, 0.11, { rx: Math.PI / 2 }); part(g, CY(0.006, 0.006, 0.06, 6), COL.oak, 0, 1.58, 0.13, { rx: Math.PI / 2 }); return g; }
function gnome() { const g = grp(); part(g, CY(0.09, 0.12, 0.18, 14), 0x3f6e8c, 0, 0.09, 0, { r: 0.6 }); part(g, SP(0.1, 14, 10), 0x6a8f3a, 0, 0.24, 0, { s: [1, 0.9, 1], r: 0.6 }); part(g, SP(0.065, 12, 10), 0xf1c9a5, 0, 0.36, 0.01, { r: 0.6 }); part(g, CO(0.07, 0.12, 12), 0xffffff, 0, 0.29, 0.06, { rx: Math.PI + 0.4, r: 0.8 }); part(g, CO(0.08, 0.24, 14), 0xd8322e, 0, 0.52, -0.01, { rx: -0.15, r: 0.6 }); part(g, SP(0.018, 8, 6), 0xe58a7a, 0, 0.36, 0.07); eyes(g, 0.025, 0.38, 0.055, 0.008); return g; }
function steppingStones() { const g = grp(); seedN = 101; for (let i = 0; i < 4; i++) part(g, CY(0.22 + rnd() * 0.06, 0.24 + rnd() * 0.06, 0.04, 9), 0xbdb5a6, (rnd() - 0.5) * 0.15, 0.02, -0.75 + i * 0.5, { ry: rnd() * 3, r: 0.95 }); return g; }
function pathLight() { const g = grp(); part(g, CY(0.025, 0.03, 0.45, 8), COL.char, 0, 0.225, 0); part(g, CY(0.07, 0.05, 0.1, 12), 0, 0, 0.5, 0, { mat: SHADE }); part(g, CY(0.09, 0.09, 0.02, 12), COL.char, 0, 0.56, 0); return g; }
function lantern() { const g = grp(); bx(g, 0.22, 0.02, 0.22, COL.char, 0, 0, 0, { round: false }); for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(g, 0.015, 0.36, 0.015, COL.char, sx * 0.1, 0.02, sz * 0.1, { round: false }); part(g, BX(0.19, 0.34, 0.19), 0, 0, 0.19, 0, { mat: GLASSY }); part(g, CY(0.03, 0.03, 0.12, 12), 0xf4efe4, 0, 0.08, 0); part(g, CO(0.012, 0.035, 8), 0, 0, 0.17, 0, { mat: LED }); part(g, CO(0.17, 0.1, 4), COL.char, 0, 0.43, 0, { ry: Math.PI / 4 }); part(g, TO(0.04, 0.008, 6, 12), COL.char, 0, 0.52, 0); return g; }
function wheelbarrow() { const g = grp(); part(g, CY(0.16, 0.16, 0.07, 18), COL.char, 0, 0.16, 0.55, { rz: Math.PI / 2 }); bx(g, 0.6, 0.3, 0.75, 0x4f8a8c, 0, 0.25, 0.05, { rad: 0.06, m: 0.4, r: 0.5 }); bx(g, 0.52, 0.02, 0.6, 0x4a3324, 0, 0.5, 0.05, { round: false }); for (const s of [-1, 1]) { part(g, CY(0.018, 0.018, 1.1, 8), COL.oak, s * 0.24, 0.32, -0.1, { rx: Math.PI / 2 + 0.25 }); part(g, CY(0.015, 0.015, 0.32, 8), COL.char, s * 0.2, 0.16, -0.25); } return g; }
function wateringCan() { const g = grp(); part(g, CY(0.1, 0.11, 0.22, 18), 0x4f9a5a, 0, 0.11, 0, { r: 0.4, m: 0.2 }); part(g, CY(0.012, 0.02, 0.32, 8), 0x4f9a5a, 0.18, 0.2, 0, { rz: -0.9 }); part(g, CY(0.035, 0.02, 0.04, 10), 0x4f9a5a, 0.31, 0.3, 0, { rz: -0.9 }); part(g, TO(0.08, 0.012, 6, 14, Math.PI), 0x4f9a5a, -0.02, 0.22, 0, { r: 0.4 }); return g; }
function vegBox() { const g = grp(); seedN = 107; bx(g, 1.2, 0.4, 0.8, 0x8a6442, 0, 0, 0, { rad: 0.02 }); bx(g, 1.1, 0.02, 0.7, 0x4a3324, 0, 0.38, 0, { round: false }); for (let i = 0; i < 6; i++) part(g, new THREE.IcosahedronGeometry(0.11, 1), 0x7fbf4a, -0.4 + (i % 3) * 0.4, 0.46, i < 3 ? -0.17 : 0.17, { s: [1, 0.7, 1], r: 0.8 }); return g; }
function roseArch() {
  const g = grp(); seedN = 113; const w = 1.5;
  for (const s of [-1, 1]) { meshPanel(g, WIRE, 0.4, 2.0, s * w / 2, 1.0, 0, Math.PI / 2, 0.2); bx(g, 0.05, 2.05, 0.05, 0xf2efe9, s * w / 2, 0, -0.2, { rad: 0.01 }); bx(g, 0.05, 2.05, 0.05, 0xf2efe9, s * w / 2, 0, 0.2, { rad: 0.01 }); }
  for (const z of [-0.2, 0.2]) part(g, TO(w / 2, 0.025, 6, 24, Math.PI), 0xf2efe9, 0, 2.03, z, { r: 0.6 });
  for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI; leafy(g, Math.cos(a) * w / 2, 2.03 + Math.sin(a) * w / 2, 0, 0.22, 3, [0x2f5f2a, 0x3a6b30]); blooms(g, Math.cos(a) * w / 2, 2.05 + Math.sin(a) * w / 2, 0, 0.15, 3, [0xd8324a, 0xf2a7c3], 0.045); }
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) leafy(g, s * w / 2, 0.4 + k * 0.45, 0, 0.18, 2, [0x2f5f2a, 0x3a6b30]);
  return g;
}
function hammock() {
  const g = grp(), L = 3.0;
  bx(g, L, 0.06, 0.1, COL.oak, 0, 0, 0, { rad: 0.02 });
  for (const s of [-1, 1]) { part(g, CY(0.035, 0.035, 1.6, 8), COL.oak, s * 1.35, 0.72, 0, { rz: s * 0.45 }); bx(g, 0.1, 0.06, 0.9, COL.oak, s * 1.45, 0, 0, { rad: 0.02 }); }
  const net = SPH(1, 24, 8, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.38);
  part(g, net, 0, 0, 1.25, 0, { s: [1.15, 0.65, 0.42], mat: cloth(0xe0a43a) });
  for (const s of [-1, 1]) part(g, CY(0.006, 0.006, 0.55, 4), 0xd8c9a8, s * 1.32, 1.2, 0, { rz: s * 1.1 });
  return g;
}
function swingSet() {
  const g = grp(), W = 2.6, H = 2.2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) part(g, CY(0.04, 0.045, H + 0.15, 10), 0x3f6e8c, sx * W / 2, H / 2, sz * 0.45, { rx: -sz * 0.36, r: 0.5, m: 0.3 });
  part(g, CY(0.045, 0.045, W + 0.1, 10), 0x3f6e8c, 0, H + 0.02, 0, { rz: Math.PI / 2, r: 0.5, m: 0.3 });
  const seats = [];
  [-0.55, 0.55].forEach((x, i) => { const s = grp(); s.position.set(x, H, 0); g.add(s); for (const k of [-1, 1]) part(s, CY(0.008, 0.008, 1.6, 4), 0x777777, k * 0.2, -0.8, 0); bx(s, 0.48, 0.03, 0.2, i ? 0xf2c14e : 0xe94b3c, 0, -1.62, 0, { rad: 0.01 }); seats.push(s); });
  g.userData.tick = t => seats.forEach((s, i) => { s.rotation.x = Math.sin(t * 1.4 + i * 1.7) * 0.12; });
  return g;
}
function slide() {
  const g = grp(), c = 0x6cbf5b, pl = 1.3;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(g, 0.06, pl + 0.6, 0.06, 0xf2c14e, sx * 0.3, 0, -0.9 + sz * 0.3, { rad: 0.01 });
  bx(g, 0.66, 0.06, 0.66, c, 0, pl, -0.9, { rad: 0.02 });
  for (let i = 0; i < 5; i++) bx(g, 0.5, 0.04, 0.06, 0xf2c14e, 0, 0.25 + i * 0.26, -1.25, { rad: 0.01 });
  const len = Math.hypot(1.8, pl), s = grp(); s.position.set(0, pl / 2 + 0.06, 0.3); s.rotation.x = Math.atan2(pl, 1.8); g.add(s);
  bx(s, 0.5, 0.03, len, 0xe94b3c, 0, 0, 0, { rad: 0.01, r: 0.3 }); for (const k of [-1, 1]) bx(s, 0.04, 0.14, len, 0xe94b3c, k * 0.25, 0, 0, { rad: 0.01, r: 0.3 });
  return g;
}
function sandpit() { const g = grp(); for (const [w, d, x, z] of [[1.8, 0.12, 0, -0.84], [1.8, 0.12, 0, 0.84], [0.12, 1.8, -0.84, 0], [0.12, 1.8, 0.84, 0]]) bx(g, w, 0.22, d, 0x8a6442, x, 0, z, { rad: 0.02 }); bx(g, 1.6, 0.15, 1.6, 0xe9d7a8, 0, 0, 0, { round: false, r: 1 }); part(g, CY(0.07, 0.06, 0.12, 14), 0xe94b3c, 0.3, 0.21, 0.2); part(g, CO(0.07, 0.14, 12), 0xd9c38f, -0.3, 0.21, -0.1, { r: 1 }); bx(g, 0.05, 0.02, 0.25, 0x2f80ed, -0.1, 0.16, 0.35, { rad: 0.005, ry: 0.6 }); return g; }
function trampoline() { const g = grp(); part(g, TO(1.2, 0.05, 8, 40), 0x3f6e8c, 0, 0.7, 0, { rx: Math.PI / 2 }); part(g, CY(1.12, 1.12, 0.02, 40), 0x1b1c20, 0, 0.69, 0, { r: 0.9 }); part(g, TO(1.2, 0.09, 6, 40), 0x2f80ed, 0, 0.72, 0, { rx: Math.PI / 2, s: [1, 1, 0.35] }); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; part(g, CY(0.025, 0.025, 0.7, 8), COL.char, Math.cos(a) * 1.18, 0.35, Math.sin(a) * 1.18); } return g; }
function smallFountain() {
  const g = grp();
  part(g, CY(0.6, 0.65, 0.3, 32), 0xbdb5a6, 0, 0.15, 0, { r: 0.9 }); part(g, CY(0.54, 0.54, 0.01, 32), 0, 0, 0.29, 0, { mat: WATERY });
  part(g, CY(0.08, 0.12, 0.6, 14), 0xbdb5a6, 0, 0.55, 0, { r: 0.9 }); part(g, CY(0.3, 0.12, 0.1, 24), 0xbdb5a6, 0, 0.87, 0, { r: 0.9 }); part(g, CY(0.27, 0.27, 0.01, 24), 0, 0, 0.92, 0, { mat: WATERY });
  const jet = part(g, CY(0.012, 0.03, 0.3, 8), 0, 0, 1.06, 0, { mat: WATERY });
  const ring = part(g, TO(0.3, 0.01, 6, 32), 0, 0, 0.3, 0, { mat: WATERY, rx: Math.PI / 2 });
  g.userData.tick = t => { jet.scale.y = 0.9 + Math.sin(t * 9) * 0.1; const k = (t * 0.6) % 1; ring.scale.setScalar(0.5 + k * 1.2); };
  return g;
}

/* ---------- more pets ---------- */
function puppy() { return dog(0xf0d6a8, 0xc89a5e, 0xfff3e0, 0.62); }
function husky() { const g = dog(0x8d939c, 0x5d636b, 0xf2f2f2, 1.08); return g; }
function blackCat() { return cat(0x2a2a2e, null, 0xe8c547, 0x3a3a40); }
function whiteCat() { return cat(0xf4f1ec, null, 0x6aa8e8, 0xffffff); }
function chicken() { const g = duck(0xb8693a, 0xf2c14e); const h = g.userData.head; part(h, RB(0.015, 0.05, 0.07, 0.006), 0xd8322e, 0, 0.07, 0.0); part(h, SP(0.02, 8, 6), 0xd8322e, 0, -0.05, 0.06, { s: [0.6, 1.2, 0.6] }); return g; }
function hamster() {
  const c = 0xe2a560, g = quad({ body: [0.09, 0.075, 0.12], c, legH: 0.018, legR: 0.011, neck: -0.015, pawC: 0xf5d2c0 });
  const { head, tail } = g.userData;
  part(head, SP(0.045, 12, 10), c, 0, 0.0, 0.025, { r: 1 }); part(head, SP(0.03, 10, 8), 0xfbefe0, 0, -0.012, 0.045, { r: 1 });
  for (const s of [-1, 1]) part(head, SP(0.016, 8, 6), 0xe8b4a8, s * 0.03, 0.04, 0.01, { s: [1, 1, 0.5] });
  eyes(head, 0.022, 0.012, 0.06, 0.007); part(head, SP(0.007, 6, 4), 0xe58a9a, 0, -0.004, 0.07);
  tail.visible = false;
  return g;
}
function guineaPig() {
  const g = quad({ body: [0.15, 0.13, 0.24], c: 0xf4f1ec, legH: 0.02, legR: 0.014, neck: -0.03 });
  const { head, rig, tail } = g.userData;
  part(rig, SP(0.07, 10, 8), 0xc0703e, -0.03, 0.12, -0.05, { s: [1, 0.8, 1.3], r: 1 }); part(rig, SP(0.06, 10, 8), 0x3a2a20, 0.03, 0.12, 0.05, { s: [1, 0.8, 1.1], r: 1 });
  part(head, SP(0.06, 12, 10), 0xc0703e, 0, 0, 0.03, { s: [1, 0.9, 1.1], r: 1 }); for (const s of [-1, 1]) part(head, SP(0.02, 8, 6), 0xe0a08a, s * 0.045, 0.045, 0.0, { s: [1, 0.6, 0.4] });
  eyes(head, 0.035, 0.015, 0.075, 0.009); tail.visible = false;
  return g;
}
function pony() {
  const c = 0x8b5a3c, mane = 0x3a2618, g = quad({ body: [0.42, 0.46, 1.0], c, legH: 0.62, legR: 0.05, neck: 0.12, pawC: 0x2b211b });
  const { head, tail, rig } = g.userData;
  part(head, CY(0.12, 0.15, 0.55, 12), c, 0, 0.22, -0.02, { rx: 0.5, r: 0.9 });
  part(head, RB(0.18, 0.2, 0.42, 0.07), c, 0, 0.5, 0.2, { rx: 0.9, r: 0.9 });
  part(head, RB(0.15, 0.12, 0.14, 0.05), 0x6e4630, 0, 0.36, 0.38, { rx: 0.9, r: 0.9 });
  eyes(head, 0.09, 0.56, 0.24, 0.018);
  for (const s of [-1, 1]) part(head, CO(0.035, 0.1, 6), c, s * 0.06, 0.72, 0.12, { rz: -s * 0.2 });
  for (let i = 0; i < 6; i++) part(head, SP(0.06, 8, 6), mane, 0, 0.62 - i * 0.09, 0.05 - i * 0.05, { s: [0.5, 1, 1] });
  tailStick(tail, 0.05, 0.6, -2.7, mane);
  return g;
}
function lamb() {
  const g = quad({ body: [0.32, 0.3, 0.48], c: 0xf5f1e6, legH: 0.28, legR: 0.03, legC: 0x2d2a28, neck: 0.02 });
  const { head, rig, tail } = g.userData; seedN = 131;
  for (let i = 0; i < 16; i++) part(rig, SP(0.09, 8, 6), 0xf8f5ec, (rnd() - 0.5) * 0.3, 0.42 + rnd() * 0.18, (rnd() - 0.5) * 0.45, { r: 1 });
  part(head, SP(0.09, 12, 10), 0x2d2a28, 0, 0.05, 0.06, { s: [0.85, 1, 1.2], r: 0.9 });
  part(head, SP(0.08, 10, 8), 0xf8f5ec, 0, 0.13, 0.02, { r: 1 });
  for (const s of [-1, 1]) part(head, SP(0.04, 8, 6), 0x2d2a28, s * 0.09, 0.08, 0.04, { s: [1.4, 0.5, 0.8] });
  eyes(head, 0.045, 0.08, 0.15, 0.012, 0xf2efe9);
  tailStick(tail, 0.03, 0.12, -2.4, 0xf5f1e6);
  return g;
}

/* ---------- pet homes ---------- */
// Collision boxes for a fenced home of w x d with walls h high: a floor everyone can stand on, four walls only pets
// (and you) can't cross, plus any solid things inside. Each box: [x1, y1, z1, x2, y2, z2, kind].
function penCols(w, d, h, extras = [], t = 0.08) {
  const x = w / 2, z = d / 2;
  return [[-x, 0, -z, x, 0.03, z, 'surface'],
    [-x, 0, -z, x, h, -z + t, 'pen'], [-x, 0, z - t, x, h, z, 'pen'],
    [-x, 0, -z, -x + t, h, z, 'pen'], [x - t, 0, -z, x, h, z, 'pen'], ...extras];
}
// floor + fence. style: 'wire' | 'bars' | 'pickets' | 'boards' | 'rails'
function fencePen(w, d, h, style, o = {}) {
  const g = grp(), x = w / 2, z = d / 2, post = o.post ?? COL.oak;
  bx(g, w - 0.02, 0.03, d - 0.02, o.floor ?? 0x7aa257, 0, 0, 0, { round: false, r: 1 });
  const sides = [[w, 0, -z + 0.03, 0], [w, 0, z - 0.03, 0], [d, -x + 0.03, 0, Math.PI / 2], [d, x - 0.03, 0, Math.PI / 2]];
  const n = len => Math.max(1, Math.round(len / (o.span || 1.1)));
  sides.forEach(([len, cx, cz, ry]) => {
    const along = ry ? [0, 1] : [1, 0];
    for (let i = 0; i <= n(len); i++) { const u = -len / 2 + len * i / n(len); bx(g, 0.06, h, 0.06, post, cx + along[0] * u, 0.03, cz + along[1] * u, { rad: 0.01 }); }
    const rail = (y, th = 0.04) => bx(g, ry ? 0.04 : len, th, ry ? len : 0.04, post, cx, y, cz, { rad: 0.005 });
    if (style === 'wire' || style === 'bars') { meshPanel(g, style === 'bars' ? BARS : WIRE, len, h - 0.03, cx, 0.03 + (h - 0.03) / 2, cz, ry, style === 'bars' ? (o.cell ?? 0.06) : 0.1); rail(h - 0.04); rail(0.03); }
    else if (style === 'pickets') { meshPanel(g, PICKETS, len, h - 0.03, cx, 0.03 + (h - 0.03) / 2, cz, ry, 0.24, h - 0.03); }
    else if (style === 'boards') { for (let k = 0; k < Math.round(h / 0.15); k++) bx(g, ry ? 0.04 : len, 0.13, ry ? len : 0.04, o.board ?? 0xa07a54, cx, 0.03 + k * 0.15, cz, { rad: 0.01 }); }
    else if (style === 'rails') { [0.35, 0.75, h - 0.08].forEach(y => rail(y, 0.08)); }
  });
  if (o.roof) meshPanel(g, WIRE, d, w, 0, h, 0, 0, 0.1).rotation.set(-Math.PI / 2, 0, Math.PI / 2);
  return g;
}
function kennel(w = 0.8, d = 0.95, c = 0xb5562f) {
  const g = grp();
  bx(g, w, 0.62, d, 0xd8b98a, 0, 0, 0, { rad: 0.02, r: 0.9 });
  part(g, BX(0.36, 0.44, 0.02), 0x1d150f, 0, 0.25, d / 2 + 0.001, { r: 1 });
  part(g, CY(0.18, 0.18, 0.02, 20, 1), 0x1d150f, 0, 0.47, d / 2 + 0.001, { rx: Math.PI / 2 });
  for (const s of [-1, 1]) bx(g, w / 2 + 0.16, 0.05, d + 0.14, c, s * (w / 4 + 0.03), 0.74, 0, { rad: 0.01, rz: -s * 0.62 });
  const tri = new THREE.Shape(); tri.moveTo(-w / 2, 0); tri.lineTo(w / 2, 0); tri.lineTo(0, 0.3); tri.lineTo(-w / 2, 0);
  const gable = new THREE.ExtrudeGeometry(tri, { depth: d, bevelEnabled: false }); gable.translate(0, 0, -d / 2);
  part(g, gable, 0xd8b98a, 0, 0.62, 0, { r: 0.9 });
  bx(g, 0.3, 0.06, 0.04, 0xf2efe9, 0, 0.72, d / 2 + 0.02, { rad: 0.01 });
  return g;
}
function dogRun() { const g = fencePen(3.2, 2.4, 1.15, 'wire', { post: 0x6e6f72 }); const k = kennel(); k.position.set(-1.0, 0.03, -0.6); g.add(k); part(g, BX(0.6, 0.02, 0.5), 0x2f80ed, 0.6, 0.04, -0.7, { r: 1 }); bx(g, 0.18, 0.06, 0.18, COL.steel, 0.9, 0.03, 0.7, chrome({ rad: 0.02 })); return g; }
function rabbitHutch() {
  const g = fencePen(2.6, 1.3, 0.72, 'wire', { roof: true, floor: 0x86a85a });
  const hx = -0.85; bx(g, 0.9, 0.62, 1.3, 0xc9a878, hx, 0.03, 0, { rad: 0.02 });
  part(g, BX(0.02, 0.26, 0.3), 0x2a1e14, hx + 0.451, 0.2, 0.25, { r: 1 });
  for (const s of [-1, 1]) bx(g, 0.56, 0.05, 1.42, 0x5f7f6a, hx + s * 0.22, 0.7, 0, { rad: 0.01, rz: -s * 0.45 });
  bx(g, 0.2, 0.06, 0.12, 0xf29a2e, 0.3, 0.03, -0.35, { rad: 0.02 });
  return g;
}
function aviary() {
  const g = fencePen(1.8, 1.8, 2.2, 'bars', { post: 0xf2efe9, floor: 0xd9c49a, span: 0.9, cell: 0.08 });
  part(g, CO(1.35, 0.45, 4), 0xf2efe9, 0, 2.42, 0, { ry: Math.PI / 4, r: 0.6 });
  [[0.6, -0.3, 0], [1.2, 0.3, Math.PI / 2], [1.65, 0, 0.4]].forEach(([y, x, ry]) => part(g, CY(0.02, 0.02, 1.5, 6), 0x8a6442, x, y, 0, { rz: Math.PI / 2, ry }));
  part(g, CY(0.1, 0.08, 0.05, 14), 0xe8e2d4, 0.5, 0.06, 0.5); blooms(g, 0.5, 0.08, 0.5, 0.06, 6, [0xd9a441, 0x9a8f5a], 0.015);
  part(g, CY(0.04, 0.05, 0.9, 6), 0x6b5040, -0.55, 0.48, -0.55); leafy(g, -0.55, 1.0, -0.55, 0.3, 4, [0x4a8a40, 0x3f7a3a]);
  return g;
}
function tortoisePen() { const g = fencePen(2.2, 1.6, 0.45, 'boards', { floor: 0xbfa070, post: 0x8a6442 }); bx(g, 0.6, 0.32, 0.5, 0x8a6442, -0.7, 0.03, -0.45, { rad: 0.02 }); part(g, BX(0.02, 0.18, 0.24), 0x2a1e14, -0.399, 0.14, -0.45); part(g, CY(0.2, 0.16, 0.05, 20), 0x8c8c88, 0.55, 0.055, 0.35); part(g, CY(0.17, 0.17, 0.005, 20), 0, 0.55, 0.08, 0.35, { mat: WATERY }); seedN = 137; leafy(g, 0.6, 0.12, -0.45, 0.25, 4, [0x7fbf4a]); return g; }
function duckPen() { const g = fencePen(3.0, 3.0, 0.7, 'pickets', { post: 0xf4f1ea, floor: 0x7aa257 }); part(g, CY(0.75, 0.75, 0.012, 32), 0x3f8fae, 0.35, 0.036, 0.35, { r: 0.08, m: 0.2 }); const k = kennel(0.7, 0.8, 0x3f6e8c); k.position.set(-0.95, 0.03, -0.95); k.rotation.y = Math.PI / 4; g.add(k); return g; }
function chickenCoop() {
  const g = fencePen(2.8, 1.8, 1.2, 'wire', { roof: true, floor: 0xb89a6a });
  const cx = -0.9, house = grp(); house.position.set(cx, 0.03, 0); g.add(house);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(house, 0.06, 0.5, 0.06, 0x8a6442, sx * 0.4, 0, sz * 0.75, { rad: 0.01 });
  bx(house, 0.95, 0.7, 1.7, 0xb5562f, 0, 0.5, 0, { rad: 0.02 });
  for (const s of [-1, 1]) bx(house, 0.6, 0.05, 1.8, 0x3a3a3c, s * 0.22, 1.24, 0, { rad: 0.01, rz: -s * 0.6 });
  part(house, BX(0.02, 0.3, 0.26), 0x1d150f, 0.48, 0.7, 0.3);
  const ramp = grp(); ramp.position.set(0.6, 0.28, 0.3); ramp.rotation.z = 0.62; house.add(ramp); bx(ramp, 0.62, 0.03, 0.26, 0xa07a54, 0, 0, 0, { round: false });
  return g;
}
function hamsterCage() {
  const g = grp();
  bx(g, 0.8, 0.08, 0.5, 0x5fa8c2, 0, 0, 0, { rad: 0.02, r: 0.4 });
  bx(g, 0.76, 0.012, 0.46, 0xe9d7a8, 0, 0.03, 0, { round: false, r: 1 });
  for (const [w, x, z, ry] of [[0.8, 0, -0.25, 0], [0.8, 0, 0.25, 0], [0.5, -0.4, 0, Math.PI / 2], [0.5, 0.4, 0, Math.PI / 2]]) meshPanel(g, BARS, w, 0.36, x, 0.26, z, ry, 0.03);
  meshPanel(g, BARS, 0.8, 0.5, 0, 0.44, 0, 0, 0.03).rotation.set(-Math.PI / 2, 0, 0);
  const wheel = grp(); wheel.position.set(0.22, 0.17, -0.1); g.add(wheel);
  part(wheel, TO(0.11, 0.008, 6, 24), 0xf29a2e, 0, 0, 0); part(wheel, CY(0.11, 0.11, 0.06, 20, 1, true), 0xf29a2e, 0, 0, 0, { rx: Math.PI / 2, mat: cloth(0xf29a2e) });
  part(g, CY(0.01, 0.01, 0.14, 6), 0xf29a2e, 0.22, 0.09, -0.16);
  bx(g, 0.16, 0.1, 0.12, 0xf2c14e, -0.25, 0.035, 0.1, { rad: 0.03 });
  part(g, CY(0.025, 0.025, 0.14, 10), 0, -0.38, 0.28, -0.2, { mat: GLASSY });
  g.userData.tick = (t, dt) => { wheel.rotation.z -= dt * 3; };
  return g;
}
function playpen() { return fencePen(1.6, 1.6, 0.72, 'bars', { post: 0xf2c14e, floor: 0x9fc3c9, span: 0.8, cell: 0.1 }); }
function paddock() {
  const g = fencePen(6.0, 4.0, 1.25, 'rails', { post: 0x8a6442, floor: 0x6f9a4a, span: 2.0 });
  const sh = grp(); sh.position.set(-2.0, 0.03, -1.35); g.add(sh);
  bx(sh, 1.8, 1.9, 0.1, 0x8a6442, 0, 0, -0.55, { rad: 0.01 }); for (const s of [-1, 1]) bx(sh, 0.1, 1.9, 1.2, 0x8a6442, s * 0.85, 0, 0, { rad: 0.01 });
  bx(sh, 2.1, 0.08, 1.5, 0x4a4542, 0, 1.95, 0.05, { rad: 0.01, rx: -0.12 });
  bx(sh, 1.6, 0.25, 0.5, 0xe0c77a, 0, 0, -0.2, { rad: 0.05, r: 1 });
  bx(g, 1.2, 0.35, 0.4, 0x8c8c88, 1.8, 0.03, -1.6, { rad: 0.03 }); part(g, BX(1.1, 0.01, 0.3), 0, 1.8, 0.37, -1.6, { mat: WATERY });
  return g;
}
function dogBed() { const g = grp(); part(g, CY(0.45, 0.47, 0.16, 32), 0x8a9aa8, 0, 0.08, 0, { s: [1.25, 1, 1], r: 1 }); part(g, CY(0.36, 0.36, 0.1, 32), 0xe8dcc6, 0, 0.12, 0.02, { s: [1.25, 1, 1], r: 1 }); return g; }
function catBed() { const g = grp(); part(g, TO(0.22, 0.08, 10, 28), 0xc0704e, 0, 0.08, 0, { rx: Math.PI / 2, r: 1 }); part(g, CY(0.22, 0.22, 0.06, 24), 0xf2e6d0, 0, 0.04, 0, { r: 1 }); return g; }
function petBowls() { const g = grp(); [[-0.13, 0xe94b3c, 0x8a5a2a], [0.13, 0x2f80ed, null]].forEach(([x, c, food]) => { part(g, CY(0.1, 0.12, 0.07, 20), c, x, 0.035, 0, { r: 0.4 }); if (food) { seedN = 139; blooms(g, x, 0.07, 0, 0.07, 10, [food, 0x6a4020], 0.015); } else part(g, CY(0.085, 0.085, 0.005, 20), 0, x, 0.066, 0, { mat: WATERY }); }); return g; }
function catTree() {
  const g = grp();
  bx(g, 0.6, 0.06, 0.6, 0xd8cdb6, 0, 0, 0, { rad: 0.02, r: 1 });
  [[-0.18, -0.18, 1.0], [0.18, 0.18, 1.5]].forEach(([x, z, h]) => part(g, CY(0.055, 0.055, h, 12), 0xc9b087, x, h / 2, z, { r: 1 }));
  bx(g, 0.5, 0.05, 0.4, 0xd8cdb6, -0.05, 1.0, -0.1, { rad: 0.02, r: 1 });
  bx(g, 0.42, 0.3, 0.42, 0xd8cdb6, 0.12, 1.5, 0.12, { rad: 0.03, r: 1 });
  part(g, CY(0.1, 0.1, 0.02, 20), 0x2a1e14, 0.12, 1.65, 0.335, { rx: Math.PI / 2 });
  const toy = grp(); toy.position.set(-0.2, 0.98, 0.08); g.add(toy);
  part(toy, CY(0.003, 0.003, 0.3, 4), 0xdddddd, 0, -0.15, 0); part(toy, SP(0.03, 10, 8), 0xe94b3c, 0, -0.3, 0);
  g.userData.tick = t => { toy.rotation.x = Math.sin(t * 2.1) * 0.35; };
  return g;
}
function litterTray() { const g = grp(); bx(g, 0.5, 0.12, 0.38, 0x8a9aa8, 0, 0, 0, { rad: 0.02, r: 0.5 }); bx(g, 0.44, 0.01, 0.32, 0xcfc7b8, 0, 0.1, 0, { round: false, r: 1 }); return g; }
function chewBone() { const g = grp(); part(g, CY(0.02, 0.02, 0.16, 10), 0xf2efe9, 0, 0.03, 0, { rz: Math.PI / 2 }); for (const s of [-1, 1]) for (const z of [-0.025, 0.025]) part(g, SP(0.028, 10, 8), 0xf2efe9, s * 0.09, 0.03, z); return g; }

export const DEFS = [];
const def = (id, name, cat, build, o = {}) => DEFS.push(Object.assign({ id, name, cat, build }, o));
const SM = { small: true };
const penDef = (w, d, h, extras, area, roam, t) => ({ cols: penCols(w, d, h, extras, t), pen: { area, roam: roam || area }, rot90: true });
// furniture
def('sofa', 'Sofa', 'furniture', sofa, { solid: true, colH: 0.45 });
def('loveseat', 'Loveseat', 'furniture', loveseat, { solid: true, colH: 0.45 });
def('armchair', 'Armchair', 'furniture', armchair, { solid: true, colH: 0.45 });
def('coffee', 'Coffee table', 'furniture', coffeeTable, { solid: true });
def('dining', 'Dining table', 'furniture', diningTable, { solid: true });
def('chair', 'Dining chair', 'furniture', chair, { solid: true, colH: 0.5 });
def('bed2', 'Double bed', 'furniture', () => bed(1.7, 0x8a9a7e), { solid: true, colH: 0.55 });
def('bed1', 'Single bed', 'furniture', () => bed(1.0, 0x6f8fb0), { solid: true, colH: 0.55 });
def('bunk', 'Bunk beds', 'furniture', bunkBed, { solid: true });
def('bedside', 'Bedside table', 'furniture', bedside, { solid: true });
def('wardrobe', 'Wardrobe', 'furniture', wardrobe, { solid: true });
def('drawers', 'Chest of drawers', 'furniture', drawers, { solid: true });
def('sideboard', 'Sideboard', 'furniture', sideboard, { solid: true });
def('shelf', 'Bookshelf', 'furniture', bookshelf, { solid: true });
def('tv', 'TV unit', 'furniture', tvUnit, { solid: true, colH: 0.49 });
def('desk', 'Desk', 'furniture', desk, { solid: true });
def('deskchair', 'Desk chair', 'furniture', deskChair, { solid: true, colH: 0.5 });
def('piano', 'Piano', 'furniture', piano, { solid: true });
def('beanbag', 'Bean bag', 'furniture', beanbag, { solid: true, colH: 0.45 });
def('toybox', 'Toy box', 'furniture', toyBox, { solid: true });
def('teepee', 'Play tent', 'furniture', teepee, { solid: true });
def('rug', 'Rug', 'furniture', rug);
def('rugRound', 'Round rug', 'furniture', () => roundRug());
def('rugRunner', 'Runner rug', 'furniture', runnerRug);
def('rugStripe', 'Striped rug', 'furniture', stripeRug);
// kitchen
def('counter', 'Counter', 'kitchen', () => counter(1.2), { solid: true });
def('counterS', 'Narrow counter', 'kitchen', () => counter(0.6), { solid: true });
def('sink', 'Sink unit', 'kitchen', sinkUnit, { solid: true, colH: 0.92 });
def('cooker', 'Cooker', 'kitchen', cooker, { solid: true, colH: 0.92 });
def('pantry', 'Tall cupboard', 'kitchen', pantry, { solid: true });
def('fridge', 'Fridge', 'kitchen', fridge, { solid: true });
def('island', 'Kitchen island', 'kitchen', island, { solid: true });
def('stool', 'Bar stool', 'kitchen', stool, { solid: true });
def('microwave', 'Microwave', 'kitchen', microwave, SM);
def('kettle', 'Kettle', 'kitchen', kettle, SM);
def('toaster', 'Toaster', 'kitchen', toaster, SM);
def('coffeemachine', 'Coffee machine', 'kitchen', coffeeMachine, SM);
def('fruit', 'Fruit bowl', 'kitchen', fruitBowl, SM);
// bathroom
def('toilet', 'Toilet', 'bathroom', toilet, { solid: true });
def('vanity', 'Basin & mirror', 'bathroom', () => vanity(false), { solid: true });
def('vanity2', 'Double basin', 'bathroom', () => vanity(true), { solid: true });
def('shower', 'Walk-in shower', 'bathroom', shower, { cols: [[-0.6, 0, -0.6, 0.6, 0.04, 0.6, 'surface'], [-0.6, 0, -0.6, 0.6, 2.15, -0.55], [-0.62, 0, -0.6, -0.56, 2.05, 0.32]] });
def('bath', 'Bathtub', 'bathroom', bathtub, { solid: true });
def('tubfree', 'Freestanding bath', 'bathroom', tubFree, { solid: true, colH: 0.6 });
def('towelrail', 'Towel rail', 'bathroom', towelRail, { solid: true });
def('cabinet', 'Bathroom cabinet', 'bathroom', bathCabinet, { solid: true });
def('washer', 'Washing machine', 'bathroom', washer, { solid: true });
def('laundry', 'Laundry basket', 'bathroom', laundryBasket, { solid: true });
def('mirror', 'Standing mirror', 'bathroom', standMirror, { solid: true });
def('bathmat', 'Bath mat', 'bathroom', bathMat);
def('toiletries', 'Toiletries', 'bathroom', toiletries, SM);
def('rubberduck', 'Rubber duck', 'bathroom', rubberDuck, { small: true, floats: true });
// decor
def('floorlamp', 'Floor lamp', 'accessories', floorLamp, { light: 1.44 });
def('tablelamp', 'Table lamp', 'accessories', tableLamp, { light: 0.35, small: true });
def('plant', 'Potted plant', 'accessories', pottedPlant, SM);
def('tallplant', 'Tall plant', 'accessories', tallPlant, SM);
def('monstera', 'Monstera', 'accessories', monstera, { solid: true, colH: 0.4 });
def('flowers', 'Flower vase', 'accessories', flowers, SM);
def('floorvase', 'Floor vase', 'accessories', floorVase, { solid: true, colH: 0.7 });
def('art', 'Leaning art', 'accessories', leaningArt, { solid: true });
def('clock', 'Grandfather clock', 'accessories', grandClock, { solid: true });
def('books', 'Book stack', 'accessories', books, SM);
def('laptop', 'Laptop', 'accessories', laptop, SM);
def('globe', 'Spinning globe', 'accessories', globe, SM);
def('guitar', 'Guitar', 'accessories', guitar, SM);
def('candles', 'Candles', 'accessories', candles, SM);
def('fishbowl', 'Fish bowl', 'accessories', fishBowl, SM);
def('mug', 'Mug', 'accessories', mug, SM);
// soft toys
def('teddy', 'Teddy bear', 'toys', () => teddy(), SM);
def('bigteddy', 'Giant teddy', 'toys', () => teddy(3.2, 0xb98a55), { solid: true, colH: 0.9 });
def('plushbunny', 'Bunny plush', 'toys', plushBunny, SM);
def('penguin', 'Penguin plush', 'toys', penguin, SM);
def('elephant', 'Elephant plush', 'toys', elephant, SM);
def('dino', 'Dinosaur plush', 'toys', dino, SM);
def('octopus', 'Octopus plush', 'toys', octopus, SM);
def('whale', 'Whale plush', 'toys', whale, SM);
def('unicorn', 'Unicorn plush', 'toys', unicorn, SM);
// pets
def('dog', 'Dog', 'pets', () => dog(), { pet: { kind: 'quad', speed: 1.4, r: 0.2, h: 0.62, roam: 7, step: 9, swing: 0.6, wag: 9 } });
def('puppy', 'Puppy', 'pets', puppy, { pet: { kind: 'quad', speed: 1.2, r: 0.13, h: 0.42, roam: 5, step: 12, swing: 0.6, wag: 11 } });
def('husky', 'Husky', 'pets', husky, { pet: { kind: 'quad', speed: 1.6, r: 0.22, h: 0.68, roam: 8, step: 9, swing: 0.6, wag: 7 } });
def('cat', 'Cat', 'pets', () => cat(), { pet: { kind: 'quad', speed: 1.0, r: 0.15, h: 0.5, roam: 5, step: 8, swing: 0.5, wag: 2.5 } });
def('blackcat', 'Black cat', 'pets', blackCat, { pet: { kind: 'quad', speed: 1.0, r: 0.15, h: 0.5, roam: 5, step: 8, swing: 0.5, wag: 2.5 } });
def('whitecat', 'White cat', 'pets', whiteCat, { pet: { kind: 'quad', speed: 0.9, r: 0.15, h: 0.5, roam: 4, step: 8, swing: 0.5, wag: 2 } });
def('bunny', 'Rabbit', 'pets', bunny, { pet: { kind: 'hop', speed: 1.1, r: 0.14, h: 0.45, roam: 4, step: 9 } });
def('guineapig', 'Guinea pig', 'pets', guineaPig, { pet: { kind: 'quad', speed: 0.45, r: 0.1, h: 0.22, roam: 2, step: 13, swing: 0.6, wag: 1 } });
def('hamster', 'Hamster', 'pets', hamster, { pet: { kind: 'quad', speed: 0.4, r: 0.06, h: 0.14, roam: 1.5, step: 16, swing: 0.7, wag: 1 } });
def('tortoise', 'Tortoise', 'pets', tortoise, { pet: { kind: 'quad', speed: 0.18, r: 0.2, h: 0.3, roam: 3, step: 3, swing: 0.35, wag: 1 } });
def('parrot', 'Parrot', 'pets', parrot, { pet: { kind: 'bird', speed: 0.6, r: 0.1, h: 0.42, roam: 3, step: 11 } });
def('duck', 'Duck', 'pets', () => duck(), { pet: { kind: 'waddle', speed: 0.6, r: 0.13, h: 0.42, roam: 4, step: 8 } });
def('chicken', 'Chicken', 'pets', chicken, { pet: { kind: 'waddle', speed: 0.7, r: 0.13, h: 0.45, roam: 4, step: 10 } });
def('lamb', 'Lamb', 'pets', lamb, { pet: { kind: 'quad', speed: 0.8, r: 0.22, h: 0.75, roam: 5, step: 8, swing: 0.5, wag: 6 } });
def('pony', 'Pony', 'pets', pony, { pet: { kind: 'quad', speed: 1.1, r: 0.45, h: 1.6, roam: 6, step: 6, swing: 0.45, wag: 2 } });
// pet homes (pets placed on the floor inside stay inside)
def('dogrun', 'Dog run & kennel', 'pethomes', dogRun, penDef(3.2, 2.4, 1.15, [[-1.42, 0, -1.08, -0.58, 1.0, -0.12]], [-1.52, -1.12, 1.52, 1.12], [-0.45, -1.1, 1.5, 1.1]));
def('hutch', 'Rabbit hutch & run', 'pethomes', rabbitHutch, penDef(2.6, 1.3, 0.72, [[-1.3, 0, -0.65, -0.4, 0.75, 0.65]], [-1.22, -0.57, 1.22, 0.57], [-0.32, -0.55, 1.2, 0.55]));
def('aviary', 'Aviary', 'pethomes', aviary, penDef(1.8, 1.8, 2.2, [[-0.62, 0, -0.62, -0.48, 1.0, -0.48]], [-0.82, -0.82, 0.82, 0.82]));
def('tortpen', 'Tortoise pen', 'pethomes', tortoisePen, penDef(2.2, 1.6, 0.45, [[-1.0, 0, -0.72, -0.4, 0.4, -0.2]], [-1.02, -0.72, 1.02, 0.72], [-0.35, -0.7, 1.0, 0.7]));
def('duckpen', 'Duck pen & pond', 'pethomes', duckPen, penDef(3.0, 3.0, 0.7, [[-1.48, 0, -1.48, -0.42, 0.95, -0.42]], [-1.42, -1.42, 1.42, 1.42], [-0.35, -1.4, 1.4, 1.4]));
def('coop', 'Chicken coop & run', 'pethomes', chickenCoop, penDef(2.8, 1.8, 1.2, [[-1.4, 0, -0.9, -0.42, 1.6, 0.9]], [-1.32, -0.82, 1.32, 0.82], [-0.3, -0.8, 1.3, 0.8]));
def('hamstercage', 'Hamster cage', 'pethomes', hamsterCage, Object.assign(penDef(0.8, 0.5, 0.45, [[-0.33, 0, 0.04, -0.17, 0.14, 0.16], [0.1, 0, -0.14, 0.34, 0.3, -0.06]], [-0.36, -0.21, 0.36, 0.21], null, 0.04), SM));
def('playpen', 'Pet playpen', 'pethomes', playpen, penDef(1.6, 1.6, 0.72, [], [-0.72, -0.72, 0.72, 0.72]));
def('paddock', 'Pony paddock', 'pethomes', paddock, penDef(6.0, 4.0, 1.25, [[-2.95, 0, -1.95, -1.05, 2.0, -0.7], [1.2, 0, -1.8, 2.4, 0.4, -1.4]], [-2.92, -1.92, 2.92, 1.92], [-2.9, -0.6, 2.9, 1.9]));
def('kennel', 'Kennel', 'pethomes', () => kennel(), { solid: true });
def('dogbed', 'Dog bed', 'pethomes', dogBed);
def('catbed', 'Cat bed', 'pethomes', catBed, SM);
def('cattree', 'Cat tree', 'pethomes', catTree, { solid: true });
def('bowls', 'Food & water bowls', 'pethomes', petBowls, SM);
def('litter', 'Litter tray', 'pethomes', litterTray, SM);
def('bone', 'Chew bone', 'pethomes', chewBone, SM);
// pool & terrace
def('lounger', 'Sun lounger', 'pool', sunLounger, { solid: true, colH: 0.45 });
def('parasol', 'Parasol', 'pool', () => parasol(), { cols: [[-0.3, 0, -0.3, 0.3, 2.4, 0.3]] });
def('daybed', 'Daybed', 'pool', dayBed, { solid: true });
def('pooldining', 'Outdoor dining set', 'pool', poolDining, { solid: true, colH: 0.8 });
def('eggchair', 'Hanging egg chair', 'pool', eggChair, { solid: true, colH: 1.2 });
def('barcart', 'Drinks trolley', 'pool', barCart, { solid: true });
def('bbq', 'Barbecue', 'pool', bbq, { solid: true });
def('firepit', 'Fire pit', 'pool', firePit, { solid: true, colH: 0.5, light: 0.45 });
def('poolshower', 'Outdoor shower', 'pool', outdoorShower, { cols: [[-0.35, 0, -0.35, 0.35, 0.06, 0.35, 'surface'], [-0.06, 0, -0.36, 0.06, 2.4, -0.24]] });
def('flamingo', 'Flamingo float', 'pool', floatFlamingo, { floats: true });
def('donut', 'Donut ring', 'pool', floatDonut, { floats: true });
def('lilo', 'Lilo', 'pool', floatLilo, { floats: true });
def('ball', 'Beach ball', 'pool', beachBall, { floats: true, small: true });
def('towels', 'Rolled towels', 'pool', towels, SM);
def('drinks', 'Cocktails', 'pool', drinks, SM);
// garden
def('palm', 'Palm tree', 'garden', () => palm(5.2), { cols: [[-0.2, 0, -0.2, 0.3, 3, 0.2]] });
def('frangipani', 'Frangipani tree', 'garden', frangipani, { cols: [[-0.14, 0, -0.14, 0.14, 1.5, 0.14]] });
def('banana', 'Banana plant', 'garden', banana, { cols: [[-0.16, 0, -0.16, 0.16, 1.5, 0.16]] });
def('bamboo', 'Bamboo clump', 'garden', bamboo, { cols: [[-0.45, 0, -0.45, 0.45, 2.5, 0.45]] });
def('hedge', 'Hedge', 'garden', hedgeBlock, { solid: true });
def('topiary', 'Topiary', 'garden', topiary, { solid: true, colH: 0.5 });
def('roses', 'Rose bush', 'garden', roseBush);
def('sunflowers', 'Sunflowers', 'garden', sunflowers);
def('lavender', 'Lavender', 'garden', lavender, SM);
def('cactus', 'Cactus', 'garden', cactus, SM);
def('fern', 'Fern', 'garden', fern, SM);
def('flowerbox', 'Flower box', 'garden', flowerBox, { solid: true, colH: 0.35 });
def('planter', 'Stone planter', 'garden', stonePlanter, { solid: true, colH: 0.6 });
def('vegbox', 'Vegetable box', 'garden', vegBox, { solid: true, colH: 0.45 });
def('arch', 'Rose arch', 'garden', roseArch, { cols: [[-0.8, 0, -0.25, -0.7, 2.2, 0.25], [0.7, 0, -0.25, 0.8, 2.2, 0.25]] });
def('bench', 'Garden bench', 'garden', gardenBench, { solid: true });
def('birdbath', 'Bird bath', 'garden', birdBath, { solid: true });
def('birdhouse', 'Bird house', 'garden', birdHouse, { solid: true });
def('fountain', 'Small fountain', 'garden', smallFountain, { solid: true });
def('stones', 'Stepping stones', 'garden', steppingStones);
def('pathlight', 'Path light', 'garden', pathLight, { light: 0.5 });
def('lantern', 'Lantern', 'garden', lantern, { light: 0.2, small: true });
def('gnome', 'Garden gnome', 'garden', gnome, SM);
def('wheelbarrow', 'Wheelbarrow', 'garden', wheelbarrow, { solid: true });
def('wateringcan', 'Watering can', 'garden', wateringCan, SM);
def('hammock', 'Hammock', 'garden', hammock, { solid: true, colH: 0.9 });
def('swings', 'Swing set', 'garden', swingSet, { cols: [[-1.42, 0, -0.95, -1.2, 2.3, 0.95], [1.2, 0, -0.95, 1.42, 2.3, 0.95]] });
def('slide', 'Slide', 'garden', slide, { solid: true });
def('sandpit', 'Sandpit', 'garden', sandpit, { cols: [[-0.9, 0, -0.9, 0.9, 0.16, 0.9, 'surface']] });
def('trampoline', 'Trampoline', 'garden', trampoline, { solid: true, colH: 0.75 });
export const DEF = Object.fromEntries(DEFS.map(d => [d.id, d]));
export const CATS = [['furniture', 'Furniture'], ['kitchen', 'Kitchen'], ['bathroom', 'Bathroom'], ['accessories', 'Decor'], ['toys', 'Soft toys'], ['pets', 'Pets'], ['pethomes', 'Pet homes'], ['pool', 'Pool & terrace'], ['garden', 'Garden']];
