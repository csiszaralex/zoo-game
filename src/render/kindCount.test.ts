import { describe, expect, it } from 'vitest';
import { VISITOR_PROPS, kindCount } from './props';

describe('kindCount', () => {
  it('deals visitors out round robin: visitor i is kind i % kinds', () => {
    expect(kindCount(0, 0, 4)).toBe(0);
    expect(kindCount(1, 0, 4)).toBe(1);
    expect(kindCount(1, 1, 4)).toBe(0);
    expect(kindCount(4, 3, 4)).toBe(1);
    expect(kindCount(5, 0, 4)).toBe(2);
    expect(kindCount(5, 1, 4)).toBe(1);
    expect(kindCount(5, 3, 4)).toBe(1);
  });

  it('adds up to the visitor count for every count with the real kinds, and never goes negative', () => {
    for (let count = 0; count <= 40; count++) {
      let total = 0;
      for (let kind = 0; kind < VISITOR_PROPS.length; kind++) {
        expect(kindCount(count, kind)).toBeGreaterThanOrEqual(0);
        total += kindCount(count, kind);
      }
      expect(total).toBe(count);
    }
  });
});
