import { describe, expect, it } from 'vitest';
import {
  ALL_DECORATIONS,
  ALL_HABITATS,
  ALL_SHOPS,
  ALL_SPECIES,
  ALL_STOCK,
  BREEDING,
  CARE_TYPES,
  getDecoration,
  getHabitat,
  getShop,
  getSpecies,
  getStock,
} from './index';

const MIN = 60_000;
const FEED_TYPES = ['grass', 'meat', 'grain', 'fish', 'fruit'];

function unique(ids: readonly string[]): boolean {
  return new Set(ids).size === ids.length;
}

describe('definition data', () => {
  it('has the 34 quadruped species of docs/art/animal-models.md section A', () => {
    expect(ALL_SPECIES).toHaveLength(34);
  });

  it('has the 8 habitat types', () => {
    expect(ALL_HABITATS.map((h) => h.id).sort()).toEqual(
      ['arctic', 'desert', 'forest', 'jungle', 'meadow', 'rocky', 'savanna', 'swamp']);
  });

  it('every species suggests an existing habitat that unlocks no later than the species', () => {
    for (const s of ALL_SPECIES) expect(getHabitat(s.habitat).unlockLevel, s.id).toBeLessThanOrEqual(s.unlockLevel);
  });

  it('all ids are unique within each category', () => {
    expect(unique(ALL_SPECIES.map((d) => d.id))).toBe(true);
    expect(unique(ALL_HABITATS.map((d) => d.id))).toBe(true);
    expect(unique(ALL_SHOPS.map((d) => d.id))).toBe(true);
    expect(unique(ALL_DECORATIONS.map((d) => d.id))).toBe(true);
    expect(unique(ALL_STOCK.map((d) => d.id))).toBe(true);
  });

  // The model key is checked against MODELS in src/render/models.test.ts (with PENDING_MODELS from src/data/models.ts),
  // so data stays free of render imports.
  it('every species references an existing feed type', () => {
    for (const s of ALL_SPECIES) {
      expect(FEED_TYPES).toContain(s.feed);
      expect(s.maxAdults).toBeGreaterThanOrEqual(2);
      expect(s.maxAdults).toBeLessThanOrEqual(6);
      expect(ALL_STOCK.map((x) => x.id)).toContain(s.feed);
    }
  });

  // Water may outlast food (a camel drinks rarely), so only cuddle first and feed before groom are kept.
  it('drain order: cuddle drains first, feed before groom', () => {
    for (const s of ALL_SPECIES) {
      const d = s.drainMs;
      expect(d.cuddle).toBeLessThan(d.water);
      expect(d.cuddle).toBeLessThan(d.feed);
      expect(d.feed).toBeLessThan(d.groom);
    }
  });

  it('zebra matches the original numbers', () => {
    const z = getSpecies('zebra');
    expect(z.unlockLevel).toBe(1);
    expect(z.cost).toBe(80);
    expect(z.drainMs.feed).toBe(90 * MIN);
    expect(z.drainMs.water).toBe(45 * MIN);
    expect(z.drainMs.groom).toBe(120 * MIN);
    expect(z.drainMs.cuddle).toBe(5 * MIN);
    expect(z.feedUnits).toBe(1);
    expect(z.waterUnits).toBe(2);
  });

  it('has at least one unlockable item at level 1 in each category', () => {
    for (const list of [ALL_SPECIES, ALL_HABITATS, ALL_DECORATIONS]) {
      expect(list.some((d) => d.unlockLevel === 1)).toBe(true);
    }
    expect(ALL_STOCK.length).toBeGreaterThan(0);
  });

  it('lookups return the definition and throw on unknown ids', () => {
    expect(getSpecies('wolf').feed).toBe('meat');
    expect(getHabitat('meadow').size).toBe(2);
    expect(getShop('toyBooth').earn).toBe(65);
    expect(getDecoration('bench').pathOnly).toBe(true);
    expect(getStock('water').price).toBe(1);
    expect(() => getSpecies('dragon')).toThrow();
    expect(() => getHabitat('dragon')).toThrow();
    expect(() => getShop('dragon')).toThrow();
    expect(() => getDecoration('dragon')).toThrow();
    expect(() => getStock('dragon' as never)).toThrow();
  });

  it('resale is 20% of cost and care xp covers every care type', () => {
    for (const d of [...ALL_SPECIES, ...ALL_HABITATS, ...ALL_SHOPS, ...ALL_DECORATIONS]) {
      expect(d.resale).toBe(Math.floor(d.cost * 0.2));
    }
    for (const s of ALL_SPECIES) {
      for (const c of CARE_TYPES) expect(s.xp[c]).toBeGreaterThan(0);
    }
  });
});

describe('big shops and decorations', () => {
  it('big shops and decorations have their sizes', () => {
    const size = (id: string) => (ALL_SHOPS.find((d) => d.id === id) ?? ALL_DECORATIONS.find((d) => d.id === id))?.size;
    expect([size('restaurant'), size('giftShop'), size('statue'), size('treeGroup'), size('pond')]).toEqual([2, 2, 2, 2, 3]);
  });
});

describe('breeding numbers', () => {
  it('every rarity from 1 to 4 is used, and it is not tied to the unlock level', () => {
    expect(new Set(ALL_SPECIES.map((s) => s.rarity))).toEqual(new Set([1, 2, 3, 4]));
    expect(getSpecies('cheetah').rarity).toBe(4);
    expect(getSpecies('lion').rarity).toBe(2);
  });

  it('every per-rarity table has four entries and the rarest species never breed on their own', () => {
    for (const table of [BREEDING.spontaneousMeanMs, BREEDING.pairMs, BREEDING.pairChance, BREEDING.growMs]) expect(table).toHaveLength(4);
    expect(BREEDING.spontaneousMeanMs[3]).toBe(Infinity);
  });
});

describe('drain times', () => {
  it('follow the species', () => {
    const MIN = 60_000;
    expect(getSpecies('camel').drainMs.water).toBe(480 * MIN);
    expect(getSpecies('bactrian_camel').drainMs.water).toBe(480 * MIN);
    expect(getSpecies('hippo').drainMs.water).toBeLessThan(150 * MIN);
    expect(getSpecies('panda').drainMs.feed).toBeLessThan(300 * MIN);
    expect(getSpecies('tiger').feedUnits).toBe(4);
    expect(getSpecies('lion').feedUnits).toBe(4);
  });
});
