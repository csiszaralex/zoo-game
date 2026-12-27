import { describe, expect, it } from 'vitest';
import type { PlacedObject } from '../game';
import { testPath } from '../game/testAnimal';
import { clickBoxes } from './clickBoxes';
import { MAIN_BUILDING_STAGES } from './mainBuilding';
import { objectPropPiece, objectPropPieces } from './objectProps';
import { propDef } from './props';
import { PATH_HEIGHT, extent, tilesCenter } from './tiles';

const OBJECTS: PlacedObject[] = [
  { id: 1, kind: 'shop', defId: 'feedingStation', x: 3, y: 4, lastCollectedAt: 0 },
  { id: 2, kind: 'decor', defId: 'tree', x: 6, y: 2, fill: 0 },
  testPath(3, 8, 8),
  { id: 4, kind: 'decor', defId: 'bench', x: 8, y: 8, fill: 0 },
];

describe('objectPropPiece', () => {
  it('a quarter turn turns the model by 90 degrees where it stands, on top of the turn a tree has by its id', () => {
    for (const obj of OBJECTS) {
      if (obj.kind === 'path') continue;
      const still = objectPropPiece(obj)!.piece;
      const turned = objectPropPiece({ ...obj, turn: 1 })!.piece;
      expect(turned.pos).toEqual(still.pos);
      expect(Math.sin(turned.rotY - still.rotY)).toBeCloseTo(1);
    }
  });
});

describe('clickBoxes', () => {
  it('gives every shop, decoration and the main building a click box with its click target, with no model loaded', () => {
    // The fallback of PropGroups draws exactly these boxes while a kind's file loads or after it failed.
    const targets = [...objectPropPieces(OBJECTS).values()].flatMap((pieces) => clickBoxes(pieces).map((b) => b.piece.target));
    expect(new Set(targets)).toEqual(new Set([1, 2, 4, 'main']));
    expect(targets).toHaveLength(4);
  });

  it('stands a box on its piece, square to the grid and covering its footprint', () => {
    const groups = objectPropPieces(OBJECTS);
    const [tree] = clickBoxes(groups.get('tree_oak') ?? []);
    const [x, , z] = tilesCenter([{ x: 6, y: 2 }]);
    const height = propDef('tree_oak').rawHeight * propDef('tree_oak').scale;
    expect(tree?.size).toEqual([1, height, 1]);
    expect(tree?.center).toEqual([x, height / 2, z]);

    const [bench] = clickBoxes(groups.get('stall-bench') ?? []);
    expect(bench?.center[1]).toBeCloseTo(PATH_HEIGHT + (bench?.size[1] ?? NaN) / 2);

    const [main] = clickBoxes(groups.get(MAIN_BUILDING_STAGES[0]!.prop) ?? []);
    const [w, d] = extent(MAIN_BUILDING_STAGES[0]!.tiles);
    expect([main?.size[0], main?.size[2]]).toEqual([w, d]);
  });

  it('skips a piece without a click size', () => {
    expect(clickBoxes([{ pos: [0, 0, 0], rotY: 0, scale: 1 }])).toEqual([]);
  });
});
