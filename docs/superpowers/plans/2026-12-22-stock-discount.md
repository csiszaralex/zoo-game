# Cheaper Stock in Bulk Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Buying 50 units of a stock item at once is 10% cheaper per unit and 200 units 25% cheaper, and the buttons show it.

**Architecture:** One table in `src/data/stock.ts` holds the packs and their discounts. `stockCost` applies it, so `buyStock`, the panel and the reference player see the same price. The panel renders one button per pack.

**Tech Stack:** TypeScript, React 19, Tailwind v4, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-22-stock-discount-design.md`

## Global Constraints

- Packs: 10 (0%), 50 (10%), 200 (25%). The discount covers the whole purchase; the total is rounded to a whole coin.
- Unit prices, base capacities and storage capacities do not change.
- No threshold in `src/sim/balance.test.ts` changes. If one fails, stop and report the measured numbers (Alex decides).
- Comments and identifiers in English; UI texts and `docs/game` in Hungarian, no dash inside a Hungarian sentence.

## Review Focus

1. Amounts between the packs (49, 51, 199, 201; the reference player buys these): the largest pack not above the amount sets the discount.
2. Tiny amounts (1 unit of water): full price, never 0 coins.
3. +200 with a non-empty base stock of food: the button is disabled with the `stockFull` reason, nothing is charged.
4. Coins enough at the discounted price but not at full price: the purchase succeeds.
5. Three buttons in the 22rem panel with the longest price (meat, 900): no overflow or clipped text.

---

### Task 1: Discounted packs

**Files:**
- Modify: `src/data/stock.ts`, `src/data/index.ts` (table and its export)
- Modify: `src/game/economy.ts` (`stockCost`)
- Modify: `src/ui/StockPanel.tsx`, `src/i18n/hu.ts`
- Modify: `docs/game/how-the-game-works.md` (5.4 and the "Készlet" panel line)
- Test: `src/game/economy.test.ts` (`describe('stockCost')`), `src/game/commands.test.ts` (`describe('buyStock')`)

**Interfaces:**
- Produces: `STOCK_PACKS: readonly { amount: number; discountPercent: number }[]`, ascending by amount; `stockDiscountPercent(amount: number): number` in `src/data/stock.ts`; `stockCost(item, amount)` keeps its signature.

- [ ] **Step 1: Write the failing tests**

`economy.test.ts`, replacing the "is the unit price times the amount" test's name with "is the discounted price buyStock charges" (its two assertions stay):

```ts
it.each([
  ['water', 10, 10], ['water', 50, 45], ['water', 200, 150],
  ['grass', 10, 30], ['grass', 50, 135], ['grass', 200, 450],
  ['meat', 10, 60], ['meat', 50, 270], ['meat', 200, 900],
  ['water', 1, 1], ['grass', 49, 147], ['grass', 51, 138], ['grass', 199, 537], ['grass', 201, 452],
] as const)('%s x %i costs %i', (item, amount, coins) => {
  expect(stockCost(item, amount)).toBe(coins);
});
```

`commands.test.ts`:

```ts
it('a bulk purchase needs only the discounted price', () => {
  const s = { ...fresh(), coins: 900 };
  expect(ok(s, { type: 'buyStock', item: 'meat', amount: 200 }).coins).toBe(0);
  expect(applyCommand({ ...s, coins: 899 }, { type: 'buyStock', item: 'meat', amount: 200 }, NOW)).toEqual({ ok: false, error: 'notEnoughCoins' });
});
it('a 200 pack does not fit on top of any food without a storage', () => {
  const s = ok({ ...fresh(), coins: 5000 }, { type: 'buyStock', item: 'meat', amount: 10 });
  expect(applyCommand(s, { type: 'buyStock', item: 'meat', amount: 200 }, NOW)).toEqual({ ok: false, error: 'stockFull' });
});
```

- [ ] **Step 2: Run** `node node_modules/vitest/vitest.mjs run src/game/economy.test.ts src/game/commands.test.ts`. Expected: FAIL on the discounted rows and on "needs only the discounted price"; the `stockFull` test passes already (a guard).
- [ ] **Step 3: Implement** the table, `stockDiscountPercent` (the `discountPercent` of the largest pack whose amount is at most `amount`, else 0) and `stockCost` = `Math.round(price * amount * (100 - percent) / 100)`.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: The panel.** `BUY_AMOUNTS` goes; the buttons map over `STOCK_PACKS`. Each button has two lines: the amount with, when discounted, the badge from the new text `'stockPanel.discount': '−{percent}%'`; under it the `Price`. Command and `blockedReason` stay as they are.
- [ ] **Step 6: Look at it** in the game (`pnpm dev`, viewport 1536 wide): Készlet panel, every item, buttons enabled and disabled. Expected: nothing overflows, the badge is readable, +50 grass charges 135.
- [ ] **Step 7: Docs.** 5.4: the pack table, `STOCK_PACKS` and `stockCost` in place of the `BUY_AMOUNTS` sentence, and that +200 food needs an empty stock or a storage. The panel line: +10, +50 and +200 with the discount.
- [ ] **Step 8: Run** the full suite (`node node_modules/vitest/vitest.mjs run`), `node node_modules/typescript/bin/tsc -b --noEmit`, `pnpm lint`. Expected: all pass, including the XP table freshness. A failing balance test: stop and report.
- [ ] **Step 9: Stage** the files. No commit: Alex approves it first.
