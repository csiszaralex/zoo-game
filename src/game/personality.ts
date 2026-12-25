import type { Animal } from './types';

/** The personalities an animal can have. They show in how it moves (src/render/behaviour.ts) and change nothing the game counts with. */
export const PERSONALITIES = ['sleepy', 'restless', 'curious', 'friendly', 'loner', 'greedy', 'shy', 'cuddly'] as const;
export type Personality = (typeof PERSONALITIES)[number];

/** An animal's personality: a hash of its id and its birth, so it is never saved, never changes and differs from zoo to zoo. */
export function personalityOf({ id, bornAt }: Pick<Animal, 'id' | 'bornAt'>): Personality {
  let h = Math.imul(id ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(Math.floor(bornAt / 1000) | 0, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return PERSONALITIES[((h ^ (h >>> 16)) >>> 0) % PERSONALITIES.length]!;
}
