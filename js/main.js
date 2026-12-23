// Starts the game, runs the loop, and joins the tasks, the brush, the furniture and the page together.
import * as THREE from 'three';
import { loadTiles, Screen, movingMesh, MAT, U } from './render.js';
import { FINISH } from './surfaces.js';
import { ROOMS, roomAt } from './plan.js';
import { DEF, bx, grp } from './items.js';
import { meltTree } from './model.js';
import { buildWorld, scene, panels, paint, panelKeys, rayBoxes, rayPanels, updateDoors, updateLife, setTime, shadowPicture, cull } from './world.js';
import { camera, P, state, wake, pointer, hooks, initPlayer, updatePlayer, setMode, teleport, spotFor, rayAt, SPOTS } from './player.js';
import * as item from './place.js';
import { TASKS, Run, progress, resetProgress, plain } from './tasks.js';
import * as ui from './ui.js';
import { isTablet } from './render.js';

const { act, $ } = ui, store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* not kept */ } } };
const TIME = 'casaLumen.time.v2', PICTURE = 'casaLumen.picture.v2', SOUND = 'casaLumen.sound.v2';
const canvas = $('view'), st = { run: null, result: null, msg: null, brush: null, bar: false, tried: new Set(), here: null, quiet: false }; let evening = store.get(TIME) === 'evening', trial = null, shadowDue = false, saveT = 0;

/* ---------- drawing the page ---------- */
function redraw() {
  const b = barFor(); st.bar = !!b; st.quiet = !!item.placing; ui.bar(b); ui.tools(st); ui.task(st); ui.tray(st); wake();
}
function barFor() {
  const g = item.placing, r = item.selected, key = (n, k) => isTablet ? n : `${n} (${k})`, tick = `${ui.icon('tick')}`;
  if (g) return { name: g.def.name, note: isTablet ? 'Tap where you want it' : 'Click where you want it', buttons: [...(isTablet ? [[`${tick}Put it here`, () => item.commitPlacing(), 'main']] : []), [ui.icon('turn') + key('Turn', 'R'), () => item.turnGhost()], [key('Cancel', 'Esc'), () => item.cancelPlacing()]] };
  if (r) return { name: r.def.name, buttons: [[key('Move', 'G'), () => { const q = item.selected; item.startPlacing(q.def, q); }], [key('Turn', 'R'), () => item.turnSelected()], ...(r.pet ? [[r.pet.follow ? 'Stay here' : 'Follow me', () => item.toggleFollow()]] : []), [key('Delete', 'X'), dropSelected], ['Done', () => item.deselect(), 'main']] };
  if (st.brush && !st.brush.tray) { const f = FINISH[st.brush.id], wall = st.brush.side === 'wall'; return { pic: f, name: f.material || f.name, note: `${isTablet ? 'Tap' : 'Click'} ${wall ? 'a wall' : 'a floor'} to change it`, buttons: [...(wall ? [['Whole room', wholeRoom]] : []), ['Other textures', () => ui.sheet('bag', st.brush.side)], ['Done', () => setBrush(null), 'main']] }; }
  if (state.mode === 'orbit') return { name: 'The whole house', note: 'Drag to look round it', buttons: [['Back to walking', () => setMode('walk'), 'main']] }; return null;
}
function dropSelected() { const r = item.selected; if (!r) return; item.deselect(); item.remove(r); changed(); ui.toast(`${r.def.name} deleted.`); }
function changed() { clearTimeout(saveT); saveT = setTimeout(() => item.save(), 400); wake(); }

