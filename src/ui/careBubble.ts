import { CARE_TYPES, type CareType } from '../data';
import { careBonusActive, habitatNeeds, isUrgentStep, meterStep, type HabitatObj } from '../game';

/** What the care bubble over a habitat shows: the care it asks for, and whether a care bonus is running there. */
export interface CareBubble {
  care: CareType;
  bonus: boolean;
}

/**
 * The care bubble of habitat `h` at `now`: the care of its lowest meter on the care scale (meterStep), the first in
 * CARE_TYPES order on a tie, once that meter's step is urgent (isUrgentStep). Null for a habitat without animals or with
 * no urgent meter.
 */
export function careBubbleOf(h: HabitatObj, now: number): CareBubble | null {
  if (h.animals.length === 0) return null;
  const needs = habitatNeeds(h, now);
  let lowest: { care: CareType; step: number } | null = null;
  for (const care of CARE_TYPES) {
    const step = meterStep(1 - needs[care]);
    if (!lowest || step < lowest.step) lowest = { care, step };
  }
  if (!lowest || !isUrgentStep(lowest.step)) return null;
  return { care: lowest.care, bonus: careBonusActive(h, now) };
}
