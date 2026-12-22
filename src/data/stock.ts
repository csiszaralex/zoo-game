import type { StockDef } from './types';

/** In display order (HUD stock pills, stock panel): water first, since every species drinks it. */
export const ALL_STOCK: readonly StockDef[] = [
  { id: 'water', price: 1, baseCapacity: 400 },
  { id: 'grass', price: 3, baseCapacity: 200 },
  { id: 'meat', price: 6, baseCapacity: 200 },
  { id: 'grain', price: 4, baseCapacity: 200 },
  { id: 'fish', price: 5, baseCapacity: 200 },
  { id: 'fruit', price: 5, baseCapacity: 200 },
];

/** The amounts the stock panel sells at once, ascending, with their bulk discount (#41). */
export const STOCK_PACKS: readonly { amount: number; discountPercent: number }[] = [
  { amount: 10, discountPercent: 0 },
  { amount: 50, discountPercent: 10 },
  { amount: 200, discountPercent: 25 },
];

/** The discount on buying `amount` units at once: that of the largest pack it reaches, on the whole purchase. */
export function stockDiscountPercent(amount: number): number {
  return STOCK_PACKS.findLast((p) => p.amount <= amount)?.discountPercent ?? 0;
}
