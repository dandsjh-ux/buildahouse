// The tasks: what they say, which textures count as right, and how they are marked.  No drawing or page code here.
import { WORDS, FINISH } from './surfaces.js';
import { ROOMS } from './plan.js';

const SOFT_TOYS = ['teddy', 'bigteddy', 'plushbunny', 'penguin', 'elephant', 'dino', 'octopus', 'whale', 'unicorn'];
// A goal is either a surface to decorate (side + want) or a thing to place (item).  `wrong` lists the other pictures on
// offer; without it, five are picked that are clearly different from the right answer.
const wall = (room, want, o = {}) => ({ room, side: 'wall', want: [].concat(want), ...o }), floor = (room, want, o = {}) => ({ room, side: 'floor', want: [].concat(want), ...o });
const T = (id, text, goals, o = {}) => ({ id, text, goals: [].concat(goals), ...o });

export const LEVELS = [
  { name: 'Learn the words', note: 'The word is under every picture.', labels: true, tasks: [
    T('grainy', 'Make a wall in the living room **grainy**.', wall('living', 'grainy')),
    T('smooth', 'Make a wall in the hall **smooth**.', wall('hall', 'smooth')),
    T('bumpy', 'Make the kitchen floor **bumpy**.', floor('kitchen', 'bumpy')),
    T('fluffy', 'Make a wall in the guest bedroom **fluffy**.', wall('guest', 'fluffy')),
    T('glossy', 'Make a wall in the downstairs bathroom **glossy**.', wall('bath1', 'glossy')),
    T('rough', 'Make a wall in the study **rough**.', wall('study', 'rough')),
    T('woolly', "Make the floor in the children's bedroom **woolly**.", floor('kids', 'woolly')),
    T('furry', 'Make a wall in the playroom **furry**.', wall('playroom', 'furry')),
  ] },
  { name: 'Look and choose', note: 'Now there are only pictures.', tasks: [
    T('sticky', 'Oh no! Someone put honey in the kitchen. Make a wall **sticky**.', wall('kitchen', 'sticky')),
    T('prickly', 'Make a wall in the study **prickly**, like a cactus.', wall('study', 'prickly')),
    T('scaly', 'Make a wall in the master bathroom **scaly**, like a fish.', wall('bath3', 'scaly')),
    T('woven', 'Make the living room floor **woven**, like a basket.', floor('living', 'woven')),
    T('cracked', 'Make the laundry room floor **cracked**, like dry ground.', floor('laundry', 'cracked')),
    T('slimy', 'A giant snail came to visit! Make a wall in the upstairs bathroom **slimy**.', wall('bath2', 'slimy')),
    T('ridged', 'Make the landing floor **ridged**, so that nobody slips.', floor('landing', 'ridged')),
  ] },
  { name: 'It feels like…', note: 'The word is a secret. Think about how things feel.', secret: true, tasks: [
    T('like-sponge', 'Make a wall in the playroom that feels like **a sponge**.', wall('playroom', 'spongy')),
    T('like-lake', 'Make the hall floor feel like **a frozen lake**.', floor('hall', 'slippery')),
    T('like-peach', 'Make a wall in the master bedroom that feels like **the skin of a peach**.', wall('master', 'velvety')),
    T('like-elephant', 'Make a wall in the study that feels like **an elephant’s skin**.', wall('study', 'leathery')),
    T('like-paper', 'Tom made a paper ball. Then he opened it again. Make a wall in the guest bedroom look like **that paper**.', wall('guest', 'wrinkled'), { short: 'A paper ball' }),
    T('like-sack', 'Make the kitchen floor feel like **an old potato sack**.', floor('kitchen', 'coarse')),
    T('like-scarf', "Make a wall in the children's bedroom that feels like **a princess's best scarf**.", wall('kids', 'silky')),
  ] },
  { name: 'Clues and opposites', note: 'Read carefully and solve the problem.', secret: true, tasks: [
    T('opp-smooth', 'The wall in the hall is too smooth. Mr Stone wants **the opposite**.', wall('hall', 'rough', { wrong: ['smooth', 'glossy', 'polished', 'silky', 'velvety'] }), { short: 'Too smooth' }),
    T('safe-bath', 'Grandpa slipped in the downstairs bathroom! Choose a floor that **bends a little and is not slippery**.', floor('bath1', 'rubbery', { wrong: ['slippery', 'glossy', 'polished', 'slimy', 'smooth'] }), { short: 'Grandpa slipped' }),
    T('baby-wall', 'The baby always hits her head in the playroom. Choose a wall that is **soft and thick**.', wall('playroom', 'padded', { wrong: ['jagged', 'splintery', 'prickly', 'cracked', 'rough'] }), { short: 'Safe for the baby' }),
    T('old-paint', 'Mrs Gray loves very old houses. Give her a study wall where **small pieces of paint are coming off**.', wall('study', 'flaky', { wrong: ['glossy', 'velvety', 'woolly', 'scaly', 'padded'] }), { short: 'A very old house' }),
    T('dance-floor', 'We are having a dance in the living room. The floor must be **wooden, smooth and shiny**.', floor('living', 'polished', { wrong: ['splintery', 'rough', 'woolly', 'bumpy', 'cracked'] }), { short: 'Time to dance' }),
    T('no-shoes', '“Ow! There is a tiny piece of wood in my foot!” Which floor in the laundry room **did this**?', floor('laundry', 'splintery', { wrong: ['polished', 'fluffy', 'velvety', 'rubbery', 'spongy'] }), { short: 'Ow, my foot!' }),
    T('mountain', 'Tom loves climbing mountains. Give him a bedroom wall with **sharp, uneven points**.', wall('kids', 'jagged', { wrong: ['smooth', 'silky', 'spongy', 'woven', 'ridged'] }), { short: 'Tom the climber' }),
  ] },
  { name: 'Designer jobs', note: 'Big jobs with more than one goal.', tasks: [
    T('winter', '“I am always cold. Please make me a warm winter bedroom!”', [wall('guest', 'woolly', { text: 'Make a wall woolly' }), floor('guest', 'fluffy', { text: 'Make the floor fluffy' }), { room: 'guest', item: SOFT_TOYS, text: 'Add something soft to hug', hint: 'Open the inventory and look in “Soft toys”.' }], { title: 'The winter bedroom' }),
    T('dragon', '“I am a small dragon. I want my study to look like a cave.”', [wall('study', 'scaly', { text: 'Make a wall scaly, like me' }), wall('study', 'jagged', { text: 'Make another wall jagged' }), floor('study', 'cracked', { text: 'Make the floor cracked' })], { title: 'The dragon’s cave' }),
    T('beach', '“I love the beach, but I live in the city. Can my bathroom feel like the beach?”', [floor('bath2', 'grainy', { text: 'Make the floor grainy, like sand' }), wall('bath2', 'smooth', { text: 'Make a wall smooth, like a shell' }), { room: 'bath2', item: ['laundry'], text: 'Add something woven', hint: 'Look in “Bathroom”. Which thing is a basket?' }], { title: 'The beach bathroom' }),
    T('monster', '“Welcome to Monster School! Our laundry room must feel terrible.”', [wall('laundry', 'slimy', { text: 'Make a wall slimy' }), wall('laundry', 'sticky', { text: 'Make another wall sticky' }), floor('laundry', 'bumpy', { text: 'Make the floor bumpy' })], { title: 'The monster laundry' }),
    T('jungle', '“Turn the playroom into a jungle, please. Real explorers only!”', [wall('playroom', 'furry', { text: 'Make a wall furry, like a tiger' }), wall('playroom', 'leathery', { text: 'Make another wall leathery' }), { room: 'playroom', item: ['cactus'], text: 'Add a prickly plant', hint: 'Look in “Garden”. Which plant can hurt your finger?' }], { title: 'The jungle playroom' }),
  ] },
];
export const TASKS = LEVELS.flatMap((l, i) => l.tasks.map((t, k) => Object.assign(t, { level: i, n: k })));

