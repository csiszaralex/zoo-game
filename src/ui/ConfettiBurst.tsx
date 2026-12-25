import type { CSSProperties } from 'react';
import { confettiPieces } from './confetti';

/** The pieces of one burst; computed once, they are the same for every burst. */
const CONFETTI = confettiPieces(28);

/**
 * A burst of confetti from the title of a Dialog (its `over`). Not for screen readers; hidden with reduced motion. A new
 * key on it throws it again.
 */
export function ConfettiBurst() {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-16 flex justify-center motion-reduce:hidden" aria-hidden>
      {CONFETTI.map((p, i) => (
        <span
          key={i}
          className={`absolute h-3 w-2 animate-confetti rounded-sm ${p.color}`}
          style={{ '--dx': `${p.dx}px`, '--dy': `${p.dy}px`, '--rot': `${p.rot}deg`, animationDelay: `${p.delayMs}ms` } as CSSProperties}
        />
      ))}
    </div>
  );
}
