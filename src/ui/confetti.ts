/** The background classes of the confetti pieces: the theme's festive colours (src/index.css). */
export const CONFETTI_COLORS = ['bg-sun', 'bg-leaf', 'bg-berry', 'bg-xp', 'bg-care-water', 'bg-care-cuddle'] as const;

/** How far a piece flies from the burst's centre, in px. */
export const CONFETTI_REACH = { min: 90, max: 170 } as const;

/** The longest start delay of a piece, so the burst does not leave as one ring. */
const MAX_DELAY_MS = 180;

/** One confetti piece: where it flies (px from the centre), how far it turns, when it starts, its colour class. */
export interface ConfettiPiece {
  dx: number;
  dy: number;
  rot: number;
  delayMs: number;
  color: (typeof CONFETTI_COLORS)[number];
}

/** Fractional part, for the evenly spread but irregular-looking sequences below. */
const frac = (x: number) => x - Math.floor(x);

/**
 * A burst of `count` pieces around a circle, with distances, turns and delays from fixed low-discrepancy sequences:
 * the same burst every time (no Math.random in render), and still no visible pattern.
 */
export function confettiPieces(count: number): ConfettiPiece[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = ((i + 0.5) / count) * 2 * Math.PI;
    const reach = CONFETTI_REACH.min + frac(i * 0.618034) * (CONFETTI_REACH.max - CONFETTI_REACH.min);
    return {
      dx: Math.cos(angle) * reach,
      dy: Math.sin(angle) * reach,
      rot: Math.round((frac(i * 0.414214) - 0.5) * 1080),
      delayMs: Math.round(frac(i * 0.732051) * MAX_DELAY_MS),
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length]!,
    };
  });
}
