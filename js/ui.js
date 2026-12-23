// Everything on the page round the 3D view: the task card, the pictures, the bars and the big windows.
// It draws what it is told to and calls `act` when something is pressed; the game itself is in main.js.
import { WORDS, PLAIN, FINISH, thumbStyle } from './surfaces.js';
import { DEFS, CATS } from './items.js';
import { LEVELS, TASKS, progress, totalStars, choices, where } from './tasks.js';
import { SPOTS } from './player.js';
import { ROOMS } from './plan.js';
import { QUALITY, isTablet } from './render.js';

export const act = {}, $ = id => document.getElementById(id);
const P = {
  tasks: 'M9 6h11M9 12h11M9 18h11M3.5 6l1 1 2-2M3.5 12l1 1 2-2M3.5 18l1 1 2-2', bag: 'M4 11V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4M4 11a2 2 0 0 0-2 2v5h20v-5a2 2 0 0 0-4 0v1H6v-1a2 2 0 0 0-2-2zM5 18v2M19 18v2', book: 'M12 6c-2-1.6-5-2-9-2v14c4 0 7 .5 9 2 2-1.5 5-2 9-2V4c-4 0-7 .4-9 2zM12 6v14',
  door: 'M5 21V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17M3 21h18M15 12v1', menu: 'M4 7h16M4 12h16M4 17h16', say: 'M4 10v4h4l5 4V6L8 10zM16.5 9a4.5 4.5 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11', hint: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2.2h5.2c0-1 .4-1.7 1-2.2A6 6 0 0 0 12 3z', go: 'M5 12h14M13 6l6 6-6 6', x: 'M6 6l12 12M18 6L6 18', tick: 'M5 12.500l4.500 4.500L19 7', turn: 'M20 12a8 8 0 1 1-2.500-5.800M20 3v5h-5',
};
export const icon = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[k]}"/></svg>`;
const STAR = 'M12 2.500l2.900 6.200 6.800.8-5 4.600 1.300 6.700-6-3.300-6 3.300 1.300-6.700-5-4.600 6.800-.8z', stars = n => `<span class="stars" role="img" aria-label="${n} of 3 stars">${[1, 2, 3].map(i => `<svg viewBox="0 0 24 24" class="${i <= n ? 'on' : ''}"><path d="${STAR}"/></svg>`).join('')}</span>`;
const cap = s => s[0].toUpperCase() + s.slice(1), bold = s => s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'), title = s => s.word ? s.word : s.name;
const label = t => cap(t.title || t.short || t.text.match(/\*\*(.+?)\*\*/)[1]);
const itemStyle = d => { const i = DEFS.indexOf(d), rows = Math.ceil(DEFS.length / 13); return `background-image:url(assets/items.webp);background-size:1300% ${rows * 100}%;background-position:${i % 13 / 12 * 100}% ${Math.floor(i / 13) / (rows - 1) * 100}%`; };

/* ---------- voice and small sounds ---------- */
const canSay = 'speechSynthesis' in window; let voice = null, ac = null; export const sound = { on: true };
const pickVoice = () => { const v = speechSynthesis.getVoices().filter(q => /^en/i.test(q.lang)); voice = v.find(q => /en.GB/i.test(q.lang)) || v[0] || null; }; if (canSay) { pickVoice(); speechSynthesis.addEventListener?.('voiceschanged', pickVoice); }
export function say(text) { if (!canSay) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text.replace(/\*\*/g, '').replace(/[“”]/g, '')); u.lang = 'en-GB'; if (voice) u.voice = voice; u.rate = 0.88; speechSynthesis.speak(u); }
export function chime(kind) {
  if (!sound.on) return; try { ac = ac || new AudioContext(); if (ac.state === 'suspended') ac.resume(); const t = ac.currentTime; ({ right: [[659, 0], [880, 0.1]], stars: [[523, 0], [659, 0.12], [784, 0.24], [1047, 0.36]], wrong: [[233, 0], [196, 0.13]], put: [[392, 0]] })[kind].forEach(([f, d]) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = kind === 'wrong' ? 'triangle' : 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(0.16, t + d + 0.015); g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.32); o.connect(g).connect(ac.destination); o.start(t + d); o.stop(t + d + 0.35); }); } catch (e) { /* no sound */ }
}
const sayBtn = (text, label = 'Listen') => canSay ? `<button data-say="${text.replace(/"/g, '&quot;')}">${icon('say')}${label}</button>` : '';
document.addEventListener('click', e => { const b = e.target.closest('[data-say]'); if (b) say(b.dataset.say); });

