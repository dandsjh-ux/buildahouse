// The ground outside, as plain data so its light can be baked with the house's: lawn, terrace, paths and pool edge.
import { Geo } from './shell.js';
import { GROUND } from './surfaces.js';
import { HOUSE, OUT } from './plan.js';

export const POOL = { x1: -9, x2: 10, z1: 11, z2: 17, water: -0.1, deep: -1.1 }, POND = [23.5, -3, 2.3], FOUNT = [30, 6];
export const FENCE = { x1: -34, x2: 46, z1: -44, z2: 25 };
const E = 60, house = [HOUSE.x1 - OUT, HOUSE.z1 - OUT, HOUSE.x2 + OUT, HOUSE.z2 + OUT];
// [kind, x1, z1, x2, z2]; the last one that covers a spot wins, so nothing is ever drawn twice
const AREAS = [['grass', -E, -E, E, E], ['pavers', -20, -11.6, 18, 20], ['pavers', -2.2, -21, 2.2, -11.6], ['concrete', -9, -31, 9, -21], ['gravel', -3.2, FENCE.z1 - 0.4, 3.2, -31],
  ['gravel', 18, 4.8, 45.2, 7.2], ['gravel', 28.8, -11, 31.2, 17.6], ['pavers', 26.4, 2.4, 33.6, 9.6], [null, ...house], [null, POOL.x1, POOL.z1, POOL.x2, POOL.z2]];

export function buildGrounds() {
  const g = new Geo(), water = new Geo();
  const lines = (i, near1, near2) => {
    const s = [...new Set(AREAS.flatMap(a => [a[i], a[i + 2]]))].sort((a, b) => a - b), out = [];
    s.forEach((v, k) => { out.push(v); if (k + 1 === s.length) return; const w = s[k + 1] - v, mid = v + w / 2, step = mid > near1 && mid < near2 ? 1.5 : 7, n = Math.ceil(w / step - 0.05); for (let q = 1; q < n; q++) out.push(v + w * q / n); });
    return out;
  };
  const xs = lines(1, -21, 19), zs = lines(2, -15, 11), seen = new Map();
  const point = (x, z, kind) => { const key = x + '|' + z + '|' + kind; let i = seen.get(key); if (i === undefined) { const s = GROUND[kind]; seen.set(key, i = g.n); g.pos.push(x, 0, z); g.uv.push(x / s.size, z / s.size); const t = kind === 'grass' ? 232 + Math.round(23 * Math.sin(x * 0.7 + z * 0.4) * Math.cos(z * 0.55 - x * 0.2)) : 255; g.col.push(t, 255, t, s.layer); g.bake.push({ p: [x, 0, z], n: [0, 1, 0], room: null, glow: 0, open: true }); } return i; };
  for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < zs.length; j++) {
    const cx = (xs[i] + xs[i + 1]) / 2, cz = (zs[j] + zs[j + 1]) / 2; let kind = null; for (const a of AREAS) if (cx > a[1] && cx < a[3] && cz > a[2] && cz < a[4]) kind = a[0]; if (!kind) continue;
    const a = point(xs[i], zs[j], kind), b = point(xs[i + 1], zs[j], kind), c = point(xs[i + 1], zs[j + 1], kind), d = point(xs[i], zs[j + 1], kind); g.idx.push(a, c, b, a, d, c);
  }
  // far away: a wide frame of grass that fades into the haze
  const F = 420, quad = (to, pts, s, col, up = [0, 1, 0]) => { const k = to.n; for (const [x, y, z] of pts) { to.pos.push(x, y, z); to.uv.push((up[1] ? x : x + z) / s.size, (up[1] ? z : y) / s.size); to.col.push(...col, s.layer); to.bake.push({ p: [x, y, z], n: up, room: null, glow: 0, open: true }); } to.idx.push(k, k + 2, k + 1, k, k + 3, k + 2); };
  for (const [x1, z1, x2, z2] of [[-F, -F, F, -E], [-F, E, F, F], [-F, -E, -E, E], [E, -E, F, E]]) quad(g, [[x1, 0, z1], [x2, 0, z1], [x2, 0, z2], [x1, 0, z2]], GROUND.grass, [232, 255, 232]);
  // pool: pale tiled edge just above the water
  const P = POOL, T = { layer: 31, size: 1 }, c = [190, 232, 238], y = P.water - 0.02;
  quad(g, [[P.x1, y, P.z1], [P.x2, y, P.z1], [P.x2, 0, P.z1], [P.x1, 0, P.z1]], T, c, [0, 0, 1]); quad(g, [[P.x2, y, P.z2], [P.x1, y, P.z2], [P.x1, 0, P.z2], [P.x2, 0, P.z2]], T, c, [0, 0, -1]);
  quad(g, [[P.x1, y, P.z2], [P.x1, y, P.z1], [P.x1, 0, P.z1], [P.x1, 0, P.z2]], T, c, [1, 0, 0]); quad(g, [[P.x2, y, P.z1], [P.x2, y, P.z2], [P.x2, 0, P.z2], [P.x2, 0, P.z1]], T, c, [-1, 0, 0]);
  // water: the pool, the pond and the fountain's two basins
  const w = GROUND.water, n = 6; for (let i = 0; i < n; i++) { const a = P.x1 + (P.x2 - P.x1) * i / n, b = P.x1 + (P.x2 - P.x1) * (i + 1) / n; quad(water, [[a, P.water, P.z1], [b, P.water, P.z1], [b, P.water, P.z2], [a, P.water, P.z2]], w, [255, 255, 255]); }
  const disc = (x, y, z, r, col, seg = 20) => { const k = water.n, put = (px, pz) => { water.pos.push(px, y, pz); water.uv.push(px / 1.6, pz / 1.6); water.col.push(...col, w.layer); water.bake.push({ p: [px, y, pz], n: [0, 1, 0], room: null, glow: 0, open: true }); }; put(x, z); for (let i = 0; i < seg; i++) put(x + Math.cos(i / seg * 6.2832) * r, z + Math.sin(i / seg * 6.2832) * r); for (let i = 0; i < seg; i++) water.idx.push(k, k + 1 + (i + 1) % seg, k + 1 + i); };
  disc(POND[0], 0.24, POND[1], POND[2], [120, 190, 165], 28); disc(FOUNT[0], 0.44, FOUNT[1], 1.58, [225, 245, 250], 24); disc(FOUNT[0], 1.41, FOUNT[1], 0.75, [225, 245, 250], 16);
  return { land: g, water };
}
