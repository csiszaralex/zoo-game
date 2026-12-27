import { describe, expect, it } from 'vitest';
import { createNewGame, newGoals } from '../game';
import type { GameState } from '../game';
import { migrate } from './migrate';
import { testAnimal, testPath } from '../game/testAnimal';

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
        animals: [testAnimal(2, 'zebra', 'f')],
        meters: {
          feed: { lastFilledAt: T0 },
          water: { lastFilledAt: T0 },
          groom: { lastFilledAt: T0 },
          cuddle: { lastFilledAt: T0 },
        },
        birthAt: T0 + 5,
        pairing: null,
        careBonusUntil: T0 + 6,
      },
      { id: 3, kind: 'shop', x: 8, y: 13, defId: 'feedingStation', lastCollectedAt: T0 },
      { id: 4, kind: 'decor', x: 7, y: 13, defId: 'bench', fill: 0 },
      testPath(5, 7, 13),
      { id: 7, kind: 'centre', x: 0, y: 0, defId: 'breedingCentre', slots: [{ kind: 'nursery', job: null }] },
    ],
    nextId: 10,
    studbook: [{ ...testAnimal(9, 'zebra', 'm'), genes: { goldenZebra: 1 } }],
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
    expect(() => migrate(noVersion)).toThrow();
    expect(() => migrate({ ...richState(), version: 0 })).toThrow();
  });

  it('rejects schema violations', () => {
    const s = richState();
    expect(() => migrate({ ...s, coins: 'x' })).toThrow();
    expect(() => migrate({ ...s, extra: 1 })).toThrow();
    expect(() => migrate({ ...s, stock: { ...s.stock, gold: 1 } })).toThrow();
    const { grass: _g, ...missingGrass } = s.stock;
    expect(() => migrate({ ...s, stock: missingGrass })).toThrow();
    expect(() => migrate({ ...s, objects: [{ id: 9, kind: 'tower', x: 0, y: 0 }] })).toThrow();
    const habitat = s.objects[0]!;
    if (habitat.kind !== 'habitat') throw new Error('fixture');
    const { cuddle: _c, ...threeMeters } = habitat.meters;
    expect(() => migrate({ ...s, objects: [{ ...habitat, meters: threeMeters }] })).toThrow();
    expect(() => migrate({ ...s, objects: [{ id: 5, kind: 'path', x: 7, y: 13, defId: 'x' }] })).toThrow();
  });

  it('accepts a running pairing of a male and a female of the habitat, rejects any other, and a gene with three copies', () => {
    const s = richState();
    const [habitat, ...rest] = s.objects;
    if (habitat?.kind !== 'habitat') throw new Error('fixture');
    const pair = [testAnimal(2, 'zebra', 'f'), testAnimal(6, 'zebra', 'm')];
    const pairing = { maleId: 6, femaleId: 2, endsAt: T0 + 1 };
    expect(migrate({ ...s, objects: [{ ...habitat, animals: pair, pairing }, ...rest] }).objects[0]).toMatchObject({ pairing });
    // A pairing must name a male and a female of the habitat: anything else would break every later tick.
    for (const bad of [{ ...pairing, maleId: 99 }, { ...pairing, maleId: 2 }]) {
      expect(() => migrate({ ...s, objects: [{ ...habitat, animals: pair, pairing: bad }, ...rest] })).toThrow();
    }
    const tripled = { ...testAnimal(2, 'zebra', 'f'), genes: { goldenZebra: 3 } };
    expect(() => migrate({ ...s, objects: [{ ...habitat, animals: [tripled] }, ...rest] })).toThrow();
  });

  it('an older save without the breeding fields loads with their defaults instead of starting a new game', () => {
    const s = richState();
    const [habitat, ...rest] = s.objects;
    if (habitat?.kind !== 'habitat') throw new Error('fixture');
    const { adultAt: _a, genes: _g, restUntil: _r, geneTested: _t, ...oldAnimal } = habitat.animals[0]!;
    const { birthAt: _b, pairing: _p, ...oldHabitat } = { ...habitat, animals: [oldAnimal] };
    const { studbook: _s, ...old } = { ...s, objects: [oldHabitat, ...rest] };
    const loaded = migrate(JSON.parse(JSON.stringify(old)));
    expect(loaded.studbook).toEqual([]);
    const h = loaded.objects[0];
    if (h?.kind !== 'habitat') throw new Error('habitat');
    expect(h).toMatchObject({ birthAt: null, pairing: null });
    expect(h.animals[0]).toMatchObject({ adultAt: 0, genes: {}, restUntil: 0, geneTested: false });
  });

  it('an older path without a type loads as dirt without trash, an unknown type is rejected', () => {
    const s = richState();
    const objects = s.objects.map((o) => (o.kind === 'path' ? { id: o.id, kind: o.kind, x: o.x, y: o.y } : o));
    const path = migrate(JSON.parse(JSON.stringify({ ...s, objects }))).objects.find((o) => o.kind === 'path');
    expect(path).toMatchObject({ pathType: 'dirt', trash: 0 });
    const lava = s.objects.map((o) => (o.kind === 'path' ? { ...o, pathType: 'lava' } : o));
    expect(() => migrate({ ...s, objects: lava })).toThrow();
  });

  it('a lantern beside a path is refunded at full cost', () => {
    const s = richState();
    const loaded = migrate(JSON.parse(JSON.stringify({ ...s, objects: [...s.objects, { id: 8, kind: 'decor', x: 8, y: 12, defId: 'lantern', fill: 0 }] })));
    expect(loaded.objects.some((o) => o.id === 8)).toBe(false);
    expect(loaded.coins).toBe(s.coins + 100);
  });

  it('keeps the quarter turns of a shop and a decoration, and rejects any other turn', () => {
    const s = richState();
    const turned = (turn: number) => ({ ...s, objects: s.objects.map((o) => (o.kind === 'shop' || o.kind === 'decor' ? { ...o, turn } : o)) });
    expect(migrate(JSON.parse(JSON.stringify(turned(3))))).toEqual(turned(3));
    expect(() => migrate(turned(4))).toThrow();
  });

  it('a bench on a path stays', () => {
    const s = richState();
    const onPath = s.objects.map((o) => (o.kind === 'decor' ? { ...o, x: 7, y: 13 } : o));
    const loaded = migrate(JSON.parse(JSON.stringify({ ...s, objects: onPath })));
    expect(loaded.objects.find((o) => o.kind === 'decor')).toMatchObject({ defId: 'bench', x: 7, y: 13, fill: 0 });
    expect(loaded.coins).toBe(s.coins);
  });

  it('an older main building without settledAt and banked accrues from its last collection, nothing banked', () => {
    const s = richState();
    const old = { ...s, mainBuilding: { lastCollectedAt: T0 - 5 } };
    expect(migrate(JSON.parse(JSON.stringify(old))).mainBuilding).toEqual({ lastCollectedAt: T0 - 5, since: T0 - 5, settledAt: T0 - 5, banked: 0 });
  });

  it('a save from before the first steps loads without them; a running list is kept', () => {
    const { firstSteps: _f, ...old } = createNewGame(T0, 'p1', 1);
    expect(migrate(JSON.parse(JSON.stringify(old))).firstSteps).toBeNull();
    expect(migrate(JSON.parse(JSON.stringify({ ...old, firstSteps: ['habitat'] }))).firstSteps).toEqual(['habitat']);
  });

  it('keeps the areas bought; a save from before them has none, an unknown one is rejected', () => {
    const { areas: _a, ...old } = richState();
    expect(migrate(JSON.parse(JSON.stringify(old))).areas).toEqual([]);
    expect(migrate(JSON.parse(JSON.stringify({ ...old, areas: ['brook'] }))).areas).toEqual(['brook']);
    expect(() => migrate({ ...old, areas: ['moon'] })).toThrow();
  });

  it('a habitat without careBonusUntil loads with no care bonus', () => {
    const s = richState();
    const objects = s.objects.map((o) => {
      if (o.kind !== 'habitat') return o;
      const { careBonusUntil: _c, ...old } = o;
      return old;
    });
    const h = migrate(JSON.parse(JSON.stringify({ ...s, objects }))).objects.find((o) => o.kind === 'habitat');
    expect(h).toMatchObject({ careBonusUntil: 0 });
  });

  it('keeps the equipment of a habitat, and rejects an unknown piece', () => {
    const s = richState();
    const equipped = (kind: string) => JSON.parse(JSON.stringify({ ...s, objects: s.objects.map((o) => (o.kind === 'habitat' ? { ...o, equipment: { kind, cost: 500 } } : o)) }));
    expect(migrate(equipped('pool')).objects.find((o) => o.kind === 'habitat')).toMatchObject({ equipment: { kind: 'pool', cost: 500 } });
    expect(() => migrate(equipped('sauna'))).toThrow();
  });

  it('a save without trashAt loads with none scheduled', () => {
    const { trashAt: _t, ...old } = richState();
    expect(migrate(JSON.parse(JSON.stringify(old))).trashAt).toBeNull();
  });

  it('rejects a centre place of an unknown kind', () => {
    const s = richState();
    const objects = s.objects.map((o) => (o.kind === 'centre' ? { ...o, slots: [{ kind: 'sauna', job: null }] } : o));
    expect(() => migrate({ ...s, objects })).toThrow();
  });

  it('rejects ids missing from the data catalog and habitats that mix species', () => {
    const s = richState();
    const [habitat, shop, decor, path] = s.objects;
    if (habitat?.kind !== 'habitat') throw new Error('fixture');
    const withObjects = (...objects: unknown[]) => ({ ...s, objects });
    expect(() =>
      migrate(withObjects({ ...habitat, animals: [testAnimal(2, 'unicorn', 'f')] }, shop, decor, path)),
    ).toThrow();
    expect(() => migrate(withObjects({ ...habitat, defId: 'moon' }, shop, decor, path))).toThrow();
    expect(() => migrate(withObjects(habitat, { ...shop, defId: 'casino' }, decor, path))).toThrow();
    expect(() => migrate(withObjects(habitat, shop, { ...decor, defId: 'dragon' }, path))).toThrow();
    const mixed = { ...habitat, animals: [...habitat.animals, testAnimal(9, 'donkey', 'm')] };
    expect(() => migrate(withObjects(mixed, shop, decor, path))).toThrow();
  });
});

describe('playedAt', () => {
  it('a save from before it loads as one that does not know when it was played', () => {
    const { playedAt: _, ...old } = richState();
    expect(migrate(JSON.parse(JSON.stringify(old))).playedAt).toBe(0);
  });
});

describe('goals', () => {
  it('a save from before the goals loads without the opening ones', () => {
    const { goals: _, ...old } = richState();
    expect(migrate(JSON.parse(JSON.stringify(old))).goals).toEqual(newGoals(false));
  });

  it('rejects an own goal that is not in the catalog', () => {
    const s = richState();
    const withOwn = (id: string) => ({ ...s, goals: { ...s.goals, own: { kind: 'species', id } } });
    expect(migrate(JSON.parse(JSON.stringify(withOwn('lion')))).goals.own?.id).toBe('lion');
    expect(() => migrate(withOwn('dragon'))).toThrow();
  });
});
