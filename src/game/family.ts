import type { Animal } from './types';

/** Whether the animal is grown up at `at`; a bought animal is adult from its arrival. */
export function isAdult(a: Animal, at: number): boolean {
  return at >= a.adultAt;
}
