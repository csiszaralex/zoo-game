import { MapControls, OrthographicCamera } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { MOUSE, TOUCH } from 'three';
import { CAMERA_AZIMUTH, CAMERA_ELEVATION, clampPan, clampZoom, fitZoom, zoomRange } from './view';

/** Rotation around the vertical axis (CAMERA_AZIMUTH) and downward tilt of the isometric view. */
const AZIMUTH = CAMERA_AZIMUTH;
const ELEVATION = CAMERA_ELEVATION;
/** Camera distance from its target; with an orthographic camera it only has to clear the scene. */
const DISTANCE = 60;
const CAMERA_POSITION: [number, number, number] = [
  DISTANCE * Math.cos(ELEVATION) * Math.sin(AZIMUTH),
  DISTANCE * Math.sin(ELEVATION),
  DISTANCE * Math.cos(ELEVATION) * Math.cos(AZIMUTH),
];

/**
 * Pointer mapping. Normal: MapControls' defaults (left drag / one finger pans, wheel / pinch zooms; the
 * rotate slots never rotate since enableRotate is false). Paint mode: left drag and one finger are left to the
 * scene for drag painting (an unmapped slot does nothing in OrbitControls), so the view pans with the right
 * button or two fingers instead; wheel and pinch still zoom.
 */
const NORMAL_BUTTONS = { LEFT: MOUSE.PAN, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.ROTATE };
const NORMAL_TOUCHES = { ONE: TOUCH.PAN, TWO: TOUCH.DOLLY_ROTATE };
const PAINT_BUTTONS = { MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.PAN };
const PAINT_TOUCHES = { TWO: TOUCH.DOLLY_PAN };

/** Screen pixels the view pans per arrow key press (OrbitControls' default 7 crawls). */
const KEY_PAN_PX = 40;
/** Wheel zoom speed: each wheel step scales the zoom by 0.95 ** ZOOM_SPEED (OrbitControls' default 1 is slow). */
const ZOOM_SPEED = 2;

/**
 * Orthographic isometric camera with MapControls: drag pans, wheel and pinch zoom, no rotation.
 * In paint mode the left button and one finger do not pan (see PAINT_BUTTONS).
 */
export function IsoCamera({ paintMode }: { paintMode: boolean }) {
  const get = useThree((s) => s.get);
  // The starting zoom is computed once on mount; later window resizes keep the player's zoom unless it leaves the
  // new range below.
  const [zoom] = useState(() => {
    const { width, height } = get().size;
    return fitZoom(width, height);
  });
  const controls = useRef<ComponentRef<typeof MapControls>>(null);

  // The zoom limits follow the canvas size: the forest (viewReach.ts) assumes the zoom-out limit of the current canvas.
  // Plain numbers as props are applied to the controls without reconnecting them (see keepOverGrid).
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  const range = zoomRange(width, height);
  const { min: minZoom, max: maxZoom } = range;

  // Keeps the pan target over the grid. Stable on purpose: drei's MapControls disconnects and reconnects the controls
  // whenever its onChange prop changes, which drops the document listeners of a drag in progress and leaves the
  // controls stuck in their drag state (they then ignore the wheel too). The scene re-renders on every pointer move.
  const keepOverGrid = useCallback(() => {
    const c = controls.current;
    if (c) clampPan(c.target, c.object.position);
  }, []);

  // Arrow keys pan the view (OrbitControls' key handling on the page body, so they work wherever the focus is). drei
  // makes a new controls object when the default camera changes (once, when the OrthographicCamera above takes over),
  // so this binds again to whichever is current.
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    c.listenToKeyEvents(document.body);
    return () => c.stopListenToKeyEvents();
  }, [camera]);

  // After a resize the player's zoom stays, unless it falls outside the new range: then it is pulled onto the limit.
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
        minZoom={minZoom}
        maxZoom={maxZoom}
        zoomSpeed={ZOOM_SPEED}
        keyPanSpeed={KEY_PAN_PX}
        onChange={keepOverGrid}
        mouseButtons={paintMode ? PAINT_BUTTONS : NORMAL_BUTTONS}
        touches={paintMode ? PAINT_TOUCHES : NORMAL_TOUCHES}
      />
    </>
  );
}
