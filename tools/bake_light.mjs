// Works out the light on the house and saves it to assets/light.bin.  Run again after changing js/plan.js, js/shell.js or js/grounds.js:
//   node tools/bake_light.mjs
import { writeFileSync } from 'node:fs';
import { buildShell, bakeShell, shellCode } from '../js/shell.js';
import { buildGrounds } from '../js/grounds.js';
const t = performance.now(), shell = buildShell(); Object.assign(shell.geos, buildGrounds()); const light = bakeShell(shell, 72), out = new Uint8Array(4 + light.length);
new DataView(out.buffer).setUint32(0, shellCode(shell)); out.set(light, 4);
writeFileSync(new URL('../assets/light.bin', import.meta.url), out);
console.log(Object.entries(shell.geos).map(([k, g]) => `${k}: ${g.n} vertices, ${g.idx.length / 3} triangles`).join('\n'));
console.log(`${light.length / 4} points lit in ${((performance.now() - t) / 1000).toFixed(1)} s, ${out.length} bytes`);
