// Walking, looking and the overview camera.  Touch: left side of the screen walks, right side looks, a tap acts on what
// you tapped.  Mouse: drag to look, click to act on what you clicked.  There is no pointer lock to get stuck in.
import * as THREE from 'three';
import { OrbitControls } from './../vendor/OrbitControls.js';
import { G, U } from './plan.js';
import { FENCE } from './grounds.js';
import { solidsAt } from './world.js';

export const camera = new THREE.PerspectiveCamera(68, 1, 0.08, 900); camera.rotation.order = 'YXZ';
export const P = { pos: new THREE.Vector3(0, G, -20), vx: 0, vz: 0, vy: 0, yaw: Math.PI, pitch: 0.05, onGround: true, r: 0.28, h: 1.7, eye: 1.58, moving: false };
export const state = { mode: 'intro', busy: 0 };      // intro | walk | orbit.  busy: when something last happened
export const wake = () => { state.busy = performance.now(); };
const STEP = 0.42, keys = {}, touch = { move: null, look: null, mx: 0, mz: 0 }, $ = id => document.getElementById(id);
let camY = 0, orbit = null, press = null, mouseLook = false; export const pointer = { x: innerWidth / 2, y: innerHeight / 2, used: false };

const N = Math.PI, W = Math.PI / 2, E = -Math.PI / 2;      // yaw 0 faces the front (driveway) side of the house
// [name, [x, floor, z], yaw, pitch, group, room]
export const SPOTS = [
  ['Front path', [0, G, -20], N, 0.05, 'Outside'], ['Pool', [0.5, G, 21.6], 0, 0.03, 'Outside'], ['Garden', [17.2, G, 6], E, 0, 'Outside'], ['Fountain', [30, G, 11.6], 0, 0, 'Outside'], ['Balcony', [0, U, 5.6], N, -0.12, 'Outside'],
  ['Hall', [1.4, G, -8.6], N, -0.02, 'Downstairs', 'hall'], ['Living room', [5, G, 2.6], -0.95, -0.06, 'Downstairs', 'living'], ['Kitchen', [-5, G, 2.8], 0.95, -0.06, 'Downstairs', 'kitchen'], ['Downstairs bathroom', [-4.9, G, -8.9], 2.2, -0.12, 'Downstairs', 'bath1'], ['Laundry room', [-11, G, -3.9], 0.7, -0.12, 'Downstairs', 'laundry'], ['Guest bedroom', [4.9, G, -4], -0.75, -0.08, 'Downstairs', 'guest'], ['Study', [15.2, G, -3.9], 0.6, -0.08, 'Downstairs', 'study'],
  ['Landing', [2.6, U, -8.8], N - 0.25, -0.08, 'Upstairs', 'landing'], ['Upstairs bathroom', [-4.9, U, -8.9], 2.2, -0.12, 'Upstairs', 'bath2'], ['Master bedroom', [-5, U, 2.8], 0.95, -0.08, 'Upstairs', 'master'], ['Master bathroom', [-11, U, -3.9], 0.7, -0.12, 'Upstairs', 'bath3'], ['Playroom', [5, U, -4], -0.95, -0.08, 'Upstairs', 'playroom'], ["Children's bedroom", [5, U, 2.8], -0.95, -0.08, 'Upstairs', 'kids'],
];
export const spotFor = room => SPOTS.find(s => s[5] === room) || SPOTS[0];
export function teleport(s) { P.pos.set(...s[1]); P.yaw = s[2]; P.pitch = s[3]; P.vx = P.vz = P.vy = 0; camY = P.pos.y; if (state.mode !== 'walk') setMode('walk'); aim(); wake(); }
function aim() { camera.position.set(P.pos.x, camY + P.eye, P.pos.z); camera.rotation.set(P.pitch, P.yaw, 0); camera.updateMatrixWorld(); }
export const hooks = { tap() {}, mode() {}, wheel: null, drag: null };

