import { describe, expect, it } from 'vitest';
import { applyCommand, type Command } from './commands';
import { stockCapacity } from './economy';
import { createNewGame } from './newGame';
import type { GameState } from './types';

const T0 = 1_000_000;

function ok(state: GameState, cmd: Command): GameState {
  const r = applyCommand(state, cmd, T0);
  if (!r.ok) throw new Error(`expected ok, got ${r.error}`);
  return r.state;
}
function err(state: GameState, cmd: Command): string {
  const r = applyCommand(state, cmd, T0);
  if (r.ok) throw new Error('expected failure');
  return r.error;
}
const zoo = (level: number): GameState => ({ ...createNewGame(T0, 'p1', 1), level, coins: 100_000 });
const build = (s: GameState, defId: string): GameState => ok(s, { type: 'place', kind: 'storage', defId, x: 0, y: 0 });

describe('storage buildings', () => {
  it('a water tower adds 300 water capacity', () => {
    expect(stockCapacity(build(zoo(6), 'waterTower'), 'water')).toBe(700);
  });

  it('a food store adds 150 of every feed', () => {
    const s = build(zoo(8), 'foodStore');
    expect(stockCapacity(s, 'grass')).toBe(350);
    expect(stockCapacity(s, 'meat')).toBe(350);
    expect(stockCapacity(s, 'water')).toBe(400);
  });

  it('is locked before its level', () => {
    expect(err(zoo(5), { type: 'place', kind: 'storage', defId: 'waterTower', x: 0, y: 0 })).toBe('locked');
  });

  it('buyStock respects the raised capacity', () => {
    let s = build(zoo(6), 'waterTower');
    s = ok(s, { type: 'buyStock', item: 'water', amount: 400 - s.stock.water });
    expect(err(s, { type: 'buyStock', item: 'water', amount: 301 })).toBe('stockFull');
    expect(ok(s, { type: 'buyStock', item: 'water', amount: 300 }).stock.water).toBe(700);
  });

  it('selling a storage that would leave stock over capacity fails', () => {
    let s = build(zoo(6), 'waterTower');
    const id = s.objects.find((o) => o.kind === 'storage')!.id;
    s = ok(s, { type: 'buyStock', item: 'water', amount: 600 - s.stock.water });
    expect(err(s, { type: 'sell', id })).toBe('overCapacity');
    s = { ...s, stock: { ...s.stock, water: 400 } };
    const coins = s.coins;
    const sold = ok(s, { type: 'sell', id });
    expect(sold.objects.some((o) => o.kind === 'storage')).toBe(false);
    expect(sold.coins).toBeGreaterThan(coins);
  });
});
