// The holidays that come back every year, on the calendar of the player's device. Their decorations can be bought only then
// (DecorationDef.holiday); one that was bought stays for ever.

export const HOLIDAY_IDS = ['valentine', 'easter', 'halloween', 'christmas'] as const;
export type HolidayId = (typeof HOLIDAY_IDS)[number];

/** Easter Sunday of `year` in the Gregorian calendar (the Meeus/Jones/Butcher algorithm). */
export function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const g = Math.floor((8 * b + 13) / 25);
  const h = (19 * a + b - d - g + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return new Date(year, Math.floor(n / 31) - 1, (n % 31) + 1);
}

/** The first day of holiday `id` that starts in `year`, and the day after its last one. Months count from 0. */
function span(id: HolidayId, year: number): { from: Date; until: Date } {
  switch (id) {
    case 'valentine':
      return { from: new Date(year, 1, 7), until: new Date(year, 1, 15) };
    case 'easter': {
      // Two weeks before Easter, to the end of Easter Monday.
      const sunday = easterSunday(year);
      const day = (offset: number) => new Date(year, sunday.getMonth(), sunday.getDate() + offset);
      return { from: day(-14), until: day(2) };
    }
    case 'halloween':
      return { from: new Date(year, 9, 20), until: new Date(year, 10, 3) };
    case 'christmas':
      return { from: new Date(year, 11, 1), until: new Date(year + 1, 0, 7) };
  }
}

/** The holiday at `at`, or null; no two overlap. */
export function holidayAt(at: number): HolidayId | null {
  const year = new Date(at).getFullYear();
  const on = (id: HolidayId) => [year - 1, year].some((y) => span(id, y).from.getTime() <= at && at < span(id, y).until.getTime());
  return HOLIDAY_IDS.find(on) ?? null;
}

/** When holiday `id` next starts after `at`. */
export function nextHoliday(id: HolidayId, at: number): number {
  const year = new Date(at).getFullYear();
  const start = span(id, year).from.getTime();
  return start > at ? start : span(id, year + 1).from.getTime();
}
