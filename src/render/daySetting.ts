import { browserSetting } from '../store/browserSetting';

/** Whether the player keeps the park in daylight. */
export interface DaySettings {
  alwaysDay: boolean;
}

export const parseDaySettings = (raw: unknown): DaySettings => ({
  alwaysDay: typeof raw === 'object' && raw !== null && 'alwaysDay' in raw && raw.alwaysDay === true,
});

export const { use: useDaySettings, set: setDay } = browserSetting('zoo-day', parseDaySettings);
