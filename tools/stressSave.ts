// CLI for the stress-test saves (src/sim/stressSave.ts, src/sim/referencePlayer.ts), importable in the settings panel.
//   pnpm stress-save                       the fixed fps baseline save, written to <system temp dir>/zoo-stress-save.json
//   pnpm stress-save <output.json>         the same, written to the given path
//   pnpm stress-save --mixed [output.json] the mixed save: 30 habitats, 120 animals of 20+ model species, all habitat types
//   pnpm stress-save --full [output.json]  the fps worst case: 35 habitats filled to the head count (about 300 animals)
//   pnpm stress-save --level <n> [output.json]
//                                          the reference player's zoo at the first simulated day count whose level is >= n
//                                          (buying only species that have a model)
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { GameState } from '../src/game';
import { exportSave } from '../src/save/exportImport';
import { migrate } from '../src/save/migrate';
import { REFERENCE_PLAYER } from '../src/sim/referencePlayer';
import {
  FULL_HABITATS,
  STRESS_HABITATS,
  buildFullStressSave,
  buildLevelStressSave,
  buildMixedStressSave,
  buildStressSave,
  type StressCounts,
} from '../src/sim/stressSave';

const args = process.argv.slice(2);
const mixed = args.includes('--mixed');
const full = args.includes('--full');
const levelIndex = args.indexOf('--level');
const levelArg = levelIndex >= 0 ? args[levelIndex + 1] : undefined;
const targetLevel = Number(levelArg);
if (levelIndex >= 0 && (!Number.isInteger(targetLevel) || targetLevel < 1)) {
  throw new Error('--level needs a positive integer, e.g. pnpm stress-save --level 20');
}
const positional = args.filter((a, i) => !a.startsWith('--') && (levelIndex < 0 || i !== levelIndex + 1));
const out = resolve(positional[0] ?? join(tmpdir(), 'zoo-stress-save.json'));

const seed = crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
let state: GameState;
let counts: StressCounts | undefined;
if (levelIndex >= 0) {
  const reached = buildLevelStressSave(targetLevel);
  if (!reached) throw new Error(`The reference player does not reach level ${targetLevel} in ${REFERENCE_PLAYER.days} days`);
  console.log(`Reference player after ${reached.days} days reaches level ${reached.state.level}`);
  state = reached.state;
} else {
  ({ state, counts } = (full ? buildFullStressSave : mixed ? buildMixedStressSave : buildStressSave)(Date.now(), crypto.randomUUID(), seed));
}
const text = await exportSave(state).text();
// The settings panel's import runs the same check.
migrate(JSON.parse(text));
writeFileSync(out, text);

if (counts) {
  console.log(`${counts.habitats} habitats, ${counts.animals} animals, ${counts.paths} paths, ${counts.shops} shops`);
  const wanted = full ? FULL_HABITATS : STRESS_HABITATS;
  if (counts.habitats < wanted) console.log(`Only ${counts.habitats} of ${wanted} habitats fit the grid.`);
} else {
  const habitats = state.objects.filter((o) => o.kind === 'habitat');
  console.log(`level ${state.level}, ${habitats.length} habitats, ${habitats.reduce((n, h) => n + h.animals.length, 0)} animals`);
}
console.log(`Written to ${out}`);
