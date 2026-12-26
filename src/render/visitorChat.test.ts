import { OrthographicCamera } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { nearestAnimal, registerAnimals } from './animalPlaces';
import { THOUGHT_Y, guestAt } from './guestAt';
import { MAX_THOUGHTS, TALK_S, THOUGHT_GAP_S, THOUGHT_S, WANT_GAP_S, hush, mayThink, passChatTime, passGuestTime, speak, think, useVisitorChat, watchHeading, type Guest } from './visitorChat';

const guest = (x = 0, z = 0): Guest => ({ x, z, wait: 0, watch: null, thoughtS: 0, talkS: 0, lastLine: null });

beforeEach(() => {
  useVisitorChat.setState({ thoughts: [], speech: null });
  passChatTime(WANT_GAP_S);
});

describe('the icons over the visitors', () => {
  it('last THOUGHT_S and come one after the other, those that miss something more rarely', () => {
    const g = guest();
    think(g, 'bench');
    expect([mayThink('heart'), mayThink('want')]).toEqual([false, false]);
    passChatTime(THOUGHT_GAP_S);
    expect([mayThink('heart'), mayThink('want')]).toEqual([true, false]);
    passGuestTime(g, THOUGHT_S - 0.1);
    expect(useVisitorChat.getState().thoughts).toHaveLength(1);
    passGuestTime(g, 0.2);
    expect(useVisitorChat.getState().thoughts).toEqual([]);
  });

  it('are at most MAX_THOUGHTS at once', () => {
    for (let i = 0; i < MAX_THOUGHTS; i++) think(guest(), 'heart');
    passChatTime(WANT_GAP_S);
    expect(mayThink('heart')).toBe(false);
  });
});

describe('speak', () => {
  it('stops the visitor, replaces its icon, and only one speaks at a time', () => {
    const [a, b] = [guest(), guest()];
    think(a, 'bench');
    speak(a);
    expect([a.wait, a.thoughtS, useVisitorChat.getState().thoughts]).toEqual([TALK_S, 0, []]);
    speak(b);
    expect([a.talkS, useVisitorChat.getState().speech?.guest]).toEqual([0, b]);
    hush(b);
    expect(useVisitorChat.getState().speech).toBeNull();
  });
});

it('a visitor follows the nearest animal with its look', () => {
  const lion = { x: 1, z: 0, top: 1, spot: null };
  const leave = registerAnimals(5, { x: 10, z: 0, anchors: new Map([[1, { x: -1, z: 3, top: 1, spot: null }], [2, lion]]) });
  expect([nearestAnimal(5, 11, -1), nearestAnimal(6, 0, 0)]).toEqual([2, null]);
  const g = { ...guest(11, -1), watch: { id: 5, animalId: 2, x: 10, z: 0 } };
  expect(watchHeading(g)).toBeCloseTo(0);
  lion.x = 2;
  expect(watchHeading(g)).toBeCloseTo(Math.PI / 4);
  leave();
  expect(watchHeading(g)).toBeNull();
});

describe('guestAt', () => {
  const size = { width: 1000, height: 1000 };
  // Looks along -z at 100 pixels per world unit: the point (x, y) of the world is at (500 + 100x, 500 - 100y).
  const camera = new OrthographicCamera(-5, 5, 5, -5, 0.1, 100);
  camera.position.z = 10;
  camera.updateMatrixWorld();

  it('finds the visitor under the point, the nearest of two, and nobody beside them', () => {
    const [a, b] = [guest(0), guest(0.2)];
    expect(guestAt([a, b], [503, 474], camera, size, 100)).toBe(a);
    expect(guestAt([a, b], [517, 474], camera, size, 100)).toBe(b);
    expect(guestAt([a, b], [600, 474], camera, size, 100)).toBeNull();
  });

  it('takes a point on its icon only while it has one', () => {
    const g = guest();
    const icon = [500, 500 - THOUGHT_Y * 100] as const;
    expect(guestAt([g], icon, camera, size, 100)).toBeNull();
    expect(guestAt([{ ...g, thoughtS: 1 }], icon, camera, size, 100)).not.toBeNull();
  });
});
