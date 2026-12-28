import { describe, expect, it } from 'vitest';
import { BREEDING, HOUR_MS } from '../data';
import { createNewGame, type Animal, type GameState, type HabitatObj } from '../game';
import { SOLD_CUB, testAnimal, testHabitat } from '../game/testAnimal';
import { geneTestCandidates, nurseryCandidates, pairOffers } from './centreInfo';

const AT = 100 * HOUR_MS;
const zoo = (objects: HabitatObj[], over: Partial<GameState> = {}): GameState => ({ ...createNewGame(0, 'p1', 1), coins: 1_000_000, studbook: [SOLD_CUB], objects, ...over });
const animal = (id: number, speciesId: string, sex: 'm' | 'f', over: Partial<Animal> = {}): Animal => ({ ...testAnimal(id, speciesId, sex), ...over });
const inPlace = (animalId: number): GameState['objects'][number] => ({ id: 50, kind: 'centre', x: 0, y: 5, defId: 'breedingCentre', slots: [{ kind: 'nursery', job: { habitatId: 1, animalId, endsAt: AT + 1 } }] });

describe('nurseryCandidates', () => {
  it('lists the cubs it makes grow up sooner, the most gained first', () => {
    const nursery = BREEDING.nurseryMs[0]!;
    const cub = (id: number, left: number) => animal(id, 'zebra', 'f', { adultAt: AT + left });
    const s = zoo([testHabitat(1, [animal(1, 'zebra', 'm'), cub(2, nursery), cub(3, nursery + HOUR_MS), cub(4, nursery + 3 * HOUR_MS), cub(5, nursery + 5 * HOUR_MS)])]);
    expect(nurseryCandidates({ ...s, objects: [...s.objects, inPlace(5)] }, AT).map((c) => [c.animal.id, c.saved / HOUR_MS])).toEqual([[4, 3], [3, 1]]);
  });
});

describe('geneTestCandidates', () => {
  it('lists the untested animals with colour variants, first those that may have a gene from a tested parent', () => {
    const carrier = animal(1, 'fox', 'm', { geneTested: true, genes: { silverFox: 1 } });
    const s = zoo([
      testHabitat(1, [carrier, animal(2, 'fox', 'f'), animal(3, 'fox', 'f', { fatherId: 1, motherId: 2, bornAt: 1 }), animal(4, 'fox', 'f', { bornAt: 5 })]),
    ]);
    expect(geneTestCandidates(s).map((c) => [c.animal.id, c.mayCarry])).toEqual([[3, true], [4, false], [2, false]]);
  });
});

describe('pairOffers', () => {
  const carrier = (id: number, sex: 'm' | 'f') => animal(id, 'fox', sex, { geneTested: true, genes: { silverFox: 1 } });

  it('gives each habitat its best pair, those that may bring a variant first', () => {
    const s = zoo([
      testHabitat(1, [animal(1, 'zebra', 'm'), animal(2, 'zebra', 'f')]),
      testHabitat(2, [animal(3, 'fox', 'm'), carrier(4, 'm'), carrier(5, 'f')]),
    ]);
    const offers = pairOffers(s, AT);
    expect(offers.map((o) => [o.habitat.id, o.male.id, o.female.id])).toEqual([[2, 4, 5], [1, 1, 2]]);
    expect(offers[0]!.variants).toMatchObject([{ gene: { id: 'silverFox' }, chance: 0.25 }]);
  });

  it('leaves out the busy, the resting and the cubs, and puts the pairs without room last', () => {
    const full = Array.from({ length: 6 }, (_, i) => animal(20 + i, 'zebra', i % 2 ? 'm' : 'f'));
    const s = zoo([
      testHabitat(1, full),
      testHabitat(2, [animal(1, 'zebra', 'm'), animal(2, 'zebra', 'f')], { pairing: { maleId: 1, femaleId: 2, endsAt: AT + 1 } }),
      testHabitat(3, [animal(3, 'zebra', 'm', { restUntil: AT + 1 }), animal(4, 'zebra', 'f')]),
      testHabitat(4, [animal(5, 'zebra', 'm'), animal(6, 'zebra', 'f', { adultAt: AT + 1 })]),
      testHabitat(5, [animal(7, 'zebra', 'm'), animal(8, 'zebra', 'f')]),
    ]);
    expect(pairOffers(s, AT).map((o) => [o.habitat.id, o.error])).toEqual([[5, null], [1, 'habitatFull']]);
  });
});