/* ---------- walls and floors ---------- */
let frame = null, framed = null;
function mark(p) {
  if (p === framed) return; framed = p; if (frame) { scene.remove(frame); frame.geometry.dispose(); frame = null; } if (!p) return;
  const g = grp(), T = 0.07, box = (a, b, c, d) => { const lo = [0, 0, 0], hi = [0, 0, 0]; for (let i = 0; i < 3; i++) { const q = p.at[i] + p.u[i] * a + p.v[i] * b, r = p.at[i] + p.u[i] * c + p.v[i] * d + p.n[i] * 0.035; lo[i] = Math.min(q, r); hi[i] = Math.max(q, r); } bx(g, hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2], 0xffffff, (lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2, { round: false }); };
  box(0, 0, p.w, T); box(0, p.h - T, p.w, p.h); box(0, 0, T, p.h); box(p.w - T, 0, p.w, p.h); frame = movingMesh(meltTree(g, [g]).moving, [new THREE.Matrix4()], [1, 0, 0]); frame.tint = [0.08, 0.78, 0.92, 1]; frame.renderOrder = 8; scene.add(frame);
}
function aimed() { const useMouse = !isTablet && pointer.used, [o, d] = useMouse ? rayAt(pointer.x, pointer.y) : rayAt(innerWidth / 2, innerHeight * (st.brush.side === 'floor' ? 0.72 : 0.45)), h = rayPanels(o, d, 40); return h && h.panel.side === st.brush.side ? h.panel : null; }
function setBrush(b) { item.deselect(); st.brush = b; mark(b ? aimed() : null); redraw(); }
function wholeRoom() { const id = st.here; if (!id) { ui.toast('Go into a room first.'); return; } let r = null; panelKeys(id, 'wall').forEach(k => { paint(k, st.brush.id); if (!r || r.kind !== 'right') r = answer(st.brush.id, panels[k], false) || r; }); changed(); ui.chime(r ? 'right' : 'put'); }
function undoTrial() { if (trial) { paint(trial.key, trial.was); trial = null; } }
// Somebody tapped the screen while holding a texture
function useBrush(x, y) {
  const h = rayPanels(...rayAt(x, y), 60), b = st.brush; if (!h) return; const p = h.panel;
  if (!b.tray) { if (p.side !== b.side) { ui.toast(b.side === 'wall' ? 'That is a floor. Choose a wall.' : 'That is a wall. Choose a floor.'); return; } paint(p.key, b.id); if (!answer(b.id, p, false)) ui.chime('put'); changed(); return; }
  const was = p.finish, r = answer(b.id, p, true); if (!r || r.kind === 'room' || r.kind === 'side') return; if (trial && trial.key !== p.key) undoTrial(); paint(p.key, b.id); trial = r.kind === 'wrong' ? { key: p.key, was: trial ? trial.was : was } : null; changed();
}

