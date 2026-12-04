import { useMemo } from 'react';
import { MeshLambertMaterial, type Color, type Object3D } from 'three';
import { EntranceRoad } from './EntranceRoad';
import { GROUND_Y, VERGE_LIFT, crownGeometry, groundGeometry, vergeGeometry } from './forestGeometry';
import { forestChunks, forestLayout, type CrownPiece } from './forestLayout';
import { InstancedPieces } from './InstancedPieces';
import { PALETTE } from './palette';
import { PropGroups } from './PropInstances';
import { sceneryLayout } from './sceneryLayout';

function placeCrown(c: CrownPiece, target: Object3D) {
  target.position.set(c.x, GROUND_Y, c.z);
  target.rotation.set(0, c.rotY, 0);
  target.scale.set(c.radius, c.top, c.radius);
}

function colorCrown(c: CrownPiece, target: Color) {
  target.set(c.color);
}

/**
 * Drawn after the other opaque meshes (three sorts them by renderOrder first, default 0): where the crowns, the scenery
 * and the zoo already cover the ground, the depth test rejects its pixels before shading them.
 */
const GROUND_RENDER_ORDER = 1;

/**
 * The land around the zoo: the ground (meadow, then forest floor), the entrance road and parking lot (EntranceRoad) on
 * a meadow verge, the scenery ring's trees, bushes and rocks instanced by kind, with a row of them along the road and
 * the parking lot (sceneryLayout), and behind them the forest canopy (forestLayout) that fills every
 * view the camera allows: a few instanced meshes of crowns, one per chunk (forestChunks), so the chunks out of view
 * are culled. The chunks share one geometry and one material: three sorts opaque meshes by material before depth, so
 * with one material it draws the chunks nearest first, as the crowns within each chunk are. Nothing here is clickable
 * (no handlers, so R3F does not raycast it) or casts shadows; the fog fades the farthest forest a little.
 */
export function Scenery() {
  const props = useMemo(() => sceneryLayout(), []);
  const chunks = useMemo(() => forestChunks(forestLayout()), []);
  const ground = useMemo(() => groundGeometry(), []);
  const verge = useMemo(() => vergeGeometry(), []);
  const crown = useMemo(() => crownGeometry(), []);
  const crownMaterial = useMemo(() => new MeshLambertMaterial({ vertexColors: true, flatShading: true }), []);
  return (
    <group>
      {/* Lambert, not standard: flat matte ground needs no PBR, and it covers much of the screen. */}
      <mesh geometry={ground} position={[0, GROUND_Y, 0]} renderOrder={GROUND_RENDER_ORDER}>
        <meshLambertMaterial vertexColors />
      </mesh>
      <mesh geometry={verge} position={[0, GROUND_Y + VERGE_LIFT, 0]} renderOrder={GROUND_RENDER_ORDER}>
        <meshLambertMaterial color={PALETTE.meadow} />
      </mesh>
      <EntranceRoad />
      <PropGroups groups={props} onPieceClick={undefined} castShadow={false} receiveShadow={false} />
      {chunks.map((crowns, i) => (
        <InstancedPieces key={i} capacity={crowns.length} pieces={crowns} place={placeCrown} color={colorCrown} onPieceClick={undefined}>
          <primitive object={crown} attach="geometry" />
          <primitive object={crownMaterial} attach="material" />
        </InstancedPieces>
      ))}
    </group>
  );
}
