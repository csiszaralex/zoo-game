import { describe, expect, it } from 'vitest';
import { GRID_SIZE } from '../data';
import { FAR_HAZE, FOG_FAR, FOG_NEAR } from './fog';
import { VIEW_REACH } from './viewReach';
import { SCENERY_OUTER } from './sceneryLayout';

/** three's fog factor (fog_fragment): smoothstep from FOG_NEAR to FOG_FAR of the fog distance. */
function fogAt(d: number): number {
  const t = Math.min(1, Math.max(0, (d - FOG_NEAR) / (FOG_FAR - FOG_NEAR)));
  return t * t * (3 - 2 * t);
}

describe('fog', () => {
  it('leaves the zoo and the scenery ring clear', () => {
    expect(fogAt(GRID_SIZE / 2 + SCENERY_OUTER)).toBe(0);
  });

  it('only gently hazes the farthest forest any view sees', () => {
    expect(fogAt(VIEW_REACH)).toBeCloseTo(FAR_HAZE, 9);
    expect(FAR_HAZE).toBeLessThanOrEqual(0.3);
  });
});
