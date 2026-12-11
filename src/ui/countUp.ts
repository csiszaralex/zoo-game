import { useEffect, useRef, useState } from 'react';

/** How long a counter runs from its old value to the new one. */
const COUNT_UP_MS = 600;

/** The value a counter shows `elapsedMs` into running from `from` to `to`: eased out, in whole units. */
export function countUpValue(from: number, to: number, elapsedMs: number, durationMs: number): number {
  const p = Math.min(1, Math.max(0, elapsedMs / durationMs));
  const eased = 1 - (1 - p) ** 3;
  return p === 1 ? to : Math.round(from + (to - from) * eased);
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * A number that runs to each new `value` over COUNT_UP_MS instead of jumping (it jumps with reduced motion), and how
 * many times the value changed since mount (a key that replays a bump animation; 0 until the first change).
 */
export function useCountUp(value: number): { shown: number; changes: number } {
  const [shown, setShown] = useState(value);
  const [changes, setChanges] = useState(0);
  const shownNow = useRef(value);
  const last = useRef(value);

  useEffect(() => {
    if (value === last.current) return;
    last.current = value;
    setChanges((c) => c + 1);
    const from = shownNow.current;
    const show = (v: number) => {
      shownNow.current = v;
      setShown(v);
    };
    if (prefersReducedMotion()) {
      show(value);
      return;
    }
    const start = performance.now();
    let frame = requestAnimationFrame(function step(t) {
      const v = countUpValue(from, value, t - start, COUNT_UP_MS);
      show(v);
      if (v !== value) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return { shown, changes };
}
