import { CARE_MIN_EMPTINESS, CARE_SCALE_STEPS, CARE_TYPES, CARE_URGENT_STEP, FIRST_ANIMAL_FULLNESS, getSpecies, type CareType, type SpeciesDef, type StockItem } from '../data';
import { dayOf } from './day';
import type { HabitatObj, MeterState } from './types';

/** A record with one entry per care type (CARE_TYPES), each from `value`. */
function perCare<T>(value: (care: CareType) => T): Record<CareType, T> {
  return Object.fromEntries(CARE_TYPES.map((c) => [c, value(c)])) as Record<CareType, T>;
}

/** Every care meter filled at `now`: a new habitat, or an empty one getting its first animal. */
export function fullMeters(now: number): Record<CareType, MeterState> {
  return perCare(() => ({ lastFilledAt: now }));
}

/** The meters of a zoo's very first animal at its arrival: hungry and thirsty (FIRST_ANIMAL_FULLNESS), otherwise full. */
export function firstAnimalMeters(species: SpeciesDef, now: number): Record<CareType, MeterState> {
  const hungry = (care: CareType) => ({ lastFilledAt: now - Math.round((1 - FIRST_ANIMAL_FULLNESS) * species.drainMs[care]) });
  return { ...fullMeters(now), feed: hungry('feed'), water: hungry('water') };
}

/** 1 right after filling, 0 after drainMs; clamped to [0, 1]. A clock before lastFilledAt counts as full. */
export function fullness(meter: MeterState, drainMs: number, now: number): number {
  if (now <= meter.lastFilledAt) return 1;
  return Math.min(1, Math.max(0, 1 - (now - meter.lastFilledAt) / drainMs));
}

/**
 * Whether a care of `h` at `now` would be its first of that kind today: its meter was last filled on an earlier day. Such
 * a care pays FIRST_CARE_OF_DAY_FACTOR times the XP. Animals bought or moved in set the meters too (fullMeters,
 * arrivalMeters), so a habitat that got its first animal today starts tomorrow.
 */
export function firstCareOfDay(h: HabitatObj, care: CareType, now: number): boolean {
  return dayOf(h.meters[care].lastFilledAt) < dayOf(now);
}

/**
 * The step of a meter on the care scale: fullness rounded up, so 0 only when empty. The top step only shows while the
 * meter cannot be cared for yet (CARE_MIN_EMPTINESS): a full scale never stands beside an enabled care button.
 */
export function meterStep(fullness: number): number {
  const top = 1 - fullness < CARE_MIN_EMPTINESS ? CARE_SCALE_STEPS : CARE_SCALE_STEPS - 1;
  return Math.min(top, Math.max(0, Math.ceil(fullness * CARE_SCALE_STEPS)));
}

/** Whether a meter step is urgent (CARE_URGENT_STEP or lower). */
export function isUrgentStep(step: number): boolean {
  return step <= CARE_URGENT_STEP;
}

/**
 * The target's meters after one animal from `from` moves into the non-empty habitat `to`: each meter's fullness becomes
 * the headcount-weighted mean of the target's and the arriving animal's, so the zoo's total headcount times emptiness
 * stays the same and moving earns no free feeding or care XP.
 */
export function arrivalMeters(to: HabitatObj, from: HabitatObj, now: number): Record<CareType, MeterState> {
  const first = to.animals[0];
  if (!first) throw new Error('arrivalMeters needs a non-empty target; an empty one takes the source meters');
  const { drainMs } = getSpecies(first.speciesId);
  const n = to.animals.length;
  return perCare((c) => {
    const merged = (n * fullness(to.meters[c], drainMs[c], now) + fullness(from.meters[c], drainMs[c], now)) / (n + 1);
    return { lastFilledAt: now - (1 - merged) * drainMs[c] };
  });
}

/** Stock a care uses for a habitat of `count` animals: feed and water draw from stock, groom and cuddle need none. */
export function careStockNeed(
  species: SpeciesDef,
  count: number,
  care: CareType,
  emptiness: number,
): { item: StockItem; units: number } | null {
  const units = (perAnimal: number) => Math.max(1, Math.ceil(perAnimal * count * emptiness));
  if (care === 'feed') return { item: species.feed, units: units(species.feedUnits) };
  if (care === 'water') return { item: 'water', units: units(species.waterUnits) };
  return null;
}

/** Emptiness (1 - fullness) per care meter; 0 everywhere for a habitat without animals. */
export function habitatNeeds(h: HabitatObj, now: number): Record<CareType, number> {
  const first = h.animals[0];
  if (!first) return perCare(() => 0);
  const { drainMs } = getSpecies(first.speciesId);
  return perCare((c) => 1 - fullness(h.meters[c], drainMs[c], now));
}
