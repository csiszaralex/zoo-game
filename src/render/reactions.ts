import { CARE_TYPES, type CareType } from '../data';

/**
 * Care events seen so far per habitat id, one counter per care type. PlacedObjects increments them in place and the
 * animals and CareEffects compare them with their own last-seen values each frame.
 */
export type CareCounts = ReadonlyMap<number, Readonly<Record<CareType, number>>>;

export type Reaction = 'eat' | 'hop' | 'sparkle';

/** Feed and water make the animals eat, cuddle makes them hop (with hearts), groom shows sparkles. */
export function reactionFor(care: CareType): Reaction {
  switch (care) {
    case 'feed':
    case 'water':
      return 'eat';
    case 'cuddle':
      return 'hop';
    case 'groom':
      return 'sparkle';
  }
}

/** Duration (s) of one hop. */
export const HOP_S = 0.4;
/** Height (world units) of a hop at its peak, before the model's scale. */
export const HOP_PEAK = 0.15;

/** Height of a hop `t` seconds after it started: a parabola, 0 at the start and at HOP_S, HOP_PEAK halfway. */
export function hopHeight(t: number): number {
  if (t <= 0 || t >= HOP_S) return 0;
  const u = t / HOP_S;
  return HOP_PEAK * 4 * u * (1 - u);
}

/** Duration (s) of the floating hearts and of the sparkles. */
export const FX_S = 1;

/** The one visible effect a habitat runs: hearts or sparkles, since `startedAt` (clock seconds). */
export interface FxState {
  kind: 'hop' | 'sparkle';
  startedAt: number;
}

/**
 * The effect state after a care event at `now`. A hop or sparkle replaces the running effect (it restarts, so
 * clicking fast never stacks effects); eating has no effect of its own and leaves the running one alone.
 */
export function startFx(current: FxState | null, care: CareType, now: number): FxState | null {
  const reaction = reactionFor(care);
  if (reaction === 'eat') return current;
  return { kind: reaction, startedAt: now };
}

/** Progress of the effect from 0 (just started) to 1; null once it has ended or when there is none. */
export function fxProgress(fx: FxState | null, now: number): number | null {
  if (!fx) return null;
  const p = (now - fx.startedAt) / FX_S;
  return p >= 0 && p < 1 ? p : null;
}

/** The last-seen counters to start from: the current counts (CARE_TYPES order), so no old event is replayed. */
export function seedSeen(counts: Readonly<Record<CareType, number>> | undefined): number[] {
  return CARE_TYPES.map((c) => counts?.[c] ?? 0);
}
