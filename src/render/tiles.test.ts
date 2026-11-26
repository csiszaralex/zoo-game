import { describe, expect, it } from 'vitest';
import { GRID_SIZE } from '../data';
import { footprint } from '../game';
import { MAIN_BUILDING_TILES, tileCenter, tilesCenter, worldToTile } from './tiles';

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
    expect(tilesCenter(footprint({ kind: 'habitat', x: 4, y: 6 }))).toEqual([cx + 0.5, 0, cz + 0.5]);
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
