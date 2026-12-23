// The house plan, as plain data (no graphics code), so the light can be worked out from it both in the game
// and by tools/bake_light.mjs.  Metres. x = left/right, z = front(-, driveway) / back(+, pool), y = up.
export const G = 0, C1 = 3.2, U = 3.6, C2 = 6.8, ROOF = 7.2;
export const HOUSE = { x1: -16, x2: 16, z1: -10, z2: 4 };   // inside faces of the outside walls
export const OUT = 0.3, HALF = 0.1;                          // outside wall thickness, half an inside wall
export const STAIR = { x1: -3.9, x2: -2.2, z1: -7, z2: -1.6, steps: 18 };
export const BALCONY = { x1: -8, x2: 8, z1: 4.3, z2: 8.2 };
export const PORCH = { x1: -3.2, x2: 3.2, z1: -13.2, z2: -10.3, h: 3.0 };

// Every room, by the wall lines round it. y is its floor.  id: [name, x1, z1, x2, z2, y, wall finish, floor finish]
const R = {
  hall: ['Hall', -4, -10, 4, 4, G, 'white', 'porcelain'],
  bath1: ['Downstairs bathroom', -10, -10, -4, -3, G, 'walltile', 'bathfloor'],
  laundry: ['Laundry room', -16, -10, -10, -3, G, 'white', 'porcelain'],
  kitchen: ['Kitchen', -16, -3, -4, 4, G, 'cream', 'porcelain'],
  living: ['Living room', 4, -3, 16, 4, G, 'white', 'oak'],
  guest: ['Guest bedroom', 4, -10, 11, -3, G, 'sage', 'oak'],
  study: ['Study', 11, -10, 16, -3, G, 'cream', 'oak'],
  landing: ['Landing', -4, -10, 4, 4, U, 'white', 'oak'],
  bath2: ['Upstairs bathroom', -10, -10, -4, -3, U, 'walltile', 'bathfloor'],
  bath3: ['Master bathroom', -16, -10, -10, -3, U, 'walltile', 'bathfloor'],
  master: ['Master bedroom', -16, -3, -4, 4, U, 'white', 'oak'],
  playroom: ['Playroom', 4, -10, 16, -3, U, 'sunny', 'oak'],
  kids: ["Children's bedroom", 4, -3, 16, 4, U, 'sky', 'oak'],
};
const edge = (v, lo, hi, s) => v === lo || v === hi ? v : v + s * HALF;
export const ROOMS = Object.fromEntries(Object.entries(R).map(([id, [name, x1, z1, x2, z2, y, wall, floor]]) => [id, {
  id, name, y, h: C1, wall, floor,
  x1: edge(x1, HOUSE.x1, HOUSE.x2, 1), x2: edge(x2, HOUSE.x1, HOUSE.x2, -1), z1: edge(z1, HOUSE.z1, HOUSE.z2, 1), z2: edge(z2, HOUSE.z1, HOUSE.z2, -1),
}]));
export const roomAt = (x, y, z, pad = 0.12) => {
  for (const r of Object.values(ROOMS)) if (y > r.y - 0.6 && y < r.y + r.h && x >= r.x1 - pad && x <= r.x2 + pad && z >= r.z1 - pad && z <= r.z2 + pad) return r;
  return null;
};

