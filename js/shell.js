// Builds the house as plain arrays (no graphics library): walls, floors, frames, stairs, plus the light that
// falls on every corner of them. Each vertex carries: position, uv, colour + texture layer, and light
// [soft daylight, sunshine, lamp light, glow]. The game only multiplies these together, so nothing is lit live.
import { G, U, C1, C2, ROOF, HOUSE, OUT, HALF, STAIR, BALCONY, PORCH, ROOMS, OPENINGS, LAMPS, OUT_LAMPS, SUN, solidBoxes } from './plan.js';
import { FINISH } from './surfaces.js';

export const LIGHT_SCALE = 1.35;   // light bytes: 255 means this much
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const hex = c => [(c >> 16) & 255, (c >> 8) & 255, c & 255];

export class Geo {
  constructor() { this.pos = []; this.uv = []; this.col = []; this.light = []; this.idx = []; this.bake = []; }
  get n() { return this.pos.length / 3; }
}

/* ---------- light, worked out by following rays through the plan ---------- */
export function makeLighter(rays = 40) {
  const boxes = solidBoxes(); for (let k = 1; k <= STAIR.steps; k += 3) boxes.push([STAIR.x1, 0, STAIR.z1 + (k - 1) * 0.3, STAIR.x2, k * U / STAIR.steps, STAIR.z1 + Math.min(k + 2, STAIR.steps) * 0.3]);
  const B = new Float64Array(boxes.flat()), n = boxes.length;
  function hit(ox, oy, oz, dx, dy, dz, max) {
    const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9); let best = max;
    for (let i = 0; i < n; i++) {
      const k = i * 6; let a = (B[k] - ox) * ix, b = (B[k + 3] - ox) * ix, lo = a < b ? a : b, hi = a < b ? b : a;
      a = (B[k + 1] - oy) * iy; b = (B[k + 4] - oy) * iy; if (a > b) { const t = a; a = b; b = t; } if (a > lo) lo = a; if (b < hi) hi = b; if (lo > hi) continue;
      a = (B[k + 2] - oz) * iz; b = (B[k + 5] - oz) * iz; if (a > b) { const t = a; a = b; b = t; } if (a > lo) lo = a; if (b < hi) hi = b;
      if (lo <= hi && hi > 0 && lo < best) best = lo > 0 ? lo : 0;
    }
    return best;
  }
  const dirs = []; for (let i = 0; i < rays; i++) { const u = (i + 0.5) / rays, a = i * 2.399963; dirs.push([Math.sqrt(u) * Math.cos(a), Math.sqrt(u) * Math.sin(a), Math.sqrt(1 - u)]); }
  const suns = [[0, 0], [0.05, 0], [-0.05, 0], [0, 0.05], [0, -0.05]].map(([a, b]) => { const v = [SUN[0] + a, SUN[1], SUN[2] + b], l = Math.hypot(...v); return v.map(c => c / l); });
  return { hit, sunAt: (x, y, z) => suns.reduce((s, d) => s + (hit(x, y, z, d[0], d[1], d[2], 60) >= 60 ? 1 : 0), 0) / suns.length,
    at(p, nr, room) {
      const [px, py, pz] = [p[0] + nr[0] * 0.04, p[1] + nr[1] * 0.04, p[2] + nr[2] * 0.04], t = Math.abs(nr[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], ux = cross(t, nr), l = Math.hypot(...ux), a = ux.map(c => c / l), b = cross(nr, a);
      let e = 0;
      for (const d of dirs) {
        const dx = a[0] * d[0] + b[0] * d[1] + nr[0] * d[2], dy = a[1] * d[0] + b[1] * d[1] + nr[1] * d[2], dz = a[2] * d[0] + b[2] * d[1] + nr[2] * d[2], h = hit(px, py, pz, dx, dy, dz, 40), g = dy < 0 ? -py / dy : 1e9;
        e += h >= 40 && g > 40 ? 1 : g < h ? 0.55 : 0.5 * (0.3 + 0.7 * Math.min(1, h / 1.6));
      }
      e /= dirs.length;
      const nd = Math.max(0, nr[0] * SUN[0] + nr[1] * SUN[1] + nr[2] * SUN[2]); let sun = 0, lamp = 0;
      if (nd > 0) { for (const s of suns) if (hit(px, py, pz, s[0], s[1], s[2], 60) >= 60) sun += 1; sun *= nd / suns.length; }
      if (room) { for (const L of LAMPS) if (L.room === room) { const v = [L.x - px, L.y - py, L.z - pz], d2 = v[0] * v[0] + v[1] * v[1] + v[2] * v[2], q = Math.max(0, (v[0] * nr[0] + v[1] * nr[1] + v[2] * nr[2]) / Math.sqrt(d2)); lamp += 1.05 * (0.35 + 0.65 * q) / (1 + 0.04 * d2); } lamp = Math.min(1.2, lamp + 0.18) * Math.min(1.1, e / 0.42); }
      else for (const [x, y, z] of OUT_LAMPS) { const v = [x - px, y - py, z - pz], d2 = v[0] * v[0] + v[1] * v[1] + v[2] * v[2]; lamp += 0.95 * Math.max(0, (v[0] * nr[0] + v[1] * nr[1] + v[2] * nr[2]) / Math.sqrt(d2) + 0.15) / (1 + 0.14 * d2); }
      return [room ? 0.40 + 1.08 * e : 0.36 + 0.6 * e, sun, Math.min(1.25, lamp)];
    } };
}

