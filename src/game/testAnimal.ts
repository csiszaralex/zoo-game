import type { Sex } from '../data';
import type { Animal } from './types';

/** A bought animal for tests: the identity fields filled with fixed values (name "Teszt", born at 0, no parents). */
export function testAnimal(id: number, speciesId: string, sex: Sex): Animal {
  return { id, speciesId, sex, name: 'Teszt', bornAt: 0, motherId: null, fatherId: null };
}
