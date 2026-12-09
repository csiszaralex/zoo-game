import { describe, expect, it } from 'vitest';
import { ALL_GENES, ALL_SPECIES, getGene, liveGenesOf } from './index';

describe('genes', () => {
  it('every gene belongs to a known species, ids are unique and priorities unique within a species', () => {
    const species = new Set(ALL_SPECIES.map((s) => s.id));
    for (const g of ALL_GENES) expect(species.has(g.speciesId), g.id).toBe(true);
    expect(new Set(ALL_GENES.map((g) => g.id)).size).toBe(ALL_GENES.length);
    for (const s of species) {
      const priorities = ALL_GENES.filter((g) => g.speciesId === s).map((g) => g.priority);
      expect(new Set(priorities).size, s).toBe(priorities.length);
    }
  });

  it('every gene is in play', () => {
    expect(ALL_GENES).toHaveLength(21);
    for (const g of ALL_GENES) expect(g.textureReady, g.id).toBe(true);
  });

  it('a gene is live once its texture is ready: both tiger genes are', () => {
    expect(liveGenesOf('tiger').map((g) => g.id)).toEqual(['whiteTiger', 'goldenTiger']);
    expect(getGene('whiteTiger')).toMatchObject({ speciesId: 'tiger', dominant: false, textureReady: true });
    expect(getGene('goldenTiger').textureReady).toBe(true);
    expect(getGene('blackWolf').dominant).toBe(true);
  });
});
