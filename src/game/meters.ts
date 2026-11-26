import { getSpecies, type CareType } from '../data';
import type { HabitatObj, MeterState } from './types';

const CARE_TYPES: readonly CareType[] = ['feed', 'water', 'groom', 'cuddle'];

/** 1 right after filling, 0 after drainMs; clamped to [0, 1]. A clock before lastFilledAt counts as full. */
export function fullness(meter: MeterState, drainMs: number, now: number): number {
  if (now <= meter.lastFilledAt) return 1;
  return Math.min(1, Math.max(0, 1 - (now - meter.lastFilledAt) / drainMs));
}

/** Emptiness (1 - fullness) per care meter; 0 everywhere for a habitat without animals. */
export function habitatNeeds(h: HabitatObj, now: number): Record<CareType, number> {
  const first = h.animals[0];
  const needs = { feed: 0, water: 0, groom: 0, cuddle: 0 };
  if (!first) return needs;
  const { drainMs } = getSpecies(first.speciesId);
  for (const c of CARE_TYPES) needs[c] = 1 - fullness(h.meters[c], drainMs[c], now);
  return needs;
}
