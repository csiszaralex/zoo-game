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