/* ---------- the pictures on offer ---------- */
function shuffle(list, seedText) { let h = 7; for (const c of seedText) h = (h * 31 + c.charCodeAt(0)) >>> 0; const r = () => (h = (h * 1664525 + 1013904223) >>> 0) / 4294967296, a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function choices(task, goal, n = 6) {
  const right = goal.want[0], w = FINISH[right], salt = task.id + goal.side + right; if (goal.wrong) return shuffle([right, ...goal.wrong], salt);
  const no = new Set([right, ...w.near, ...WORDS.filter(q => q.near.includes(right)).map(q => q.id)]); return shuffle([right, ...shuffle(WORDS.filter(q => !no.has(q.id)).map(q => q.id), salt).slice(0, n - 1)], salt + 'x');
}

/* ---------- progress ---------- */
const KEY = 'casaLumen.tasks.v1';
export const progress = (() => { try { const p = JSON.parse(localStorage.getItem(KEY)); if (p && p.stars && p.words) return p; } catch (e) { /* start fresh */ } return { stars: {}, words: {}, at: null }; })();
export const saveProgress = () => { try { localStorage.setItem(KEY, JSON.stringify(progress)); } catch (e) { /* not kept */ } };
export const resetProgress = () => { progress.stars = {}; progress.words = {}; progress.at = null; saveProgress(); };
export const totalStars = () => Object.values(progress.stars).reduce((a, b) => a + b, 0);

/* ---------- one task being done ---------- */
export class Run {
  constructor(task) { this.task = task; this.level = LEVELS[task.level]; this.done = task.goals.map(() => false); this.used = {}; this.slips = 0; this.hinted = false; progress.at = task.id; saveProgress(); }
  get goalIndex() { return this.done.indexOf(false); }
  get goal() { return this.task.goals[this.goalIndex] || null; }
  get over() { return this.goalIndex < 0; }
  // The learner put texture `id` on a surface.  Says what to tell them: right, wrong texture, wrong room, wrong surface...
  decorate(id, panel, fromTray = true) {
    const g = this.goal; if (!g || !g.want) return null; const w = FINISH[id], inRoom = panel.room === g.room, right = g.want.includes(id);
    if (panel.side !== g.side) return fromTray ? { kind: 'side', say: g.side === 'wall' ? 'That is the floor. We need a wall.' : 'That is a wall. We need the floor.' } : null;
    if (!inRoom) return fromTray ? { kind: 'room', say: `This is ${where(panel.room)}. Go to ${where(g.room)}.` } : null;
    if (this.used[panel.key] && right) return { kind: 'side', say: 'This wall is finished. Choose another wall.' };
    if (!right) { if (!fromTray) return null; this.slips++; const t = FINISH[g.want[0]]; return { kind: 'wrong', say: `Not quite. That one is ${w.word}: ${w.means}.`, next: this.level.secret ? 'Read the clue again and try another picture.' : `Look for ${t.word}: ${t.means}.` }; }
    return this.finish(panel.key, w);
  }
  place(defId, room) { const g = this.goal; if (!g || !g.item || !g.item.includes(defId) || room !== g.room) return null; return this.finish(null, null); }
  finish(key, w) {
    if (key) this.used[key] = true; this.done[this.goalIndex] = true; if (w && w.word) { progress.words[w.id] = (progress.words[w.id] || 0) + 1; } const out = { kind: 'right', word: w, over: this.over, say: w ? `Yes! It is ${w.word}: ${w.means}.` : 'Perfect!' };
    if (this.over) { const miss = this.slips + (this.hinted ? 1 : 0); out.stars = miss === 0 ? 3 : miss <= 2 ? 2 : 1; out.best = Math.max(out.stars, progress.stars[this.task.id] || 0); progress.stars[this.task.id] = out.best; const i = TASKS.indexOf(this.task); progress.at = (TASKS.slice(i + 1).find(t => !progress.stars[t.id]) || TASKS.find(t => !progress.stars[t.id]) || TASKS[(i + 1) % TASKS.length]).id; }
    saveProgress(); return out;
  }
  hint() { this.hinted = true; const g = this.goal; if (!g) return ''; if (g.item) return g.hint; const w = FINISH[g.want[0]]; return this.level.secret ? `The word begins with “${w.word[0]}”. It means: ${w.means}.` : `“${w.word[0].toUpperCase() + w.word.slice(1)}” means ${w.means}.`; }
}
export const where = room => room === 'outside' ? 'the outside of the house' : 'the ' + ROOMS[room].name[0].toLowerCase() + ROOMS[room].name.slice(1);
export const plain = s => s.replace(/\*\*/g, '');
