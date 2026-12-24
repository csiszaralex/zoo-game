import { MINUTE_MS } from './balance';

/** The opening goals of a new game (src/game/goals.ts), in the order the card shows them: each pays once, the first time it happens. */
export const OPENING_GOALS = ['species', 'bonus', 'clean', 'shop', 'decor', 'cub'] as const;
export type OpeningGoal = (typeof OPENING_GOALS)[number];

/** What the goals for now and for the week can ask for, in the order they follow each other. */
export const NOW_GOALS = ['bonus', 'shop', 'cuddle', 'clean', 'cub'] as const;
export type NowGoal = (typeof NOW_GOALS)[number];
export const WEEK_GOALS = ['newCub', 'bonus', 'cub', 'clean'] as const;
export type WeekGoal = (typeof WEEK_GOALS)[number];

/** What a goal pays. No goal pays XP: the level curve is measured without them. */
export const GOAL_COINS = 100;
/** A goal for now pays the admissions of this much time instead once that is more than GOAL_COINS. */
export const GOAL_ADMISSIONS_MS = 15 * MINUTE_MS;
export const WEEK_GOAL_PREMIUM = 3;
export const OWN_GOAL_PREMIUM = 5;
/** Goals for now paid in one day; the next one comes the day after. */
export const NOW_GOALS_PER_DAY = 3;
