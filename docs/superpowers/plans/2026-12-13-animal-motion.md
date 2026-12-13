# Per-Species Motion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Animals move like their kind: their own clip sets, a per-species temperament, and loose herds for group-living species.

**Architecture:** Render-only. `src/render/models.ts` gains the clip sets (game side) and each model's clip set and temperament; a new `src/render/temper.ts` holds the temperament profiles and the per-animal spread; a new `src/render/herd.ts` holds the pure herd maths. `AnimalModel.tsx` reads all three. Nothing touches the save or the game rules.

**Tech Stack:** React 19, R3F 9, three.js, Vitest, gltf-transform (tools/models/import.ts).

**Spec:** `docs/superpowers/specs/2026-12-13-animal-motion-design.md`

## Global Constraints

- Render only: no change under `src/game/`, `src/save/`, `src/data/` (except reading `SpeciesDef.group`).
- "Which species lives in a group" is `SpeciesDef.group`; never copy it.
- The lion keeps its current model and clips (`dog_walk`, `dog_dog_squat`, `dog_chigouliang`): Alex makes its new motion by hand.
- Every animal stays inside `animalArea` (the fence inset), herd targets included.
- No sliding feet: a walk speed change also changes the walk clip's playback rate by the same factor.
- The per-animal spread is deterministic per animal id (no stored state, same animal moves the same after a reload).
- fps on the full stress park (`pnpm stress-save --full`) must not get measurably worse (`tools/fpsAb.ts`, as in `docs/perf/2026-12-animals-and-visuals.md`).
- Comments and identifiers in English; docs in Hungarian.

## Review Focus

1. A herd animal whose fellows all stand at the fence picks a target outside the area: herdTarget must clamp (Task 3 test "stays inside the area").
2. A habitat with one animal of a group species, or an animal whose anchors map holds only itself: no herd, plain random target (Task 3 test "no centre without fellows").
3. Temperament speed with the walk clip: a `calm` bison walking at 0.8 speed must play its walk clip at 0.8 rate, or its feet slide (Task 2 test on `walkRate`).
4. `pnpm import-model --all` later re-imports the old dog files over the new ones: the importer must read the clip set's file (Task 1 test on `modelSourceName`).
5. Two animals of the same species moving in lockstep after a reload: the spread must differ between ids and stay the same for one id (Task 2 test "deterministic and different").

---

### Task 1: Clip sets in the game and the 11 re-animated models

**Files:**
- Modify: `src/render/models.ts`
- Modify: `tools/models/import.ts` (modelSource)
- Create: `tools/models/source.ts`, `tools/models/source.test.ts`
- Modify: `src/render/models.test.ts`
- Replace: `public/models/{tiger,leopard,cheetah,zebra,donkey,deer,reindeer,bison,wolf,hyena,fox}.glb`
- Modify: `docs/art/animal-models.md` ("Fajonkénti mozgás": no longer "még nincs bekötve")

