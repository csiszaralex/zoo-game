import { MINUTE_MS } from './balance';

/** The first steps of a new game (src/game/firstSteps.ts), in the order the card shows them. */
export const FIRST_STEPS = ['habitat', 'path', 'pair', 'stock', 'care', 'collect', 'shop', 'cub'] as const;
export type FirstStep = (typeof FIRST_STEPS)[number];

/** Coins each step pays once, and the premium that comes with the last one done. No XP: the level curve is measured without it. */
export const FIRST_STEP_COINS = 50;
export const FIRST_STEPS_PREMIUM = 5;

/** How full (0..1) the feed and water meters of a zoo's very first animal are on arrival, so there is something to do at once. */
export const FIRST_ANIMAL_FULLNESS = 0.4;
/** How long the pairing for a zoo's first cub takes, whatever the species; it always succeeds. */
export const FIRST_PAIRING_MS = 10 * MINUTE_MS;