let toastT = 0; export function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }
const on = (el, sel, fn) => el.querySelectorAll(sel).forEach(b => b.addEventListener('click', () => fn(b.dataset, b)));

/* ---------- start screen ---------- */
export function intro() {
  $('strip').innerHTML = ['fluffy', 'jagged', 'scaly', 'woven', 'cracked', 'padded'].map(w => `<i style="${thumbStyle(FINISH[w])}"></i>`).join('');
  $('how').innerHTML = isTablet ? '<b>Walk</b> with your left thumb. <b>Look</b> with your right thumb. <b>Tap</b> to choose.' : '<b>Walk</b> with W A S D or the arrow keys. <b>Look</b> by dragging the mouse. <b>Click</b> to choose.';
}
export const loading = k => { $('bar').style.transform = `scaleX(${k})`; };
export function ready() { const n = Object.keys(progress.stars).length; $('startText').textContent = n === TASKS.length ? 'Play the tasks again' : n ? `Continue the tasks (${n} of ${TASKS.length} done)` : 'Start the tasks'; $('start').disabled = $('free').disabled = false; }

/* ---------- top right ---------- */
export function tools(st) {
  $('tools').innerHTML = [['tasks', 'tasks', `Tasks`], ['bag', 'bag', 'Inventory'], ['book', 'book', 'Words'], ['door', 'places', 'Go to'], ['menu', 'menu', 'Menu']].map(([i, k, n]) => `<button data-k="${k}"${k === 'tasks' && st.run ? ' aria-pressed="true"' : ''}>${icon(i)}${n}</button>`).join('');
  on($('tools'), 'button', d => sheet(d.k));
}
export const room = name => { if ($('room').textContent !== name) $('room').textContent = name; };