/* ---------- tasks ---------- */
function answer(id, panel, tray) { const r = st.run && !st.result && st.run.decorate(id, panel, tray); if (r) tell(r, id); return r || null; }
function tell(r, id) {
  if (r.kind === 'right') { st.brush = null; mark(null); st.tried.clear(); st.msg = r.over ? null : { kind: 'ok', text: r.say }; if (r.over) st.result = r; ui.chime(r.over ? 'stars' : 'right'); }
  else { st.msg = { kind: 'bad', text: r.say, next: r.next }; if (r.kind === 'wrong') { st.tried.add(id); st.brush = null; mark(null); ui.chime('wrong'); } }
  redraw();
}
Object.assign(act, {
  state: () => ({ ...st, evening, quality: screen.mode, orbit: state.mode === 'orbit', count: item.placed.size }),
  start(t) { undoTrial(); if (item.placing) item.cancelPlacing(); item.deselect(); Object.assign(st, { run: new Run(t), result: null, msg: null, brush: null }); st.tried.clear(); mark(null); if (state.mode !== 'walk') setMode('walk'); redraw(); },
  next() { act.start(TASKS.find(t => t.id === progress.at) || TASKS[0]); }, stop() { undoTrial(); Object.assign(st, { run: null, result: null, msg: null, brush: null }); mark(null); redraw(); ui.toast('Build freely. Press Tasks to come back.'); },
  take() { teleport(spotFor(st.run.goal.room)); }, hint() { st.msg = { kind: 'info', text: st.run.hint() }; redraw(); },
  choose(id) { undoTrial(); setBrush(st.brush && st.brush.id === id ? null : { id, side: st.run.goal.side, tray: true }); },
  brush(id, side) { if (item.placing) item.cancelPlacing(); if (state.mode !== 'walk') setMode('walk'); undoTrial(); setBrush({ id, side }); }, place(id) { st.brush = null; mark(null); item.startPlacing(DEF[id]); },
  go(s) { teleport(s); }, view() { setBrush(null); setMode(state.mode === 'orbit' ? 'walk' : 'orbit'); },
  set(k, v) { if (k === 'time') { evening = v === 'true'; setTime(evening); store.set(TIME, evening ? 'evening' : 'day'); } else if (k === 'quality') { screen.set(v); store.set(PICTURE, v); } else { ui.sound.on = v === 'true'; store.set(SOUND, v); } force = true; wake(); },
  code: () => JSON.stringify(item.layout()), load(text) { let d; try { d = JSON.parse(text); } catch (e) { return false; } if (!item.load(d)) return false; trial = null; changed(); return true; },
  reset(what) { if (what === 'stars') { resetProgress(); if (st.run) act.start(TASKS[0]); ui.toast('Your stars are back to zero.'); return; } trial = null; item.clearAll(); for (const p of Object.values(panels)) paint(p.key, p.first); item.starter(); changed(); ui.toast('The house is new again.'); },
  opened() { document.body.classList.add('busy'); }, closed() { document.body.classList.remove('busy'); last = 0; wake(); },
});
Object.assign(item.on, { change: changed, toast: ui.toast, bars: redraw, outdoors() { shadowDue = true; }, placed(r) { ui.chime('put'); const q = roomAt(r.x, r.y + 0.1, r.z), a = st.run && !st.result && q && st.run.place(r.def.id, q.id); if (a) tell(a); } });

