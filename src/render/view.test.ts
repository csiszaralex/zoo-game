import { describe, expect, it } from 'vitest';
import { PAN_LIMIT, clampPan } from './view';

const vec = (x: number, y: number, z: number) => ({ x, y, z });

describe('clampPan', () => {
  it('leaves a target inside the limit and the camera untouched', () => {
    const target = vec(1, 0, -2);
    const position = vec(30, 34, 30);
    clampPan(target, position);
    expect(target).toEqual(vec(1, 0, -2));
    expect(position).toEqual(vec(30, 34, 30));
  });

  it('pulls a target past the limit back onto it and moves the camera by the same offset', () => {
    const target = vec(PAN_LIMIT + 2, 0, -PAN_LIMIT - 1);
    const position = vec(30, 34, 30);
    clampPan(target, position);
    expect(target).toEqual(vec(PAN_LIMIT, 0, -PAN_LIMIT));
    expect(position).toEqual(vec(28, 34, 31));
  });
});
