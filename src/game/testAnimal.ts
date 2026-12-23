import type { PathTypeId, Sex } from '../data';
import { fullMeters } from './meters';
import type { Animal, HabitatObj, PathObj } from './types';

/** A bought animal for tests: name "Teszt", born and adult at 0, no parents, no genes, never rested or tested. */
export function testAnimal(id: number, speciesId: string, sex: Sex): Animal {
  return { id, speciesId, sex, name: 'Teszt', bornAt: 0, motherId: null, fatherId: null, adultAt: 0, genes: {}, restUntil: 0, geneTested: false };
}

/** A cub that was born in the zoo and sold: with it in the studbook a pairing is not the zoo's first (pairChance). */
export const SOLD_CUB: Animal = { ...testAnimal(99_999, 'zebra', 'f'), motherId: 99_997, fatherId: 99_998 };

/** A habitat for tests: a savanna at (id * 10, 0) with full meters at time 0, no birth scheduled, no pairing, no care bonus. */
export function testHabitat(id: number, animals: Animal[] = [], over: Partial<HabitatObj> = {}): HabitatObj {
  return { id, kind: 'habitat', x: id * 10, y: 0, defId: 'savanna', animals, meters: fullMeters(0), birthAt: null, pairing: null, careBonusUntil: 0, ...over };
}

/** A path tile for tests, dirt and clean unless told otherwise. */
export function testPath(id: number, x: number, y: number, pathType: PathTypeId = 'dirt'): PathObj {
  return { id, kind: 'path', x, y, pathType, trash: 0 };
}
