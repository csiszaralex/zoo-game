import { describe, expect, it } from 'vitest';
import { BEHAVIOURS } from './behaviour';
import { SWISH_ANGLE, WAG_S, YAW_MAX, newFidget, stepFidget, type Fidget } from './fidget';
import { seeded } from './random';

const DT = 1 / 30;
/** What `read` gives at each step of `seconds` seconds. */
function run<T>(name: keyof typeof BEHAVIOURS, seconds: number, read: (f: Fidget) => T, standing = true, cuddled = false): T[] {
  const rand = seeded(3);
  const f = newFidget(rand);
  return Array.from({ length: Math.round(seconds / DT) }, (_, i) => {
    stepFidget(f, BEHAVIOURS[name], DT, standing, cuddled ? i * DT : Infinity, rand);
    return read(f);
  });
}
const moving = (angles: number[]) => angles.filter((a) => Math.abs(a) > 0.02).length / angles.length;

describe('stepFidget', () => {
  it('swishes the tail now and then, seldom on a sleepy animal, and wags it all the time after a cuddle', () => {
    const tail = (name: keyof typeof BEHAVIOURS) => run(name, 300, (f) => f.tail);
    expect(Math.max(...tail('greedy').map(Math.abs))).toBeLessThanOrEqual(SWISH_ANGLE);
    expect(moving(tail('greedy'))).toBeGreaterThan(0.1);
    expect(moving(tail('greedy'))).toBeLessThan(0.4);
    expect(moving(tail('sleepy'))).toBeLessThan(moving(tail('greedy')) * 0.7);
    expect(moving(run('greedy', WAG_S, (f) => f.tail, true, true))).toBeGreaterThan(0.8);
  });

  it('twitches one ear at a time', () => {
    const ears = run('greedy', 120, (f) => [...f.ears]);
    expect(ears.filter(([l, r]) => l !== 0 && r !== 0)).toEqual([]);
    for (const side of [0, 1]) expect(ears.some((e) => e[side]! > 0.3)).toBe(true);
  });

  it('turns the head only while standing, a curious animal more often, and a sleepy one lets it hang', () => {
    const yaw = run('greedy', 120, (f) => f.yaw);
    expect(Math.max(...yaw.map(Math.abs))).toBeGreaterThan(YAW_MAX / 2);
    expect(Math.max(...yaw.map(Math.abs))).toBeLessThanOrEqual(YAW_MAX);
    expect(run('greedy', 120, (f) => f.yaw, false).filter((y) => y !== 0)).toEqual([]);
    const looks = (name: keyof typeof BEHAVIOURS) => new Set(run(name, 120, (f) => f.yawTo)).size;
    expect(looks('curious')).toBeGreaterThan(looks('greedy') * 1.5);
    expect(run('sleepy', 10, (f) => f.pitch).at(-1)).toBeCloseTo(BEHAVIOURS.sleepy.droop);
  });
});
