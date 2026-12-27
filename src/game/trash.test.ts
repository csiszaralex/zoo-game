import { describe, expect, it } from 'vitest';
import { AREA_VISITORS, BIN_CAPACITY, HOUR_MS, TRASH_PENALTY_PER_PIECE, TRASH_SLOWDOWN, TRASH_VISITORS_PER_PIECE, TRASH_XP_BIN, TRASH_XP_GROUND } from '../data';
import { applyCommand } from './commands';
import { trashPenalty, visitorsPerHour } from './economy';
import { createNewGame } from './newGame';
import { advanceTime } from './time';
import { testPath } from './testAnimal';
import { dropTrash, trashIntervalMs, trashSaturated } from './trash';
import type { DecorObj, GameState, PathObj, PlacedObject } from './types';

const T0 = 1_000_000_000;

// The entrance is at (7,14): a row of five path tiles from (7,13) to (3,13), four different decorations touching it
// (100 attractiveness, so 100 visitors an hour) and a shop at (6,12), at most 2 tiles from every tile but (3,13).
const ROW = [7, 6, 5, 4, 3];
const decor = (id: number, defId: string, x: number, y: number): DecorObj => ({ id, kind: 'decor', x, y, defId, fill: 0 });
const shop: PlacedObject = { id: 30, kind: 'shop', x: 6, y: 12, defId: 'feedingStation', lastCollectedAt: T0 };
const bin = (fill = 0): DecorObj => ({ id: 40, kind: 'decor', x: 5, y: 13, defId: 'bin', fill });

function zoo(extra: PlacedObject[] = [], paths: PathObj[] = ROW.map((x, i) => testPath(10 + i, x, 13))): GameState {
  const decorations = [decor(20, 'fountain', 6, 14), decor(21, 'hedgeGate', 5, 14), decor(22, 'statue', 3, 11), decor(23, 'treeGroup', 8, 12)];
  // Level 10, so the cleaning XP of these tests stays inside the level.
  return { ...createNewGame(T0, 'p1', 7), level: 10, objects: [...paths, ...decorations, ...extra], nextId: 100 };
}

const pathAt = (s: GameState, x: number): PathObj => s.objects.find((o): o is PathObj => o.kind === 'path' && o.x === x && o.y === 13)!;
const cleared = (s: GameState): GameState => ({
  ...s,
  objects: s.objects.map((o) => (o.kind === 'path' ? { ...o, trash: 0 } : o)),
});

/** Where `n` drops land, one at a time on a clean row (the ground cap of 3 never reached): counts by path x. */
function landings(start: GameState, n: number): Map<number, number> {
  const counts = new Map<number, number>();
  let s = start;
  for (let i = 0; i < n; i++) {
    s = dropTrash(s);
    const hit = s.objects.find((o): o is PathObj => o.kind === 'path' && o.trash > 0);
    if (hit) counts.set(hit.x, (counts.get(hit.x) ?? 0) + 1);
    s = cleared(s);
  }
  return counts;
}

/** The interval at the 100 visitors an hour of zoo() with no trash on the ground. */
const base = (HOUR_MS * TRASH_VISITORS_PER_PIECE) / 100;
const withTrash = (s: GameState, x: number, trash: number): GameState => ({
  ...s,
  objects: s.objects.map((o) => (o.kind === 'path' && o.x === x ? { ...o, trash } : o)),
});

