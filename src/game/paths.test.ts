import { describe, expect, it } from 'vitest';
import { getPath } from '../data';
import { applyCommand, type Command } from './commands';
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
const zoo = (level: number): GameState => ({ ...createNewGame(T0, 'p1', 1), level, coins: 10_000 });
const lay = (s: GameState, defId: string): GameState => ok(s, { type: 'place', kind: 'path', defId, x: 3, y: 3 });

describe('path types', () => {
  it('a path without a type is dirt', () => {
    const s = ok(zoo(1), { type: 'place', kind: 'path', x: 3, y: 3 });
    expect(s.objects[0]).toMatchObject({ kind: 'path', pathType: 'dirt', trash: 0 });
    expect(s.coins).toBe(10_000 - getPath('dirt').cost);
  });

  it('placing a path of another type replaces it for free', () => {
    const dirt = lay(zoo(8), 'dirt');
    const id = dirt.objects[0]!.id;
    const stone = lay(dirt, 'stone');
    expect(stone.objects).toHaveLength(1);
    expect(stone.objects[0]).toMatchObject({ id, kind: 'path', pathType: 'stone', trash: 0 });
    expect(stone.coins).toBe(dirt.coins - 25);
  });

  it('placing the same type again is occupied', () => {
    expect(err(lay(zoo(8), 'stone'), { type: 'place', kind: 'path', defId: 'stone', x: 3, y: 3 })).toBe('occupied');
  });

  it('a bench on a replaced path stays', () => {
    let s = lay(zoo(8), 'dirt');
    s = ok(s, { type: 'place', kind: 'decor', defId: 'bench', x: 3, y: 3 });
    s = lay(s, 'stone');
    expect(s.objects.find((o) => o.kind === 'decor')).toMatchObject({ defId: 'bench', x: 3, y: 3 });
    expect(s.objects.find((o) => o.kind === 'path')).toMatchObject({ pathType: 'stone', x: 3, y: 3 });
  });

  it('selling a stone path refunds its own resale', () => {
    const s = lay(zoo(8), 'stone');
    const sold = ok(s, { type: 'sell', id: s.objects[0]!.id });
    expect(sold.coins).toBe(s.coins + getPath('stone').resale);
  });

  it('locked path types are refused', () => {
    expect(err(zoo(7), { type: 'place', kind: 'path', defId: 'stone', x: 3, y: 3 })).toBe('locked');
  });

  it('an unknown path type is not found', () => {
    expect(err(zoo(20), { type: 'place', kind: 'path', defId: 'lava', x: 3, y: 3 })).toBe('notFound');
  });
});
