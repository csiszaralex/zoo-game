import { useEffect, useMemo } from 'react';
import { MeshLambertMaterial, type Color, type Object3D } from 'three';
import { EntranceRoad } from './EntranceRoad';
import { GROUND_Y, crownGeometry, groundGeometry } from './forestGeometry';
import { forestChunks, forestLayout, type CrownPiece } from './forestLayout';
import { InstancedPieces } from './InstancedPieces';
import { PropGroups } from './PropInstances';
import { sceneryLayout } from './sceneryLayout';
import { useGameStore } from '../store/gameStore';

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
 * The land around the zoo: the ground (meadow, then forest floor), the entrance road and parking lot (EntranceRoad),
 * the scenery ring's trees, bushes and rocks instanced by kind, with a row of them along the road and the parking lot
 * (sceneryLayout), and behind them the forest canopy (forestLayout) that fills every view the camera allows: a few instanced meshes of crowns, one per chunk (forestChunks), so the chunks out of view
 * are culled. The chunks share one geometry and one material: three sorts opaque meshes by material before depth, so
 * with one material it draws the chunks nearest first, as the crowns within each chunk are. Nothing here is clickable
 * (no handlers, so R3F does not raycast it) or casts shadows; only the ground receives the zoo's shadows (a water
 * tower at the grid's edge shades the grass beside it; the props and crowns would cost more than they show). The fog
 * fades the farthest forest a little.
 */
export function Scenery() {
  // Buying an area clears the trees off it.
  const areas = useGameStore((s) => s.state.areas);
  const props = useMemo(() => sceneryLayout(areas), [areas]);
  const chunks = useMemo(() => forestChunks(forestLayout(areas)), [areas]);
  const ground = useMemo(() => groundGeometry(areas), [areas]);
  useEffect(() => () => ground.dispose(), [ground]);
  const crown = useMemo(() => crownGeometry(), []);
  const crownMaterial = useMemo(() => new MeshLambertMaterial({ vertexColors: true, flatShading: true }), []);
  return (
    <group>
      {/* Lambert, not standard: flat matte ground needs no PBR, and it covers much of the screen. */}
      <mesh geometry={ground} position={[0, GROUND_Y, 0]} renderOrder={GROUND_RENDER_ORDER} receiveShadow>
        <meshLambertMaterial vertexColors />
      </mesh>
      <EntranceRoad />
      <PropGroups groups={props} onPieceClick={undefined} castShadow={false} receiveShadow={false} />
      {chunks.map((crowns, i) => (
        <InstancedPieces key={`${areas.join()}:${i}`} capacity={crowns.length} pieces={crowns} place={placeCrown} color={colorCrown} onPieceClick={undefined}>
          <primitive object={crown} attach="geometry" />
          <primitive object={crownMaterial} attach="material" />
        </InstancedPieces>
      ))}
    </group>
  );
}
