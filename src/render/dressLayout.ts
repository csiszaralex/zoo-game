import type { HolidayId } from '../data';
import { ENTRANCE_X, ROAD_START_Z } from './entranceLayout';
import { mainBuildingAt } from './mainBuilding';
import { DECOR_PROPS } from './objectProps';
import type { PropPlacement } from './PropInstances';
import { propDef } from './props';

/** What stands by the entrance and the main building in each holiday: its own two decorations, a little smaller. */
const PIECES: Readonly<Record<HolidayId, readonly [small: string, large: string]>> = {
  valentine: ['roseBed', 'heartGate'],
  easter: ['eggNest', 'eggTree'],
  halloween: ['jackOLantern', 'ghostTree'],
  christmas: ['snowman', 'christmasTree'],
};

/**
 * Where it all stands for each look of the main building (MAIN_BUILDING_STAGES), from the middle of the road's start: the
 * garland across the road, the small pieces beside it, and the large one by the building. The larger buildings hide the
 * entrance, so there the garland is in front of them, where no car stands beside the road.
 */
const SPOTS: Readonly<Record<string, { garland: number; small: readonly (readonly [x: number, z: number])[]; large: readonly [x: number, z: number] }>> = {
  'main-building': { garland: -0.45, small: [[-1.2, -0.45], [1.2, -0.45]], large: [3.85, -0.45] },
  'main-building-2': { garland: 3.8, small: [[1.2, 3.4], [4.3, 1.2]], large: [4.4, 2.4] },
  'main-building-3': { garland: 4.5, small: [[1.2, 3.4], [2.6, 3.4]], large: [4.6, 2.5] },
  'main-building-4': { garland: 4.5, small: [[1.2, 5], [4.7, 4.3]], large: [4.3, 2.4] },
};

/** The dress of the entrance and the main building of a park of `level` in `holiday`, by prop kind for PropGroups. Look only. */
export function holidayDress(holiday: HolidayId, level: number): ReadonlyMap<string, readonly PropPlacement[]> {
  const at = (kind: string, x: number, z: number, size: number): PropPlacement => ({ pos: [x, 0, z], rotY: 0, scale: propDef(kind).scale * size });
  const [small, large] = PIECES[holiday].map((id) => DECOR_PROPS[id]!) as [string, string];
  const garland = `garland-${holiday}`;
  const spots = SPOTS[mainBuildingAt(level).prop]!;
  const place = (kind: string, [x, z]: readonly [number, number], size: number) => at(kind, ENTRANCE_X + x, ROAD_START_Z + z, size);
  return new Map([
    [garland, [place(garland, [0, spots.garland], 1)]],
    [small, spots.small.map((s) => place(small, s, 0.8))],
    [large, [place(large, spots.large, 0.8)]],
  ]);
}
