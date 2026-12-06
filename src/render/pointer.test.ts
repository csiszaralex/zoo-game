import { describe, expect, it } from 'vitest';
import { isCancelClick } from './pointer';

describe('isCancelClick', () => {
  it('is a right click that did not drag the camera', () => {
    expect(isCancelClick({ button: 0, movedPx: 0 })).toBe(false);
    expect(isCancelClick({ button: 2, movedPx: 0 })).toBe(true);
    expect(isCancelClick({ button: 2, movedPx: 6 })).toBe(true);
    expect(isCancelClick({ button: 2, movedPx: 30 })).toBe(false);
  });
});
