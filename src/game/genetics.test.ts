import { describe, expect, it } from 'vitest';
import { ALL_SPECIES, BREEDING, getSpecies, liveGenesOf, type GeneDef } from '../data';
import { animalAttractiveness, animalResale, cubVariantChances, inheritGenes, visibleVariant } from './genetics';
import { createNewGame } from './newGame';
import { testAnimal } from './testAnimal';
import { pairFee } from './time';
import type { Animal, GameState } from './types';

const gene = (id: string, over: Partial<GeneDef> = {}): GeneDef => ({
  id,
  speciesId: 'zebra',
  dominant: false,
  carrierChance: 0,
  priority: 0,
  textureReady: true,
  ...over,
});
const GOLD = gene('gold');
const zebra = (id: number, sex: 'm' | 'f', genes: Animal['genes']): Animal => ({ ...testAnimal(id, 'zebra', sex), genes });

describe('inheritGenes', () => {
  it('two carriers have about a quarter variant and half carrier cubs', () => {
    let state: GameState = createNewGame(0, 'p1', 7);
    const counts = [0, 0, 0];
    for (let i = 0; i < 400; i++) {
      const r = inheritGenes(state, zebra(1, 'f', { gold: 1 }), zebra(2, 'm', { gold: 1 }), [GOLD]);
      state = r.state;
      counts[r.genes.gold!]! += 1;
    }
    expect(counts[2]! / 400).toBeGreaterThan(0.2);
    expect(counts[2]! / 400).toBeLessThan(0.3);
    expect(counts[1]! / 400).toBeGreaterThan(0.4);
    expect(counts[1]! / 400).toBeLessThan(0.6);
  });

  it('a variant and a clear parent always give a carrier; a missing gene counts as no copy', () => {
    const r = inheritGenes(createNewGame(0, 'p1', 1), zebra(1, 'f', { gold: 2 }), zebra(2, 'm', {}), [GOLD]);
    expect(r.genes).toEqual({ gold: 1 });
  });
});

describe('visibleVariant', () => {
  it('a recessive gene shows with two copies, a dominant one with one; the lower priority wins', () => {
    const black = gene('black', { dominant: true, priority: 1 });
    expect(visibleVariant(zebra(1, 'f', { gold: 1 }), [GOLD])).toBeNull();
    expect(visibleVariant(zebra(1, 'f', { gold: 2 }), [GOLD])).toBe(GOLD);
    expect(visibleVariant(zebra(1, 'f', { black: 1 }), [GOLD, black])).toBe(black);
    expect(visibleVariant(zebra(1, 'f', { gold: 2, black: 1 }), [GOLD, black])).toBe(GOLD);
  });

  it('a zebra bought before its gene was in play (no goldenZebra key) shows no variant', () => {
    expect(liveGenesOf('zebra').map((g) => g.id)).toEqual(['goldenZebra']);
    expect(visibleVariant(zebra(1, 'f', {}), liveGenesOf('zebra'))).toBeNull();
  });
});

describe('value of cubs and variants', () => {
  const base = getSpecies('zebra');
  const cub = { ...zebra(1, 'f', {}), adultAt: 100 };

  it('a cub draws 1.5 times the visitors, a variant twice, a variant cub three times', () => {
    expect(animalAttractiveness(zebra(1, 'f', {}), 0, [GOLD])).toBe(base.attractiveness);
    expect(animalAttractiveness(cub, 50, [GOLD])).toBe(base.attractiveness * BREEDING.cubAttractivenessRate);
    expect(animalAttractiveness(cub, 100, [GOLD])).toBe(base.attractiveness);
    expect(animalAttractiveness(zebra(1, 'f', { gold: 2 }), 0, [GOLD])).toBe(base.attractiveness * 2);
    expect(animalAttractiveness({ ...cub, genes: { gold: 2 } }, 50, [GOLD])).toBe(base.attractiveness * 3);
  });

  it('pairing never makes money: on average a cub costs more than it sells for', () => {
    for (const s of ALL_SPECIES) expect(pairFee(s) / BREEDING.pairChance[s.rarity - 1]!, s.id).toBeGreaterThan(animalResale({ speciesId: s.id }));
  });
});

describe('cubVariantChances', () => {
  const black = gene('black', { dominant: true, priority: 1 });

  it('a quarter from two carriers, half from a carrier and a variant, nothing from a single carrier', () => {
    expect(cubVariantChances(zebra(1, 'f', { gold: 1 }), zebra(2, 'm', { gold: 1 }), [GOLD])).toEqual([{ gene: GOLD, chance: 0.25 }]);
    expect(cubVariantChances(zebra(1, 'f', { gold: 1 }), zebra(2, 'm', { gold: 2 }), [GOLD])).toEqual([{ gene: GOLD, chance: 0.5 }]);
    expect(cubVariantChances(zebra(1, 'f', { gold: 1 }), zebra(2, 'm', {}), [GOLD])).toEqual([]);
  });

  it('one copy of a dominant gene is enough, and an earlier variant hides a later one', () => {
    const mother = zebra(1, 'f', { gold: 1, black: 1 });
    const father = zebra(2, 'm', { gold: 1 });
    expect(cubVariantChances(mother, father, [black, GOLD])).toEqual([
      { gene: GOLD, chance: 0.25 },
      { gene: black, chance: 0.375 },
    ]);
  });
});
