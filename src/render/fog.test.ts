import { describe, expect, it } from 'vitest';
import { FAR_HAZE, FOG_FAR, FOG_NEAR } from './fog';
import { VIEW_REACH } from './viewReach';
import { SCENERY_OUTER } from './sceneryLayout';
import { GRID_HALF } from './tiles';

/** three's fog factor (fog_fragment): smoothstep from FOG_NEAR to FOG_FAR of the fog distance. */
function fogAt(d: number): number {
  const t = Math.min(1, Math.max(0, (d - FOG_NEAR) / (FOG_FAR - FOG_NEAR)));
  return t * t * (3 - 2 * t);
}

describe('fog', () => {
  it('leaves the zoo and the scenery ring clear: the fog starts at their outer edge and then only thickens', () => {
    // FOG_NEAR is defined as GRID_HALF + SCENERY_OUTER, so the first assertion pins that constant; the rest check
    // the curve it starts: clear inside, rising past the edge, and FOG_FAR beyond the farthest seen ground.
    expect(FOG_NEAR).toBe(GRID_HALF + SCENERY_OUTER);
    expect(fogAt(GRID_HALF)).toBe(0);
    expect(fogAt(FOG_NEAR + 0.5)).toBeGreaterThan(0);
    expect(fogAt(FOG_NEAR + 0.5)).toBeLessThan(fogAt(VIEW_REACH));
    expect(VIEW_REACH).toBeGreaterThan(FOG_NEAR);
    expect(FOG_FAR).toBeGreaterThan(VIEW_REACH);
  });

  it('only gently hazes the farthest forest any view sees', () => {
    expect(fogAt(VIEW_REACH)).toBeCloseTo(FAR_HAZE, 9);
    expect(FAR_HAZE).toBeLessThanOrEqual(0.3);
  });
});
