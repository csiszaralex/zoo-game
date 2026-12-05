import { describe, expect, it } from 'vitest';
import { ALL_HABITATS, ALL_SPECIES, MAX_NAME_LENGTH, NAMES, namesFor, type Sex } from '.';

const SEXES: readonly Sex[] = ['m', 'f'];

describe('animal names', () => {
  it('every habitat type has at least 12 distinct names per sex, each within MAX_NAME_LENGTH', () => {
    for (const h of ALL_HABITATS) {
      for (const sex of SEXES) {
        const list = NAMES[h.id]?.[sex] ?? [];
        expect(list.length, `${h.id} ${sex}`).toBeGreaterThanOrEqual(12);
        expect(new Set(list).size, `${h.id} ${sex}`).toBe(list.length);
        for (const n of list) expect(n.length, n).toBeLessThanOrEqual(MAX_NAME_LENGTH);
      }
    }
  });

  it('a species takes the names of its suggested habitat', () => {
    for (const s of ALL_SPECIES) expect(namesFor(s.id, 'f')).toBe(NAMES[s.habitat]!.f);
  });
});
