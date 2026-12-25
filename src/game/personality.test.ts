import { describe, expect, it } from 'vitest';
import { PERSONALITIES, personalityOf } from './personality';

describe('personalityOf', () => {
  it('stays the same for an animal and comes up about equally often', () => {
    expect(personalityOf({ id: 7, bornAt: 5000 })).toBe(personalityOf({ id: 7, bornAt: 5000 }));
    const counts = new Map<string, number>();
    for (let id = 1; id <= 1600; id++) {
      const p = personalityOf({ id, bornAt: 1_798_000_000_000 + id * 61_000 });
      counts.set(p, (counts.get(p) ?? 0) + 1);
    }
    for (const p of PERSONALITIES) {
      expect(counts.get(p), p).toBeGreaterThan(140);
      expect(counts.get(p), p).toBeLessThan(260);
    }
  });

  it('differs between animals bought together and between zoos', () => {
    const of = (bornAt: number) => Array.from({ length: 12 }, (_, i) => personalityOf({ id: i + 1, bornAt }));
    expect(new Set(of(1_798_000_000_000)).size).toBeGreaterThan(3);
    expect(of(1_798_000_000_000)).not.toEqual(of(1_798_000_100_000));
  });
});