/* ---------- the task card ---------- */
export function task(st) {
  const el = $('task'), { run, msg, result } = st; el.hidden = !run || st.quiet; if (el.hidden) return;
  const t = run.task, L = run.level, i = TASKS.indexOf(t);
  const head = `<div class="top"><span>Level ${t.level + 1}, task ${t.n + 1} of ${L.tasks.length}</span><button data-a="stop" aria-label="Stop the tasks and build freely">${icon('x')}</button></div>`;
  if (result) {
    const w = result.word, levelDone = t.n === L.tasks.length - 1, all = TASKS.every(q => progress.stars[q.id]);
    el.innerHTML = head + `${stars(result.stars)}<p class="big">${t.title ? t.title + ' is ready!' : `It is <span class="word">${w.word}</span>!`}</p>` + (t.title ? '<p class="eg">Great work, designer. Look at your room, then choose the next job.</p>' : `<p>${cap(w.word)} means ${w.means}.</p><p class="eg">${w.example}</p>`)
      + (all && i === TASKS.length - 1 ? `<div class="msg ok">You finished every task! You have ${totalStars()} of ${TASKS.length * 3} stars.</div>` : levelDone ? `<div class="msg ok">Level ${t.level + 1} is finished!</div>` : '') + `<div class="row"><button class="main" data-a="next">Next task ${icon('go')}</button>${w && !t.title ? sayBtn(`${w.word}. ${w.example}`) : ''}</div>`;
  } else {
    const g = run.goal, here = st.here === g.room; el.innerHTML = head + `${t.title ? `<p class="say">${bold(t.text)}</p>` : `<p class="say">${bold(t.text)}</p>`}`
      + (t.goals.length > 1 ? `<ul class="goals">${t.goals.map((q, k) => `<li class="${run.done[k] ? 'done' : k === run.goalIndex ? '' : 'later'}"><span class="dot">${run.done[k] ? icon('tick') : ''}</span>${q.text}</li>`).join('')}</ul>` : '')
      + (msg ? `<div class="msg ${msg.kind}">${msg.text}${msg.next ? `<br><b>${msg.next}</b>` : ''}</div>` : '')
      + `<div class="row">${here ? '' : `<button class="main" data-a="take">${icon('go')}Go to ${where(g.room)}</button>`}${sayBtn(t.text + (t.goals.length > 1 ? ' ' + g.text : ''))}<button data-a="hint">${icon('hint')}Hint</button></div>`;
  }
  on(el, '[data-a]', d => act[d.a]());
}
/* ---------- the six pictures ---------- */
export function tray(st) {
  const el = $('tray'), run = st.run, g = run && !st.result && run.goal; el.hidden = !g || st.quiet || st.bar || st.here !== g.room; if (el.hidden) return;
  if (g.item) { el.innerHTML = `<button class="main" data-bag>${icon('bag')}Open the inventory</button>`; on(el, '[data-bag]', () => sheet('bag')); return; }
  const list = choices(run.task, g), chosen = st.brush && st.brush.tray ? st.brush.id : null, thing = g.side === 'wall' ? 'a wall' : 'the floor';
  el.innerHTML = `<p>${chosen ? `<span>2</span>Now ${isTablet ? 'tap' : 'click'} ${thing}` : `<span>1</span>Choose a picture for ${thing}`}</p><div class="set">${list.map((id, i) => `<button class="sw${st.tried.has(id) ? ' tried' : ''}" data-id="${id}" aria-pressed="${id === chosen}" aria-label="${run.level.labels ? FINISH[id].word : 'Picture ' + (i + 1)}"><i style="${thumbStyle(FINISH[id])}"></i>${run.level.labels ? `<span>${FINISH[id].word}</span>` : ''}</button>`).join('')}</div>`;
  on(el, '.sw', d => act.choose(d.id)); st.offer = list;
}
/* ---------- the bar at the bottom ---------- */
export function bar(b) {
  const el = $('bar2'); el.hidden = !b; if (!b) return; el.innerHTML = (b.pic ? `<i style="${thumbStyle(b.pic)}"></i>` : '') + `<div><b>${b.name}</b>${b.note ? `<small>${b.note}</small>` : ''}</div>` + b.buttons.map(([n, , c], i) => `<button data-i="${i}" class="${c || ''}">${n}</button>`).join(''); on(el, 'button', d => b.buttons[d.i][1]());
}

