# Slower, Logarithmic Trash Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each piece of trash on the ground stretches the time to the next one, so trash piles up logarithmically: about 10 pieces after 12 hours away from the late park, 1–3 in a 12-minute session.

**Architecture:** `trashIntervalMs` (`src/game/trash.ts`) multiplies today's interval by `TRASH_SLOWDOWN ^ N`, N being the pieces on the path tiles, counted by one shared helper that `trashPenalty` (`src/game/economy.ts`) also uses. `cleanTrash` clears `GameState.trashAt`, so the next `advanceTime` reschedules with the smaller N. Balance tests pin the targets on the reference player's parks; the XP table is recalibrated.

**Tech Stack:** TypeScript, Vitest, tsx (`tools/simulate.ts`).

**Spec:** `docs/superpowers/specs/2026-12-14-trash-curve-design.md`

## Global Constraints

- The penalty (1% per piece, at most 30%), bins, paving (`trashFactor`), shop weighting and cleaning XP stay as they are.
- No save migration (test phase): an existing save's pending `trashAt` simply runs out.
- No existing balance threshold in `src/sim/balance.test.ts` is loosened. If one fails, stop and report the measured numbers (Alex decides).
- Comments and identifiers in English; `docs/game/how-the-game-works.md` in Hungarian, no dash (– or —) inside a Hungarian sentence.

## Review Focus

1. A bin catching a piece: N must not grow (the piece is not on the ground), so a park with bins keeps today's pace into the bins.
2. Emptying a bin (`emptyBin`) must not reschedule: N is unchanged.
3. Cleaning a tile with no trash (`nothingToCollect`) must leave `trashAt` untouched (the command fails, the state is the same object).
4. A huge N (a neglected park, 45+ pieces before the 30% cap) must not overflow to `Infinity` in a way that breaks `advanceTime` (`trashAt` finite, or the saturation path already stops it).
5. The offline catch-up after weeks away stays bounded (fewer drop events than today, never more).

---

### Task 1: The slowdown rule

**Files:**
- Modify: `src/data/balance.ts` (`TRASH_VISITORS_PER_PIECE` 10 → 190, new `TRASH_SLOWDOWN = 1.56`, doc comments)
- Modify: `src/game/economy.ts` (new exported `groundTrash`, used by `trashPenalty`)
- Modify: `src/game/trash.ts` (`trashIntervalMs`)
- Modify: `src/game/commands.ts` (`cleanTrash`)
- Modify: `src/game/index.ts` (export `groundTrash`)
- Test: `src/game/trash.test.ts`, `src/game/time.test.ts` (the `6 * 60_000` literal at "trash over time" becomes `HOUR_MS * TRASH_VISITORS_PER_PIECE / 100`)

**Interfaces:**
- Produces: `groundTrash(state: Pick<GameState, 'objects'>): number` (sum of `trash` over path tiles); `TRASH_SLOWDOWN: number` from `src/data`.

- [ ] **Step 1: Write the failing tests** in `src/game/trash.test.ts` (`zoo()` has 100 visitors an hour):

```ts
const base = (HOUR_MS * TRASH_VISITORS_PER_PIECE) / 100;
it('the interval follows visitors', () => {
  const s = zoo();
  expect(visitorsPerHour(s, T0)).toBe(100);
  expect(trashIntervalMs(s, T0)).toBe(base);
  expect(trashIntervalMs({ ...s, objects: [] }, T0)).toBeNull();
});
it('each piece on the ground stretches the interval TRASH_SLOWDOWN times', () => {
  const two = { ...zoo(), objects: zoo().objects.map((o) => (o.kind === 'path' && o.x === 6 ? { ...o, trash: 2 } : o)) };
  expect(trashIntervalMs(two, T0)).toBeCloseTo((base * TRASH_SLOWDOWN ** 2) / (1 - 2 * TRASH_PENALTY_PER_PIECE), 6);
});
it('a piece in a bin does not stretch the interval', () => {
  expect(trashIntervalMs(zoo([bin(5)]), T0)).toBe(base);
});
it('cleaning reschedules the next piece from the smaller pile', () => {
  const s = { ...zoo(), trashAt: T0 + 99 * HOUR_MS, objects: zoo().objects.map((o) => (o.kind === 'path' && o.x === 6 ? { ...o, trash: 3 } : o)) };
  const r = applyCommand(s, { type: 'cleanTrash', pathId: pathAt(s, 6).id }, T0);
  if (!r.ok) throw new Error(r.error);
  expect(r.state.trashAt).toBeNull();
  expect(advanceTime(r.state, T0).state.trashAt).toBe(T0 + base);
});
```
(The stretched case divides by `1 - 2%` because the two pieces also keep 2% of the visitors away; check against `trashPenalty` and adjust only that factor if the visitors formula differs.)