// Openings. run 'x': the wall runs along x at z = at; run 'z': along z at x = at.  a..b along the wall, y1..y2 up.
// Every way through is one of two things: an outside door (solid, coloured, opens by itself) or an open doorway.
export const OPENINGS = [];
const open = (kind, run, at, a, b, y1, y2, o = {}) => OPENINGS.push({ kind, run, at, a, b, y1, y2, out: (run === 'x' && (at === HOUSE.z1 || at === HOUSE.z2)) || (run === 'z' && (at === HOUSE.x1 || at === HOUSE.x2)), ...o });
const RED = 0xc8322b, TEAL = 0x12808f;
// outside doors: [colour, sign outside, sign inside]
open('door', 'x', -10, -0.85, 0.85, G, 2.4, { color: RED, signOut: 'Front door', signIn: 'Way out' });
open('door', 'x', 4, -0.95, 0.95, G, 2.4, { color: TEAL, signOut: 'Hall', signIn: 'Pool & garden' });
open('door', 'x', 4, -11, -9.3, G, 2.4, { color: TEAL, signOut: 'Kitchen', signIn: 'Pool & garden' });
open('door', 'x', 4, 9.3, 11, G, 2.4, { color: TEAL, signOut: 'Living room', signIn: 'Pool & garden' });
open('door', 'x', 4, -0.95, 0.95, U, U + 2.4, { color: TEAL, signOut: 'Landing', signIn: 'Balcony' });
// open doorways inside, named on both sides: signA is read from the smaller x or z side
const way = (run, at, a, b, y, h, signA, signB) => open('way', run, at, a, b, y, y + h, { signA, signB });
way('z', -4, -9.5, -7.9, G, 2.4, 'Hall', 'Bathroom');
way('z', -4, 0.4, 3.0, G, 2.5, 'Hall', 'Kitchen');
way('z', 4, -7.5, -5.9, G, 2.4, 'Guest bedroom', 'Hall');
way('z', 4, -1.0, 2.0, G, 2.5, 'Living room', 'Hall');
way('x', -3, -13.8, -12.2, G, 2.4, 'Kitchen', 'Laundry room');
way('x', -3, 12.7, 14.3, G, 2.4, 'Living room', 'Study');
way('z', -4, -9.5, -7.9, U, 2.4, 'Landing', 'Bathroom');
way('z', -4, 0.6, 2.2, U, 2.4, 'Landing', 'Master bedroom');
way('x', -3, -13.8, -12.2, U, 2.4, 'Master bedroom', 'Master bathroom');
way('z', 4, -7.5, -5.7, U, 2.4, 'Playroom', 'Landing');
way('z', 4, 0.2, 1.8, U, 2.4, "Children's bedroom", 'Landing');
// windows: all have a sill and white bars, so they never look like a way through
const win = (run, at, a, b, y, lo = 0.95, hi = 2.4) => open('window', run, at, a, b, y + lo, y + hi);
for (const [a, b, lo] of [[-14, -12], [-7.9, -6.1, 1.5], [-3.3, -1.7], [1.7, 3.3], [6, 9], [12.4, 14.6]]) win('x', -10, a, b, G, lo);
for (const [a, b] of [[-15, -12], [-8.2, -5.4], [-3.2, -1.8], [1.8, 3.2], [5.4, 8.2], [12, 15]]) win('x', 4, a, b, G);
for (const [a, b, lo] of [[-13.9, -12.1, 1.5], [-7.9, -6.1, 1.5], [-1.5, 1.5], [6, 9], [11.4, 14.4]]) win('x', -10, a, b, U, lo);
for (const [a, b] of [[-14.4, -11], [-9, -5.6], [-3.2, -1.8], [1.8, 3.2], [5.6, 9], [11, 14.4]]) win('x', 4, a, b, U);
for (const [a, b, y, lo] of [[-7.5, -5.5, G], [-1.2, 2.2, G], [-7.5, -5.5, U, 1.5], [-1.2, 2.2, U]]) { win('z', -16, a, b, y, lo); win('z', 16, a, b, y, lo === 1.5 ? 0.95 : lo); }

