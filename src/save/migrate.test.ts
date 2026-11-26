import { describe, expect, it } from 'vitest';
import { createNewGame } from '../game';
import type { GameState } from '../game';
import { migrate } from './migrate';

const T0 = 1_000_000;

function richState(): GameState {
  return {
    ...createNewGame(T0, 'p1', 7),
    objects: [
      {
        id: 1,
        kind: 'habitat',
        x: 7,
        y: 11,
        defId: 'meadow',
        animals: [{ id: 2, speciesId: 'zebra', sex: 'f' }],
        meters: {
          feed: { lastFilledAt: T0 },
          water: { lastFilledAt: T0 },
          groom: { lastFilledAt: T0 },
          cuddle: { lastFilledAt: T0 },
        },
      },
      { id: 3, kind: 'shop', x: 8, y: 13, defId: 'feedingStation', lastCollectedAt: T0 },
      { id: 4, kind: 'decor', x: 6, y: 13, defId: 'bench' },
      { id: 5, kind: 'path', x: 7, y: 13 },
    ],
    nextId: 6,
  };
}

describe('migrate', () => {
  it('migrate accepts a valid v1 object and rejects version 99', () => {
    const s = richState();
    expect(migrate(JSON.parse(JSON.stringify(s)))).toEqual(s);
    expect(() => migrate({ ...s, version: 99 })).toThrow();
  });

  it('rejects non-objects, a missing version and versions below 1', () => {
    expect(() => migrate(null)).toThrow();
    expect(() => migrate('x')).toThrow();
    expect(() => migrate([])).toThrow();
    const { version: _omit, ...noVersion } = richState();
    void _omit;
    expect(() => migrate(noVersion)).toThrow();
    expect(() => migrate({ ...richState(), version: 0 })).toThrow();
  });

  it('rejects schema violations', () => {
    const s = richState();
    expect(() => migrate({ ...s, coins: 'x' })).toThrow();
    expect(() => migrate({ ...s, extra: 1 })).toThrow();
    expect(() => migrate({ ...s, stock: { ...s.stock, gold: 1 } })).toThrow();
    const { grass: _g, ...missingGrass } = s.stock;
    void _g;
    expect(() => migrate({ ...s, stock: missingGrass })).toThrow();
    expect(() => migrate({ ...s, objects: [{ id: 9, kind: 'tower', x: 0, y: 0 }] })).toThrow();
    const habitat = s.objects[0]!;
    if (habitat.kind !== 'habitat') throw new Error('fixture');
    const { cuddle: _c, ...threeMeters } = habitat.meters;
    void _c;
    expect(() => migrate({ ...s, objects: [{ ...habitat, meters: threeMeters }] })).toThrow();
    expect(() => migrate({ ...s, objects: [{ id: 5, kind: 'path', x: 7, y: 13, defId: 'x' }] })).toThrow();
  });

  it('rejects ids missing from the data catalog and habitats that mix species', () => {
    const s = richState();
    const [habitat, shop, decor, path] = s.objects;
    if (habitat?.kind !== 'habitat') throw new Error('fixture');
    const withObjects = (...objects: unknown[]) => ({ ...s, objects });
    expect(() =>
      migrate(withObjects({ ...habitat, animals: [{ id: 2, speciesId: 'unicorn', sex: 'f' }] }, shop, decor, path)),
    ).toThrow();
    expect(() => migrate(withObjects({ ...habitat, defId: 'moon' }, shop, decor, path))).toThrow();
    expect(() => migrate(withObjects(habitat, { ...shop, defId: 'casino' }, decor, path))).toThrow();
    expect(() => migrate(withObjects(habitat, shop, { ...decor, defId: 'statue' }, path))).toThrow();
    const mixed = { ...habitat, animals: [...habitat.animals, { id: 9, speciesId: 'donkey', sex: 'm' }] };
    expect(() => migrate(withObjects(mixed, shop, decor, path))).toThrow();
  });
});
