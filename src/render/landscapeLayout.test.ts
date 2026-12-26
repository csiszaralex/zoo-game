import { describe, expect, it } from 'vitest';
import { ALL_AREAS, AREA_IDS, LANDSCAPE_SIZE, getArea, type AreaId } from '../data';
import { onLandscape } from '../game';
import { BAYS, BROOK, BROOK_BANK, brookEdges, landscapeProps } from './landscapeLayout';
import { propDef } from './props';
import { SCENERY_PROPS, sceneryLayout } from './sceneryLayout';
import { GRID_HALF, worldToTile } from './tiles';

const ALL: AreaId[] = [...AREA_IDS];

/** A point outside the zoo's land or on a landscape feature: no building can stand under it. */
function free(x: number, z: number): boolean {
  const tile = worldToTile(x, z, ALL);
  return tile === null || onLandscape(tile.x, tile.y);
}

describe('landscapeProps', () => {
  it('stands only in the areas bought, on their features', () => {
    expect(landscapeProps([]).size).toBe(0);
    for (const { id, landscape } of ALL_AREAS) {
      const pieces = [...landscapeProps([id]).values()].flat();
      const on = landscape.map((f) => pieces.filter(({ pos: [x, , z] }) => {
        const [fx, fz] = [f.x - GRID_HALF, f.y - GRID_HALF];
        return x > fx && x < fx + LANDSCAPE_SIZE && z > fz && z < fz + LANDSCAPE_SIZE;
      }).length);
      expect(on.reduce((a, b) => a + b), id).toBe(pieces.length);
      expect(on[0], id).toBe(on[1]);
    }
  });

  it('uses known models', () => {
    for (const kind of landscapeProps(ALL).keys()) expect(() => propDef(kind)).not.toThrow();
  });
});

describe('the brook', () => {
  it('and its bays leave every building tile dry, the banks included', () => {
    for (const { left, right } of brookEdges(BROOK_BANK)) {
      expect(free(...left), left.join()).toBe(true);
      expect(free(...right), right.join()).toBe(true);
    }
    for (const bay of BAYS) {
      const r = bay.radius + BROOK_BANK;
      for (let a = 0; a < 2 * Math.PI; a += 0.1) expect(free(bay.x + r * Math.cos(a), bay.z + r * Math.sin(a))).toBe(true);
    }
  });

  it('flows into every bay', () => {
    for (const bay of BAYS) expect(Math.min(...BROOK.map((p) => Math.hypot(p.x - bay.x, p.z - bay.z) - p.half))).toBeLessThan(bay.radius);
  });

  // An edge that runs backwards against the course folds the ribbon over itself.
  it('never folds over itself', () => {
    const edges = brookEdges(BROOK_BANK);
    for (let i = 1; i < edges.length; i++) {
      const [a, b] = [BROOK[i - 1]!, BROOK[i]!];
      for (const side of ['left', 'right'] as const) {
        const [[ax, az], [bx, bz]] = [edges[i - 1]![side], edges[i]![side]];
        expect((bx - ax) * (b.x - a.x) + (bz - az) * (b.z - a.z), `${side} ${i}`).toBeGreaterThan(0);
      }
    }
  });

  it('has no tree, bush or rock of the scenery in it once its area is bought', () => {
    expect(getArea('brook').landscape).toHaveLength(BAYS.length);
    for (const [kind, pieces] of sceneryLayout(['brook'])) {
      const reach = SCENERY_PROPS.find((p) => p.kind === kind)!.rawReach;
      for (const { pos, scale } of pieces) {
        for (const p of BROOK) expect(Math.hypot(p.x - pos[0], p.z - pos[2]) - reach * scale).toBeGreaterThanOrEqual(p.half + BROOK_BANK);
      }
    }
  });
});