/* ---------- building ---------- */
const cuts = (len, holes, i, j, step) => {   // grid lines: every edge of every hole, then extra lines so light has points to land on
  const s = new Set([0, len]); holes.forEach(h => { s.add(Math.max(0, h[i])); s.add(Math.min(len, h[j])); });
  const a = [...s].sort((p, q) => p - q), out = [];
  a.forEach((v, k) => { out.push(v); if (k + 1 < a.length) { const g = a[k + 1] - v, m = Math.ceil(g / step - 0.05); for (let q = 1; q < m; q++) out.push(v + g * q / m); } });
  return out;
};
// A flat rectangle seen from the side n points to, with holes [[u1, v1, u2, v2]], as a grid of small squares
function panel(geo, o) {
  const { at, u, v, w, h, n, holes = [], step = 0.62, color = 0xffffff, finish = null, glow = 0, room = null, soft = null } = o, us = cuts(w, holes, 0, 2, step), vs = o.rows ? [...o.rows.filter(r => r < h - 0.01), h] : cuts(h, holes, 1, 3, step), base = geo.n, c = hex(finish ? finish.tint : color), layer = finish ? finish.layer : 0, size = finish ? finish.size : 1;
  const wall = Math.abs(n[1]) < 0.5;
  for (const b of vs) for (const a of us) {
    const p = [0, 1, 2].map(i => at[i] + u[i] * a + v[i] * b); geo.pos.push(...p);
    geo.uv.push((wall ? a : p[0]) / size, (wall ? -b : p[2]) / size); geo.col.push(c[0], c[1], c[2], layer);
    const ia = Math.min(Math.max(a, 0.06), w - 0.06), ib = Math.min(Math.max(b, 0.06), h - 0.06);   // look at the light just inside the edge, not in the corner itself
    geo.bake.push({ p: w > 0.12 && h > 0.12 ? [0, 1, 2].map(i => at[i] + u[i] * ia + v[i] * ib) : p, n, room, glow, soft });
  }
  const W = us.length;
  for (let j = 0; j + 1 < vs.length; j++) for (let i = 0; i + 1 < W; i++) {
    const mu = (us[i] + us[i + 1]) / 2, mv = (vs[j] + vs[j + 1]) / 2; if (holes.some(q => mu > q[0] && mu < q[2] && mv > q[1] && mv < q[3])) continue;
    const k = base + j * W + i; geo.idx.push(k, k + 1, k + W + 1, k, k + W + 1, k + W);
  }
  return { start: base, count: geo.n - base };
}
const UP = [0, 1, 0];
// All or some faces of a box. faces: string of n s e w t b
function box(geo, b, color, o = {}) {
  const [x1, y1, z1, x2, y2, z2] = b, w = x2 - x1, h = y2 - y1, d = z2 - z1, f = o.faces || 'nsewtb', q = { step: 3, color, ...o };
  if (f.includes('n')) panel(geo, { ...q, at: [x2, y1, z1], u: [-1, 0, 0], v: UP, w, h, n: [0, 0, -1] });
  if (f.includes('s')) panel(geo, { ...q, at: [x1, y1, z2], u: [1, 0, 0], v: UP, w, h, n: [0, 0, 1] });
  if (f.includes('w')) panel(geo, { ...q, at: [x1, y1, z1], u: [0, 0, 1], v: UP, w: d, h, n: [-1, 0, 0] });
  if (f.includes('e')) panel(geo, { ...q, at: [x2, y1, z2], u: [0, 0, -1], v: UP, w: d, h, n: [1, 0, 0] });
  if (f.includes('t')) panel(geo, { ...q, at: [x1, y2, z2], u: [1, 0, 0], v: [0, 0, -1], w, h: d, n: UP });
  if (f.includes('b')) panel(geo, { ...q, at: [x1, y1, z1], u: [1, 0, 0], v: [0, 0, 1], w, h: d, n: [0, -1, 0] });
}

