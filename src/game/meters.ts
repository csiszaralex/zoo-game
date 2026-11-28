import { CARE_TYPES, getSpecies, type CareType, type SpeciesDef, type StockItem } from '../data';
import type { HabitatObj, MeterState } from './types';

/** A record with one entry per care type (CARE_TYPES), each from `value`. */
function perCare<T>(value: (care: CareType) => T): Record<CareType, T> {
  return Object.fromEntries(CARE_TYPES.map((c) => [c, value(c)])) as Record<CareType, T>;
}

/** Every care meter filled at `now`: a new habitat, or an empty one getting its first animal. */
export function fullMeters(now: number): Record<CareType, MeterState> {
  return perCare(() => ({ lastFilledAt: now }));
}

/** 1 right after filling, 0 after drainMs; clamped to [0, 1]. A clock before lastFilledAt counts as full. */
export function fullness(meter: MeterState, drainMs: number, now: number): number {
  if (now <= meter.lastFilledAt) return 1;
  return Math.min(1, Math.max(0, 1 - (now - meter.lastFilledAt) / drainMs));
}

/** Stock a care uses for a habitat of `count` animals: feed and water draw from stock, groom and cuddle need none. */
export function careStockNeed(species: SpeciesDef, count: number, care: CareType): { item: StockItem; units: number } | null {
  if (care === 'feed') return { item: species.feed, units: species.feedUnits * count };
  if (care === 'water') return { item: 'water', units: species.waterUnits * count };
  return null;
}

/** Emptiness (1 - fullness) per care meter; 0 everywhere for a habitat without animals. */
export function habitatNeeds(h: HabitatObj, now: number): Record<CareType, number> {
  const first = h.animals[0];
  if (!first) return perCare(() => 0);
  const { drainMs } = getSpecies(first.speciesId);
  return perCare((c) => 1 - fullness(h.meters[c], drainMs[c], now));
}
