import { describe, expect, it } from 'vitest';
import {
  ALL_AREAS,
  ALL_DECORATIONS,
  ALL_HABITATS,
  ALL_PATHS,
  ALL_SHOPS,
  ALL_STORAGE,
  BREEDING,
  BREEDING_CENTRE,
  CENTRE_SLOTS,
  EQUIPMENT_KINDS,
  EQUIPMENT_UNLOCK_LEVEL,
  LAST_CONTENT_LEVEL,
  nextCentreSlot,
  liveGenesOf,
  SPECIES_WITH_MODEL,
  TRAIT_CHOICES,
  unlocksAt,
  type Unlock,
} from '.';

describe('unlocksAt', () => {
  /** The highest unlock level of anything buyable; the shops reach past the last species. */
  const lastUnlock = Math.max(
    ...[...SPECIES_WITH_MODEL, ...ALL_HABITATS, ...ALL_SHOPS, ...ALL_DECORATIONS, BREEDING_CENTRE, ...ALL_STORAGE, ...ALL_PATHS, ...CENTRE_SLOTS, ...ALL_AREAS].map(
      (d) => d.unlockLevel,
    ),
  );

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

  it('lists a species whose model arrived last at its own unlock level', () => {
    expect(unlocksAt(13)).toContainEqual({ kind: 'species', id: 'tortoise' });
  });

  it('is empty past the last unlock', () => {
    expect(unlocksAt(lastUnlock + 1)).toEqual([]);
  });

  it('lists every buyable definition exactly once over all levels', () => {
    const all = Array.from({ length: lastUnlock }, (_, i) => unlocksAt(i + 1)).flat();
    const expected: Unlock[] = [
      ...SPECIES_WITH_MODEL.map((d) => ({ kind: 'species' as const, id: d.id })),
      ...ALL_HABITATS.map((d) => ({ kind: 'habitat' as const, id: d.id })),
      ...ALL_SHOPS.map((d) => ({ kind: 'shop' as const, id: d.id })),
      ...ALL_DECORATIONS.map((d) => ({ kind: 'decor' as const, id: d.id })),
      { kind: 'centre' as const, id: BREEDING_CENTRE.id },
      ...ALL_STORAGE.map((d) => ({ kind: 'storage' as const, id: d.id })),
      ...ALL_PATHS.map((d) => ({ kind: 'path' as const, id: d.id })),
      ...CENTRE_SLOTS.filter((s) => s.cost > 0).map((s) => ({ kind: 'centreSlot' as const, id: s.kind })),
      ...EQUIPMENT_KINDS.map((id) => ({ kind: 'equipment' as const, id })),
      ...ALL_AREAS.map((a) => ({ kind: 'area' as const, id: a.id })),
      { kind: 'feature' as const, id: 'safari' },
      ...TRAIT_CHOICES.map(() => ({ kind: 'feature' as const, id: 'trait' })),
    ];
    expect(all).toHaveLength(expected.length);
    expect(all).toEqual(expect.arrayContaining(expected));
  });

  it('opens the water tower at 6 and the food store at 8', () => {
    expect(unlocksAt(6)).toContainEqual({ kind: 'storage', id: 'waterTower' });
    expect(unlocksAt(8)).toContainEqual({ kind: 'storage', id: 'foodStore' });
  });

  it('opens the equipment together', () => {
    expect(unlocksAt(EQUIPMENT_UNLOCK_LEVEL).filter((u) => u.kind === 'equipment').map((u) => u.id)).toEqual([...EQUIPMENT_KINDS]);
  });

  it('opens the breeding centre with its first nursery place at 13 and a second nursery place at 14', () => {
    expect(unlocksAt(13)).toContainEqual({ kind: 'centre', id: 'breedingCentre' });
    expect(unlocksAt(14)).toContainEqual({ kind: 'centreSlot', id: 'nursery' });
  });

  it('every level from 2 to 60 unlocks something (spec: no empty level)', () => {
    expect(LAST_CONTENT_LEVEL).toBe(Math.max(...SPECIES_WITH_MODEL.map((s) => s.unlockLevel)));
    expect(lastUnlock).toBe(60);
    for (let level = 2; level <= lastUnlock; level++) expect(unlocksAt(level).length, `level ${level}`).toBeGreaterThan(0);
  });
});

describe('breeding centre data', () => {
  it('a gene test place opens only once a species with a gene in play can be bought (the zebra, so with the centre)', () => {
    const firstGeneSpecies = Math.min(...SPECIES_WITH_MODEL.filter((s) => liveGenesOf(s.id).length > 0).map((s) => s.unlockLevel));
    expect(firstGeneSpecies).toBe(1);
    expect(CENTRE_SLOTS.find((s) => s.kind === 'geneTest')?.unlockLevel).toBe(13);
    for (const slot of CENTRE_SLOTS.filter((s) => s.kind === 'geneTest')) expect(slot.unlockLevel).toBeGreaterThanOrEqual(firstGeneSpecies);
    expect(CENTRE_SLOTS.some((s) => s.kind === 'geneTest')).toBe(true);
  });

  it('the first place comes with the centre, later places open no earlier, and the rarest nursery stays within 4 hours', () => {
    expect(CENTRE_SLOTS[0]).toEqual({ kind: 'nursery', unlockLevel: BREEDING_CENTRE.unlockLevel, cost: 0 });
    for (let i = 1; i < CENTRE_SLOTS.length; i++) expect(CENTRE_SLOTS[i]!.unlockLevel).toBeGreaterThanOrEqual(CENTRE_SLOTS[i - 1]!.unlockLevel);
    expect(BREEDING.nurseryMs[3]).toBeLessThanOrEqual(4 * 60 * 60 * 1000);
  });

  it('offers the next place of each kind on its own: the gene test place never holds back a nursery', () => {
    const nursery = { kind: 'nursery' as const };
    expect(nextCentreSlot([nursery], 'nursery')).toEqual({ kind: 'nursery', unlockLevel: 14, cost: 2000 });
    expect(nextCentreSlot([nursery], 'geneTest')).toEqual({ kind: 'geneTest', unlockLevel: 13, cost: 30000 });
    expect(nextCentreSlot([nursery, { kind: 'geneTest' }], 'nursery')).toEqual({ kind: 'nursery', unlockLevel: 14, cost: 2000 });
    expect(nextCentreSlot([nursery, { kind: 'geneTest' }], 'geneTest')).toBeUndefined();
    const allNurseries = CENTRE_SLOTS.filter((s) => s.kind === 'nursery').map(() => nursery);
    expect(nextCentreSlot(allNurseries, 'nursery')).toBeUndefined();
  });
});