/* ---------- big windows ---------- */
const dlg = $('sheet'); let onClose = null; export const open = () => dlg.open; 
// Tidied up at once, not in the browser's later 'close' event, so a window opened straight afterwards is not emptied
export function close() { if (dlg.open) dlg.close(); if (!dlg.innerHTML) return; if (canSay) speechSynthesis.cancel(); const f = onClose; onClose = null; dlg.innerHTML = ''; act.closed(); if (f) f(); }
dlg.addEventListener('close', () => { if (!dlg.open) close(); });
dlg.addEventListener('click', e => { if (e.target === dlg) { const r = dlg.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close(); } });
function show(name, html, small, extra = '') { dlg.className = small ? 'small' : ''; dlg.setAttribute('aria-label', name); dlg.innerHTML = `<div class="head"><h2>${name}</h2>${extra}<button data-x aria-label="Close">${icon('x')}</button></div>${html}`; on(dlg, '[data-x]', close); if (!dlg.open) dlg.showModal(); act.opened(); }
let tab = 'wall';
const SHEETS = {
  bag(want) {
    if (want) tab = want; const tabs = [['wall', 'Walls'], ['floor', 'Floors'], ...CATS], st = act.state();
    show('Inventory', `<div class="split"><div class="side" role="tablist">${tabs.map(([k, n], i) => `<button role="tab" data-t="${k}" aria-selected="${k === tab}">${n}</button>${i === 1 ? '<hr>' : ''}`).join('')}</div><div class="scroll body" id="things"></div></div>`, false, `<span class="soft">${st.count} things in your house</span>`);
    const fill = () => { const box = $('things'), paint = tab === 'wall' || tab === 'floor', sw = s => `<button class="sw" data-id="${s.id}"><i style="${thumbStyle(s)}"></i><span>${s.word ? s.word : s.name}</span>${s.word ? `<small>${s.name.replace(cap(s.word) + ' ', '')}</small>` : ''}</button>`;
      box.innerHTML = paint ? `<h3>Textures: choose how your ${tab} feels</h3><div class="grid">${WORDS.map(sw).join('')}</div><h3>Paint, wood and tiles</h3><div class="grid">${PLAIN.map(sw).join('')}</div>` : `<div class="grid">${DEFS.filter(d => d.cat === tab).map(d => `<button class="sw thing" data-id="${d.id}"><i style="${itemStyle(d)}"></i><span>${d.name}</span></button>`).join('')}</div>`; box.scrollTop = 0; on(box, '.sw', d => { onClose = () => paint ? act.brush(d.id, tab) : act.place(d.id); close(); }); };
    fill(); on(dlg, '[data-t]', (d, b) => { tab = d.t; dlg.querySelectorAll('[data-t]').forEach(q => q.setAttribute('aria-selected', q === b)); fill(); });
  },
  book(id = 'smooth') {
    const learned = WORDS.filter(w => progress.words[w.id]).length; show('Word book', `<div class="split"><div class="scroll body"><div class="words">${WORDS.map(w => `<button class="sw${progress.words[w.id] ? ' done' : ''}" data-id="${w.id}"><i style="${thumbStyle(w)}"></i><span>${w.word}</span></button>`).join('')}</div></div><div class="detail scroll" id="detail"></div></div>`, false, `<span class="soft">${learned} of ${WORDS.length} words used in tasks</span>`);
    const pick = k => { const w = FINISH[k]; dlg.querySelectorAll('.words .sw').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === k)); $('detail').innerHTML = `<i style="${thumbStyle(w)};aspect-ratio:1"></i><div class="big">${w.word}</div><p>${cap(w.means)}.</p><p class="eg">${w.example}</p><div class="row">${sayBtn(`${w.word}. ${w.means}. ${w.example}`)}<button data-try>Try it on a wall</button></div>`; on($('detail'), '[data-try]', () => { onClose = () => act.brush(k, 'wall'); close(); }); }; pick(id); on(dlg, '.words .sw', d => pick(d.id));
  },
  tasks() {
    const now = act.state().run; show('Tasks', `<div class="scroll body">${LEVELS.map((l, i) => `<h3>Level ${i + 1}: ${l.name}<small>${l.note}</small></h3><div class="lv">${l.tasks.map((t, k) => `<button data-id="${t.id}" class="${now && now.task === t ? 'now' : ''}"><span class="no">${k + 1}</span><span><b>${label(t)}</b><small>${ROOMS[t.goals[0].room].name}</small></span>${stars(progress.stars[t.id] || 0)}</button>`).join('')}</div>`).join('')}</div>`, false, `<span class="soft">${totalStars()} of ${TASKS.length * 3} stars</span>${now ? '<button data-free>Build freely</button>' : ''}`);
    on(dlg, '.lv button', d => { onClose = () => act.start(TASKS.find(t => t.id === d.id)); close(); }); on(dlg, '[data-free]', () => { onClose = act.stop; close(); }); const cur = dlg.querySelector('.now'); if (cur) cur.scrollIntoView({ block: 'center' });
  },
  places() {
    const st = act.state(), need = st.run && st.run.goal && st.run.goal.room; show('Go to', `<div class="scroll body">${['Downstairs', 'Upstairs', 'Outside'].map(g => `<h3>${g}</h3><div class="places">${SPOTS.map((s, i) => s[4] === g ? `<button data-i="${i}" class="${need && s[5] === need ? 'now' : ''}">${s[0]}</button>` : '').join('')}</div>`).join('')}</div>`, true); on(dlg, '.places button', d => { onClose = () => act.go(SPOTS[d.i]); close(); });
  },
  menu() {
    const st = act.state(), seg = (k, v, list) => `<div class="seg">${list.map(([id, n]) => `<button data-set="${k}" data-v="${id}" aria-pressed="${String(v) === id}">${n}</button>`).join('')}</div>`, opt = (n, s, c) => `<div class="opt"><div><b>${n}</b><small>${s}</small></div>${c}</div>`;
    show('Menu', `<div class="scroll body">${opt('Time of day', 'Evening turns on the lamps.', seg('time', st.evening, [['false', 'Day'], ['true', 'Evening']]))}${opt('Picture', QUALITY[st.quality][1] + '.', seg('quality', st.quality, Object.entries(QUALITY).map(([k, v]) => [k, v[0]])))}${opt('Sounds', 'Small sounds for right and wrong answers.', seg('sound', sound.on, [['true', 'On'], ['false', 'Off']]))}<div class="opt" style="gap:8px"><button data-do="view">${st.orbit ? 'Back to walking' : 'See the whole house'}</button>${document.fullscreenEnabled ? '<button data-do="full">Full screen</button>' : ''}<button data-do="help">How to play</button><button data-do="code">Save code</button><button data-do="reset">Start again</button></div></div>`, true);
    on(dlg, '[data-set]', d => { act.set(d.set, d.v); SHEETS.menu(); }); on(dlg, '[data-do]', d => { if (d.do === 'view') { onClose = act.view; close(); } else if (d.do === 'full') { close(); if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); } else SHEETS[d.do](); });
  },
  help() {
    const rows = isTablet ? [['Walk', 'Put your left thumb on the screen and push.'], ['Look', 'Move your right thumb.'], ['Choose', 'Tap a thing to move, turn or delete it.'], ['Doors', 'Red and blue-green doors open when you walk up to them.'], ['Walls and floors', 'Open the inventory, choose a texture, then tap a wall or the floor.'], ['Pet homes', 'Put a pet inside its home and it stays there.']]
      : [['Walk', 'W A S D or the arrow keys. Hold Shift to run, press Space to jump.'], ['Look', 'Drag with the mouse, or press Q and E.'], ['Choose', 'Click a thing to move, turn or delete it.'], ['Doors', 'Red and blue-green doors open when you walk up to them.'], ['Walls and floors', 'Open the inventory, choose a texture, then click a wall or the floor.'], ['Pet homes', 'Put a pet inside its home and it stays there.'], ['Keys', '1 to 6 choose a picture, I inventory, B word book, T day or evening, V whole house, R turn, X delete.']];
    show('How to play', `<div class="scroll body"><dl>${rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl></div>`, true);
  },
  code() {
    show('Save code', `<div class="scroll body"><p>This code holds your whole house. Copy it to keep it, or paste one here and press Load.</p><textarea id="codeText" spellcheck="false" aria-label="Save code"></textarea><div class="row"><button class="main" data-c="copy">Copy</button><button data-c="load">Load</button><span id="codeNote" class="soft"></span></div></div>`, true); $('codeText').value = act.code();
    on(dlg, '[data-c]', async d => { const t = $('codeText'), note = m => { $('codeNote').textContent = m; }; if (d.c === 'copy') { try { await navigator.clipboard.writeText(t.value); note('Copied.'); } catch (e) { t.focus(); t.select(); note(document.execCommand('copy') ? 'Copied.' : 'Press and hold the code to copy it.'); } } else if (act.load(t.value)) { close(); toast('Your house is loaded.'); } else note('That code does not work. Copy all of it and try again.'); });
  },
  reset() {
    show('Start again', `<div class="scroll body"><p>What do you want to start again? You cannot undo this.</p><div class="opt"><div><b>The house</b><small>Your furniture, pets, walls and floors go back to the start.</small></div><button class="danger" data-r="house">Reset the house</button></div><div class="opt"><div><b>The tasks</b><small>Your stars and word book go back to zero.</small></div><button class="danger" data-r="stars">Reset the stars</button></div></div>`, true); on(dlg, '[data-r]', d => { onClose = () => act.reset(d.r); close(); });
  },
};
export const sheet = (name, arg) => SHEETS[name](arg);
