import { describe, expect, it } from 'vitest';
import { ALL_STOCK, SPECIES_WITH_MODEL } from '../data';
import { relevantStock } from './relevantStock';

describe('relevantStock', () => {
  it('is only water before any species is unlocked', () => {
    expect(relevantStock(0)).toEqual(['water']);
  });

  it('adds the feed of the species unlocked at level 1 (the zebra eats grass) and nothing else', () => {
    expect(relevantStock(1)).toEqual(['water', 'grass']);
  });

  it('adds a feed only at the level of the first species with a model that eats it', () => {
    const levels = SPECIES_WITH_MODEL.filter((s) => s.feed === 'fruit').map((s) => s.unlockLevel);
    expect(levels.length).toBeGreaterThan(0);
    const first = Math.min(...levels);
    expect(relevantStock(first - 1)).not.toContain('fruit');
    expect(relevantStock(first)).toContain('fruit');
  });

  it('at a high level lists every stock item a playable species eats, in ALL_STOCK order, without duplicates', () => {
    const eaten = new Set<string>(['water', ...SPECIES_WITH_MODEL.map((s) => s.feed)]);
    expect(relevantStock(999)).toEqual(ALL_STOCK.map((s) => s.id).filter((id) => eaten.has(id)));
  });
});
