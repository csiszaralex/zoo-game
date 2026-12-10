import type { ThreeEvent } from '@react-three/fiber';
import type { Object3D } from 'three';
import type { ObjectClickTarget } from './objectProps';

/**
 * The click targets the pointer is over now, by hovered object and instance (R3F reports pointerover and pointerout per
 * instance of an InstancedMesh), and whether each is the nearest one under the pointer. Read each frame by HoverCursor
 * (Scene), which shows a hand where a click does something.
 */
const hovered = new Map<string, { obj: Object3D; target: ObjectClickTarget; front: boolean }>();

const keyOf = (e: ThreeEvent<PointerEvent>) => `${e.eventObject.uuid}/${e.instanceId ?? ''}`;

/**
 * Whether the event's object (and instance) is the nearest one the ray hit. R3F hands a pointer event to every object
 * along the ray, but a click only to the nearest (its onClick stops the propagation), so only that one may show the hand.
 */
function isFront(e: ThreeEvent<PointerEvent>): boolean {
  const first = e.intersections[0];
  return first !== undefined && first.eventObject === e.eventObject && first.instanceId === e.instanceId;
}

/**
 * Pointer handlers that record the target `targetOf` names for the hovered object or instance (undefined: none), and
 * keep its front flag up to date while the pointer moves over it (another object may slide in front or away).
 */
export function hoverHandlers(targetOf: (e: ThreeEvent<PointerEvent>) => ObjectClickTarget | undefined) {
  const record = (e: ThreeEvent<PointerEvent>) => {
    const target = targetOf(e);
    if (target !== undefined) hovered.set(keyOf(e), { obj: e.eventObject, target, front: isFront(e) });
  };
  return {
    onPointerOver: record,
    onPointerMove: record,
    onPointerOut: (e: ThreeEvent<PointerEvent>) => {
      hovered.delete(keyOf(e));
    },
  };
}

/**
 * The target under the pointer that a click would reach (the nearest hovered one), as a list (empty or one); an object
 * that left the scene while hovered (sold, remounted) is dropped.
 */
export function hoveredTargets(): ObjectClickTarget[] {
  const targets: ObjectClickTarget[] = [];
  for (const [key, h] of hovered) {
    if (h.obj.parent === null) hovered.delete(key);
    else if (h.front) targets.push(h.target);
  }
  return targets;
}

/**
 * Forgets every hovered target. Called when the objects stop or start taking clicks: their handlers come and go then,
 * so no pointerout would clear what was hovered.
 */
export function clearHovered(): void {
  hovered.clear();
}
