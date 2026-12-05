import { useEffect, useState } from 'react';
import { now } from '../store/gameStore';

/** How often useNow re-reads the clock: meters and countdowns move by the second. */
const CLOCK_MS = 1000;

/**
 * now() at every render, and a render at least every CLOCK_MS while the component is mounted. The clock is read at
 * render time rather than kept from the last tick, so right after a command (a render caused by the store) the time
 * is not up to a second old: an animal bought this instant is already adult, not a cub for a moment.
 */
export function useNow(): number {
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick((n) => n + 1), CLOCK_MS);
    return () => clearInterval(timer);
  }, []);
  return now();
}
