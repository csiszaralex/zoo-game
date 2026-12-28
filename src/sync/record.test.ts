import { describe, expect, it } from 'vitest';
import type { ParkInfo } from '../../server/parks';
import { confirmed, stepOf, type SyncRecord } from './record';

const park = (rev: number, mark = 'theirs'): ParkInfo => ({ rev, mark, version: 2, level: 3, coins: 10, playedAt: 0 });
const record = (change: Partial<SyncRecord> = {}): SyncRecord => ({ account: 'a', rev: 3, touched: false, attempts: [], ...change });

describe('stepOf', () => {
  it('uploads what was played here, and takes what was played elsewhere', () => {
    expect(stepOf(record(), park(3), false)).toBe('same');
    expect(stepOf(record({ touched: true }), park(3), false)).toBe('upload');
    expect(stepOf(record({ attempts: ['mine'] }), park(3), false)).toBe('upload');
    expect(stepOf(record(), park(4), false)).toBe('take');
  });

  it('asks when both were played, and at the first sign-in of a device with a park', () => {
    expect(stepOf(record({ touched: true }), park(4), false)).toBe('ask');
    expect(stepOf(null, park(1), false)).toBe('ask');
    expect(stepOf(null, park(1), true)).toBe('take');
  });

  it('uploads the first park of an account, but not an empty plot', () => {
    expect(stepOf(null, null, false)).toBe('upload');
    expect(stepOf(null, null, true)).toBe('same');
    expect(stepOf(record({ rev: 0 }), null, true)).toBe('same');
  });
});

describe('confirmed', () => {
  it('finds an upload whose answer was lost', () => {
    expect(confirmed(record({ attempts: ['one', 'two'] }), park(4, 'two'), 'two')).toEqual(record({ rev: 4 }));
    // The first one arrived, the second did not: there is still something to upload.
    expect(confirmed(record({ attempts: ['one', 'two'] }), park(4, 'one'), null)).toEqual(record({ rev: 4, touched: true }));
  });

  it('knows of an upload that arrived before another device\'s, so that one is taken without asking', () => {
    const known = confirmed(record({ attempts: ['one'] }), park(5), 'one');
    expect(known).toEqual(record());
    expect(stepOf(known, park(5), false)).toBe('take');
    expect(stepOf(confirmed(record({ attempts: ['one', 'two'] }), park(5), 'one'), park(5), false)).toBe('ask');
  });

  it('leaves the record alone when the park is another device\'s', () => {
    const r = record({ attempts: ['one'] });
    expect(confirmed(r, park(4), 'older')).toBe(r);
    expect(confirmed(r, null, null)).toBe(r);
  });
});
