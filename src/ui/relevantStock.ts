import { ALL_STOCK, SPECIES_WITH_MODEL, type StockItem } from '../data';

/** Stock items the player can use at this level: the feed of every unlocked species that has a model, plus water. */
export function relevantStock(level: number): StockItem[] {
  const used = new Set<StockItem>(['water']);
  for (const s of SPECIES_WITH_MODEL) if (s.unlockLevel <= level) used.add(s.feed);
  return ALL_STOCK.map((s) => s.id).filter((id) => used.has(id));
}
