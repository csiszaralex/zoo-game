# Stronger Shops That Open Later Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A shop's income per tile comes from the level it opens at, a 2×2 shop earns 1.5 times per tile, 14 new shop types open every 3 levels from 19 to 58, and the reference player swaps its shops up so every species is fielded within 2 days of unlocking.

**Architecture:** `src/data/shops.ts` keeps only id, unlock level, size and cycle per shop; `earn`, `cost` and `resale` are computed from `shopEarnPerTileHour(unlockLevel)` and constants in `src/data/balance.ts`. The new types get Kenney Fantasy Town composite models (`tools/models/import-props.ts`), SVG icons and Hungarian names. The reference player (`src/sim/referencePlayer.ts`) swaps its weakest one-tile shop when the swap pays back within 24 hours and it is not saving for a species.

**Tech Stack:** TypeScript, Vitest, React (build menu only through existing tables), gltf-transform (`pnpm import-props`), tsx (`tools/simulate.ts`).

**Spec:** `docs/superpowers/specs/2026-12-15-shop-curve-design.md`

> **Changed after measurement:** the 2-day target, `SHOP_GROWTH_LATE` = 1.05 and `MAX_UNLOCK_TO_FIELD_DAYS` = 2 below were dropped; see the spec's "Mérés után" and "Az átnézés után" sections. Task 4 was added after the final review.

## Global Constraints

- Per-tile hourly income of the 1×1 base rises strictly with the unlock level; a 2×2 shop earns `SHOP_BIG_BONUS` = 1.5 times the base per tile.
- Growth `SHOP_GROWTH_EARLY` up to the highest species `unlockLevel` (read from `ALL_SPECIES`, never written as 34), `SHOP_GROWTH_LATE` = 1.05 after it; the late growth must stay below the early one.
- The existing six shops keep their ids, unlock levels (2, 4, 7, 9, 12, 16), sizes and cycles; only `earn`, `cost` and `resale` change.
- Shops still earn regardless of visitors, attractiveness and trash, accruing at most `SHOP_ACCRUAL_CAP_MS`.
- No save migration (test phase).
- No existing balance threshold in `src/sim/balance.test.ts` is loosened. If one fails, stop and report the measured numbers (Alex decides). `MAX_UNLOCK_TO_FIELD_DAYS` goes from 5 to 2: that is the target, not a loosening.
- Comments and identifiers in English; `docs/game/how-the-game-works.md` and `docs/art/environment-assets.md` in Hungarian, no dash (– or —) inside a Hungarian sentence.
- Never add AI attribution anywhere. Subagents never commit.

## Review Focus