- [ ] **Step 2: Run** `pnpm exec vitest run src/game/trash.test.ts` — Expected: FAIL (`TRASH_SLOWDOWN` not exported; the interval unchanged).
- [ ] **Step 3: Implement:** `groundTrash` in `economy.ts` and `trashPenalty` built on it; `trashIntervalMs` returns `HOUR_MS * TRASH_VISITORS_PER_PIECE / visitors * TRASH_SLOWDOWN ** groundTrash(state)`; `cleanTrash` returns the cleaned state with `trashAt: null` (only on success); the constants with comments stating the 12-hour and 12-minute targets from the spec.
- [ ] **Step 4: Run** `pnpm exec vitest run src/game` — Expected: PASS after the `time.test.ts` literal is derived from the constants. Any other failure: read it, fix the cause, never weaken an assertion without reporting.
- [ ] **Step 5: Stage** the files above. No commit: the controller asks Alex.

### Task 2: Pin the targets, tune, recalibrate, document

**Files:**
- Modify: `src/sim/balance.test.ts` (new describe `trash curve`)
- Modify: `src/data/balance.ts` (only if the measurement moves the two constants)
- Regenerate: `src/data/xpTable.ts` (`pnpm simulate --calibrate`)
- Modify: `docs/game/how-the-game-works.md` (the "Szemét" rules and §14.2 point 2's trash sentence)

**Interfaces:**
- Consumes: `groundTrash`, `advanceTime`, `TRASH_SLOWDOWN` (Task 1).

- [ ] **Step 1: Write the tests** in `src/sim/balance.test.ts`. A helper takes a reference-player park at the end of its last session of `days`, clears every path tile and bin and `trashAt`, and returns `groundTrash` after `hours` of `advanceTime`:

```ts
function trashAfter(park: GameState, days: number, hours: number): number {
  const last = REFERENCE_PLAYER.sessions.at(-1)!;
  const from = SIM_EPOCH + (days - 1) * DAY_MS + last.startHour * HOUR_MS + last.minutes * MINUTE_MS;
  // clean: every path tile trash 0, every bin fill 0, trashAt null
  return groundTrash(advanceTime(advanceTime(clean, from).state, from + hours * HOUR_MS).state);
}
it('the late park gathers about 10 pieces in 12 hours away, 1 to 3 in a session', () => {
  expect(trashAfter(result.final, 60, 12)).toBeGreaterThanOrEqual(8);
  expect(trashAfter(result.final, 60, 12)).toBeLessThanOrEqual(12);
  expect(trashAfter(result.final, 60, 0.2)).toBeGreaterThanOrEqual(1);
  expect(trashAfter(result.final, 60, 0.2)).toBeLessThanOrEqual(3);
});
it('an early park gathers less, and a day and a half away stays well under the cap', () => {
  const early = simulateDetailed({ ...REFERENCE_PLAYER, days: 3 }).final;
  expect(trashAfter(early, 3, 12)).toBeLessThan(trashAfter(result.final, 60, 12));
  expect(trashAfter(result.final, 60, 36)).toBeLessThanOrEqual(15);
});
```

- [ ] **Step 2: Run** `pnpm exec vitest run src/sim/balance.test.ts -t "trash curve"` — Expected: PASS with Task 1's starting values, or FAIL with the measured counts. Print the six counts either way and record them.
- [ ] **Step 3: Tune** only `TRASH_VISITORS_PER_PIECE` and `TRASH_SLOWDOWN` until all four bounds hold; the bounds themselves never move. If no pair satisfies them, stop and report the counts.
- [ ] **Step 4: Recalibrate** `pnpm simulate --calibrate` (10+ min, background) — Expected: converges, rewrites `src/data/xpTable.ts`.
- [ ] **Step 5: Run** `pnpm exec vitest run src/sim`, then the full suite `pnpm test` (~8 min) — Expected: all PASS. A failing existing threshold: stop and report.
- [ ] **Step 6: Docs:** the "Szemét" rules in `docs/game/how-the-game-works.md` get the slowdown and the measured counts (with the test name as the query); §14.2 point 2's "a 30%-os plafonon áll" sentence marked as fixed by #38.
- [ ] **Step 7: Stage** the files. No commit: the controller asks Alex.
