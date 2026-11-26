import { MapControls, OrthographicCamera } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useRef, useState, type ComponentRef } from 'react';
import { GRID_SIZE } from '../data';

/** Rotation around the vertical axis and downward tilt of the isometric view. */
const AZIMUTH = Math.PI / 4;
const ELEVATION = (35 * Math.PI) / 180;
/** Camera distance from its target; with an orthographic camera it only has to clear the scene. */
const DISTANCE = 60;
const CAMERA_POSITION: [number, number, number] = [
  DISTANCE * Math.cos(ELEVATION) * Math.sin(AZIMUTH),
  DISTANCE * Math.sin(ELEVATION),
  DISTANCE * Math.cos(ELEVATION) * Math.cos(AZIMUTH),
];
/** The pan target may move at most this far from the grid center along x and z (world units). */
const PAN_LIMIT = GRID_SIZE / 2;

/**
 * Zoom that fits the whole grid on screen. Seen from the iso angle the grid is a diamond
 * GRID_SIZE * sqrt(2) wide and that times sin(ELEVATION) tall; the extra units leave a margin.
 */
function fitZoom(width: number, height: number): number {
  const diag = GRID_SIZE * Math.SQRT2;
  return Math.min(width / (diag + 3), height / (diag * Math.sin(ELEVATION) + 4));
}

/** Orthographic isometric camera with MapControls: drag pans, wheel and pinch zoom, no rotation. */
export function IsoCamera() {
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
        minZoom={zoom * 0.6}
        maxZoom={zoom * 5}
        onChange={clampPan}
      />
    </>
  );
}
