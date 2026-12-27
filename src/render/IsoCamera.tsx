import { MapControls, OrthographicCamera } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { MOUSE, TOUCH } from 'three';
import {
  ARROW_KEYS_UI_ATTR,
  CAMERA_POSITION,
  arrowPanOffset,
  clampPan,
  clampZoom,
  fitZoom,
  panBounds,
  wheelZoomFactor,
  zoomRange,
} from './view';
import { usePhotoMode } from './photo';
import { useGameStore } from '../store/gameStore';
import { useLessMotion } from '../store/viewSettings';
import { cameraKeyOf, isFreeKey, isTypingTarget } from './keys';

/**
 * Pointer mapping. Normal: MapControls' defaults (left drag / one finger pans, wheel / pinch zooms; the
 * rotate slots never rotate since enableRotate is false). Paint mode: left drag and one finger are left to the
 * scene for drag painting and sweeping (an unmapped slot does nothing in OrbitControls), so the view pans with the right
 * button or two fingers instead; wheel and pinch still zoom.
 */
const NORMAL_BUTTONS = { LEFT: MOUSE.PAN, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.ROTATE };
const NORMAL_TOUCHES = { ONE: TOUCH.PAN, TWO: TOUCH.DOLLY_ROTATE };
const PAINT_BUTTONS = { MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.PAN };
const PAINT_TOUCHES = { TWO: TOUCH.DOLLY_PAN };

const boundsNow = () => panBounds(useGameStore.getState().state.areas);

/**
 * Whether a key event belongs to the browser rather than to arrow-key panning: typed into a form field or an editable
 * element, or pressed while the focus is inside UI marked with ARROW_KEYS_UI_ATTR (the side panel's scrolling list).
 */
function keyBelongsToUi(target: EventTarget | null): boolean {
  if (isTypingTarget(target)) return true;
  return target instanceof HTMLElement && target.closest(`[${ARROW_KEYS_UI_ATTR}]`) !== null;
}

/**
 * Orthographic isometric camera with MapControls: drag pans, wheel and pinch zoom, no rotation.
 * In paint mode the left button and one finger do not pan (see PAINT_BUTTONS). Photo mode goes in closer (zoomRange), and
 * leaving it brings back the view from before.
 */
