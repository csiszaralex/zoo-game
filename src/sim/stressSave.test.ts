import { describe, expect, it } from 'vitest';
import { connectedObjectIds } from '../game';
import { ALL_HABITATS, SPECIES_WITH_MODEL, getSpecies, hasModel } from '../data';
import { REFERENCE_PLAYER, simulateDetailed } from './referencePlayer';
import { migrate } from '../save/migrate';
import {
  FULL_HABITATS,
  MIXED_ANIMALS,
  STRESS_ANIMALS_PER_HABITAT,
  STRESS_HABITATS,
  STRESS_SPECIES,
  buildFullStressSave,
  buildLevelStressSave,
  buildMixedStressSave,
  buildStressSave,
} from './stressSave';

const NOW = 1_800_000_000_000;

describe('buildStressSave', () => {
  const { state, counts } = buildStressSave(NOW, 'stress-player', 7);

  it('produces a save that passes migrate unchanged', () => {
    expect(migrate(JSON.parse(JSON.stringify(state)))).toEqual(state);
  });

  it('fits the target number of habitats, each with the target number of animals', () => {
    const habitats = state.objects.filter((o) => o.kind === 'habitat');
    expect(habitats).toHaveLength(STRESS_HABITATS);
    for (const h of habitats) expect(h.animals).toHaveLength(STRESS_ANIMALS_PER_HABITAT);
    expect(counts).toEqual({
      habitats: STRESS_HABITATS,
      animals: STRESS_HABITATS * STRESS_ANIMALS_PER_HABITAT,
      paths: state.objects.filter((o) => o.kind === 'path').length,
      shops: state.objects.filter((o) => o.kind === 'shop').length,
    });
    expect(counts.shops).toBeGreaterThan(0);
  });

  it('keeps the content of the fps baseline: the pinned species, 32/32/28/28 animals, 10 of each habitat type', () => {
    const perSpecies = new Map<string, number>();
    const perType = new Map<string, number>();
    for (const o of state.objects) {
      if (o.kind !== 'habitat') continue;
      perType.set(o.defId, (perType.get(o.defId) ?? 0) + 1);
      for (const a of o.animals) perSpecies.set(a.speciesId, (perSpecies.get(a.speciesId) ?? 0) + 1);
    }
    expect(Object.fromEntries(perType)).toEqual({ meadow: 10, forest: 10, rocky: 10 });
    expect(Object.fromEntries(perSpecies)).toEqual({ zebra: 32, donkey: 32, alpaca: 28, deer: 28 });
    expect([...perSpecies.keys()].sort()).toEqual([...STRESS_SPECIES].sort());
    for (const id of STRESS_SPECIES) expect(hasModel(id), id).toBe(true);
  });

  it('connects every object to the entrance by paths', () => {
    const connected = connectedObjectIds(state);
    for (const o of state.objects) expect(connected.has(o.id)).toBe(true);
  });

  it('is deterministic for the same inputs', () => {
    expect(buildStressSave(NOW, 'stress-player', 7).state).toEqual(state);
  });
});

