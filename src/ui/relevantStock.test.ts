import { describe, expect, it } from 'vitest';
import { ALL_DECORATIONS, ALL_HABITATS, ALL_SHOPS, ALL_STOCK, BREEDING_CENTRE, SPECIES_WITH_MODEL } from '../data';
import { createNewGame } from '../game';
import { hu } from '../i18n/hu';
import { knownStock, relevantStock } from './relevantStock';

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

describe('knownStock', () => {
  it('is what the level can use, plus anything the stock already holds (an imported save)', () => {
    const state = { ...createNewGame(0, 'p1', 1) };
    expect(knownStock(state)).toEqual(['water', 'grass']);
    expect(knownStock({ ...state, stock: { ...state.stock, fish: 5 } })).toEqual(['water', 'grass', 'fish']);
  });
});

describe('build descriptions', () => {
  it('every buildable item has a Hungarian description', () => {
    const items = [
      ...ALL_HABITATS.map((d) => `desc.habitat.${d.id}`),
      ...ALL_SHOPS.map((d) => `desc.shop.${d.id}`),
      ...ALL_DECORATIONS.map((d) => `desc.decor.${d.id}`),
      `desc.centre.${BREEDING_CENTRE.id}`,
    ];
    for (const key of items) expect(hu, key).toHaveProperty([key]);
  });
});
