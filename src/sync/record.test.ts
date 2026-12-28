import { describe, expect, it } from 'vitest';
import type { ParkInfo } from '../../server/parks';
import { confirmed, playedSince, sending, stepOf, touchedAt, type SyncRecord } from './record';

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

describe('playedSince', () => {
  it('is when the player first did something the server does not have', () => {
    expect(playedSince(record())).toBe(null);
    const played = touchedAt(touchedAt(record(), 10), 20);
    expect(playedSince(played)).toBe(10);
    // Uploads that may not have arrived change nothing about it.
    expect(playedSince(touchedAt(sending(sending(played, 'one', false), 'two', false), 30))).toBe(10);
  });

  it('forgets what turns out to have arrived', () => {
    const again = sending(touchedAt(sending(touchedAt(record(), 10), 'one', false), 20), 'two', false);
    expect(playedSince(confirmed(again, park(5), 'one'))).toBe(20);
    expect(playedSince(confirmed(again, park(5), 'two'))).toBe(null);
    expect(playedSince(confirmed(touchedAt(again, 30), park(5), 'two'))).toBe(30);
  });

  it('still knows the beginning after very many failed uploads', () => {
    let r = touchedAt(record(), 10);
    for (let i = 0; i < 300; i++) r = touchedAt(sending(r, `m${i}`, false), 20 + i);
    expect(r.attempts).toHaveLength(100);
    expect(playedSince(r)).toBe(10);
  });

  it('does not guess for a record from before it was noted', () => {
    expect(playedSince(record({ touched: true }))).toBe(null);
    expect(playedSince(touchedAt(record({ attempts: ['one'] }), 10))).toBe(null);
  });
});
