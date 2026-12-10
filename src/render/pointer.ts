import type { ThreeEvent } from '@react-three/fiber';

/** A click whose pointer moved more than this many pixels since pointerdown was a pan drag, not a click. */
const CLICK_DRAG_TOLERANCE_PX = 6;

/** True when a click event ended a MapControls pan drag and should be ignored. */
export function isDragClick(e: ThreeEvent<MouseEvent>): boolean {
  return e.delta > CLICK_DRAG_TOLERANCE_PX;
}

/**
 * A right click that steps back in build mode (stepBack): the right button, not dragged further than a click may move
 * (the right button pans the camera in path placement, and a drag must not cancel anything).
 */
export function isCancelClick(e: { button: number; movedPx: number }): boolean {
  return e.button === 2 && e.movedPx <= CLICK_DRAG_TOLERANCE_PX;
}

/**
 * A left click on the map that hit nothing clickable (the forest, the road): closes the open panel like a click on bare
 * ground. Not dragged further than a click may move, since a left drag pans the camera.
 */
export function isMissClick(e: { button: number; movedPx: number }): boolean {
  return e.button === 0 && e.movedPx <= CLICK_DRAG_TOLERANCE_PX;
}

/**
 * Click handler props spread onto a clickable object's group, with the pointer handlers that track it for the hand
 * pointer (hoverHandlers); empty when the object is not interactive.
 */
export type ClickProps = {
  onClick?: (e: ThreeEvent<MouseEvent>) => void;
  onPointerOver?: (e: ThreeEvent<PointerEvent>) => void;
  onPointerMove?: (e: ThreeEvent<PointerEvent>) => void;
  onPointerOut?: (e: ThreeEvent<PointerEvent>) => void;
};
