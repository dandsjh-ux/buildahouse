# Casa Lumen: how does it feel?

A 3D house to decorate (three.js), made for Year 6 and 7 learners of English. It teaches 28 words for texture and
touch, such as *grainy*, *velvety*, *jagged* and *spongy*. Learners read a task, choose the right texture from six
pictures and put it on a wall or a floor. They can also build freely with 153 things and 40 wall and floor finishes.

Play: https://dandsjh-ux.github.io/buildahouse/

## The tasks

| Level | What learners do |
| --- | --- |
| 1. Learn the words | "Make a wall in the living room grainy." The word is under every picture. |
| 2. Look and choose | The same, with pictures only. |
| 3. It feels like… | "Make the hall floor feel like a frozen lake." The word is a secret. |
| 4. Clues and opposites | "Grandpa slipped! Choose a floor that bends a little and is not slippery." |
| 5. Designer jobs | Three goals for one customer, such as a winter bedroom or a dragon's cave. |

There are 34 tasks and every word is used at least once. A wrong answer says what that texture is and what to look
for. Three stars means no mistakes and no hint. Any task can be started from the Tasks window. The Word book has
a picture, a meaning, an example sentence and a Listen button (it uses the device's own voice) for every word.
Words that could fairly be mixed up are never offered together.

To change or add tasks, edit `js/tasks.js`. Words, meanings and examples are in `js/surfaces.js`.

## Controls

Tablet: left thumb walks, right thumb looks, tap to choose. Computer: WASD or arrow keys walk, drag to look, click to
choose; 1 to 6 choose a picture, I inventory, B word book, T day or evening, V whole house, R turn, G move, X delete.

The red door is the front door and the blue-green doors go to the pool, garden and balcony. They open as you walk up.
Rooms inside are joined by open doorways with the name of the next room above them.

## Speed

Made for tablets like those with a Snapdragon 870. The 3D picture is drawn at 720p on tablets (words and buttons stay
sharp) and shrinks a little more by itself if a tablet cannot keep up. Menu > Picture changes this.

Nothing is lit live: how much daylight, sunshine and lamp light reaches each point is worked out beforehand, so a pixel
costs one texture lookup. The house is a few big meshes, placed things are joined into one mesh for each room, and
drawing pauses while a window is open.

## Files

- `js/plan.js` rooms, doors and windows · `js/shell.js` builds the house from it · `js/world.js` puts it on screen
- `js/items.js` furniture, pets and plants · `js/place.js` placing, pets and saving · `js/ui.js` the page
- `tools/make_textures.py` draws the textures · `tools/item_pictures.html` draws the inventory pictures
- `tools/bake_light.mjs` works out the light: run `node tools/bake_light.mjs` after changing the plan or the grounds

Needs a web server (GitHub Pages is fine); it does not run from a double-clicked file. three.js (MIT) and Manrope (OFL)
are in `vendor/` with their licences.
