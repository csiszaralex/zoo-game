import { MapControls, OrthographicCamera } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useRef, useState, type ComponentRef } from 'react';
import { MOUSE, TOUCH } from 'three';
import { CAMERA_AZIMUTH, CAMERA_ELEVATION, MAX_ZOOM_SHARE, MIN_ZOOM_SHARE, PAN_LIMIT, fitZoom } from './view';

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

/**
 * Orthographic isometric camera with MapControls: drag pans, wheel and pinch zoom, no rotation.
 * In paint mode the left button and one finger do not pan (see PAINT_BUTTONS).
 */
export function IsoCamera({ paintMode }: { paintMode: boolean }) {
  const get = useThree((s) => s.get);
  // Computed once on mount: later window resizes keep the player's zoom.
  const [zoom] = useState(() => {
    const { width, height } = get().size;
    return fitZoom(width, height);
  });
  const controls = useRef<ComponentRef<typeof MapControls>>(null);

  // Keeps the pan target over the grid; the camera moves by the same offset so the view angle stays.
  const clampPan = () => {
    const c = controls.current;
    if (!c) return;
    const t = c.target;
    const x = Math.min(PAN_LIMIT, Math.max(-PAN_LIMIT, t.x));
    const z = Math.min(PAN_LIMIT, Math.max(-PAN_LIMIT, t.z));
    if (x === t.x && z === t.z) return;
    c.object.position.x += x - t.x;
    c.object.position.z += z - t.z;
    t.x = x;
    t.z = z;
  };

  return (
    <>
      <OrthographicCamera makeDefault position={CAMERA_POSITION} zoom={zoom} near={0.1} far={200} />
      <MapControls
        ref={controls}
        makeDefault
        enableRotate={false}
        minZoom={zoom * MIN_ZOOM_SHARE}
        maxZoom={zoom * MAX_ZOOM_SHARE}
        onChange={clampPan}
        mouseButtons={paintMode ? PAINT_BUTTONS : NORMAL_BUTTONS}
        touches={paintMode ? PAINT_TOUCHES : NORMAL_TOUCHES}
      />
    </>
  );
}
