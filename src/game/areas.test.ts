import { describe, expect, it } from 'vitest';
import { ALL_AREAS, AREA_SHOP_TILES, SHOP_TILES_MAX, getArea, type AreaId } from '../data';
import { applyCommand, type Command } from './commands';
import { shopTileLimit } from './economy';
import { canPlace, connectedObjectIds, onLand } from './grid';
import { createNewGame } from './newGame';
import type { GameState } from './types';

const zoo = (over: Partial<GameState> = {}): GameState => ({ ...createNewGame(0, 'p', 1), level: 60, coins: 10_000_000, ...over });
const run = (s: GameState, cmd: Command) => applyCommand(s, cmd, 0);
function ok(s: GameState, cmd: Command): GameState {
  const r = run(s, cmd);
  if (!r.ok) throw new Error(r.error);
  return r.state;
}

describe('buying an area', () => {
  it('costs its price and says so', () => {
    const r = run(zoo({ coins: getArea('brook').cost }), { type: 'buyArea', area: 'brook' });
    expect(r).toMatchObject({ ok: true, state: { coins: 0, areas: ['brook'] }, events: [{ type: 'areaBought', area: 'brook' }] });
  });

  it('is refused below its level, without the coins, and a second time', () => {
    const { unlockLevel, cost } = getArea('oldForest');
    expect(run(zoo({ level: unlockLevel - 1 }), { type: 'buyArea', area: 'oldForest' })).toEqual({ ok: false, error: 'locked' });
    expect(run(zoo({ coins: cost - 1 }), { type: 'buyArea', area: 'oldForest' })).toEqual({ ok: false, error: 'notEnoughCoins' });
    expect(run(zoo({ areas: ['oldForest'] }), { type: 'buyArea', area: 'oldForest' })).toEqual({ ok: false, error: 'notNeeded' });
  });

  it('works in any order: the areas do not need each other', () => {
    let s = zoo();
    for (const { id } of [...ALL_AREAS].reverse()) s = ok(s, { type: 'buyArea', area: id });
    expect(s.areas).toHaveLength(ALL_AREAS.length);
  });
});

describe('building on an area', () => {
  /** A corner of each area, and the tile just past it, outside every area. */
  const CORNERS: [AreaId, [number, number], [number, number]][] = [
    ['brook', [-3, 0], [-3, -1]],
    ['oldForest', [17, 14], [18, 14]],
    ['hilltop', [0, -3], [-1, -3]],
  ];

  it.each(CORNERS)('%s takes objects once bought, and only on its own tiles', (id, [x, y], [ox, oy]) => {
    expect(canPlace(zoo(), 'path', 1, x, y)).toBe('outOfBounds');
    expect(canPlace(zoo({ areas: [id] }), 'path', 1, x, y)).toBeNull();
    expect(onLand([id], ox, oy)).toBe(false);
    expect(onLand(ALL_AREAS.map((a) => a.id), ox, oy)).toBe(false);
  });

  it('a habitat may stand half on the plot, and a path connects across the edge', () => {
    let s = zoo({ areas: ['brook'] });
    for (let x = 7; x >= -1; x--) s = ok(s, { type: 'place', kind: 'path', x, y: 13 });
    s = ok(s, { type: 'place', kind: 'habitat', defId: 'meadow', x: -1, y: 11 });
    s = ok(s, { type: 'place', kind: 'habitat', defId: 'meadow', x: -3, y: 12 });
    const connected = connectedObjectIds(s);
    expect(s.objects.every((o) => connected.has(o.id))).toBe(true);
  });

  it('an object moves out to it', () => {
    const s = ok(zoo({ areas: ['hilltop'] }), { type: 'place', kind: 'habitat', defId: 'meadow', x: 5, y: 5 });
    expect(ok(s, { type: 'move', id: s.objects[0]!.id, x: 13, y: -3 }).objects[0]).toMatchObject({ x: 13, y: -3 });
  });

  it('raises the shop tile limit', () => {
    expect(shopTileLimit({ level: 60, areas: ['brook', 'hilltop'] })).toBe(SHOP_TILES_MAX + 2 * AREA_SHOP_TILES);
  });
});
