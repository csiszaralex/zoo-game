import { describe, expect, it } from 'vitest';
import { AREA_IDS, GRID_SIZE } from '../data';
import { footprint } from '../game';
import { MAIN_BUILDING_TILES, MAX_LAND_TILES, areaRect, landTiles, tileCenter, tileStepsBetween, tilesCenter, worldToTile } from './tiles';

describe('tileCenter', () => {
  it('centers the grid on the origin', () => {
    expect(tileCenter(0, 0)).toEqual([-GRID_SIZE / 2 + 0.5, 0, -GRID_SIZE / 2 + 0.5]);
    expect(tileCenter(GRID_SIZE - 1, GRID_SIZE - 1)).toEqual([GRID_SIZE / 2 - 0.5, 0, GRID_SIZE / 2 - 0.5]);
  });

  it('puts the middle tile of an odd grid on the origin', () => {
    const mid = (GRID_SIZE - 1) / 2;
    expect(tileCenter(mid, mid)).toEqual([0, 0, 0]);
  });
});

describe('landTiles', () => {
  it('is the plot alone, then the areas too, each tile once and found again under its center', () => {
    expect(landTiles([])).toHaveLength(GRID_SIZE * GRID_SIZE);
    const all = landTiles(AREA_IDS);
    expect(all).toHaveLength(MAX_LAND_TILES);
    expect(new Set(all.map((t) => `${t.x},${t.y}`)).size).toBe(MAX_LAND_TILES);
    for (const t of all) {
      const [x, , z] = tileCenter(t.x, t.y);
      expect(worldToTile(x, z, [...AREA_IDS])).toEqual(t);
    }
  });

  it('an area is drawn where its tiles are, and is no tile before it is bought', () => {
    const r = areaRect('brook');
    expect([r.minX, r.maxX]).toEqual([-GRID_SIZE / 2 - 3, -GRID_SIZE / 2]);
    expect(worldToTile(r.minX + 0.5, 0)).toBeNull();
    expect(worldToTile(r.minX + 0.5, 0, ['brook'])).toMatchObject({ x: -3 });
  });
});

describe('worldToTile', () => {
  it('round-trips every tile center', () => {
    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const [wx, , wz] = tileCenter(x, y);
        expect(worldToTile(wx, wz)).toEqual({ x, y });
      }
    }
  });

  it('maps points near a tile edge into that tile', () => {
    const [wx, , wz] = tileCenter(3, 4);
    expect(worldToTile(wx + 0.49, wz - 0.49)).toEqual({ x: 3, y: 4 });
  });

  it('returns null outside the grid', () => {
    const [wx, , wz] = tileCenter(0, GRID_SIZE - 1);
    expect(worldToTile(wx - 1, wz)).toBeNull();
    expect(worldToTile(wx, wz + 1)).toBeNull();
  });
});

describe('tilesCenter', () => {
  it('is the tile center for a single tile', () => {
    expect(tilesCenter([{ x: 2, y: 5 }])).toEqual(tileCenter(2, 5));
  });

  it('is the shared corner for a 2x2 habitat footprint', () => {
    const [cx, , cz] = tileCenter(4, 6);
    expect(tilesCenter(footprint({ kind: 'habitat', defId: 'meadow', x: 4, y: 6 }))).toEqual([cx + 0.5, 0, cz + 0.5]);
  });

  it('rejects an empty list', () => {
    expect(() => tilesCenter([])).toThrow();
  });
});

describe('MAIN_BUILDING_TILES', () => {
  it('lies entirely outside the playable grid', () => {
    for (const t of MAIN_BUILDING_TILES) {
      const [wx, , wz] = tileCenter(t.x, t.y);
      expect(worldToTile(wx, wz)).toBeNull();
    }
  });
});

describe('tileStepsBetween', () => {
  const isNeighbour = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;

  it('is empty for the same tile', () => {
    expect(tileStepsBetween({ x: 3, y: 3 }, { x: 3, y: 3 })).toEqual([]);
  });

  it('walks a straight line, excluding the start and including the end', () => {
    expect(tileStepsBetween({ x: 1, y: 2 }, { x: 4, y: 2 })).toEqual([
      { x: 2, y: 2 },
      { x: 3, y: 2 },
      { x: 4, y: 2 },
    ]);
  });

  it('fills a diagonal jump with edge-connected tiles', () => {
    const from = { x: 2, y: 2 };
    const steps = tileStepsBetween(from, { x: 5, y: 7 });
    expect(steps).toHaveLength(3 + 5);
    expect(steps.at(-1)).toEqual({ x: 5, y: 7 });
    let prev = from;
    for (const s of steps) {
      expect(isNeighbour(prev, s)).toBe(true);
      prev = s;
    }
  });
});
