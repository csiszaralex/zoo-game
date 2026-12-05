import { describe, expect, it } from 'vitest';
import { ALL_DECORATIONS, ALL_HABITATS, ALL_SHOPS, SPECIES_WITH_MODEL, unlocksAt, type Unlock } from '.';

describe('unlocksAt', () => {
  it('lists everything a level unlocks, species first', () => {
    const at2 = unlocksAt(2);
    expect(at2).toEqual(
      expect.arrayContaining<Unlock>([
        { kind: 'species', id: 'donkey' },
        { kind: 'shop', id: 'feedingStation' },
        { kind: 'decor', id: 'flowerBed' },
        { kind: 'decor', id: 'tree' },
      ]),
    );
    expect(at2[0]).toEqual({ kind: 'species', id: 'donkey' });
  });

  it('leaves out species still waiting for a model', () => {
    expect(unlocksAt(13)).not.toContainEqual({ kind: 'species', id: 'tortoise' });
  });

  it('is empty past the last unlock', () => {
    expect(unlocksAt(35)).toEqual([]);
  });

  it('lists every buyable definition exactly once over all levels', () => {
    const all = Array.from({ length: 40 }, (_, i) => unlocksAt(i + 1)).flat();
    const expected: Unlock[] = [
      ...SPECIES_WITH_MODEL.map((d) => ({ kind: 'species' as const, id: d.id })),
      ...ALL_HABITATS.map((d) => ({ kind: 'habitat' as const, id: d.id })),
      ...ALL_SHOPS.map((d) => ({ kind: 'shop' as const, id: d.id })),
      ...ALL_DECORATIONS.map((d) => ({ kind: 'decor' as const, id: d.id })),
    ];
    expect(all).toHaveLength(expected.length);
    expect(all).toEqual(expect.arrayContaining(expected));
  });
});
