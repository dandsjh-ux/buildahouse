// The textures you can put on walls and floors, and the vocabulary they teach.
// `layer` is the picture's place in assets/textures.webp (the order of TILES in tools/make_textures.py).
// near: words that a learner could fairly mix up with this one, so they are never offered as wrong answers beside it.

const W = (id, word, name, size, means, example, near = []) => ({ id, word, name, size, means, example, near });

export const WORDS = [
  W('smooth', 'smooth', 'Smooth marble', 2.4, 'flat and even, with no bumps', 'The marble is smooth, so your hand slides over it.', ['glossy', 'silky', 'slippery', 'polished']),
  W('rough', 'rough', 'Rough stone', 1.6, 'uneven when you touch it; not smooth', 'The rough stone scratched my hand.', ['grainy', 'bumpy', 'jagged', 'coarse', 'cracked', 'splintery', 'flaky']),
  W('grainy', 'grainy', 'Grainy sandstone', 1.2, 'made of lots of tiny hard pieces, like sand', 'The wall feels grainy, like sand on a beach.', ['rough', 'coarse', 'bumpy']),
  W('bumpy', 'bumpy', 'Bumpy pebbles', 1.4, 'covered with lots of small raised parts', 'It is hard to ride a bike on a bumpy road.', ['rough', 'grainy', 'padded', 'rubbery', 'jagged']),
  W('glossy', 'glossy', 'Glossy tiles', 1.4, 'smooth and very shiny', 'I can see the light on the glossy tiles.', ['smooth', 'polished', 'slippery', 'silky']),
  W('fluffy', 'fluffy', 'Fluffy cotton', 1.8, 'very soft and light, like a cloud', 'The baby chick is small and fluffy.', ['furry', 'woolly', 'velvety', 'spongy']),
  W('furry', 'furry', 'Furry tiger skin', 1.6, 'covered with soft, thick animal hair', 'My cat is warm and furry.', ['fluffy', 'woolly', 'velvety']),
  W('silky', 'silky', 'Silky satin', 1.8, 'soft, smooth and a little shiny, like silk', 'Her silky scarf slipped off her neck.', ['smooth', 'velvety', 'glossy']),
  W('velvety', 'velvety', 'Velvety cloth', 1.8, 'soft and thick, with very short hairs, like velvet', 'The skin of a peach feels velvety.', ['silky', 'furry', 'fluffy', 'woolly']),
  W('prickly', 'prickly', 'Prickly cactus', 1.6, 'covered with small, sharp points', 'Do not touch the cactus. It is prickly!', ['jagged', 'splintery']),
  W('sticky', 'sticky', 'Sticky honey', 1.8, 'holding on to things that touch it, like glue', 'My fingers are sticky with honey.', ['slimy']),
  W('slimy', 'slimy', 'Slimy goo', 1.8, 'wet, thick and not nice to touch', 'The snail left a slimy line on the path.', ['sticky', 'slippery']),
  W('slippery', 'slippery', 'Slippery ice', 2.4, 'so smooth or wet that you can easily slide and fall', 'Walk slowly. The ice is slippery.', ['smooth', 'glossy', 'polished', 'slimy']),
  W('woven', 'woven', 'Woven basket', 1.2, 'made of strips that go over and under each other', 'Grandma has a woven basket for the bread.', ['coarse', 'woolly']),
  W('woolly', 'woolly', 'Woolly knit', 1.1, 'made of wool, or soft and warm like wool', 'I wear a woolly hat in winter.', ['fluffy', 'furry', 'woven', 'velvety']),
  W('ridged', 'ridged', 'Ridged metal', 1.3, 'with long, raised lines', 'The bottom of my boot is ridged, so I do not slip.', ['bumpy']),
  W('cracked', 'cracked', 'Cracked mud', 2.0, 'covered with thin broken lines', 'There was no rain, so the ground was dry and cracked.', ['flaky', 'rough', 'jagged', 'wrinkled']),
  W('leathery', 'leathery', 'Leathery hide', 1.6, 'strong and a little wrinkled, like leather', 'An elephant has tough, leathery skin.', ['wrinkled', 'rubbery', 'cracked']),
  W('rubbery', 'rubbery', 'Rubbery mat', 1.2, 'like rubber: it bends and does not break', 'The old cheese was hard and rubbery.', ['bumpy', 'leathery', 'spongy']),
  W('spongy', 'spongy', 'Spongy foam', 1.5, 'soft and full of little holes, like a sponge', 'The cake is spongy. It goes down when you press it.', ['padded', 'fluffy', 'rubbery']),
  W('scaly', 'scaly', 'Scaly dragon skin', 1.4, 'covered with small, hard plates, like a fish', 'A snake looks wet, but its scaly skin is dry.', []),
  W('jagged', 'jagged', 'Jagged rock', 1.7, 'with sharp, uneven points or edges', 'Be careful! The broken glass has jagged edges.', ['prickly', 'rough', 'splintery', 'cracked', 'bumpy']),
  W('flaky', 'flaky', 'Flaky old paint', 2.0, 'breaking off in small, thin pieces', 'The old door has flaky blue paint.', ['cracked', 'rough']),
  W('padded', 'padded', 'Padded cushions', 1.6, 'filled with soft material, so it is not hard', 'The padded seat is very comfortable.', ['spongy', 'bumpy', 'fluffy']),
  W('coarse', 'coarse', 'Coarse sackcloth', 1.0, 'made of thick, rough threads or big grains', 'The coarse cloth made my skin itch.', ['rough', 'grainy', 'woven']),
  W('wrinkled', 'wrinkled', 'Wrinkled paper', 1.7, 'full of small lines and folds', 'My shirt is wrinkled because I slept in it.', ['leathery', 'cracked', 'rough', 'jagged']),
  W('polished', 'polished', 'Polished wood', 2.4, 'rubbed until it is smooth and shiny', 'The polished floor shines like a mirror.', ['glossy', 'smooth', 'slippery']),
  W('splintery', 'splintery', 'Splintery old boards', 1.6, 'with tiny sharp bits of wood that can go into your skin', 'Wear shoes on the splintery floor.', ['rough', 'prickly', 'jagged']),
];
// What the inventory calls each one: the material only, so that learners work out for themselves how it feels
const MATERIAL = { velvety: 'Curtain cloth', leathery: 'Elephant skin', rubbery: 'Gym mat', woolly: 'Knitted jumper', spongy: 'Foam' };
WORDS.forEach((w, i) => { w.layer = i + 1; w.tint = 0xffffff; const m = w.name.slice(w.word.length + 1); w.material = MATERIAL[w.id] || m[0].toUpperCase() + m.slice(1); });