/* ---------- solid parts, as boxes [x1, y1, z1, x2, y2, z2] ---------- */
// One wall with its openings cut out
function wallBoxes(run, t1, t2, from, to, y1, y2, gaps) {
  const out = [], box = (a, b, lo, hi) => { if (b - a > 1e-4 && hi - lo > 1e-4) out.push(run === 'x' ? [a, lo, t1, b, hi, t2] : [t1, lo, a, t2, hi, b]); };
  let cur = from;
  gaps.sort((p, q) => p.a - q.a).forEach(g => { box(cur, g.a, y1, y2); box(g.a, g.b, y1, g.y1); box(g.a, g.b, g.y2, y2); cur = g.b; });
  box(cur, to, y1, y2);
  return out;
}
export function solidBoxes() {
  const { x1, x2, z1, z2 } = HOUSE, out = [];
  for (const y of [G, U]) {
    const top = y + C1, gap = (run, at) => OPENINGS.filter(o => o.run === run && o.at === at && o.y1 >= y - 0.01 && o.y2 <= top);
    out.push(...wallBoxes('x', z1 - OUT, z1, x1 - OUT, x2 + OUT, y, top, gap('x', z1)), ...wallBoxes('x', z2, z2 + OUT, x1 - OUT, x2 + OUT, y, top, gap('x', z2)),
      ...wallBoxes('z', x1 - OUT, x1, z1, z2, y, top, gap('z', x1)), ...wallBoxes('z', x2, x2 + OUT, z1, z2, y, top, gap('z', x2)));
    const zw = (at, a, b) => out.push(...wallBoxes('z', at - HALF, at + HALF, a, b, y, top, gap('z', at).filter(o => o.a >= a && o.b <= b)));
    zw(-4, z1, z2); zw(4, z1, z2); zw(-10, z1, -3 + HALF); if (y === G) zw(11, z1, -3 + HALF);
    out.push(...wallBoxes('x', -3 - HALF, -3 + HALF, x1, -4 - HALF, y, top, gap('x', -3).filter(o => o.b < 0)), ...wallBoxes('x', -3 - HALF, -3 + HALF, 4 + HALF, x2, y, top, gap('x', -3).filter(o => o.a > 0)));
  }
  // the floor between the storeys, with the stair opening; the roof; the balcony and the porch roof
  const X1 = x1 - OUT, X2 = x2 + OUT, Z1 = z1 - OUT, Z2 = z2 + OUT, s = STAIR;
  out.push([X1, C1, Z1, s.x1, U, Z2], [s.x2, C1, Z1, X2, U, Z2], [s.x1, C1, Z1, s.x2, U, s.z1], [s.x1, C1, s.z2, s.x2, U, Z2]);
  out.push([X1 - 0.5, C2, Z1 - 0.5, X2 + 0.5, ROOF, Z2 + 0.5], [BALCONY.x1, C1, BALCONY.z1, BALCONY.x2, U, BALCONY.z2], [PORCH.x1, PORCH.h, PORCH.z1, PORCH.x2, PORCH.h + 0.3, PORCH.z2]);
  return out;
}
export const LAMPS = Object.values(ROOMS).flatMap(r => {   // ceiling lights: one, or two in long rooms
  const w = r.x2 - r.x1, d = r.z2 - r.z1, cx = (r.x1 + r.x2) / 2, cz = (r.z1 + r.z2) / 2, y = r.y + r.h - 0.12;
  return (w > 9 ? [[cx - w / 4, cz], [cx + w / 4, cz]] : d > 9 ? [[r.id === 'landing' ? 1 : 0.6, cz - d / 4], [r.id === 'landing' ? 0.6 : 0, cz + d / 4]] : [[cx, cz]]).map(([x, z]) => ({ x, y, z, room: r.id }));
});
export const OUT_LAMPS = [[0, 2.7, -11.8], [-6, 2.9, 6.2], [0, 2.9, 6.2], [6, 2.9, 6.2], [0, U + 2.6, 4.6], [-14, 2.6, 4.8], [14, 2.6, 4.8], [-9, 2.6, -10.8], [9, 2.6, -10.8]];
export const SUN = (() => { const v = [0.45, 0.72, -0.5], l = Math.hypot(...v); return v.map(c => c / l); })();