export function buildShell() {
  const geos = { ground: new Geo(), upper: new Geo(), outside: new Geo() }, panels = {}, glass = [], signs = [], colliders = solidBoxes(), doors = [];
  const TRIM = 0x8d5f3a, WHITE = 0xf7f5f0, reg = (key, g, room, side, o) => { panels[key] = { key, geo: g, room, side, ...panel(geos[g], o), at: o.at, u: o.u, v: o.v, n: o.n, w: o.w, h: o.h, holes: o.holes || [] }; };
  // --- rooms: four walls, a floor and a ceiling each
  for (const r of Object.values(ROOMS)) {
    const g = r.y === G ? 'ground' : 'upper', w = r.x2 - r.x1, d = r.z2 - r.z1, wall = FINISH[r.wall], floor = FINISH[r.floor], stairHole = s => [s.x1 - r.x1, 0, s.x2 - r.x1, 0];
    const near = (run, at) => OPENINGS.filter(o => o.run === run && Math.abs(o.at - at) < 0.35 && o.y1 >= r.y - 0.01 && o.y2 <= r.y + r.h);
    const holes = (run, at, from, to, flip) => near(run, at).filter(o => o.b > from && o.a < to).map(o => flip ? [to - o.b, o.y1 - r.y, to - o.a, o.y2 - r.y] : [o.a - from, o.y1 - r.y, o.b - from, o.y2 - r.y]);
    const q = { h: r.h, v: UP, room: r.id, finish: wall };
    reg(r.id + '.n', g, r.id, 'wall', { ...q, at: [r.x1, r.y, r.z1], u: [1, 0, 0], w, n: [0, 0, 1], holes: holes('x', r.z1, r.x1, r.x2, false) });
    reg(r.id + '.s', g, r.id, 'wall', { ...q, at: [r.x2, r.y, r.z2], u: [-1, 0, 0], w, n: [0, 0, -1], holes: holes('x', r.z2, r.x1, r.x2, true) });
    reg(r.id + '.w', g, r.id, 'wall', { ...q, at: [r.x1, r.y, r.z2], u: [0, 0, -1], w: d, n: [1, 0, 0], holes: holes('z', r.x1, r.z1, r.z2, true) });
    reg(r.id + '.e', g, r.id, 'wall', { ...q, at: [r.x2, r.y, r.z1], u: [0, 0, 1], w: d, n: [-1, 0, 0], holes: holes('z', r.x2, r.z1, r.z2, false) });
    const S = STAIR, cut = z => [S.x1 - r.x1, r.z2 - S.z2, S.x2 - r.x1, r.z2 - S.z1];
    reg(r.id + '.floor', g, r.id, 'floor', { at: [r.x1, r.y, r.z2], u: [1, 0, 0], v: [0, 0, -1], w, h: d, n: UP, room: r.id, finish: floor, step: 0.55, holes: r.id === 'landing' ? [cut()] : [] });
    panel(geos[g], { at: [r.x1, r.y + r.h, r.z1], u: [1, 0, 0], v: [0, 0, 1], w, h: d, n: [0, -1, 0], room: r.id, color: 0xfaf8f3, step: 1, holes: r.id === 'hall' ? [[S.x1 - r.x1, S.z1 - r.z1, S.x2 - r.x1, S.z2 - r.z1]] : [] });
    // skirting board, broken at the doorways
    for (const [run, at, from, to, n] of [['x', r.z1, r.x1, r.x2, [0, 0, 1]], ['x', r.z2, r.x1, r.x2, [0, 0, -1]], ['z', r.x1, r.z1, r.z2, [1, 0, 0]], ['z', r.x2, r.z1, r.z2, [-1, 0, 0]]]) {
      let cur = from; const segs = []; near(run, at).filter(o => o.y1 < r.y + 0.05 && o.b > from && o.a < to).sort((a, b) => a.a - b.a).forEach(o => { segs.push([cur, o.a - 0.08]); cur = o.b + 0.08; }); segs.push([cur, to]);
      for (const [a, b] of segs) if (b - a > 0.05) { const s = n[0] + n[2], t = 0.018; box(geos[g], run === 'x' ? [a, r.y, Math.min(at, at + s * t), b, r.y + 0.1, Math.max(at, at + s * t)] : [Math.min(at, at + s * t), r.y, a, Math.max(at, at + s * t), r.y + 0.1, b], WHITE, { room: r.id, faces: (run === 'x' ? (s > 0 ? 's' : 'n') : (s > 0 ? 'e' : 'w')) + 't' }); }
    }
  }
  LAMPS.forEach(l => box(geos[ROOMS[l.room].y === G ? 'ground' : 'upper'], [l.x - 0.3, l.y + 0.02, l.z - 0.3, l.x + 0.3, l.y + 0.12, l.z + 0.3], 0xfff4dc, { faces: 'nsewb', glow: 1 }));
  // --- outside walls: one paintable face on each side of the house
  const X1 = HOUSE.x1 - OUT, X2 = HOUSE.x2 + OUT, Z1 = HOUSE.z1 - OUT, Z2 = HOUSE.z2 + OUT, O = geos.outside;
  const oh = (run, at, from, to, flip) => OPENINGS.filter(o => o.out && o.run === run && o.at === at).map(o => flip ? [to - o.b, o.y1, to - o.a, o.y2] : [o.a - from, o.y1, o.b - from, o.y2]), ow = { v: UP, h: C2, finish: FINISH.white, step: 0.9 };
  reg('outside.n', 'outside', 'outside', 'wall', { ...ow, at: [X2, 0, Z1], u: [-1, 0, 0], w: X2 - X1, n: [0, 0, -1], holes: oh('x', HOUSE.z1, X1, X2, true) });
  reg('outside.s', 'outside', 'outside', 'wall', { ...ow, at: [X1, 0, Z2], u: [1, 0, 0], w: X2 - X1, n: [0, 0, 1], holes: oh('x', HOUSE.z2, X1, X2, false) });
  reg('outside.w', 'outside', 'outside', 'wall', { ...ow, at: [X1, 0, Z1], u: [0, 0, 1], w: Z2 - Z1, n: [-1, 0, 0], holes: oh('z', HOUSE.x1, Z1, Z2, false) });
  reg('outside.e', 'outside', 'outside', 'wall', { ...ow, at: [X2, 0, Z2], u: [0, 0, -1], w: Z2 - Z1, n: [1, 0, 0], holes: oh('z', HOUSE.x2, Z1, Z2, true) });
  // --- frames round every opening, signs over every way through
  for (const o of OPENINGS) {
    const half = o.out ? OUT / 2 : HALF, mid = o.out ? o.at + (o.at < 0 ? -half : half) : o.at, g = o.kind === 'way' ? geos[o.y1 < 1 ? 'ground' : 'upper'] : O, win = o.kind === 'window', pad = win ? 0.03 : 0.035, t1 = mid - half - pad, t2 = mid + half + pad, col = win ? WHITE : o.kind === 'door' ? o.color : TRIM, W = win ? 0.07 : 0.11, room = o.kind === 'way' ? (o.y1 < 1 ? 'hall' : 'landing') : null;
    const bx = (a, lo, p, b, hi, q, c = col, e = {}) => box(g, o.run === 'x' ? [a, lo, p, b, hi, q] : [p, lo, a, q, hi, b], c, { room: null, step: 1.3, soft: o.kind === 'door' ? null : [0.94, 0.72], ...e });
    bx(o.a - W, o.y1, t1, o.a + 0.02, o.y2 + W, t2); bx(o.b - 0.02, o.y1, t1, o.b + W, o.y2 + W, t2); bx(o.a, o.y2 - 0.02, t1, o.b, o.y2 + W, t2);
    if (win) {
      bx(o.a - 0.1, o.y1 - 0.06, t1 - 0.07, o.b + 0.1, o.y1 + 0.02, t2 + 0.07);
      const nb = Math.max(2, Math.round((o.b - o.a) / 0.95)), my = o.y1 + (o.y2 - o.y1) * 0.62; for (let i = 1; i < nb; i++) { const x = o.a + (o.b - o.a) * i / nb; bx(x - 0.025, o.y1, mid - 0.025, x + 0.025, o.y2, mid + 0.025); }
      if (o.y2 - o.y1 > 1.2) bx(o.a, my - 0.025, mid - 0.024, o.b, my + 0.025, mid + 0.024);
      glass.push(o.run === 'x' ? [o.a, o.y1, mid, o.b, o.y2, mid] : [mid, o.y1, o.a, mid, o.y2, o.b]);
      colliders.push(o.run === 'x' ? [o.a, o.y1, mid - 0.05, o.b, o.y2, mid + 0.05] : [mid - 0.05, o.y1, o.a, mid + 0.05, o.y2, o.b]);
    } else {
      bx(o.a, o.y1 - 0.01, t1 + 0.03, o.b, o.y1 + 0.008, t2 - 0.03, 0xcfc4b2, { faces: 't', soft: [0.9, 0.6] });   // doorstep
      const c = (o.a + o.b) / 2, y = o.y2 + W + 0.17, put = (text, at, n) => signs.push({ text, p: o.run === 'x' ? [c, y, at] : [at, y, c], n: o.run === 'x' ? [0, 0, n] : [n, 0, 0], color: o.kind === 'door' ? o.color : 0x24304a, big: o.kind === 'door' });
      if (o.kind === 'door') {
        const dir = o.at < 0 ? -1 : 1, outAt = o.at + dir * OUT; put(o.signOut, outAt + dir * 0.03, dir); put(o.signIn, o.at - dir * 0.03, -dir); doors.push({ ...o, mid, dir });
        box(O, [o.a - 0.15, o.y1, Math.min(outAt + dir * 0.25, outAt + dir * 1.15), o.b + 0.15, o.y1 + 0.02, Math.max(outAt + dir * 0.25, outAt + dir * 1.15)], o.color, { faces: 'nsewt' });      // a mat the colour of the door
        if (Math.abs(c) > 8) box(O, [o.a - 0.35, 2.98, Z2, o.b + 0.35, 3.08, Z2 + 1.1], o.color, { faces: 'sewtb' });                                                          // a little roof over the side doors
      } else { put(o.signA, o.at - HALF - 0.03, -1); put(o.signB, o.at + HALF + 0.03, 1); }
    }
  }
  // --- roof, balcony, porch
  box(O, [X1 - 0.5, C2, Z1 - 0.5, X2 + 0.5, ROOF, Z2 + 0.5], 0xe9e4da, { faces: 'nsewt' }); panel(O, { at: [X1 - 0.5, C2, Z1 - 0.5], u: [1, 0, 0], v: [0, 0, 1], w: X2 - X1 + 1, h: Z2 - Z1 + 1, n: [0, -1, 0], color: 0xf1ede4, step: 3, holes: [[0.5, 0.5, X2 - X1 + 0.5, Z2 - Z1 + 0.5]] }); box(O, [X1 - 0.52, C2 + 0.1, Z1 - 0.52, X2 + 0.52, C2 + 0.3, Z2 + 0.52], 0x6b4a33, { faces: 'nsew' });
  const b = BALCONY; box(O, [b.x1, C1, b.z1, b.x2, U, b.z2], 0xf1ede4, { faces: 'sewb', step: 1.5 }); panel(O, { at: [b.x1, U, b.z2], u: [1, 0, 0], v: [0, 0, -1], w: b.x2 - b.x1, h: b.z2 - b.z1, n: UP, finish: FINISH.porcelain, step: 1.2 });
  const post = (x, z, y1, y2, r, c, col = true) => { box(O, [x - r, y1, z - r, x + r, y2, z + r], c, { faces: 'nsew', step: 1.2 }); if (col) colliders.push([x - r, y1, z - r, x + r, y2, z + r]); };
  for (const x of [-7.75, -2.9, 2.9, 7.75]) post(x, 7.95, G, C1, 0.14, 0xf1ede4);
  const rail = (g, x1, z1, x2, z2, y, c) => { const along = Math.abs(x2 - x1) > Math.abs(z2 - z1), L = along ? x2 - x1 : z2 - z1, n = Math.max(1, Math.round(L / 1.6)), t = 0.025, B = bb => box(g, bb, c, { step: 4 });
    for (let i = 0; i <= n; i++) { const x = along ? x1 + L * i / n : x1, z = along ? z1 : z1 + L * i / n; B([x - t, y, z - t, x + t, y + 1, z + t]); }
    for (const h of [0.25, 0.5, 0.75, 1.0]) B(along ? [x1, y + h - 0.02, z1 - 0.02, x2, y + h + 0.02, z1 + 0.02] : [x1 - 0.02, y + h - 0.02, z1, x1 + 0.02, y + h + 0.02, z2]);
    colliders.push([Math.min(x1, x2) - 0.05, y, Math.min(z1, z2) - 0.05, Math.max(x1, x2) + 0.05, y + 2.4, Math.max(z1, z2) + 0.05]); };
  rail(O, b.x1 + 0.1, b.z2 - 0.1, b.x2 - 0.1, b.z2 - 0.1, U, 0x3a3d44); rail(O, b.x1 + 0.1, b.z1 + 0.05, b.x1 + 0.1, b.z2 - 0.1, U, 0x3a3d44); rail(O, b.x2 - 0.1, b.z1 + 0.05, b.x2 - 0.1, b.z2 - 0.1, U, 0x3a3d44);
  const p = PORCH; box(O, [p.x1, p.h, p.z1, p.x2, p.h + 0.3, p.z2], 0xc8322b, { step: 1.5 }); box(O, [p.x1 + 0.15, p.h - 0.02, p.z1 + 0.15, p.x2 - 0.15, p.h, p.z2], 0xfaf8f3, { faces: 'b', step: 1.2 });
  for (const x of [p.x1 + 0.25, p.x2 - 0.25]) post(x, p.z1 + 0.25, G, p.h, 0.15, 0xf7f5f0);
  OUT_LAMPS.forEach(([x, y, z]) => box(O, [x - 0.09, y - 0.05, z - 0.09, x + 0.09, y + 0.16, z + 0.09], 0xffe9bd, { glow: 1 }));
  // --- stairs, up from the hall by the front door
  const s = STAIR, rise = U / s.steps, tread = (s.z2 - s.z1) / s.steps, gg = geos.ground;
  for (let k = 0; k < s.steps; k++) {
    const z = s.z1 + k * tread, y = (k + 1) * rise; box(gg, [s.x1, y - rise, z, s.x2, y, z + tread], 0xf7f5f0, { room: 'hall', faces: 'n' }); box(gg, [s.x1, 0, z, s.x2, y, z + tread], 0xf1ede4, { room: 'hall', faces: 'e', rows: [0, 0.4, 0.8, 1.2, 1.6, 2, 2.4, 2.8, 3.2] });
    panel(gg, { at: [s.x1, y, z + tread], u: [1, 0, 0], v: [0, 0, -1], w: s.x2 - s.x1, h: tread, n: UP, finish: FINISH.oak, room: 'hall', step: 0.9 }); colliders.push([s.x1, 0, z, s.x2, y, z + tread], [s.x2 - 0.04, y, z, s.x2 + 0.02, y + 1.6, z + tread]);
    if (k % 2 === 0) box(gg, [s.x2 - 0.05, y, z + 0.13, s.x2 - 0.01, y + 0.92, z + 0.17], 0x3a3d44, { room: 'hall', step: 3 });
  }
  box(gg, [s.x1, 0, s.z2 - 0.001, s.x2, U, s.z2], 0xf1ede4, { room: 'hall', faces: 's', step: 0.9 });
  { const g = gg, a = g.n, x1 = s.x2 - 0.06, x2 = s.x2, y0 = rise + 0.9, y1 = U + 0.9, z0 = s.z1, z1 = s.z2, P = [[x1, y0], [x2, y0], [x2, y0 + 0.06], [x1, y0 + 0.06]];   // the sloping handrail
    for (const [z, dy] of [[z0, 0], [z1, y1 - y0]]) for (const [x, y] of P) { g.pos.push(x, y + dy, z); g.uv.push(0, 0); g.col.push(...hex(TRIM), 0); g.bake.push({ p: [x, y + dy, z], n: UP, room: 'hall', glow: 0 }); }
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.idx.push(a + i, a + 4 + i, a + 4 + j, a + i, a + 4 + j, a + j, a + i, a + 4 + j, a + 4 + i, a + i, a + j, a + 4 + j); } }
  const up = geos.upper; rail(up, s.x2, s.z1, s.x2, s.z2 - 0.05, U, 0x3a3d44); rail(up, s.x1, s.z1, s.x2, s.z1, U, 0x3a3d44);
  panel(gg, { at: [s.x2, C1, s.z1], u: [0, 0, 1], v: UP, w: s.z2 - s.z1, h: U - C1, n: [-1, 0, 0], room: 'hall', color: WHITE }); panel(gg, { at: [s.x1, C1, s.z1], u: [1, 0, 0], v: UP, w: s.x2 - s.x1, h: U - C1, n: [0, 0, 1], room: 'hall', color: WHITE });
  panel(gg, { at: [s.x1, C1, s.z2], u: [0, 0, -1], v: UP, w: s.z2 - s.z1, h: U - C1, n: [1, 0, 0], room: 'hall', color: WHITE });
  return { geos, panels, glass, signs, colliders, doors };
}

// Light bytes for the whole shell, in build order. tools/bake_light.mjs saves them; the game reads that file and
// only works them out itself (with fewer rays) if the plan has been changed since.
export function bakeShell(shell, rays) {
  const L = makeLighter(rays), out = [];
  for (const g of Object.values(shell.geos)) for (const q of g.bake) { const l = L.at(q.p, q.n, q.room); if (q.soft) { l[0] = q.soft[0]; l[2] = Math.max(l[2], q.soft[1]); } if (q.open) l[1] = Math.max(0, q.n[0] * SUN[0] + q.n[1] * SUN[1] + q.n[2] * SUN[2]); out.push(...l.map((v, i) => Math.round(Math.min(1, v / (i === 1 ? 1 : LIGHT_SCALE)) * 255)), Math.round(q.glow * 255)); }
  return Uint8Array.from(out);
}
// A short code for the plan's shape, stored in front of the saved light so stale light is never used
export function shellCode(shell) { let h = 2166136261; for (const g of Object.values(shell.geos)) for (const v of g.pos) { h ^= Math.round(v * 1000); h = Math.imul(h, 16777619); } return h >>> 0; }
