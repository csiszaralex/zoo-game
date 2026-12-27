import { HOUR_MS } from '../data';

const DAY_MS = 24 * HOUR_MS;

/** The day `at` falls on, in days since the epoch. Days turn at midnight UTC, 1 or 2 at night in Hungary. */
export const dayOf = (at: number): number => Math.floor(at / DAY_MS);

/** Time left at `at` until the next day (dayOf). */
export const msToNextDay = (at: number): number => (dayOf(at) + 1) * DAY_MS - at;
