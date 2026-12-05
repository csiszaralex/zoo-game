import { useEffect, useState } from 'react';
import { now } from '../store/gameStore';

/** How often useNow re-reads the clock: meters and countdowns move by the second. */
const CLOCK_MS = 1000;

/** now(), refreshed every CLOCK_MS while the component is mounted. */
export function useNow(): number {
  const [time, setTime] = useState(now);
  useEffect(() => {
    const timer = setInterval(() => setTime(now()), CLOCK_MS);
    return () => clearInterval(timer);
  }, []);
  return time;
}
