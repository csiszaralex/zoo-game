import { describe, expect, it } from 'vitest';
import { footprint } from '../game';
import { fenceHalfSize, fenceLayout, fencePieces } from './fence';
import { FENCE_INSET, extent, tilesCenter } from './tiles';

describe('fencePieces', () => {
  it('maps every post and rail instance index to its own habitat id, habitat by habitat', () => {
    // Two habitats of the same definition, so they differ in id and position only.
    const habitats = [
      { id: 7, kind: 'habitat' as const, defId: 'meadow', x: 0, y: 0 },
      { id: 3, kind: 'habitat' as const, defId: 'meadow', x: 5, y: 2 },
    ];
    const { posts, rails } = fencePieces(habitats);

    let postIndex = 0;
    let railIndex = 0;
    for (const h of habitats) {
      const tiles = footprint(h);
      const [cx, , cz] = tilesCenter(tiles);
      const layout = fenceLayout(...extent(tiles));
      for (const [x, z] of layout.posts) {
        const p = posts[postIndex++];
        expect(p?.habitatId).toBe(h.id);
        expect(p?.pos[0]).toBeCloseTo(cx + x);
        expect(p?.pos[2]).toBeCloseTo(cz + z);
      }
      for (const r of layout.rails) {
        const p = rails[railIndex++];
        expect(p?.habitatId).toBe(h.id);
        expect(p?.scale).toEqual(r.size);
        expect(p?.pos[0]).toBeCloseTo(cx + r.pos[0]);
        expect(p?.pos[2]).toBeCloseTo(cz + r.pos[2]);
      }
    }
    expect(posts).toHaveLength(postIndex);
    expect(rails).toHaveLength(railIndex);
  });
});

describe('fenceLayout', () => {
  it('puts a post at every tile border of the rectangle and two rails on each side', () => {
    const { posts, rails } = fenceLayout(3, 2);
    // 4 posts along each long side, plus 1 inner post along each short side.
    expect(posts).toHaveLength(2 * (3 + 2));
    expect(new Set(posts.map((p) => p.join(','))).size).toBe(posts.length);
    expect(rails).toHaveLength(8);
  });

  it('keeps the fence FENCE_INSET inside the footprint', () => {
    const [hw, hd] = fenceHalfSize(3, 2);
    expect(hw).toBeCloseTo(1.5 - FENCE_INSET);
    expect(hd).toBeCloseTo(1 - FENCE_INSET);
    for (const [x, z] of fenceLayout(3, 2).posts) {
      expect(Math.abs(x)).toBeLessThanOrEqual(hw + 1e-9);
      expect(Math.abs(z)).toBeLessThanOrEqual(hd + 1e-9);
      expect(Math.abs(Math.abs(x) - hw) < 1e-9 || Math.abs(Math.abs(z) - hd) < 1e-9).toBe(true);
    }
  });
});
