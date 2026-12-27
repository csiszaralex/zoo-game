import { describe, expect, it } from 'vitest';
import { gameStateSchema } from '../save/schema';
import { birthdayAt, newBirthday, parkAge } from './birthday';
import { applyCommand } from './commands';
import { createNewGame } from './newGame';
import { attractiveness } from './economy';

const OPENED = new Date(2026, 11, 5, 18, 30).getTime();
const zoo = createNewGame(OPENED, 'p', 1);
const day = (y: number, m: number, d: number, h = 0) => new Date(y, m - 1, d, h).getTime();

describe('parkAge', () => {
  it('grows at the start of the opening day of each year', () => {
    expect([OPENED, day(2027, 12, 4, 23), day(2027, 12, 5), day(2028, 1, 1), day(2029, 12, 5, 9)].map((at) => parkAge(zoo, at))).toEqual([0, 0, 1, 1, 3]);
  });

  it('never goes below zero when the clock is set back, and a leap day has a birthday every year', () => {
    expect(parkAge(zoo, day(2020, 1, 1))).toBe(0);
    const leap = { createdAt: day(2028, 2, 29, 12) };
    expect(birthdayAt(leap, 1)).toBe(day(2029, 3, 1));
    expect([day(2029, 2, 28), day(2029, 3, 1), day(2032, 2, 28), day(2032, 2, 29)].map((at) => parkAge(leap, at))).toEqual([0, 1, 3, 4]);
  });
});

describe('the birthday cake', () => {
  const at = day(2028, 12, 20);
  const place = (defId: string, x = 3) => ({ type: 'place', kind: 'birthday', defId, x, y: 3 }) as const;

  it('is free, one for every birthday so far, and only looks good', () => {
    const first = applyCommand(zoo, place('1'), at);
    if (!first.ok) throw new Error(first.error);
    expect(first.state.coins).toBe(zoo.coins);
    expect(attractiveness(first.state, at)).toBe(attractiveness(zoo, at));
    expect(applyCommand(first.state, place('1', 5), at)).toEqual({ ok: false, error: 'cakeStands' });
    expect(applyCommand(first.state, place('2', 5), at).ok).toBe(true);
    for (const id of ['3', '0', '-1', '1.5', 'x', '01']) expect(applyCommand(zoo, place(id), at), id).toEqual({ ok: false, error: 'notFound' });
    expect(gameStateSchema.parse(JSON.parse(JSON.stringify(first.state)))).toEqual(first.state);
  });

  it('taken down pays nothing and can stand again, but only once', () => {
    const placed = applyCommand(zoo, place('1'), at);
    if (!placed.ok) throw new Error(placed.error);
    const sold = applyCommand(placed.state, { type: 'sell', id: placed.state.objects[0]!.id }, at);
    if (!sold.ok) throw new Error(sold.error);
    expect(sold.state.coins).toBe(zoo.coins);
    const again = applyCommand(sold.state, place('1', 5), at);
    if (!again.ok) throw new Error(again.error);
    const sale = sold.events.find((e) => e.type === 'sold')!.sale;
    expect(applyCommand(again.state, { type: 'undoSale', sale }, at)).toEqual({ ok: false, error: 'cakeStands' });
    expect(applyCommand(sold.state, { type: 'undoSale', sale }, at).ok).toBe(true);
  });
});

it('a birthday is celebrated once, also weeks later, and only the last one of those missed', () => {
  expect(newBirthday(zoo, day(2027, 12, 4))).toBeNull();
  const at = day(2029, 1, 20);
  expect(newBirthday(zoo, at)).toBe(2);
  const seen = applyCommand(zoo, { type: 'seeBirthday' }, at);
  if (!seen.ok) throw new Error(seen.error);
  expect(newBirthday(seen.state, at)).toBeNull();
  expect(applyCommand(seen.state, { type: 'seeBirthday' }, at)).toEqual({ ok: false, error: 'notNeeded' });
  expect(newBirthday(seen.state, day(2029, 12, 5))).toBe(3);
});