export function IsoCamera({ paintMode }: { paintMode: boolean }) {
  const get = useThree((s) => s.get);
  // The starting zoom is computed once on mount; later window resizes keep the player's zoom unless it leaves the
  // new range below.
  const [zoom] = useState(() => {
    const { width, height } = get().size;
    return fitZoom(width, height);
  });
  // Without damping the view stops at once instead of gliding on.
  const calm = useLessMotion();
  const controls = useRef<ComponentRef<typeof MapControls>>(null);

  // The zoom limits follow the canvas size: the forest (viewReach.ts) assumes the zoom-out limit of the current canvas.
  // Plain numbers as props are applied to the controls without reconnecting them (see keepOverGrid).
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  const photo = usePhotoMode((s) => s.on);
  const range = zoomRange(width, height, photo);
  const { min: minZoom, max: maxZoom } = range;

  // Keeps the pan target over the zoo's land. Stable on purpose: drei's MapControls disconnects and reconnects the controls
  // whenever its onChange prop changes, which drops the document listeners of a drag in progress and leaves the
  // controls stuck in their drag state (they then ignore the wheel too). The scene re-renders on every pointer move.
  const keepOverGrid = useCallback(() => {
    const c = controls.current;
    if (c) clampPan(c.target, c.object.position, boundsNow());
  }, []);

  // Arrow keys pan the view by KEY_PAN_PX screen pixels (arrowPanOffset), wherever the focus is except in a form field
  // or a side panel (keyBelongsToUi): there the browser keeps the key, so a caret moves and a list scrolls. A key with a
  // modifier, or one another handler already took (defaultPrevented), is left alone too. The target and the camera move
  // by the same offset, so the view angle stays; clampPan keeps the step over the grid, and update() fires 'change',
  // which runs onChange (keepOverGrid) and drei's invalidate. The handler reads the controls from the ref on every key,
  // so it follows whichever controls object drei currently has (MapControls makes a new one for a new default camera),
  // and it does not depend on the controls' own key handling or on when drei reconnects them.
  // The camera keys (cameraKeyOf: + and - zoom like the wheel, dollyOut clamping to the range; 0 pans back to the
  // grid's center) work wherever a shortcut may (isFreeKey), Shift allowed, since + needs it on a Hungarian keyboard.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const c = controls.current;
      if (!c || !c.enabled) return;
      const camKey = isFreeKey(e) ? cameraKeyOf(e.key) : null;
      if (camKey?.type === 'zoom' && c.enableZoom) {
        e.preventDefault();
        c.dollyOut(camKey.factor);
        return;
      }
      if (camKey?.type === 'center' && c.enablePan) {
        e.preventDefault();
        c.object.position.x -= c.target.x;
        c.object.position.z -= c.target.z;
        c.target.x = 0;
        c.target.z = 0;
        c.update();
        return;
      }
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      if (!c.enablePan || keyBelongsToUi(e.target)) return;
      const offset = arrowPanOffset(e.key, c.object.zoom);
      if (!offset) return;
      e.preventDefault();
      c.target.x += offset.x;
      c.target.z += offset.z;
      c.object.position.x += offset.x;
      c.object.position.z += offset.z;
      clampPan(c.target, c.object.position, boundsNow());
      c.update();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const camera = useThree((s) => s.camera);
  // Wheel zoom in proportion to the scroll amount (wheelZoomFactor). OrbitControls zooms by a fixed step per wheel
  // event whatever its deltaY, so a touchpad's many small events raced through the range. This listener runs first
  // (capture phase on window) and stops the event before it reaches the controls' own wheel listener on their element.
  // Pinch on a touch screen stays with the controls at their default zoomSpeed, which tracks the fingers 1:1.
  // dollyOut(f) multiplies the camera zoom by f, clamps it to minZoom / maxZoom and runs update(), whose 'change' event
  // calls onChange (keepOverGrid) and drei's invalidate. The zoom stays centred on the screen as before (zoomToCursor
  // is off). Unlike the controls' own handler this also zooms during a drag, which is harmless for an ortho camera.
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const onWheel = (e: WheelEvent) => {
      const el = c.domElement;
      if (!el || !(e.target instanceof Node) || !el.contains(e.target)) return;
      if (!c.enabled || !c.enableZoom) return;
      e.preventDefault();
      e.stopPropagation();
      c.dollyOut(wheelZoomFactor(e.deltaY, e.deltaMode, e.ctrlKey));
    };
    window.addEventListener('wheel', onWheel, { capture: true, passive: false });
    return () => window.removeEventListener('wheel', onWheel, { capture: true });
  }, [camera]);

  useEffect(() => {
    if (!photo) return;
    const c = controls.current;
    if (!c) return;
    const before = { zoom: c.object.zoom, position: c.object.position.clone(), target: c.target.clone() };
    return () => {
      c.object.zoom = before.zoom;
      c.object.updateProjectionMatrix();
      c.object.position.copy(before.position);
      c.target.copy(before.target);
      c.update();
    };
  }, [photo]);

  // After a resize (and after photo mode) the player's zoom stays, unless it falls outside the new range: then it is pulled onto the limit.
  useEffect(() => {
    const current = get().camera;
    const clamped = clampZoom(current.zoom, { min: minZoom, max: maxZoom });
    if (clamped === current.zoom) return;
    current.zoom = clamped;
    current.updateProjectionMatrix();
  }, [get, camera, minZoom, maxZoom]);

  return (
    <>
      <OrthographicCamera makeDefault position={CAMERA_POSITION} zoom={zoom} near={0.1} far={200} />
      <MapControls
        ref={controls}
        makeDefault
        enableRotate={false}
        enableDamping={!calm}
        minZoom={minZoom}
        maxZoom={maxZoom}
        onChange={keepOverGrid}
        mouseButtons={paintMode ? PAINT_BUTTONS : NORMAL_BUTTONS}
        touches={paintMode ? PAINT_TOUCHES : NORMAL_TOUCHES}
      />
    </>
  );
}
