import { describe, expect, it } from 'vitest';
import { testPath } from '../game/testAnimal';
import { binFillLine, trashPieces } from './trashLayout';
import { tileCenter } from './tiles';

describe('trashPieces', () => {
  it('one piece per unit of trash, inside the tile', () => {
    const pieces = trashPieces([{ ...testPath(5, 3, 7), trash: 3 }, testPath(6, 4, 7)]);
    expect(pieces).toHaveLength(3);
    const [cx, , cz] = tileCenter(3, 7);
    for (const p of pieces) {
      expect(Math.abs(p.pos[0] - cx)).toBeLessThan(0.5 - p.scale);
      expect(Math.abs(p.pos[2] - cz)).toBeLessThan(0.5 - p.scale);
    }
  });

  it('the pieces of a tile do not stand on each other, and the same tile always looks the same', () => {
    const tile = { ...testPath(5, 3, 7), trash: 3 };
    const pieces = trashPieces([tile]);
    for (let i = 0; i < pieces.length; i++)
      for (let j = i + 1; j < pieces.length; j++) {
        const [a, b] = [pieces[i]!, pieces[j]!];
        expect(Math.hypot(a.pos[0] - b.pos[0], a.pos[2] - b.pos[2])).toBeGreaterThan(a.scale + b.scale);
      }
    expect(trashPieces([tile])).toEqual(pieces);
  });
});

describe('binFillLine', () => {
  it('shows the fill against the capacity', () => {
    expect(binFillLine(12)).toBe('12/20');
  });
});