describe('trash', () => {
  it('the interval follows visitors', () => {
    const s = zoo();
    expect(visitorsPerHour(s, T0)).toBe(100);
    expect(trashIntervalMs(s, T0)).toBe(base);
    expect(trashIntervalMs({ ...s, objects: [] }, T0)).toBeNull();
  });

  it('each piece on the ground stretches the interval TRASH_SLOWDOWN times', () => {
    // The two pieces also keep 2% of the visitors away (trashPenalty).
    expect(trashIntervalMs(withTrash(zoo(), 6, 2), T0)).toBeCloseTo((base * TRASH_SLOWDOWN ** 2) / (1 - 2 * TRASH_PENALTY_PER_PIECE), 6);
  });

  it('an area bought spreads the same visitors: they drop less', () => {
    expect(trashIntervalMs({ ...zoo(), areas: ['brook', 'hilltop'] }, T0)).toBeCloseTo(base * (1 + 2 * AREA_VISITORS), 6);
  });

  it('a piece in a bin does not stretch the interval', () => {
    expect(trashIntervalMs(zoo([bin(5)]), T0)).toBe(base);
  });

  it('cleaning reschedules the next piece from the smaller pile', () => {
    const s = { ...withTrash(zoo(), 6, 3), trashAt: T0 + 99 * HOUR_MS };
    const r = applyCommand(s, { type: 'cleanTrash', pathId: pathAt(s, 6).id }, T0);
    if (!r.ok) throw new Error(r.error);
    expect(r.state.trashAt).toBeNull();
    expect(advanceTime(r.state, T0).state.trashAt).toBe(T0 + base);
  });

  it('selling a littered tile reschedules the next piece, a clean one keeps its time', () => {
    const s = { ...withTrash(zoo(), 3, 2), trashAt: T0 + 99 * HOUR_MS };
    const sold = applyCommand(s, { type: 'sell', id: pathAt(s, 3).id }, T0);
    if (!sold.ok) throw new Error(sold.error);
    expect(sold.state.trashAt).toBeNull();
    const clean = applyCommand({ ...zoo(), trashAt: T0 + HOUR_MS }, { type: 'sell', id: pathAt(zoo(), 3).id }, T0);
    if (!clean.ok) throw new Error(clean.error);
    expect(clean.state.trashAt).toBe(T0 + HOUR_MS);
  });

  it('emptying a bin keeps the next piece time', () => {
    const s = { ...zoo([bin(5)]), trashAt: T0 + HOUR_MS };
    const r = applyCommand(s, { type: 'emptyBin', binId: 40 }, T0);
    if (!r.ok) throw new Error(r.error);
    expect(r.state.trashAt).toBe(T0 + HOUR_MS);
  });

  it('trash lands near shops twice as often', () => {
    const counts = landings(zoo([shop]), 2000);
    const ratio = (counts.get(7) ?? 0) / (counts.get(3) ?? 1);
    expect(ratio).toBeGreaterThan(1.8);
    expect(ratio).toBeLessThan(2.2);
  });

  it('gravel halves the weight', () => {
    const paths = ROW.map((x, i) => testPath(10 + i, x, 13, x === 3 ? 'gravel' : 'dirt'));
    const counts = landings(zoo([], paths), 2000);
    const ratio = (counts.get(3) ?? 0) / (counts.get(4) ?? 1);
    expect(ratio).toBeGreaterThan(0.4);
    expect(ratio).toBeLessThan(0.6);
  });

  it('a park paved with gravel gets half the pieces of a dirt one', () => {
    const pieces = (type: 'dirt' | 'gravel') => {
      const counts = landings(zoo([], ROW.map((x, i) => testPath(10 + i, x, 13, type))), 2000);
      return [...counts.values()].reduce((sum, n) => sum + n, 0);
    };
    expect(pieces('dirt')).toBe(2000);
    const ratio = pieces('gravel') / 2000;
    expect(ratio).toBeGreaterThan(0.45);
    expect(ratio).toBeLessThan(0.55);
  });

  it('a bin within 3 tiles catches the trash until full', () => {
    let s = zoo([bin()]);
    for (let i = 0; i < BIN_CAPACITY; i++) s = dropTrash(s);
    expect(s.objects.find((o) => o.id === 40)).toMatchObject({ fill: BIN_CAPACITY });
    expect(s.objects.filter((o): o is PathObj => o.kind === 'path').reduce((sum, p) => sum + p.trash, 0)).toBe(0);
    s = dropTrash(s);
    expect(s.objects.filter((o): o is PathObj => o.kind === 'path').reduce((sum, p) => sum + p.trash, 0)).toBe(1);
  });

  it('a full tile without a bin loses the piece, and a row full everywhere is saturated', () => {
    const full = { ...zoo(), objects: zoo().objects.map((o) => (o.kind === 'path' ? { ...o, trash: 3 } : o)) };
    expect(trashSaturated(full)).toBe(true);
    expect(dropTrash(full).objects).toEqual(full.objects);
    expect(trashSaturated(zoo())).toBe(false);
    expect(trashSaturated({ ...full, objects: [...full.objects, bin(BIN_CAPACITY - 1)] })).toBe(false);
  });

  it('the penalty is 1% per piece, capped at 30%', () => {
    const withTrash = (each: number) => ({ objects: ROW.map((x, i) => ({ ...testPath(10 + i, x, 13), trash: each })) });
    expect(trashPenalty(withTrash(0))).toBe(0);
    expect(trashPenalty({ objects: withTrash(3).objects.slice(0, 4) })).toBeCloseTo(0.12);
    expect(trashPenalty(withTrash(8))).toBe(0.3);
    const dirty = { ...zoo(), objects: zoo().objects.map((o) => (o.kind === 'path' && o.x === 7 ? { ...o, trash: 3 } : o)) };
    expect(visitorsPerHour(dirty, T0)).toBeCloseTo(100 * 0.97);
  });

  it('cleanTrash gives 1 XP per piece and clears the tile', () => {
    const s = { ...zoo(), objects: zoo().objects.map((o) => (o.kind === 'path' && o.x === 6 ? { ...o, trash: 3 } : o)) };
    const r = applyCommand(s, { type: 'cleanTrash', pathId: pathAt(s, 6).id }, T0);
    if (!r.ok) throw new Error(r.error);
    expect(pathAt(r.state, 6).trash).toBe(0);
    expect(r.state.xp).toBe(s.xp + 3 * TRASH_XP_GROUND);
    expect(r.events[0]).toEqual({ type: 'cleaned', id: pathAt(s, 6).id, xp: 3 * TRASH_XP_GROUND });
    expect(applyCommand(r.state, { type: 'cleanTrash', pathId: pathAt(s, 6).id }, T0)).toEqual({ ok: false, error: 'nothingToCollect' });
  });

  it('cleaning before collecting earns no more than collecting first: the trash costs the time it lay there', () => {
    const littered = (s: GameState): GameState => ({ ...s, objects: s.objects.map((o) => (o.kind === 'path' ? { ...o, trash: 3 } : o)) });
    const start = littered(zoo());
    // One hour: inside the main building's accrual cap at level 10 (mainBuildingCapMs).
    const at = T0 + 3_600_000;
    const collectFirst = applyCommand(start, { type: 'collect', target: 'main' }, at);
    let cleaned = start;
    for (const p of start.objects.filter((o): o is PathObj => o.kind === 'path')) {
      const r = applyCommand(cleaned, { type: 'cleanTrash', pathId: p.id }, at);
      if (r.ok) cleaned = r.state;
    }
    const cleanFirst = applyCommand(cleaned, { type: 'collect', target: 'main' }, at);
    if (!collectFirst.ok || !cleanFirst.ok) throw new Error('collect failed');
    // 15 pieces: 15% fewer visitors for the whole hour either way, 5 coins a visitor.
    expect(collectFirst.state.coins - start.coins).toBe(Math.floor(100 * 0.85 * 5));
    expect(cleanFirst.state.coins - cleaned.coins).toBe(collectFirst.state.coins - start.coins);
  });

  it('emptyBin gives 2 XP per piece and empties the bin', () => {
    const s = zoo([bin(5)]);
    const r = applyCommand(s, { type: 'emptyBin', binId: 40 }, T0);
    if (!r.ok) throw new Error(r.error);
    expect(r.state.objects.find((o) => o.id === 40)).toMatchObject({ fill: 0 });
    expect(r.state.xp).toBe(s.xp + 5 * TRASH_XP_BIN);
    expect(r.events[0]).toEqual({ type: 'cleaned', id: 40, xp: 5 * TRASH_XP_BIN });
    expect(applyCommand(r.state, { type: 'emptyBin', binId: 40 }, T0)).toEqual({ ok: false, error: 'nothingToCollect' });
  });
});