1. Rounding `earn` to whole coins must not break the strict per-tile rise or the 1.5 ratio for the cheap early shops (Task 1 tests compare the rounded `earn`, not only the formula).
2. A swap sells a shop: its uncollected income is lost (`sell`, `src/game/commands.ts`). The reference player must collect before it swaps (Task 3 Step 3; the reviewer checks the order in `swapShop`).
3. A new 2×2 model must not be taken for the restaurant, the gift shop, the breeding centre or the main building, and every 1×1 model must stand inside its tile (`props.test.ts` footprint test, plus Task 2's screenshot check).
4. Adding a species above level 34 (#69) moves the curve's break point; nothing may hard-code 34 (Task 1 test derives it from `ALL_SPECIES`).
5. The build menu card text (`valueInfo`, `build.earns`) shows the computed `earn` and the cycle for every new shop (Task 2 relies on the existing `i18n.test.ts` and `relevantStock.test.ts` coverage of every `ALL_SHOPS` id).

---

### Task 1: The income curve

**Files:**
- Modify: `src/data/balance.ts` (new constants with doc comments)
- Modify: `src/data/shops.ts` (table without `earn`/`cost`, new `shopEarnPerTileHour`, computed fields)
- Modify: `src/data/index.ts` (export `shopEarnPerTileHour`)
- Test: `src/data/data.test.ts` (the `getShop('toyBooth').earn` literal becomes a formula check; new describe `shop income curve`)

**Interfaces:**
- Produces: `SHOP_BASE_TILE_HOUR = 100`, `SHOP_GROWTH_EARLY = 1.06` (starting value, Task 3 tunes it), `SHOP_GROWTH_LATE = 1.05`, `SHOP_BIG_BONUS = 1.5`, `SHOP_PAYBACK_HOURS = 5` from `src/data`; `shopEarnPerTileHour(unlockLevel: number): number` = `SHOP_BASE_TILE_HOUR × EARLY^(min(L, Ls) − 2) × LATE^(max(0, L − Ls))`, Ls = highest `unlockLevel` in `ALL_SPECIES`.
- `ShopDef` unchanged in shape: `earn = round(shopEarnPerTileHour(L) × size² × (size === 2 ? SHOP_BIG_BONUS : 1) × periodMs / HOUR_MS)`, `cost = round(hourly earn × SHOP_PAYBACK_HOURS)`, `resale = resaleOf(cost)`. (`SHOP_PAYBACK_HOURS` 5 keeps the feeding station at 500 coins, today's price.)

- [ ] **Step 1: Write the failing tests** in `src/data/data.test.ts`:

```ts
describe('shop income curve', () => {
  const lastSpecies = Math.max(...ALL_SPECIES.map((s) => s.unlockLevel));
  const perTileHour = (s: ShopDef) => (s.earn / (s.periodMs / HOUR_MS)) / (s.size * s.size);
  const base = (s: ShopDef) => perTileHour(s) / (s.size === 2 ? SHOP_BIG_BONUS : 1);
  const byLevel = [...ALL_SHOPS].sort((a, b) => a.unlockLevel - b.unlockLevel);
  it('the 1x1 base per tile rises with the unlock level', () => {
    for (let i = 1; i < byLevel.length; i++) expect(base(byLevel[i]!), byLevel[i]!.id).toBeGreaterThan(base(byLevel[i - 1]!));
  });
  it('a 2x2 shop earns 1.5 times the base per tile', () => {
    for (const s of ALL_SHOPS.filter((d) => d.size === 2))
      expect(perTileHour(s) / shopEarnPerTileHour(s.unlockLevel), s.id).toBeCloseTo(SHOP_BIG_BONUS, 2);
  });
  it('the growth slows after the last species', () => {
    const f = shopEarnPerTileHour;
    expect(f(lastSpecies + 1) / f(lastSpecies)).toBeLessThan(f(lastSpecies) / f(lastSpecies - 1));
  });
  it('a shop pays its price back in SHOP_PAYBACK_HOURS', () => {
    for (const s of ALL_SHOPS) expect(s.cost, s.id).toBe(Math.round((s.earn * HOUR_MS * SHOP_PAYBACK_HOURS) / s.periodMs));
  });
});
```
The old `expect(getShop('toyBooth').earn).toBe(65)` becomes `expect(getShop('toyBooth').earn).toBe(Math.round(shopEarnPerTileHour(4) * 0.75))`.

- [ ] **Step 2: Run** `node node_modules/vitest/vitest.mjs run src/data/data.test.ts` — Expected: FAIL (`shopEarnPerTileHour` not exported).
- [ ] **Step 3: Implement** the constants, `shopEarnPerTileHour` and the computed table. Doc comments name the spec's rules (1×1 base, 1.5 bonus, break at the last species) and point to the test describe `shop income curve`, not to numbers.
- [ ] **Step 4: Run** `node node_modules/vitest/vitest.mjs run src/data src/game src/ui` — Expected: PASS. A failure in a test that pinned an old shop value: derive it from `getShop`, never weaken it. Then `node node_modules/vitest/vitest.mjs run src/sim` — Expected: may fail only on "the committed xp table is fresh" and the unlock-to-field gap; record any other failure with its numbers in the report (Task 3 recalibrates).
- [ ] **Step 5: Stage** the files. No commit: the controller asks Alex.

### Task 2: Fourteen new shop types

**Files:**
- Modify: `src/data/shops.ts` (14 rows)
- Modify: `src/i18n/hu.ts` (`shop.<id>` and `desc.shop.<id>`)
- Create: `public/icons/<icon>.svg` × 14; Modify: `src/ui/icons.ts` (`ICON_NAMES`, `DEF_ICONS.shop`)
- Modify: `tools/models/import-props.ts` (`COMPOSITES`), `src/render/props.ts` (`PROPS` rows), `src/render/objectProps.ts` (`SHOP_PROPS`); generated `public/props/<kind>.glb` via `pnpm import-props`
- Modify: `docs/art/environment-assets.md` (shop table)
- Test: `src/data/data.test.ts`

**Interfaces:**
- Consumes: the computed table of Task 1 (new rows carry only `id`, `unlockLevel`, `periodMs`, `size`).

The rows (proposal; Alex may rename):

| Level | id | Size | Cycle | hu name |
| --- | --- | --- | --- | --- |
| 19 | `popcornStand` | 1 | 80 min | Pattogatott kukoricás |
| 22 | `cafe` | 2 | 180 min | Kávézó |
| 25 | `iceCreamCart` | 1 | 95 min | Fagylaltos kocsi |
| 28 | `bakery` | 2 | 195 min | Pékség |
| 31 | `balloonStand` | 1 | 110 min | Lufiárus |
| 34 | `pizzeria` | 2 | 210 min | Pizzéria |
| 37 | `cottonCandy` | 1 | 125 min | Vattacukros |
| 40 | `toyStore` | 2 | 225 min | Játékáruház |
| 43 | `photoBooth` | 1 | 140 min | Fotóstand |
| 46 | `bookshop` | 2 | 240 min | Könyvesbolt |
| 49 | `hotDogStand` | 1 | 155 min | Hot dogos |
| 52 | `safariShop` | 2 | 240 min | Szafaribolt |
| 55 | `coffeeKiosk` | 1 | 170 min | Kávés kioszk |
| 58 | `iceCreamParlour` | 2 | 240 min | Fagylaltozó |

- [ ] **Step 1: Write the failing test** in `src/data/data.test.ts`:

```ts
it('from level 16 a new shop type opens at most 3 levels after the previous one, up to level 58', () => {
  const levels = ALL_SHOPS.map((s) => s.unlockLevel).filter((l) => l >= 16).sort((a, b) => a - b);
  for (let i = 1; i < levels.length; i++) expect(levels[i]! - levels[i - 1]!).toBeLessThanOrEqual(3);
  expect(levels.at(-1)).toBeGreaterThanOrEqual(58);
});
```
- [ ] **Step 2: Run** it — Expected: FAIL (last level 16).
- [ ] **Step 3: Add the rows.** Then run `node node_modules/vitest/vitest.mjs run src/i18n src/ui src/render` — Expected: FAIL in `i18n.test.ts`, `icons.test.ts`, `relevantStock.test.ts`, `props.test.ts` for every new id. These failures are the checklist.
- [ ] **Step 4: Names and descriptions** in `src/i18n/hu.ts` (one short sentence each, like `desc.shop.giftShop`).
- [ ] **Step 5: Icons:** 24×24 viewBox SVGs in the style of `public/icons/gift.svg` and `fries.svg` (flat fills, the same palette, no strokes thinner than 1.2), one per type, added to `ICON_NAMES` and `DEF_ICONS.shop`.
- [ ] **Step 6: Models:** one `COMPOSITES` entry per type from Fantasy Town parts (`model-trial/assets/fantasy-town-kit/Models/GLB format/`; read only `.glb` files there). 1×1 types are stalls and carts (`stall`, `stall-red`, `stall-green`, `cart`, `cart-high`, `stall-stool`, `stall-bench`, `lantern`, `banner-*`, `overhang`, `poles`); 2×2 types are two-cell houses laid out like `restaurant` and `gift-shop` with a different wall set, roof and decoration each. No two shops may share the same parts list. If colour variants of town parts are needed, check first whether `recolor` works on the baked colour map; if it does not, distinguish by parts, not by extending the importer. Then the `PROPS` rows with placeholder numbers, `pnpm import-props`, and the printed numbers into the rows; `SHOP_PROPS` entries; the shop table in `docs/art/environment-assets.md`.
- [ ] **Step 7: Run** `node node_modules/vitest/vitest.mjs run src/data src/i18n src/ui src/render` — Expected: PASS.
- [ ] **Step 8: Screenshot check (controller):** on the localhost dev save, place every new shop next to the restaurant, the gift shop and the breeding centre and look at them at laptop size. Every new model reads as its name, and none is taken for another building.
- [ ] **Step 9: Stage** the files (the generated `.glb` files included). No commit: the controller asks Alex.

### Task 3: Swaps, the 2-day target, tuning, recalibration, docs

**Files:**
- Modify: `src/sim/referencePlayer.ts` (new `swapShop`, called after `buildShop` in `step`)
- Modify: `src/sim/balance.test.ts` (`MAX_UNLOCK_TO_FIELD_DAYS` = 2; swap tests)
- Modify: `src/data/balance.ts` (only `SHOP_GROWTH_EARLY`, from the measurement)
- Regenerate: `src/data/xpTable.ts` (`pnpm simulate --calibrate`)
- Modify: `docs/game/how-the-game-works.md` (4. fejezet bolttábla with every shop, computed numbers; 13. fejezet results; 14.2 point 2)

**Interfaces:**
- Consumes: `ALL_SHOPS`, `getShop`, `SHOP_GROWTH_EARLY` (Task 1), the new rows (Task 2); `savingFor()` (existing, `ReferencePlayer`).
- Produces: `SHOP_SWAP_PAYBACK_HOURS = 24` (module constant in `referencePlayer.ts`).

- [ ] **Step 1: Write the failing tests** in `src/sim/balance.test.ts`, describe `reference player economy`:

```ts
it('swaps its old shops for newer ones', () => {
  const shops = result.final.objects.filter((o) => o.kind === 'shop');
  const best = ALL_SHOPS.filter((s) => s.size === 1 && s.unlockLevel <= result.final.level).sort((a, b) => b.unlockLevel - a.unlockLevel)[0]!;
  expect(shops.some((o) => o.defId === best.id)).toBe(true);
  expect(shops.every((o) => getShop(o.defId).unlockLevel > 16)).toBe(true);
});
```
and `MAX_UNLOCK_TO_FIELD_DAYS = 2`.
- [ ] **Step 2: Run** `node node_modules/vitest/vitest.mjs run src/sim/balance.test.ts -t "reference player economy"` — Expected: FAIL (no swaps; gap above 2 days).
- [ ] **Step 3: Implement `swapShop(now: number): void`:** returns if `savingFor()` is defined; takes the one-tile shop with the lowest hourly income and the best unlocked one-tile type (`shopScore`); swaps when the best is better and `best.cost − getShop(old).resale ≤ (hourly(best) − hourly(old)) × SHOP_SWAP_PAYBACK_HOURS` and the coins cover `best.cost − resale`; it collects the old shop first if anything is pending, then `sell`, then `place` on the same tile (and `placeBin` as `buildShop` does). One swap per step.
- [ ] **Step 4: Tune:** raise `SHOP_GROWTH_EARLY` in 0.01 steps from 1.06 until the gap test passes; stop at the first value that passes. If it would reach `SHOP_GROWTH_LATE` or above, or 1.15 does not pass, stop and report the gaps per value. Record per value: the largest gap, the shops' share of all coins earned on day 60 (shop collects / all collects, from `simulateDetailed` events), coins at the end of day 60.
- [ ] **Step 5: Recalibrate** `pnpm simulate --calibrate` (background, 10+ min) — Expected: converges, rewrites `src/data/xpTable.ts`.
- [ ] **Step 6: Run** `node node_modules/vitest/vitest.mjs run src/sim`, then the full suite (~8 min) — Expected: all PASS. A failing existing threshold: stop and report.
- [ ] **Step 7: Docs:** the 4. fejezet shop table lists all 20 shops with level, price, income, cycle, size, coins per hour, and states the rule (1×1 base, 1.5 bonus, break at the last species, payback hours) with `src/data/shops.ts:shopEarnPerTileHour` as the source. The 13. fejezet gets the new run's numbers; 14.2 point 2 gets the measured shop share.
- [ ] **Step 8: Stage** the files. No commit: the controller asks Alex.

### Task 4: Shop limit and review fixes

**Files:**
- Modify: `src/data/balance.ts` (`SHOP_TILES_MAX = 14`, `SHOP_TILES_BASE = 2`, `SHOP_TILES_LEVELS = 3`; tuning constants only if the share test needs it)
- Modify: `src/data/shops.ts` (every `periodMs` divides `SHOP_ACCRUAL_CAP_MS`)
- Modify: `src/game/` (new `shopTileLimit(level: number): number` and `shopTilesUsed(state): number` next to the other economy rules; `place` of a shop fails with `'shopLimit'` when `used + size² > limit`)
- Modify: `src/i18n/hu.ts` (the `shopLimit` reason; the shop tab counter), `src/ui/BuildMenu.tsx` (counter on the shop tab, following the tab's existing header pattern)
- Modify: `src/sim/referencePlayer.ts` (`SHOP_SWAP_PAYBACK_HOURS = 48`; `buildShop` respects the limit)
- Modify: `tools/models/import-props.ts`, `src/render/palette` file that holds `PALETTE` (own roof colour entries instead of the car colours; `buildProp` comment mentions scale), `src/render/objectProps.ts` (footprint comment)
- Modify: `docs/game/how-the-game-works.md`, `docs/art/environment-assets.md`, the spec (fix the sentences the review found), `tools/simulate.ts` (`report()` prints the shop share and the largest unlock-to-field gap)
- Test: `src/data/data.test.ts`, `src/game/*.test.ts` (the limit), `src/sim/balance.test.ts`

- [ ] **Step 1: Failing tests:** every shop's `periodMs` divides `SHOP_ACCRUAL_CAP_MS`; the 1×1 base of the *capped daily* income (`floor(SHOP_ACCRUAL_CAP_MS / periodMs) × earn`, per tile, without the 2×2 bonus) rises with the unlock level; `shopTileLimit(2) = 2`, `(12) = 6`, `(36) = 14`, `(60) = 14`; placing a shop over the limit fails with `shopLimit` and changes nothing, a 2×2 counts 4; the swap test asserts no one-tile shop is more than one 1×1 tier behind the best unlocked one.
- [ ] **Step 2: Run** them — Expected: FAIL.
- [ ] **Step 3: Implement.** New cycles: the nearest divisor of 720 min to today's value, keeping the order (later shop, longer or equal cycle).
- [ ] **Step 4: Run** `src/data src/game src/ui src/i18n src/render` — Expected: PASS.
- [ ] **Step 5: Measure** the shop share on seeds 1–3 (`pnpm simulate` now prints it). If it leaves 20–35%, tune `SHOP_GROWTH_EARLY` / `SHOP_GROWTH_LATE` (early > late) and report the table; never move the test bounds.
- [ ] **Step 6: Recalibrate**, `src/sim`, full suite, tsc, lint.
- [ ] **Step 7: Docs:** the 3.3 table (cycles, the limit, the capped-daily rule), §13 (the swap rule and the limit), the minors of the review (the "mindig többet hoz" sentence on a 1×1 basis, the stale 150 ezer, the sign sentence in environment-assets, the save sentence in the spec).
- [ ] **Step 8: Stage.** No commit: the controller asks Alex.
