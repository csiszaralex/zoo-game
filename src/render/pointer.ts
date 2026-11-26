import type { ThreeEvent } from '@react-three/fiber';

/** A click whose pointer moved more than this many pixels since pointerdown was a pan drag, not a click. */
const CLICK_DRAG_TOLERANCE_PX = 6;

/** True when a click event ended a MapControls pan drag and should be ignored. */
export function isDragClick(e: ThreeEvent<MouseEvent>): boolean {
  return e.delta > CLICK_DRAG_TOLERANCE_PX;
}
