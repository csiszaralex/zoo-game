import { describe, expect, it } from 'vitest';
import { ALL_DECORATIONS, HOLIDAY_IDS, nextHoliday } from '../data';
import { applyCommand } from './commands';
import { createNewGame } from './newGame';

const summer = new Date(2027, 6, 1, 12).getTime();
const place = (defId: string) => ({ type: 'place', kind: 'decor', defId, x: 5, y: 5 }) as const;

describe('holiday decorations', () => {
  it('every holiday has two, bought by a new park while it is on, and not after', () => {
    for (const id of HOLIDAY_IDS) {
      const defs = ALL_DECORATIONS.filter((d) => d.holiday === id);
      expect(defs, id).toHaveLength(2);
      const at = nextHoliday(id, summer);
      for (const d of defs) {
        const state = { ...createNewGame(at, 'test', 1), coins: 10_000 };
        expect(applyCommand(state, place(d.id), at).ok, d.id).toBe(true);
        expect(applyCommand(state, place(d.id), summer), d.id).toEqual({ ok: false, error: 'offSeason' });
      }
    }
  });

  it('a bought one can be moved, and its sale undone, at any time', () => {
    const at = nextHoliday('christmas', summer);
    const bought = applyCommand({ ...createNewGame(at, 'test', 1), coins: 10_000 }, place('snowman'), at);
    if (!bought.ok) throw new Error(bought.error);
    const { id } = bought.state.objects.find((o) => o.kind === 'decor')!;
    expect(applyCommand(bought.state, { type: 'move', id, x: 7, y: 7 }, summer).ok).toBe(true);
    const sold = applyCommand(bought.state, { type: 'sell', id }, summer);
    if (!sold.ok) throw new Error(sold.error);
    const sale = sold.events.flatMap((e) => (e.type === 'sold' ? [e.sale] : []))[0]!;
    expect(applyCommand(sold.state, { type: 'undoSale', sale }, summer).ok).toBe(true);
  });
});