export function setMode(m) {
  const was = state.mode; state.mode = m; if (orbit) orbit.enabled = m !== 'walk'; if (orbit) orbit.autoRotate = m === 'intro';
  if (m === 'walk') { camY = P.pos.y; aim(); } else if (orbit && was === 'walk') { const g = P.pos.x > 18; orbit.target.set(g ? 30 : 0, 2.5, g ? 2 : 0); camera.position.set(P.pos.x * 0.6 + (g ? 0 : 20), 19, P.pos.z > 0 ? 36 : -38); orbit.update(); }
  touch.move = touch.look = null; touch.mx = touch.mz = 0; $('joy').style.display = 'none'; wake(); hooks.mode(m);
}
function look(dx, dy, k) { P.yaw -= dx * k; P.pitch = Math.max(-1.4, Math.min(1.4, P.pitch - dy * k)); wake(); }
export function initPlayer(canvas) {
  orbit = new OrbitControls(camera, canvas); orbit.enableDamping = true; orbit.maxPolarAngle = Math.PI * 0.49; orbit.minDistance = 6; orbit.maxDistance = 75; orbit.autoRotate = true; orbit.autoRotateSpeed = 0.4; orbit.target.set(0, 2.5, -1); camera.position.set(19, 9, -33); orbit.addEventListener('change', wake); orbit.update();
  addEventListener('keydown', e => { if (e.target.closest && e.target.closest('input,textarea,select')) return; keys[e.code] = true; wake(); if (state.mode === 'walk') { if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); if (P.onGround) { P.vy = 5.6; P.onGround = false; } } if (e.code.startsWith('Arrow')) e.preventDefault(); } });
  addEventListener('keyup', e => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => {
    wake(); pointer.x = e.clientX; pointer.y = e.clientY; pointer.used = true; press = { id: e.pointerId, t: performance.now(), x: e.clientX, y: e.clientY, far: false }; if (state.mode !== 'walk') return;
    try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* a pointer that has already gone */ }
    if (e.pointerType === 'mouse') { mouseLook = true; return; }
    if (e.clientX < innerWidth * 0.42 && !touch.move) touch.move = { id: e.pointerId, x: e.clientX, y: e.clientY }; else if (!touch.look) touch.look = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  addEventListener('pointermove', e => {
    if (e.target === canvas) { pointer.x = e.clientX; pointer.y = e.clientY; } if (press && e.pointerId === press.id && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 9) press.far = true; if (state.mode !== 'walk') return;
    if (e.pointerType === 'mouse') { if (mouseLook) look(e.movementX || 0, e.movementY || 0, 0.0036); else if (e.target === canvas) wake(); return; }
    if (touch.move && e.pointerId === touch.move.id) { let dx = e.clientX - touch.move.x, dy = e.clientY - touch.move.y; const l = Math.hypot(dx, dy); if (l < 7 && !touch.on) return; if (!touch.on) { touch.on = true; const j = $('joy').style; j.left = touch.move.x + 'px'; j.top = touch.move.y + 'px'; j.display = 'block'; } if (l > 48) { dx *= 48 / l; dy *= 48 / l; } touch.mx = dx / 48; touch.mz = dy / 48; $('knob').style.transform = `translate(${dx}px,${dy}px)`; wake(); }
    else if (touch.look && e.pointerId === touch.look.id) { look(e.clientX - touch.look.x, e.clientY - touch.look.y, 0.0052); touch.look.x = e.clientX; touch.look.y = e.clientY; }
  });
  const end = e => {
    if (e.pointerType === 'mouse') mouseLook = false; if (touch.move && e.pointerId === touch.move.id) { touch.move = null; touch.on = false; touch.mx = touch.mz = 0; $('joy').style.display = 'none'; $('knob').style.transform = ''; } if (touch.look && e.pointerId === touch.look.id) touch.look = null;
    if (press && e.pointerId === press.id) { const tap = e.type === 'pointerup' && !press.far && performance.now() - press.t < 700; press = null; wake(); if (tap && state.mode !== 'intro') hooks.tap(e.clientX, e.clientY, e.pointerType); }
  };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
}
/* ---------- physics ---------- */
function move(axis, d) {
  if (!d) return; const p = P.pos; p[axis] += d;
  for (const c of solidsAt(p.x, p.z)) { if (c.off || c.water || c.y2 <= p.y + STEP || c.y1 >= p.y + P.h || p.x + P.r <= c.x1 || p.x - P.r >= c.x2 || p.z + P.r <= c.z1 || p.z - P.r >= c.z2) continue; if (axis === 'x') p.x = d > 0 ? c.x1 - P.r - 1e-4 : c.x2 + P.r + 1e-4; else p.z = d > 0 ? c.z1 - P.r - 1e-4 : c.z2 + P.r + 1e-4; }
}
function vertical(dt) {
  const p = P.pos, r = P.r * 0.85; P.vy -= 20 * dt; let y = p.y + P.vy * dt, ground = -1e9;
  for (const c of solidsAt(p.x, p.z)) { if (c.off || c.water || p.x + r <= c.x1 || p.x - r >= c.x2 || p.z + r <= c.z1 || p.z - r >= c.z2) continue; if (c.y2 <= p.y + STEP + 1e-3 && c.y2 > ground) ground = c.y2; if (P.vy > 0 && c.y1 >= p.y + P.h - 0.02 && c.y1 < y + P.h) { y = c.y1 - P.h; P.vy = 0; } }
  if (y <= ground) { y = ground; P.vy = 0; P.onGround = true; } else P.onGround = false; p.y = y; if (y < -20) teleport(SPOTS[0]);
}
// returns true while you are moving
export function updatePlayer(dt) {
  if (state.mode !== 'walk') { orbit.update(); camera.updateMatrixWorld(); return state.mode === 'intro'; }
  let f = 0, s = 0, turn = 0; if (keys.KeyW || keys.ArrowUp) f++; if (keys.KeyS || keys.ArrowDown) f--; if (keys.KeyD) s++; if (keys.KeyA) s--; if (keys.ArrowLeft || keys.KeyQ) turn++; if (keys.ArrowRight || keys.KeyE) turn--; if (turn) { P.yaw += turn * dt * 1.9; wake(); }
  f -= touch.mz; s += touch.mx; const len = Math.hypot(f, s); if (len > 1) { f /= len; s /= len; } const speed = keys.ShiftLeft || keys.ShiftRight ? 7 : 4.1, sn = Math.sin(P.yaw), cs = Math.cos(P.yaw), k = Math.min(1, dt * (P.onGround ? 11 : 3));
  P.vx += ((-sn * f + cs * s) * speed - P.vx) * k; P.vz += ((-cs * f - sn * s) * speed - P.vz) * k; if (!len && Math.hypot(P.vx, P.vz) < 0.02) P.vx = P.vz = 0;
  const y = camY; move('x', P.vx * dt); move('z', P.vz * dt); vertical(dt); P.pos.x = Math.max(FENCE.x1, Math.min(FENCE.x2, P.pos.x)); P.pos.z = Math.max(FENCE.z1, Math.min(FENCE.z2, P.pos.z)); camY += (P.pos.y - camY) * Math.min(1, dt * 13); if (Math.abs(P.pos.y - camY) < 0.001) camY = P.pos.y;
  aim(); P.moving = P.vx !== 0 || P.vz !== 0 || y !== camY || !P.onGround; return P.moving || !!turn;
}
const ray = new THREE.Vector3();
export function rayAt(x, y) { ray.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1, 0.5).unproject(camera).sub(camera.position).normalize(); return [camera.position.toArray(), ray.toArray()]; }
