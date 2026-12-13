export type TemperName = 'default' | 'calm' | 'prowl' | 'alert';

/** How an animal spends its time: idle and eat lengths in seconds, and a multiplier of its walk speed and walk clip. */
export interface Temper {
  idleMinS: number;
  idleMaxS: number;
  eatS: number;
  speed: number;
}

export const TEMPERS: Record<TemperName, Temper> = {
  default: { idleMinS: 2, idleMaxS: 8, eatS: 4, speed: 1 },
  calm: { idleMinS: 5, idleMaxS: 14, eatS: 6, speed: 0.8 },
  prowl: { idleMinS: 8, idleMaxS: 20, eatS: 5, speed: 0.85 },
  alert: { idleMinS: 1, idleMaxS: 4, eatS: 3, speed: 1.15 },
};

/** Largest deviation of one animal's walk speed from its species' (a factor of 1 ± SPREAD). */
const SPREAD = 0.1;
const GOLDEN_FRACTION = 0.6180339887;

/** A fixed factor in [1 - SPREAD, 1 + SPREAD] per animal id, so two animals of a species do not walk in lockstep. */
export function personalFactor(animalId: number): number {
  const unit = (animalId * GOLDEN_FRACTION) % 1;
  return 1 - SPREAD + 2 * SPREAD * unit;
}

/** The multiplier of an animal's walk step and of its walk clip's time scale; both use it so the feet do not slide. */
export function walkRate(temper: Temper, animalId: number): number {
  return temper.speed * personalFactor(animalId);
}
