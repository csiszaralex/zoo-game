import { useEffect, useMemo } from 'react';
import { MeshLambertMaterial, type Color, type Object3D } from 'three';
import { EntranceRoad } from './EntranceRoad';
import { GROUND_Y, crownGeometry, groundGeometry } from './forestGeometry';
import { forestChunks, forestLayout, type CrownPiece } from './forestLayout';
import { InstancedPieces } from './InstancedPieces';
import { mainBuildingAt } from './mainBuilding';
import { PropGroups } from './PropInstances';
import { meadowFlowers, sceneryLayout } from './sceneryLayout';
import { useSeasonLook } from './seasonSetting';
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
  // Buying an area clears the trees off it, and so does a main building that grows into the forest.
  const areas = useGameStore((s) => s.state.areas);
  const yard = useGameStore((s) => mainBuildingAt(s.state.level).yard);
  const look = useSeasonLook();
  const flowers = useMemo(() => (look.flowers ? meadowFlowers(areas, yard) : new Map()), [areas, yard, look]);
  const props = useMemo(() => sceneryLayout(areas, yard), [areas, yard]);
  const chunks = useMemo(() => forestChunks(forestLayout(areas, yard, look)), [areas, yard, look]);
  const ground = useMemo(() => groundGeometry(areas, yard, look), [areas, yard, look]);
  useEffect(() => () => ground.dispose(), [ground]);
  const crown = useMemo(() => crownGeometry(look.snow), [look.snow]);
  useEffect(() => () => crown.dispose(), [crown]);
  const crownMaterial = useMemo(() => new MeshLambertMaterial({ vertexColors: true, flatShading: true }), []);
  const layoutKey = `${areas.join()}:${yard.parking.minZ}:${yard.building.length}`;
  return (
    <group>
      {/* Lambert, not standard: flat matte ground needs no PBR, and it covers much of the screen. */}
      <mesh geometry={ground} position={[0, GROUND_Y, 0]} renderOrder={GROUND_RENDER_ORDER} receiveShadow>
        <meshLambertMaterial vertexColors />
      </mesh>
      <EntranceRoad yard={yard} />
      <PropGroups groups={props} onPieceClick={undefined} castShadow={false} receiveShadow={false} look={look} />
      <PropGroups groups={flowers} onPieceClick={undefined} castShadow={false} receiveShadow={false} />
      {chunks.map((crowns, i) => (
        <InstancedPieces key={`${layoutKey}:${i}`} capacity={crowns.length} pieces={crowns} place={placeCrown} color={colorCrown} onPieceClick={undefined}>
          <primitive object={crown} attach="geometry" />
          <primitive object={crownMaterial} attach="material" />
        </InstancedPieces>
      ))}
    </group>
  );
}
