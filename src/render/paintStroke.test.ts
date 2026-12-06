import { describe, expect, it } from 'vitest';
import { strokeStep, type PaintInput, type Stroke } from './paintStroke';

/** Feeds inputs in order and collects every painted tile and every click. */
function run(inputs: PaintInput[]): { stroke: Stroke | null; painted: Array<[number, number]>; clicks: Array<[number, number]> } {
  let stroke: Stroke | null = null;
  const painted: Array<[number, number]> = [];
  const clicks: Array<[number, number]> = [];
  for (const input of inputs) {
    const r = strokeStep(stroke, input);
    stroke = r.stroke;
    for (const t of r.paint) painted.push([t.x, t.y]);
    if (r.click) clicks.push([r.click.x, r.click.y]);
  }
  return { stroke, painted, clicks };
}

const touchDown = (pointerId: number, x: number, y: number): PaintInput => ({
  type: 'down',
  pointerId,
  pointerType: 'touch',
  button: 0,
  tile: { x, y },
});
const move = (pointerId: number, x: number, y: number): PaintInput => ({ type: 'move', pointerId, tile: { x, y } });
const leave = (pointerId: number): PaintInput => ({ type: 'move', pointerId, tile: null });
const up = (pointerId: number): PaintInput => ({ type: 'up', pointerId });

describe('strokeStep', () => {
  it('a mouse press paints nothing yet, and released on its tile it is a click, not a paint', () => {
    const mouseDown: PaintInput = { type: 'down', pointerId: 1, pointerType: 'mouse', button: 0, tile: { x: 2, y: 3 } };
    expect(strokeStep(null, mouseDown).paint).toEqual([]);
    expect(run([mouseDown, up(1)])).toMatchObject({ painted: [], clicks: [[2, 3]], stroke: null });
  });

  it('ignores a mouse button other than the primary one', () => {
    expect(run([{ type: 'down', pointerId: 1, pointerType: 'mouse', button: 2, tile: { x: 2, y: 3 } }]).painted).toEqual([]);
  });

  it('a touch tap paints its one tile on release (touch has no hover, so no line preview: no click)', () => {
    const down = strokeStep(null, touchDown(1, 4, 4));
    expect(down.paint).toEqual([]);
    expect(run([touchDown(1, 4, 4), up(1)])).toMatchObject({ painted: [[4, 4]], clicks: [] });
  });

  it('a drag paints and reports no click', () => {
    expect(run([touchDown(1, 4, 4), move(1, 5, 4), up(1)]).clicks).toEqual([]);
  });

  it('touch drag paints the first tile when moving into a second one', () => {
    const down = strokeStep(null, touchDown(1, 4, 4));
    expect(strokeStep(down.stroke, move(1, 4, 4)).paint).toEqual([]);
    expect(strokeStep(down.stroke, move(1, 5, 4)).paint).toEqual([
      { x: 4, y: 4 },
      { x: 5, y: 4 },
    ]);
    expect(run([touchDown(1, 4, 4), move(1, 5, 4), move(1, 6, 4), up(1)]).painted).toEqual([
      [4, 4],
      [5, 4],
      [6, 4],
    ]);
  });

  it('a second finger before any move discards the pending tile and paints nothing', () => {
    const r = run([touchDown(1, 4, 4), touchDown(2, 8, 8), move(1, 6, 4), move(2, 9, 9), up(1), up(2)]);
    expect(r.painted).toEqual([]);
    expect(r.stroke).toBeNull();
  });

  it('a second finger landing off the grid also ends the stroke', () => {
    const r = run([touchDown(1, 4, 4), { type: 'down', pointerId: 2, pointerType: 'touch', button: 0, tile: null }, up(1)]);
    expect(r.painted).toEqual([]);
  });

  it('the same pointerdown reported twice (ground, then window) keeps the stroke', () => {
    const r = run([
      touchDown(1, 4, 4),
      { type: 'down', pointerId: 1, pointerType: 'touch', button: 0, tile: null },
      up(1),
    ]);
    expect(r.painted).toEqual([[4, 4]]);
  });

  it('fills the tiles a fast move skipped', () => {
    const r = run([{ type: 'down', pointerId: 1, pointerType: 'mouse', button: 0, tile: { x: 1, y: 1 } }, move(1, 4, 1)]);
    expect(r.painted).toEqual([
      [1, 1],
      [2, 1],
      [3, 1],
      [4, 1],
    ]);
  });

  it('leaving the grid starts a fresh segment on re-entry, without a gap fill across the exit', () => {
    const r = run([
      { type: 'down', pointerId: 1, pointerType: 'mouse', button: 0, tile: { x: 1, y: 1 } },
      leave(1),
      move(1, 5, 5),
      move(1, 6, 5),
    ]);
    expect(r.painted).toEqual([
      [1, 1],
      [5, 5],
      [6, 5],
    ]);
  });

  it('pointercancel ends the stroke without painting the pending tile', () => {
    expect(run([touchDown(1, 4, 4), { type: 'cancel', pointerId: 1 }]).painted).toEqual([]);
  });
});
