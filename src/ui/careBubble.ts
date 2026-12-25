import { CARE_TYPES, type CareType } from '../data';
import { careBonusActive, habitatNeeds, isUrgentStep, meterStep, type HabitatObj } from '../game';

/** What the care bubble over a habitat shows: the care it asks for, whether a care bonus is running there, and how full its emptiest meter is (0..1). */
export interface CareBubble {
  care: CareType;
  bonus: boolean;
  fullness: number;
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
  return { care: lowest.care, bonus: careBonusActive(h, now), fullness: 1 - Math.max(...CARE_TYPES.map((c) => needs[c])) };
}

/** How close the view is, for the bubbles: 'near' has room for all of them, 'far' draws them smaller. */
export type BubbleZoom = 'near' | 'middle' | 'far';

/** The BubbleZoom at `share` times the starting zoom (fitZoom), which is 'middle'. Chosen by eye. */
export const bubbleZoom = (share: number): BubbleZoom => (share >= 1.6 ? 'near' : share < 0.9 ? 'far' : 'middle');

/** This many bubbles keep their icon unless the view is 'near'; the rest are dots, so a big zoo is not covered by them. */
export const MAX_ICON_BUBBLES = 6;

/** The habitats whose bubble shows its icon: all of them in a 'near' view, else the MAX_ICON_BUBBLES with the emptiest meter (the earlier on a tie). */
export function iconBubbles(bubbles: readonly { id: number; fullness: number }[], zoom: BubbleZoom): ReadonlySet<number> {
  const shown = zoom === 'near' ? bubbles : [...bubbles].sort((a, b) => a.fullness - b.fullness).slice(0, MAX_ICON_BUBBLES);
  return new Set(shown.map((b) => b.id));
}