describe('buildMixedStressSave', () => {
  const { state, counts } = buildMixedStressSave(NOW, 'stress-player', 7);
  const habitats = state.objects.filter((o) => o.kind === 'habitat');

  it('produces a save that passes migrate unchanged', () => {
    expect(migrate(JSON.parse(JSON.stringify(state)))).toEqual(state);
  });

  it('has exactly 30 habitats and 120 animals, and the counts say so', () => {
    expect(habitats).toHaveLength(STRESS_HABITATS);
    expect(habitats.reduce((n, h) => n + h.animals.length, 0)).toBe(MIXED_ANIMALS);
    expect(MIXED_ANIMALS).toBe(120);
    expect(counts).toEqual({
      habitats: 30,
      animals: 120,
      paths: state.objects.filter((o) => o.kind === 'path').length,
      shops: state.objects.filter((o) => o.kind === 'shop').length,
    });
  });

  it('uses at least 20 distinct species, all with a model', () => {
    const ids = new Set(habitats.flatMap((h) => h.animals.map((a) => a.speciesId)));
    expect(ids.size).toBeGreaterThanOrEqual(20);
    for (const id of ids) expect(hasModel(id)).toBe(true);
  });

  it('uses all 8 habitat types', () => {
    const types = new Set(habitats.map((h) => h.defId));
    expect(types.size).toBe(8);
    expect([...types].sort()).toEqual(ALL_HABITATS.map((h) => h.id).sort());
  });

  it("puts every species into its own habitat type and never over its maxAdults", () => {
    for (const h of habitats) {
      expect(h.animals.length).toBeGreaterThan(0);
      const ids = new Set(h.animals.map((a) => a.speciesId));
      expect(ids.size).toBe(1);
      const sp = getSpecies(h.animals[0]?.speciesId ?? '');
      expect(h.defId).toBe(sp.habitat);
      expect(h.animals.length).toBeLessThanOrEqual(sp.maxAdults);
    }
  });

  it('deals the animals round-robin: habitats below their maxAdults differ by at most one animal', () => {
    const uncapped = habitats.filter((h) => h.animals.length < getSpecies(h.animals[0]?.speciesId ?? '').maxAdults);
    const counts = (uncapped.length ? uncapped : habitats).map((h) => h.animals.length);
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
  });

  it('connects every object to the entrance by paths', () => {
    const connected = connectedObjectIds(state);
    for (const o of state.objects) expect(connected.has(o.id)).toBe(true);
  });

  it('is deterministic for the same inputs', () => {
    expect(buildMixedStressSave(NOW, 'stress-player', 7).state).toEqual(state);
  });
});

describe('buildFullStressSave', () => {
  const { state, counts } = buildFullStressSave(NOW, 'stress-player', 7);
  const habitats = state.objects.filter((o) => o.kind === 'habitat');
  const biggest = [...SPECIES_WITH_MODEL].sort((a, b) => b.maxAdults - a.maxAdults).slice(0, 4);

  it('produces a save that passes migrate unchanged', () => {
    expect(migrate(JSON.parse(JSON.stringify(state)))).toEqual(state);
  });

  it('fills 35 habitats to the head count with the four model species that take the most animals', () => {
    expect(FULL_HABITATS).toBe(35);
    expect(habitats).toHaveLength(FULL_HABITATS);
    for (const h of habitats) {
      const sp = getSpecies(h.animals[0]!.speciesId);
      expect(biggest.map((b) => b.id)).toContain(sp.id);
      expect(h.defId).toBe(sp.habitat);
      expect(h.animals).toHaveLength(sp.maxAdults);
    }
    expect(new Set(habitats.map((h) => h.animals[0]!.speciesId)).size).toBe(4);
    expect(counts.animals).toBe(habitats.reduce((n, h) => n + h.animals.length, 0));
  });

  it('connects every habitat', () => {
    const connected = connectedObjectIds(state);
    for (const h of habitats) expect(connected.has(h.id), `habitat ${h.id}`).toBe(true);
  });
});

describe('buildLevelStressSave', () => {
  // At level 15 the full-content player (ALL_SPECIES) already holds species without a model, so this level tells
  // the two runs apart.
  const LEVEL = 15;
  const reached = buildLevelStressSave(LEVEL);

  it('reaches the level with animals of species that have a model only', () => {
    expect(reached).toBeDefined();
    const { state } = reached as NonNullable<typeof reached>;
    expect(state.level).toBeGreaterThanOrEqual(LEVEL);
    const animals = state.objects.flatMap((o) => (o.kind === 'habitat' ? o.animals : []));
    expect(animals.length).toBeGreaterThan(0);
    for (const a of animals) expect(hasModel(a.speciesId), a.speciesId).toBe(true);
  });

  it('takes the shortest whole day count: one day less stays below the level', () => {
    const { days } = reached as NonNullable<typeof reached>;
    expect(days).toBeGreaterThan(1);
    expect(simulateDetailed({ ...REFERENCE_PLAYER, days: days - 1, species: SPECIES_WITH_MODEL }).final.level).toBeLessThan(LEVEL);
  });
});
