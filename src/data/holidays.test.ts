import { describe, expect, it } from 'vitest';
import { HOLIDAY_IDS, easterSunday, holidayAt, nextHoliday } from './holidays';

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();

describe('holidays', () => {
  it('know when Easter is', () => {
    const days = [2024, 2025, 2026, 2027, 2028, 2038].map((y) => easterSunday(y)).map((d) => `${d.getMonth() + 1}.${d.getDate()}`);
    expect(days).toEqual(['3.31', '4.20', '4.5', '3.28', '4.16', '4.25']);
  });

  it('last from their first day to the end of their last', () => {
    const edges: [string, number, number][] = [
      ['valentine', at(2027, 2, 7, 0), at(2027, 2, 14, 23)],
      ['easter', at(2027, 3, 14, 0), at(2027, 3, 29, 23)],
      ['halloween', at(2027, 10, 20, 0), at(2027, 11, 2, 23)],
      ['christmas', at(2027, 12, 1, 0), at(2028, 1, 6, 23)],
    ];
    for (const [id, first, last] of edges) {
      expect([holidayAt(first - 1), holidayAt(first), holidayAt(last), holidayAt(last + 3_600_000)], id).toEqual([null, id, id, null]);
    }
    expect(holidayAt(at(2027, 1, 3))).toBe('christmas');
  });

  it('come back every year', () => {
    expect(nextHoliday('halloween', at(2027, 7, 1))).toBe(at(2027, 10, 20, 0));
    expect(nextHoliday('halloween', at(2027, 10, 25))).toBe(at(2028, 10, 20, 0));
    expect(nextHoliday('easter', at(2027, 6, 1))).toBe(at(2028, 4, 2, 0));
    for (const id of HOLIDAY_IDS) expect(holidayAt(nextHoliday(id, at(2027, 5, 5))), id).toBe(id);
  });
});
