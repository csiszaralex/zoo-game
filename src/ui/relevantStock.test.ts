import { describe, expect, it } from 'vitest';
import { ALL_DECORATIONS, ALL_HABITATS, ALL_SHOPS, ALL_STOCK, BREEDING_CENTRE, SPECIES_WITH_MODEL, getSpecies } from '../data';
import { careStockNeed, createNewGame } from '../game';
import { hu } from '../i18n/hu';
import { testAnimal, testHabitat } from '../game/testAnimal';
import { knownStock, lowStock, relevantStock } from './relevantStock';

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

describe('lowStock', () => {
  const stock = createNewGame(0, 'p1', 1).stock;
  const zebras = (id: number) => testHabitat(id, [testAnimal(id * 10, 'zebra', 'm'), testAnimal(id * 10 + 1, 'zebra', 'f')]);

  it('names what the animals eat and drink once it is less than a round at half empty meters, over all habitats', () => {
    const units = (care: 'feed' | 'water') => 2 * careStockNeed(getSpecies('zebra'), 2, care, 0.5)!.units;
    const objects = [zebras(1), zebras(2)];
    const enough = { ...stock, grass: units('feed'), water: units('water') };
    expect(lowStock({ objects, stock: enough })).toEqual(new Set());
    expect(lowStock({ objects, stock: { ...enough, grass: enough.grass - 1 } })).toEqual(new Set(['grass']));
    expect(lowStock({ objects, stock: { ...enough, water: enough.water - 1 } })).toEqual(new Set(['water']));
  });

  it('is silent about what no animal of the park uses', () => {
    expect(lowStock({ objects: [testHabitat(1, [])], stock })).toEqual(new Set());
    expect(lowStock({ objects: [zebras(1)], stock }).has('fish')).toBe(false);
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
