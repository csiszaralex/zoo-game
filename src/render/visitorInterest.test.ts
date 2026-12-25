import { describe, expect, it } from 'vitest';
import { ALL_GENES, ALL_SHOPS } from '../data';
import { createNewGame, type DecorObj, type GameState, type PlacedObject, type ShopObj } from '../game';
import { testAnimal, testHabitat, testPath } from '../game/testAnimal';
import { t } from '../i18n/t';
import { FOOD_SHOPS, chooseSight, isSpecial, pickLine, sightsByTile, visitorLines, wantsAt, type Sight } from './visitorInterest';

const shop = (id: number, defId: string, x: number, y: number): ShopObj => ({ id, kind: 'shop', defId, x, y, lastCollectedAt: 0 });
const decor = (id: number, defId: string, x: number, y: number): DecorObj => ({ id, kind: 'decor', defId, x, y, fill: 0 });
const zoo = (objects: PlacedObject[], level = 20): GameState => ({ ...createNewGame(0, 'test', 1), objects, level });
const HERE = { x: 5, y: 5 };
/** Adult at time 0 (testAnimal), so nothing about it is special. */
const zebra = testAnimal(11, 'zebra', 'm');

describe('sightsByTile', () => {
  it('lists the inhabited habitats, shops and large decorations beside a tile, each once', () => {
    const objects = [
      testHabitat(1, [zebra], { x: 6, y: 5 }),
      testHabitat(2, [], { x: 3, y: 5 }),
      shop(3, 'feedingStation', 5, 4),
      decor(4, 'statue', 5, 6),
      decor(5, 'rock', 9, 9),
    ];
    const sights = sightsByTile(objects, [HERE, { x: 9, y: 8 }]);
    expect(sights.get('5,5')?.map((s) => s.id).sort()).toEqual([1, 3, 4]);
    expect(sights.has('9,8')).toBe(false);
  });
});

describe('chooseSight', () => {
  const habitat: Sight = { id: 1, kind: 'habitat', x: 0, z: 0 };
  const stand: Sight = { id: 2, kind: 'shop', x: 0, z: 0 };

  it('takes an animal before a shop, and not the one just seen', () => {
    expect(chooseSight([stand, habitat], null, () => 0)).toBe(habitat);
    expect(chooseSight([stand, habitat], 1, () => 0)).toBe(stand);
    expect(chooseSight([habitat], 1, () => 0)).toBeNull();
  });

  it('stops more often at animals than at a shop', () => {
    const at = 0.3;
    expect(chooseSight([habitat], null, () => at)).toBe(habitat);
    expect(chooseSight([stand], null, () => at)).toBeNull();
  });
});

describe('wantsAt', () => {
  it('misses a bin beside trash, food and a bench when none is near', () => {
    expect(wantsAt(zoo([{ ...testPath(1, 5, 6), trash: 1 }]), HERE)).toEqual(['bin', 'food', 'bench']);
    expect(wantsAt(zoo([testPath(1, 5, 6), shop(2, 'friesBooth', 8, 5), decor(3, 'bench', 5, 8)]), HERE)).toEqual([]);
    expect(wantsAt(zoo([shop(2, 'toyBooth', 8, 5), decor(3, 'bench', 5, 8)]), HERE)).toEqual(['food']);
  });

  it('asks for nothing the player cannot build yet', () => {
    expect(wantsAt(zoo([{ ...testPath(1, 5, 6), trash: 1 }], 2), HERE)).toEqual([]);
  });
});

describe('isSpecial', () => {
  it('a cub, a colour variant or a care bonus is worth a heart', () => {
    const silver = ALL_GENES.find((g) => g.id === 'silverFox')!;
    expect(isSpecial(testHabitat(1, [zebra]), 10)).toBe(false);
    expect(isSpecial(testHabitat(1, [{ ...zebra, adultAt: 20 }]), 10)).toBe(true);
    expect(isSpecial(testHabitat(1, [{ ...testAnimal(12, silver.speciesId, 'f'), genes: { [silver.id]: 2 } }]), 10)).toBe(true);
    expect(isSpecial(testHabitat(1, [zebra], { careBonusUntil: 20 }), 10)).toBe(true);
  });
});

describe('visitorLines', () => {
  const nala = { ...zebra, name: 'Nala' };
  const state = zoo([testHabitat(1, [nala], { x: 6, y: 5 }), shop(2, 'friesBooth', 5, 4), decor(3, 'bench', 5, 8), decor(4, 'statue', 5, 6)]);
  const watch = { id: 1, animalId: 11 };

  it('speaks of the animal it looks at by name, and of a cub only while it is one', () => {
    const lines = visitorLines(state, 10, { tile: HERE, watch, thought: 'heart' });
    expect(lines.filter((l) => !l.includes('Nala'))).toEqual([]);
    expect(lines).toContain(t('visitor.meet', { name: 'Nala', species: 'zebra' }));
    expect(lines).not.toContain(t('visitor.cub', { name: 'Nala' }));
    const young = zoo([testHabitat(1, [{ ...nala, adultAt: 20 }])]);
    expect(visitorLines(young, 10, { tile: HERE, watch, thought: null })).toContain(t('visitor.cub', { name: 'Nala' }));
  });

  it('an icon that misses something is explained, whatever stands beside', () => {
    expect(visitorLines(state, 10, { tile: HERE, watch, thought: 'bench' })).toEqual([t('visitor.want.bench')]);
  });

  it('names the shop or the decoration it looks at', () => {
    expect(visitorLines(state, 10, { tile: HERE, watch: { id: 2, animalId: null }, thought: null })[0]).toContain('Sültkrumplis');
    expect(visitorLines(state, 10, { tile: HERE, watch: { id: 4, animalId: null }, thought: null })[0]).toContain('Szobor');
  });

  it('with nothing to look at or miss it speaks of the zoo, also when what it watched was sold', () => {
    const lines = visitorLines(state, 10, { tile: HERE, watch: { id: 99, animalId: 98 }, thought: null });
    expect(lines).toEqual([t('visitor.zoo'), t('visitor.looking', { name: 'Nala' })]);
    expect(visitorLines(zoo([], 1), 10, { tile: null, watch: null, thought: null })).toEqual([t('visitor.zoo')]);
  });
});

it('pickLine brings another line than the last while there is one', () => {
  expect(pickLine(['a', 'b'], 'a', () => 0)).toBe('b');
  expect(pickLine(['a'], 'a', () => 0)).toBe('a');
});

it('every food shop is a shop of the game', () => {
  const ids = ALL_SHOPS.map((s) => s.id);
  expect([...FOOD_SHOPS].filter((id) => !ids.includes(id))).toEqual([]);
});
