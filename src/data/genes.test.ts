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

  it('a gene is live only once its texture is ready: the white tiger is, the golden tiger not yet', () => {
    expect(ALL_GENES.length).toBeGreaterThan(0);
    expect(liveGenesOf('tiger').map((g) => g.id)).toEqual(['whiteTiger']);
    expect(getGene('whiteTiger')).toMatchObject({ speciesId: 'tiger', dominant: false, textureReady: true });
    expect(getGene('goldenTiger').textureReady).toBe(false);
    expect(getGene('blackWolf').dominant).toBe(true);
  });
});
