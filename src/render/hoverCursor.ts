import type { ThreeEvent } from '@react-three/fiber';
import type { Object3D } from 'three';
import type { ObjectClickTarget } from './objectProps';

/**
 * The click targets the pointer is over now, by hovered object and instance (R3F reports pointerover and pointerout per
 * instance of an InstancedMesh). Read each frame by HoverCursor (Scene), which shows a hand where a click does something.
 */
const hovered = new Map<string, { obj: Object3D; target: ObjectClickTarget }>();

const keyOf = (e: ThreeEvent<PointerEvent>) => `${e.eventObject.uuid}/${e.instanceId ?? ''}`;

/** Pointer handlers that record the target `targetOf` names for the hovered object or instance (undefined: none). */
export function hoverHandlers(targetOf: (e: ThreeEvent<PointerEvent>) => ObjectClickTarget | undefined) {
  return {
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      const target = targetOf(e);
      if (target !== undefined) hovered.set(keyOf(e), { obj: e.eventObject, target });
    },
    onPointerOut: (e: ThreeEvent<PointerEvent>) => {
      hovered.delete(keyOf(e));
    },
  };
}

/** The targets under the pointer; an object that left the scene while hovered (sold, remounted) is dropped. */
export function hoveredTargets(): ObjectClickTarget[] {
  const targets: ObjectClickTarget[] = [];
  for (const [key, h] of hovered) {
    if (h.obj.parent === null) hovered.delete(key);
    else targets.push(h.target);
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
