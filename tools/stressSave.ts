// CLI for the stress-test save (src/sim/stressSave.ts), importable in the settings panel.
//   pnpm stress-save                write it to <system temp dir>/zoo-stress-save.json
//   pnpm stress-save <output.json>  write it to the given path
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { exportSave } from '../src/save/exportImport';
import { migrate } from '../src/save/migrate';
import { STRESS_HABITATS, buildStressSave } from '../src/sim/stressSave';

const out = resolve(process.argv[2] ?? join(tmpdir(), 'zoo-stress-save.json'));
const { state, counts } = buildStressSave(Date.now(), crypto.randomUUID(), crypto.getRandomValues(new Uint32Array(1))[0] ?? 0);
const text = await exportSave(state).text();
// The settings panel's import runs the same check.
migrate(JSON.parse(text));
writeFileSync(out, text);

console.log(`${counts.habitats} habitats, ${counts.animals} animals, ${counts.paths} paths, ${counts.shops} shops`);
if (counts.habitats < STRESS_HABITATS) console.log(`Only ${counts.habitats} of ${STRESS_HABITATS} habitats fit the grid.`);
console.log(`Written to ${out}`);