**Interfaces:**
- Produces: `export type ClipSetName = 'dog' | 'cat' | 'horse' | 'deer' | 'cattle' | 'wolf'`; `export const CLIP_SETS: Record<ClipSetName, ModelDef['clips']>`; `ModelDef.clipSet: ClipSetName`; `model(url, rawLength, rawFloorY, length, walkSpeed, opts?: { clipSet?: ClipSetName; clips?: ModelDef['clips']; temper?: TemperName })` (the `temper` option is added in Task 2; the options object replaces today's positional `clips` argument, so the lion passes `{ clips: { ...CLIP_SETS.dog, eat: 'dog_chigouliang' } }`).
- Produces: `modelSourceName(id: string, clipSet: ClipSetName): string` in `tools/models/source.ts` returning `model-trial/<id>/<id>.glb` for `dog` and `model-trial/<id>/<id>-<set>.glb` otherwise (the lion's special path stays in import.ts's `SPECIAL`).

Clip names (from the files, `docs/art/animal-models.md` "Fajonkénti mozgás"), in walk / idle / eat:

| set | walk | idle | eat |
| --- | --- | --- | --- |
| dog | `dog_walk` | `dog_dog_squat` | `dog_eat` |
| cat | `leopard_walk_fight_forward` | `leopard_idle` | `dog_eat` |
| horse | `horse_Walk` | `horse_Idle` | `fawn_idle01` |
| deer | `deer_walk` | `deer_idle` | `fawn_idle01` |
| cattle | `cattle_Fwalk` | `cattle_idle` | `fawn_idle01` |
| wolf | `wolf_walk_fight_forward` | `wolf_idle` | `dog_eat` |

Species → set: tiger, leopard, cheetah → cat; zebra, donkey → horse; deer, reindeer → deer; bison → cattle; wolf, hyena, fox → wolf; every other model → dog.

- [ ] **Step 1: Write the failing tests**

`tools/models/source.test.ts`:
```ts
it('reads the clip set file for a re-animated species', () => {
  expect(modelSourceName('zebra', 'horse')).toBe('model-trial/zebra/zebra-horse.glb');
  expect(modelSourceName('goat', 'dog')).toBe('model-trial/goat/goat.glb');
});
```
`src/render/models.test.ts`, new case:
```ts
it('each model uses its clip set, and only the lion overrides the set clips', () => {
  expect(MODELS.zebra!.clipSet).toBe('horse');
  expect(MODELS.tiger!.clips).toEqual(CLIP_SETS.cat);
  expect(MODELS.goat!.clipSet).toBe('dog');
  for (const [key, m] of Object.entries(MODELS)) if (key !== 'lion') expect(m.clips, key).toEqual(CLIP_SETS[m.clipSet]);
});
```
- [ ] **Step 2: Run** `pnpm test tools/models/source.test.ts src/render/models.test.ts` — Expected: FAIL (`modelSourceName` and `CLIP_SETS` missing).
- [ ] **Step 3: Implement** `CLIP_SETS`, `ClipSetName`, `ModelDef.clipSet`, the `model()` options object and the species → set assignment in `models.ts` (`MESHY_DOG_CLIPS` becomes `CLIP_SETS.dog`; update its users, `grep -rn MESHY_DOG_CLIPS`). Implement `modelSourceName` and use it in import.ts's `modelSource` with `MODELS[getSpecies(id).model]?.clipSet ?? 'dog'`.
- [ ] **Step 4: Import** `pnpm import-model tiger leopard cheetah zebra donkey deer reindeer bison wolf hyena fox`. Copy each printed `rawLength` and `rawFloorY` into its `MODELS` row (length and walkSpeed stay). Expected: 11 lines `clips <set clips>`, no error.
- [ ] **Step 5: Run** `pnpm test src/render/models.test.ts tools/models` — Expected: PASS, including the existing "every clip named in MODELS exists in the glb animations" and the texture checks.
- [ ] **Step 6: Eye check** in the browser (`pnpm dev`, port 5173, a save with these species): feet do not slide while walking; if one does, adjust that row's `walkSpeed` and say so in the report.
- [ ] **Step 7: Docs:** in `docs/art/animal-models.md` "Fajonkénti mozgás", replace "a játékba még nincs bekötve: …" with where it is wired (`CLIP_SETS`, `src/render/models.ts`) and that `pnpm import-model` reads `<id>-<csomag>.glb` (`modelSourceName`).
- [ ] **Step 8: Stage** (`git add` the files above). No commit: the controller asks Alex.

### Task 2: Temperament profiles and the per-animal spread

**Files:**
- Create: `src/render/temper.ts`, `src/render/temper.test.ts`
- Modify: `src/render/models.ts` (`ModelDef.temper`, assignments)
- Modify: `src/render/AnimalModel.tsx` (replace `IDLE_MIN_S`, `IDLE_MAX_S`, `EAT_S`)
- Modify: `docs/game/how-the-game-works.md` §11 (the animals line)

**Interfaces:**
- Consumes: `ModelDef`, `model()` options (Task 1).
- Produces: `export type TemperName = 'default' | 'calm' | 'prowl' | 'alert'`; `export interface Temper { idleMinS: number; idleMaxS: number; eatS: number; speed: number }`; `export const TEMPERS: Record<TemperName, Temper>`; `export function personalFactor(animalId: number): number` (in [1 − SPREAD, 1 + SPREAD], `SPREAD = 0.1`); `export function walkRate(temper: Temper, animalId: number): number` (= `temper.speed * personalFactor(animalId)`); `ModelDef.temper: TemperName` (default `'default'`).

Starting values (tuned by eye in Step 6; record any change in the report):

| temper | idleMinS | idleMaxS | eatS | speed |
| --- | --- | --- | --- | --- |
| default | 2 | 8 | 4 | 1 |
| calm | 5 | 14 | 6 | 0.8 |
| prowl | 8 | 20 | 5 | 0.85 |
| alert | 1 | 4 | 3 | 1.15 |

Assignments (MODELS keys): calm: bison, hippo, elephant, asian_elephant, rhino, indian_rhino, brown_bear, polar_bear, panda, tortoise. prowl: lion, tiger, leopard, cheetah, snow_leopard. alert: meerkat, raccoon, fox, red_panda, deer, reindeer. Everything else default.

- [ ] **Step 1: Write the failing tests** in `src/render/temper.test.ts`:
```ts
it('every profile has a sane range', () => {
  for (const [name, t] of Object.entries(TEMPERS)) {
    expect(t.idleMinS, name).toBeGreaterThan(0);
    expect(t.idleMaxS, name).toBeGreaterThanOrEqual(t.idleMinS);
    expect(t.eatS, name).toBeGreaterThan(0);
    expect(t.speed, name).toBeGreaterThan(0);
  }
});
it('the default profile is today\'s motion', () => {
  expect(TEMPERS.default).toEqual({ idleMinS: 2, idleMaxS: 8, eatS: 4, speed: 1 });
});
it('the personal factor is deterministic and different between animals', () => {
  expect(personalFactor(7)).toBe(personalFactor(7));
  const all = Array.from({ length: 50 }, (_, i) => personalFactor(i + 1));
  expect(new Set(all).size).toBeGreaterThan(40);
  for (const f of all) {
    expect(f).toBeGreaterThanOrEqual(0.9);
    expect(f).toBeLessThanOrEqual(1.1);
  }
});
it('the walk rate scales speed and clip together', () => {
  expect(walkRate(TEMPERS.calm, 7)).toBeCloseTo(0.8 * personalFactor(7));
});
```
And in `src/render/models.test.ts`: `expect(MODELS.bison!.temper).toBe('calm'); expect(MODELS.tiger!.temper).toBe('prowl'); expect(MODELS.goat!.temper).toBe('default');`
- [ ] **Step 2: Run** `pnpm test src/render/temper.test.ts src/render/models.test.ts` — Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `temper.ts` (`personalFactor`: a hash of the id, e.g. the fractional part of `id * 0.6180339887`, mapped to the range) and the `temper` option in `models.ts`.
- [ ] **Step 4: Wire** `AnimalModel.tsx`: idle duration `between(temper.idleMinS, temper.idleMaxS)`, the first idle `between(0, temper.idleMaxS)`, eat duration `temper.eatS`, step `def.walkSpeed * walkRate(temper, animalId) * facing * dt`, and `clips.walk.timeScale = walkRate(temper, animalId)` set once where the actions are made. Update the component's doc comment (it says "idles 2-8 s, and eats for 4 s").
- [ ] **Step 5: Run** `pnpm test src/render` — Expected: PASS.
- [ ] **Step 6: Eye check** in the browser: cats rest long, meerkats and deer flit, calm walkers are slower without sliding feet.
- [ ] **Step 7: Docs:** `docs/game/how-the-game-works.md` §11, the animals line: say they move by species (temperament profiles in `src/render/temper.ts`, own clip sets).
- [ ] **Step 8: Stage.** No commit.

### Task 3: Loose herds

**Files:**
- Create: `src/render/herd.ts`, `src/render/herd.test.ts`
- Modify: `src/render/AnimalModel.tsx` (target choice when idling ends)
- Modify: `docs/game/how-the-game-works.md` §11 (same line: herds)

**Interfaces:**
- Consumes: `AnimalAnchors` (`src/render/CareEffects.tsx`), `randomPointInArea` (`src/render/wander.ts`), `getSpecies(id).group`.
- Produces: `export const HERD_RADIUS = 0.8; export const HERD_FREE_CHANCE = 0.2;` `export function herdCentre(anchors: AnimalAnchors, selfId: number): [number, number] | null` (mean x, z of every anchor but `selfId`; null when there is none); `export function herdTarget(centre: [number, number] | null, halfW: number, halfD: number, rand?: Rand): [number, number]` (null centre or `rand() < HERD_FREE_CHANCE` → `randomPointInArea`; otherwise a uniform point in the disc of `HERD_RADIUS` round the centre, clamped to `[-halfW, halfW] × [-halfD, halfD]`).

- [ ] **Step 1: Write the failing tests** in `src/render/herd.test.ts`:
```ts
it('no centre without fellows', () => {
  const a: AnimalAnchors = new Map([[1, { x: 0.5, z: 0.5, top: 1 }]]);
  expect(herdCentre(a, 1)).toBeNull();
});
it('the centre is the mean of the others', () => {
  const a: AnimalAnchors = new Map([[1, { x: 9, z: 9, top: 1 }], [2, { x: 1, z: 0, top: 1 }], [3, { x: -1, z: 2, top: 1 }]]);
  expect(herdCentre(a, 1)).toEqual([0, 1]);
});
it('a herd target lies within the radius of the centre', () => {
  const rand = sequence(0.5, 0.3, 0.7); // first draw above HERD_FREE_CHANCE
  const [x, z] = herdTarget([0.2, -0.1], 2, 2, rand);
  expect(Math.hypot(x - 0.2, z + 0.1)).toBeLessThanOrEqual(HERD_RADIUS);
});
it('stays inside the area when the centre is at the fence', () => {
  for (let i = 0; i < 200; i++) {
    const [x, z] = herdTarget([1, 1], 1, 1);
    expect(Math.abs(x)).toBeLessThanOrEqual(1);
    expect(Math.abs(z)).toBeLessThanOrEqual(1);
  }
});
it('sometimes picks a free target, and always without a centre', () => {
  expect(herdTarget(null, 0, 0)).toEqual([0, 0]);
  expect(herdTarget([5, 5], 0, 0, sequence(0.1, 0.5, 0.5))).toEqual([0, 0]); // free: randomPointInArea of a 0 area
});
```
(`sequence(...values)` is a tiny test helper returning the values in turn; check `src/render/random.ts` and the wander tests for an existing one first.)
- [ ] **Step 2: Run** `pnpm test src/render/herd.test.ts` — Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `herd.ts`.
- [ ] **Step 4: Wire** `AnimalModel.tsx`: when idling ends, a species with `getSpecies(speciesId).group` takes `herdTarget(herdCentre(anchors, animalId), halfW, halfD)`; others keep `randomPointInArea(halfW, halfD)`. Read `group` once per component, not per frame.
- [ ] **Step 5: Run** `pnpm test src/render` — Expected: PASS.
- [ ] **Step 6: Eye check:** a zebra or bison habitat drifts together without piling up; a tiger habitat (solo) wanders as before.
- [ ] **Step 7: Docs:** §11 line mentions the loose herds of group species.
- [ ] **Step 8: Stage.** No commit.

### Task 4: fps check and the perf record

**Files:**
- Modify: `docs/perf/2026-12-animals-and-visuals.md` (new section "Fajonkénti mozgás (<date>)")

- [ ] **Step 1:** `pnpm stress-save --full` from `main`, then `tools/fpsAb.ts` A = main build, B = this branch, same window size and rounds as the "Gondozási buborékok" section. Needs Alex's OK before running.
- [ ] **Step 2:** Record A and B (mean and p95 frame time), the difference, the exact command and save, as the earlier sections do. Expected: within the noise of earlier runs (about ±3%).
- [ ] **Step 3: Stage.** No commit.
