import {
  BIN_CAPACITY,
  BIN_RADIUS,
  BREEDING,
  CARE_BONUS_MS,
  CARE_BONUS_THRESHOLD,
  CARE_MIN_EMPTINESS,
  CARE_SCALE_STEPS,
  CARE_URGENT_STEP,
  FINISH_PREMIUM_PER_HOUR,
  FINISH_UNLOCK_LEVEL,
  FIRST_CARE_OF_DAY_FACTOR,
  HOME_BONUS,
  HOUR_MS,
  LEVEL_UP_PREMIUM,
  OWN_GOAL_PREMIUM,
  REPEAT_DECOR_RADIUS,
  RESALE_RATE,
  SAFARI_CHOICE_PREMIUM,
  SAFARI_REFILL,
  SAFARI_ROAD_COST,
  SAFARI_ROUGH_COST,
  SAFARI_TRIPS_MAX,
  SAFARI_UNLOCK_LEVEL,
  TICKET_PRICE,
  TRAIT_CHOICES,
  TRASH_PENALTY_MAX,
  TRASH_PENALTY_PER_PIECE,
  WEEK_GOAL_PREMIUM,
  steerPremium,
  type Rarity,
} from '../data';
import { mainCapMs, parkRules, type GameState } from '../game';
import { t, type HuKey } from '../i18n/t';
import type { IconName } from './icons';
import { ALBUM_KEY, HELP_KEY, MUTE_KEY, PHOTO_KEY, SAFARI_KEY, STOCK_KEY, TOOL_KEYS, TURN_KEY } from './shortcuts';

export const HELP_TOPICS = ['care', 'money', 'breeding', 'safari', 'premium', 'keys'] as const;
export type HelpTopic = (typeof HELP_TOPICS)[number];

export const HELP_ICONS: Readonly<Record<HelpTopic, IconName>> = {
  care: 'care-cuddle',
  money: 'coin',
  breeding: 'paw',
  safari: 'jeep',
  premium: 'premium',
  keys: 'settings',
};

const percent = (share: number) => Math.round(share * 100);
/** Hours to one decimal. */
const hours = (ms: number) => Math.round((ms / HOUR_MS) * 10) / 10;
const first = (byRarity: readonly number[]) => hours(byRarity[0]!);
const last = (byRarity: readonly number[]) => hours(byRarity.at(-1)!);
/** Kinship of two full siblings (src/game/family.ts, kinship). */
const SIBLINGS = 0.25;

/** The sentences of a topic, as true for `park`. Every number comes from the constant the game itself uses, so the help cannot go stale. */
export function helpLines(topic: Exclude<HelpTopic, 'keys'>, park: Pick<GameState, 'level' | 'traits'>): string[] {
  const rules = parkRules(park);
  switch (topic) {
    case 'care':
      return [
        t('help.care.meters', { empty: percent(CARE_MIN_EMPTINESS) }),
        t('help.care.urgent', { urgent: percent(CARE_URGENT_STEP / CARE_SCALE_STEPS) }),
        t('help.care.noHarm'),
        t('help.care.bonus', { full: percent(CARE_BONUS_THRESHOLD), hours: hours(CARE_BONUS_MS), bonus: percent(rules.careBonusFactor - 1) }),
        t('help.care.firstOfDay', { factor: FIRST_CARE_OF_DAY_FACTOR }),
        t('help.care.sweep'),
      ];
    case 'money':
      return [
        t('help.money.tickets', { price: TICKET_PRICE, hours: hours(mainCapMs(park)) }),
        t('help.money.attract', { home: percent(HOME_BONUS) }),
        t('help.money.decor', { radius: REPEAT_DECOR_RADIUS }),
        t('help.money.shops', { hours: hours(rules.shopCapMs) }),
        t('help.money.trash', { piece: percent(TRASH_PENALTY_PER_PIECE), max: percent(TRASH_PENALTY_MAX), radius: BIN_RADIUS, capacity: BIN_CAPACITY }),
        t('help.money.sell', { share: percent(RESALE_RATE) }),
        t('help.money.traits', { levels: TRAIT_CHOICES.map((c) => `${c.level}.`).join(', ') }),
      ];
    case 'breeding':
      return [
        t('help.breeding.pair', { fee: percent(BREEDING.pairFeeRate), from: first(BREEDING.pairMs), to: last(BREEDING.pairMs) }),
        t('help.breeding.kin', { share: percent(1 - BREEDING.kinshipPenalty * SIBLINGS) }),
        t('help.breeding.alone'),
        t('help.breeding.grow', {
          from: first(BREEDING.growMs),
          to: last(BREEDING.growMs),
          nurseryFrom: first(BREEDING.nurseryMs),
          nurseryTo: last(BREEDING.nurseryMs),
        }),
        t('help.breeding.genes', { chance: percent(BREEDING.carrierChance) }),
        t('help.breeding.test', { hours: hours(rules.geneTestMs) }),
      ];
    case 'safari':
      return [
        t('help.safari.trips', { level: SAFARI_UNLOCK_LEVEL, max: SAFARI_TRIPS_MAX }),
        t('help.safari.fuel', { fuel: rules.safariFuel, road: SAFARI_ROAD_COST, rough: SAFARI_ROUGH_COST }),
        t('help.safari.tracks'),
        t('help.safari.animal'),
      ];
    case 'premium':
      return [
        t('help.premium.earn', { level: LEVEL_UP_PREMIUM, week: WEEK_GOAL_PREMIUM, own: OWN_GOAL_PREMIUM }),
        t('help.premium.safari', { choice: SAFARI_CHOICE_PREMIUM, refill: SAFARI_REFILL.premium, fuel: SAFARI_REFILL.fuel }),
        t('help.premium.steer', { from: steerPremium({ rarity: 1 }), to: steerPremium({ rarity: BREEDING.pairMs.length as Rarity }) }),
        t('help.premium.finish', { level: FINISH_UNLOCK_LEVEL, premium: FINISH_PREMIUM_PER_HOUR }),
        t('help.premium.never'),
      ];
  }
}

/** The keyboard: what to press, and what it does. */
export const HELP_KEYS: readonly { key: string; does: HuKey }[] = [
  { key: TOOL_KEYS.build, does: 'help.key.build' },
  { key: TOOL_KEYS.demolish, does: 'help.key.demolish' },
  { key: TOOL_KEYS.move, does: 'help.key.move' },
  { key: TURN_KEY, does: 'help.key.turn' },
  { key: '1, 2, 3…', does: 'help.key.digits' },
  { key: STOCK_KEY, does: 'help.key.stock' },
  { key: ALBUM_KEY, does: 'help.key.album' },
  { key: SAFARI_KEY, does: 'help.key.safari' },
  { key: PHOTO_KEY, does: 'help.key.photo' },
  { key: MUTE_KEY, does: 'help.key.mute' },
  { key: HELP_KEY, does: 'help.key.help' },
  { key: '← ↑ ↓ →', does: 'help.key.arrows' },
  { key: '+ −', does: 'help.key.zoom' },
  { key: '0', does: 'help.key.center' },
  { key: 'Esc', does: 'help.key.escape' },
];
