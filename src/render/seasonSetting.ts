import { browserSetting } from '../store/browserSetting';
import { now, useGameStore } from '../store/gameStore';
import { SEASON_LOOKS, seasonAt, type SeasonLook } from './season';

/** Whether the player keeps the land in its summer green. */
export interface SeasonSettings {
  alwaysSummer: boolean;
}

export const parseSeasonSettings = (raw: unknown): SeasonSettings => ({
  alwaysSummer: typeof raw === 'object' && raw !== null && 'alwaysSummer' in raw && raw.alwaysSummer === true,
});

export const { use: useSeasonSettings, set: setSeason } = browserSetting('zoo-season', parseSeasonSettings);

/** The look of the season now; it changes by itself when a new one begins, as the game's clock ticks. */
export function useSeasonLook(): SeasonLook {
  const alwaysSummer = useSeasonSettings((s) => s.alwaysSummer);
  const season = useGameStore(() => seasonAt(now()));
  return SEASON_LOOKS[alwaysSummer ? 'summer' : season];
}
