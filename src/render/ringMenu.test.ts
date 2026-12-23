import { describe, expect, it } from 'vitest';
import { bubbleCentre, ringCentre } from './ringMenu';

const SIZE = { width: 1536, height: 730 };

describe('bubbleCentre', () => {
  it('moves a bubble down from under the HUD, and leaves the one of a habitat out of view', () => {
    expect(bubbleCentre([700, 400], 16)).toEqual([700, 400]);
    expect(bubbleCentre([700, 57], 16)).toEqual([700, 96]);
    expect(bubbleCentre([700, -100], 16)).toEqual([700, -100]);
  });
});

describe('ringCentre', () => {
  it('stays over a habitat in the middle of the map', () => {
    expect(ringCentre([700, 400], SIZE, 16, false)).toEqual([700, 400]);
  });

  it('comes down from under the HUD and in from every other edge', () => {
    expect(ringCentre([700, 60], SIZE, 16, false)).toEqual([700, 172]);
    expect(ringCentre([700, 729], SIZE, 16, false)).toEqual([700, 622]);
    expect(ringCentre([0, 400], SIZE, 16, false)).toEqual([284, 400]);
    expect(ringCentre([1536, 400], SIZE, 16, false)).toEqual([1344, 400]);
  });

  it('keeps clear of the first steps card while it shows', () => {
    expect(ringCentre([0, 400], SIZE, 16, true)).toEqual([440, 400]);
  });

  it('sits in the middle of the free part when the ring does not fit', () => {
    expect(ringCentre([0, 400], { width: 360, height: 730 }, 16, false)[0]).toBe((284 + 168) / 2);
  });
});
