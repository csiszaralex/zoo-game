# Reference Player Savings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The simulated reference player saves up for the best species it has not fielded yet, so every species reaches a habitat within N days of unlocking, and the XP table is recalibrated on that player.

**Architecture:** One private method on `ReferencePlayer` (`src/sim/referencePlayer.ts`) computes the reserve; every paid breeding action in `breed` checks `coins - reserve` instead of `coins`. The reserve's cost reuses the numbers `buildHabitat` and `upgradeOne` already compute, pulled into shared helpers. A new balance test pins the unlock-to-field gap; `pnpm simulate --calibrate` regenerates `src/data/xpTable.ts`.

**Tech Stack:** TypeScript, Vitest, tsx (`tools/simulate.ts`).

**Spec:** `docs/superpowers/specs/2026-12-13-sim-budget-design.md`

## Global Constraints

- Simulator only: no change to game rules or prices (`src/game/`, `src/data/` except the generated `src/data/xpTable.ts`).
- Care and stock (feed, water) purchases are never held back by the reserve.
- No existing balance threshold in `src/sim/balance.test.ts` is loosened. If one fails, stop and report the measured numbers (Alex decides).
- Comments and identifiers in English; `docs/game/how-the-game-works.md` in Hungarian, no dash (– or —) inside a Hungarian sentence.

## Review Focus

1. Nothing left to save for (every unlocked species already fielded, or the best one not worth more than the worst habitat × `UPGRADE_MARGIN` once the layout is full): the reserve is 0 and breeding runs as today (checked through the Step 6 numbers: pairings after day 40, when every species is fielded, stay near today's rate).
2. The target is already affordable: the reserve must not block the build or the upgrade in the same step (they run after `breed` in `step`, and the reserve only limits breeding).
3. A habitat whose animals are in a pairing or in the centre cannot be sold: the upgrade cost must use the same "worst habitat" `upgradeOne` would pick, or the player saves for a swap it never makes.
4. The reserve stops breeding for good (the target never becomes affordable): the existing test "the reference player uses the breeding tools" must stay green.
5. The `single` strategy (`pnpm simulate --single`, `repeatFactor` 1) still runs and still fields species.

---

### Task 1: Savings reserve, its test, recalibration

**Files:**
- Modify: `src/sim/referencePlayer.ts` (`breed`, `buildHabitat`, `upgradeOne`, new `reserve`)
- Modify: `src/sim/balance.test.ts`
- Regenerate: `src/data/xpTable.ts` (`pnpm simulate --calibrate`)
- Modify: `docs/game/how-the-game-works.md` §14.2 point 2 ("Következmény a kalibrációra") with the new measured numbers

**Interfaces:**
- Produces (private to `ReferencePlayer`): `reserve(): number` — coins to keep back this step; `newHabitatCost(s: SpeciesDef): number | undefined` (path + cheapest unlocked habitat + first pair, `undefined` when no free slot) and `upgradeCost(s: SpeciesDef): number | undefined` (first pair − resale of the habitat `upgradeOne` would empty, `undefined` when no such habitat or `s` is not worth more than it × `UPGRADE_MARGIN`); `buildHabitat` and `upgradeOne` use the same helpers, so the reserve and the spend never disagree.
- Constant in `balance.test.ts`: `MAX_UNLOCK_TO_FIELD_DAYS` (start at 3; set from the measurement in Step 6).

- [ ] **Step 1: Write the failing test** in `src/sim/balance.test.ts`, describe `reference player economy` (import `ALL_SPECIES` from `../data`):

```ts
it(`fields every species within ${MAX_UNLOCK_TO_FIELD_DAYS} days of unlocking it`, () => {
  for (const s of ALL_SPECIES) {
    const unlocked = result.levels.find((l) => l.level === s.unlockLevel)?.reachedAt ?? SIM_EPOCH;
    const fielded = result.milestones.firstFielded.get(s.id);
    expect(fielded, s.id).toBeDefined();
    expect(((fielded as number) - unlocked) / (DAY_H * HOUR_MS), s.id).toBeLessThanOrEqual(MAX_UNLOCK_TO_FIELD_DAYS);
  }
});
```
(Level 1 has no `LevelRecord` with `reachedAt` before the run, hence the `SIM_EPOCH` fallback; check how `levels` lists level 1 and adjust only that lookup.)

- [ ] **Step 2: Run** `pnpm test src/sim/balance.test.ts -t "fields every species"` — Expected: FAIL on `brown_bear` (undefined) or earlier.
- [ ] **Step 3: Implement** the helpers and `reserve()`: the target is the unlocked species with the highest `worth` not fielded in any habitat now; reserve = `newHabitatCost(target)` while a slot is free, else `upgradeCost(target)`, else 0; never negative. In `breed`, every `this.state.coins >= X` check (centre, centre slots, pairing fee) becomes `this.state.coins - this.reserve() >= X`; the nursery and gene test commands get the same guard with their fees (`nurseryFee`, `geneTestFee`). Compute the reserve once per `breed` call and lower it as nothing is spent from it (a local `spendable`).
- [ ] **Step 4: Run** `pnpm test src/sim/balance.test.ts` — Expected: the new test PASS; "the committed xp table is fresh" may FAIL (the table is stale until Step 5); every other case PASS. Any other failure: stop and report the numbers.
- [ ] **Step 5: Recalibrate** `pnpm simulate --calibrate` — Expected: it converges and rewrites `src/data/xpTable.ts`.
- [ ] **Step 6: Measure and set N:** `pnpm simulate` before (on `main`) and after; record species fielded, the largest unlock-to-field gap, pairings and end-of-day-60 coins in the report. Set `MAX_UNLOCK_TO_FIELD_DAYS` to the measured largest gap rounded up to the next whole day, at most 3 (if it is above 3, report it instead of raising the bound).
- [ ] **Step 7: Run** `pnpm test src/sim` and then the full suite in the background (`pnpm test`, ~6 min) — Expected: all PASS.
- [ ] **Step 8: Docs:** §14.2 point 2 "Következmény a kalibrációra": replace the old numbers with the new run (which species, by which day, pairings), mark it as fixed by #37.
- [ ] **Step 9: Stage** the four files. No commit: the controller asks Alex.
