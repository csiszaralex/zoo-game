import { useMemo } from 'react';
import { Path, Shape, ShapeGeometry, type Object3D } from 'three';
import { GRID_SIZE } from '../data';
import { FOG_FAR } from './fog';
import { InstancedPieces, capacityFor } from './InstancedPieces';
import { PALETTE } from './palette';
import { PropGroups } from './PropInstances';
import { sceneryLayout, type HillPiece } from './sceneryLayout';

/** Below the grid tiles' top (y = 0) and the apron's, so the meadow shows only outside them. */
const MEADOW_Y = -0.02;
/** The meadow reaches a little past FOG_FAR, where the fog has made everything the haze color. */
const MEADOW_HALF = FOG_FAR + 1;

/**
 * The ground around the grid: a flat square frame from the grid edge out to MEADOW_HALF, with a hole where the grid
 * tiles are, so no meadow fragment is shaded under the grid. The fog fades its rim into the haze and the sky behind it
 * (Scene). Made once.
 */
function meadowGeometry(): ShapeGeometry {
  const square = (half: number, shape: Path) => {
    shape.moveTo(-half, -half);
    shape.lineTo(half, -half);
    shape.lineTo(half, half);
    shape.lineTo(-half, half);
    shape.closePath();
    return shape;
  };
  const frame = square(MEADOW_HALF, new Shape()) as Shape;
  frame.holes.push(square(GRID_SIZE / 2, new Path()));
  return new ShapeGeometry(frame).rotateX(-Math.PI / 2);
}

function placeHill(h: HillPiece, target: Object3D) {
  target.position.set(h.x, MEADOW_Y, h.z);
  target.scale.set(h.radius, h.height, h.radius);
}

/**
 * The land around the zoo (sceneryLayout): the meadow plane, low hills and trees, bushes and rocks instanced by kind.
 * Nothing here is clickable (no handlers, so R3F does not raycast it) or casts shadows; the fog fades the outer ring.
 */
export function Scenery() {
  const { props, hills } = useMemo(() => sceneryLayout(), []);
  const meadow = useMemo(() => meadowGeometry(), []);
  return (
    <group>
      {/* Lambert, not standard: flat matte ground needs no PBR, and the meadow covers much of the screen. */}
      <mesh geometry={meadow} position={[0, MEADOW_Y, 0]}>
        <meshLambertMaterial color={PALETTE.meadow} />
      </mesh>
      <InstancedPieces capacity={capacityFor(hills.length)} pieces={hills} place={placeHill} onPieceClick={undefined}>
        {/* A smooth dome: the upper half of a sphere of radius 1, scaled per hill to its radius and height. */}
        <sphereGeometry args={[1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshLambertMaterial color={PALETTE.hill} />
      </InstancedPieces>
      <PropGroups groups={props} onPieceClick={undefined} castShadow={false} receiveShadow={false} />
    </group>
  );
}
