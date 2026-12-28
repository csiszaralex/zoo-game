import { ALL_STOCK, SPECIES_WITH_MODEL, getSpecies, type StockItem } from '../data';
import { careStockNeed, type GameState } from '../game';

/** Stock items the player can use at this level: the feed of every unlocked species that has a model, plus water. */
export function relevantStock(level: number): StockItem[] {
  const used = new Set<StockItem>(['water']);
  for (const s of SPECIES_WITH_MODEL) if (s.unlockLevel <= level) used.add(s.feed);
  return ALL_STOCK.map((s) => s.id).filter((id) => used.has(id));
}

/** Stock items the stock panel lists: those the level can use (relevantStock) and any the stock already holds. */
export function knownStock(state: GameState): StockItem[] {
  const usable = new Set(relevantStock(state.level));
  return ALL_STOCK.map((s) => s.id).filter((id) => usable.has(id) || state.stock[id] > 0);
}

/** How empty the meters are in the round of care the stock should cover (lowStock). */
const USUAL_EMPTINESS = 0.5;

/** Stock items that would not last one round of feeding and watering the park's animals, their meters half empty. An item no animal here uses is never low. */
export function lowStock({ objects, stock }: Pick<GameState, 'objects' | 'stock'>): Set<StockItem> {
  const round = new Map<StockItem, number>();
  for (const o of objects) {
    const first = o.kind === 'habitat' ? o.animals[0] : undefined;
    if (o.kind !== 'habitat' || !first) continue;
    for (const care of ['feed', 'water'] as const) {
      const need = careStockNeed(getSpecies(first.speciesId), o.animals.length, care, USUAL_EMPTINESS);
      if (need) round.set(need.item, (round.get(need.item) ?? 0) + need.units);
    }
  }
  return new Set([...round].filter(([item, units]) => stock[item] < units).map(([item]) => item));
}
