import { describe, expect, it } from 'vitest';
import { CONFETTI_COLORS, CONFETTI_REACH, confettiPieces } from './confetti';

describe('confettiPieces', () => {
  it('gives the asked number of pieces, the same ones every time', () => {
    expect(confettiPieces(24)).toHaveLength(24);
    expect(confettiPieces(24)).toEqual(confettiPieces(24));
  });

  it('throws them in every direction', () => {
    const pieces = confettiPieces(24);
    for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
      expect(pieces.some((p) => Math.sign(p.dx) === sx && Math.sign(p.dy) === sy), `${sx},${sy}`).toBe(true);
    }
  });

  it('keeps every piece within the reach', () => {
    for (const p of confettiPieces(24)) {
      // A float tolerance: cos² + sin² is not exactly 1.
      const d = Math.hypot(p.dx, p.dy);
      expect(d).toBeGreaterThanOrEqual(CONFETTI_REACH.min - 1e-9);
      expect(d).toBeLessThanOrEqual(CONFETTI_REACH.max + 1e-9);
    }
  });

  it('uses every confetti colour', () => {
    const used = new Set(confettiPieces(24).map((p) => p.color));
    expect([...used].sort()).toEqual([...CONFETTI_COLORS].sort());
  });
});