/* ---------- touching the picture ---------- */
hooks.tap = (x, y, type) => {
  if (item.placing) { if (type === 'mouse') { item.placing.pin = null; item.commitPlacing(); } else item.pinGhost(x, y); return; } if (st.brush) { useBrush(x, y); return; }
  const [o, d] = rayAt(x, y), hit = item.pick(o, d), wall = rayBoxes(o, d, 40, c => !!c.item || c.poolBlock || c.ground); if (hit && (!wall || hit.t < wall.t + 0.05)) { if (item.selected === hit.r) item.deselect(); else item.select(hit.r); return; }
  if (item.selected) { item.deselect(); return; } if (st.run && !st.result && st.run.goal.want && st.here === st.run.goal.room) ui.toast('Choose a picture first.');
};
hooks.mode = () => { frameHouse(); if (state.mode !== 'intro') redraw(); };
canvas.addEventListener('wheel', e => { if (item.placing) { e.preventDefault(); item.turnGhost(Math.sign(e.deltaY)); } }, { passive: false });
addEventListener('keydown', e => {
  if (ui.open() || state.mode === 'intro' || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return; const n = +e.key, r = item.selected;
  if (n >= 1 && n <= 6 && !$('tray').hidden && st.offer && st.run.goal.want) { act.choose(st.offer[n - 1]); return; }
  const go = { KeyI: () => ui.sheet('bag'), KeyB: () => ui.sheet('book'), KeyH: () => ui.sheet('help'), KeyT: () => act.set('time', String(!evening)), KeyV: act.view, KeyR: () => item.placing ? item.turnGhost() : item.turnSelected(), KeyG: () => { if (r) item.startPlacing(r.def, r); }, KeyX: dropSelected, Delete: dropSelected, KeyF: () => item.toggleFollow(), Enter: () => { if (item.placing && e.target.tagName !== 'BUTTON') item.commitPlacing(); }, Escape: () => { if (item.placing) item.cancelPlacing(); else if (st.brush) { undoTrial(); setBrush(null); } else item.deselect(); } }[e.code]; if (go) go();
});

/* ---------- the loop ---------- */
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: false, powerPreference: 'high-performance' }); renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
export const screen = new Screen(renderer, camera); let last = 0, time = 0, force = true, wasBusy = false, live = true, doors = false; export const stats = { frames: 0 };
function loop(now) {
  requestAnimationFrame(loop); if ((ui.open() && !force) || document.hidden) return; const gap = last ? now - last : 16, busy = now - state.busy < 500 || P.moving || doors || state.mode === 'intro';
  // never more than about 60 pictures a second; half that when only pets and water move; almost none when nothing does
  if (!force && (gap < 10.5 || (!busy && gap < (live ? 30 : 95)))) return; last = now; force = false; const dt = Math.min(0.05, gap / 1000); time += dt; U.uTime.value = time;
  if (busy && wasBusy) screen.measure(gap); else screen.rest(); wasBusy = busy;
  updatePlayer(dt); const cam = camera.position; doors = updateDoors(dt, state.mode === 'walk' ? P.pos : null); const view = cull(cam), a = updateLife(time, cam, !evening); live = item.updateItems(dt, time, view) || a || !view.room;
  if (state.mode === 'walk') { const r = roomAt(P.pos.x, P.pos.y + 0.1, P.pos.z), id = r ? r.id : null; ui.room(r ? r.name : P.pos.y > 2 ? 'Balcony' : P.pos.z < -10 && P.pos.x < 17 ? 'Front garden' : P.pos.x < 17 ? 'Pool' : 'Garden'); if (id !== st.here) { st.here = id; if (st.run && !st.result) { if (st.msg && st.msg.kind === 'bad') st.msg = null; redraw(); } } } else ui.room(''); if (st.brush && busy) mark(aimed());
  if (shadowDue) { shadowDue = false; shadowPicture(renderer); } renderer.render(scene, camera); stats.frames++;
}
let sizeT = 0; const frameHouse = () => { if (state.mode === 'intro' && innerWidth > 820) camera.setViewOffset(innerWidth, innerHeight, -innerWidth * 0.2, 0, innerWidth, innerHeight); else camera.clearViewOffset(); }, resize = () => { screen.fit(); frameHouse(); force = true; clearTimeout(sizeT); sizeT = setTimeout(() => { screen.fit(); force = true; }, 300); }; addEventListener('resize', resize);
canvas.addEventListener('webglcontextlost', e => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => location.reload());   // everything is saved, so a fresh start is safe
addEventListener('pagehide', () => { if (window.gameReady) { undoTrial(); item.save(); } }); document.addEventListener('visibilitychange', () => { last = 0; if (document.hidden && window.gameReady) item.save(); });

/* ---------- start ---------- */
ui.intro(); ui.sound.on = store.get(SOUND) !== 'false'; screen.set({ sharp: 'sharp', fast: 'fast' }[store.get(PICTURE)] || 'auto'); ui.loading(0.1);
await Promise.all([loadTiles('assets/textures.webp', renderer).then(() => ui.loading(0.6)), document.fonts.load('800 34px Manrope').catch(() => {})]);
setTime(evening); await buildWorld(renderer); ui.loading(0.85); initPlayer(canvas); frameHouse(); await new Promise(r => setTimeout(r));
const kept = item.stored(); if (!kept || !item.load(kept)) { item.starter(); item.bringOld(); item.save(); } shadowPicture(renderer);
if (renderer.compileAsync) await renderer.compileAsync(scene, camera).catch(() => {}); shadowDue = false; ui.loading(1); window.gameReady = true; ui.ready(); requestAnimationFrame(loop);
const begin = tasks => { document.body.classList.remove('intro'); teleport(SPOTS[0]); if (tasks) act.next(); else redraw(); }; $('start').addEventListener('click', () => begin(true)); $('free').addEventListener('click', () => begin(false));
export { st, item, renderer, plain };
