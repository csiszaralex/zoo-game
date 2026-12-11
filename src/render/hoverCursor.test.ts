import type { ThreeEvent } from '@react-three/fiber';
import { Object3D } from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { clearHovered, hoveredTargets, hoverHandlers } from './hoverCursor';

/** An object in the scene (hoveredTargets drops one without a parent). */
function placed(): Object3D {
  const o = new Object3D();
  new Object3D().add(o);
  return o;
}

/** A pointer event as R3F hands it to `on`'s handlers: `front` is the nearest object the ray hit. */
const pointer = (on: Object3D, front: Object3D) =>
  ({ eventObject: on, instanceId: undefined, intersections: [{ eventObject: front }, { eventObject: on }] }) as unknown as ThreeEvent<PointerEvent>;

describe('hoveredTargets', () => {
  afterEach(() => clearHovered());

  it('names only the nearest object under the pointer: a click reaches no object behind it', () => {
    const tower = placed();
    const habitat = placed();
    const towerHover = hoverHandlers(() => 'main');
    const habitatHover = hoverHandlers(() => 7);
    // R3F reports pointerover for every object along the ray, the nearest first.
    towerHover.onPointerOver(pointer(tower, tower));
    habitatHover.onPointerOver(pointer(habitat, tower));
    expect(hoveredTargets()).toEqual(['main']);
  });

  it('follows the pointer moving off the front object while still over the one behind', () => {
    const tower = placed();
    const habitat = placed();
    const towerHover = hoverHandlers(() => 'main');
    const habitatHover = hoverHandlers(() => 7);
    towerHover.onPointerOver(pointer(tower, tower));
    habitatHover.onPointerOver(pointer(habitat, tower));
    towerHover.onPointerOut(pointer(tower, habitat));
    habitatHover.onPointerMove(pointer(habitat, habitat));
    expect(hoveredTargets()).toEqual([7]);
  });
});