// Ordinary finishes: paint colours (layer 0 is plain white) and everyday floors
const plain = (id, name, layer, tint, size = 1, use = 'both') => ({ id, name, layer, tint, size, use, word: null });
export const PLAIN = [
  plain('white', 'White paint', 0, 0xf4f1ea), plain('cream', 'Cream paint', 0, 0xf1e2c4), plain('sky', 'Sky blue paint', 0, 0xb4d6e8), plain('sage', 'Sage green paint', 0, 0xb5c9ab),
  plain('blush', 'Pink paint', 0, 0xefc4c4), plain('sunny', 'Yellow paint', 0, 0xf6d873), plain('lilac', 'Lilac paint', 0, 0xcfc0e4), plain('navy', 'Navy paint', 0, 0x35506f),
  plain('oak', 'Oak boards', 29, 0xffffff, 2.0), plain('porcelain', 'Stone tiles', 30, 0xffffff, 1.8), plain('bathfloor', 'Small white tiles', 31, 0xffffff, 1.4), plain('walltile', 'Brick tiles', 32, 0xffffff, 1.4),
];
export const GROUND = { grass: { layer: 33, size: 3 }, pavers: { layer: 34, size: 2.4 }, gravel: { layer: 35, size: 1.8 }, concrete: { layer: 36, size: 4 }, water: { layer: 37, size: 3.2 } };
export const LAYERS = 38, SHEET_COLS = 8, SHEET_ROWS = 5, TILE_PX = 512;
export const FINISH = Object.fromEntries([...WORDS, ...PLAIN].map(s => [s.id, s]));
// CSS for a card picture, taken from the small sheet
export function thumbStyle(s) {
  if (!s.layer) return `background:#${s.tint.toString(16).padStart(6, '0')}`;
  const c = s.layer % SHEET_COLS, r = Math.floor(s.layer / SHEET_COLS);
  const z = 1.04, at = (i, n) => ((i * z + (z - 1) / 2) / (n * z - 1) * 100).toFixed(3) + '%';      // a touch closer, so no neighbour shows at the edges
  return `background:url(assets/thumbs.webp) ${at(c, SHEET_COLS)} ${at(r, SHEET_ROWS)} / ${SHEET_COLS * z * 100}% ${SHEET_ROWS * z * 100}%`;
}
