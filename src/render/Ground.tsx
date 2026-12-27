import type { ThreeEvent } from '@react-three/fiber';
import { useLayoutEffect, useRef, useMemo } from 'react';
import { Object3D, PlaneGeometry, type InstancedMesh } from 'three';
import { ENTRANCE, GRID_SIZE } from '../data';
import { useGameStore } from '../store/gameStore';
import { entrancePathType } from './entrancePath';
import { cobbleTexture, grassTexture } from './groundTextures';
import { ENTRANCE_GATE_PROP } from './objectProps';
import { PALETTE, PATH_COLORS } from './palette';
import { isDragClick } from './pointer';
import { PropGroups, type PropPlacement } from './PropInstances';
import { propDef } from './props';
import { meadowColor } from './season';
import { useSeasonLook } from './seasonSetting';
import { APRON_DEPTH, FORECOURT_DEPTH, GRID_HALF, MAX_LAND_TILES, apronTile, landTiles, tileCenter, worldToTile, type TileXY } from './tiles';

const TILE_THICKNESS = 0.2;
/** The apron plane's center: the row below the grid's bottom edge, a hair below the grid tiles' top (y = 0). */
const APRON_Z = GRID_HALF + APRON_DEPTH / 2;
const APRON_Y = -0.005;
/** Tiny lift that keeps flat overlays (entrance approach, habitat ground) above the grass without z-fighting. */
export const OVERLAY_LIFT = 0.01;

interface GroundProps {
  onTileClick: (x: number, y: number) => void;
  /** Called with the tile under the pointer, or null when the pointer leaves the zoo's land. */
  onTileHover: (tile: TileXY | null) => void;
  /** Raw pointer down / move for drag painting; the tile is null when the pointer is off the grid (move: it left). */
  onTilePointerDown?: (tile: TileXY | null, e: PointerEvent) => void;
  onTilePointerMove?: (tile: TileXY | null, e: PointerEvent) => void;
  /** Whether the apron reports its tiles (apronTile) to the pointer down / move handlers too: a sweep reaches the main building there. */
  withApron?: boolean;
}

function tileOf(e: ThreeEvent<PointerEvent | MouseEvent>): TileXY | null {
  return worldToTile(e.point.x, e.point.z, useGameStore.getState().state.areas);
}

/** The entrance tile and the approach below it: two tiles long, its UVs stretched so the cobbles repeat per tile. */
const APPROACH = new PlaneGeometry(1, 2);
{
  const uv = APPROACH.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 2);
}

const [GATE_X, , GATE_Z] = tileCenter(ENTRANCE.x, ENTRANCE.y);
/** The entrance gate stands on the bottom edge of the entrance tile, across the approach (not clickable). */
const GATE: ReadonlyMap<string, readonly PropPlacement[]> = new Map([
  [ENTRANCE_GATE_PROP, [{ pos: [GATE_X, 0, GATE_Z + 0.5] as [number, number, number], rotY: 0, scale: propDef(ENTRANCE_GATE_PROP).scale }]],
]);

/**
 * The grass tiles of the plot and the areas bought (one instanced mesh, a grass texture per tile), the apron below the bottom edge, the cobbled approach
 * and the entrance gate.
 */
export function Ground({ onTileClick, onTileHover, onTilePointerDown, onTilePointerMove, withApron = false }: GroundProps) {
  const tiles = useRef<InstancedMesh>(null);
  const areas = useGameStore((s) => s.state.areas);
  const look = useSeasonLook();
  const meadow = useMemo(() => meadowColor(look), [look]);
  const approachType = useGameStore((s) => entrancePathType(s.state));

  useLayoutEffect(() => {
    const mesh = tiles.current;
    if (!mesh) return;
    const dummy = new Object3D();
    const land = landTiles(areas);
    land.forEach(({ x, y }, i) => {
      const [wx, , wz] = tileCenter(x, y);
      dummy.position.set(wx, -TILE_THICKNESS / 2, wz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.count = land.length;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [areas]);

  return (
    <group>
      <instancedMesh
        ref={tiles}
        args={[undefined, undefined, MAX_LAND_TILES]}
        receiveShadow
        onPointerDown={(e) => {
          onTilePointerDown?.(tileOf(e), e.nativeEvent);
        }}
        onPointerMove={(e) => {
          const t = tileOf(e);
          onTileHover(t);
          onTilePointerMove?.(t, e.nativeEvent);
        }}
        onPointerOut={(e) => {
          // R3F reports pointerout per instance, so moving to the next tile fires it too; the pointer only
          // left the grid when the ground mesh is not among the current intersections.
          if (e.intersections.some((i) => i.object === tiles.current)) return;
          onTileHover(null);
          onTilePointerMove?.(null, e.nativeEvent);
        }}
        onClick={(e) => {
          // The tiles are boxes: the slanting ray often goes on into the side of the next one, which would be a second click.
          e.stopPropagation();
          if (isDragClick(e)) return;
          const t = tileOf(e);
          if (t) onTileClick(t.x, t.y);
        }}
      >
        <boxGeometry args={[1, TILE_THICKNESS, 1]} />
        <meshStandardMaterial color={PALETTE.grass} map={grassTexture()} />
      </instancedMesh>

      {/*
        Apron: the non-playable row below the bottom edge, where the main building and the gate stand. A flat meadow
        plane just above the ground around the grid (Scenery), with the same Lambert material and color, so it shows no
        seam; like that ground, it receives the shadows of the main building and the gate.
      */}
      <mesh
        position={[0, APRON_Y, APRON_Z]}
        rotation-x={-Math.PI / 2}
        receiveShadow
        onPointerDown={withApron ? (e) => onTilePointerDown?.(apronTile(e.point.x, e.point.z), e.nativeEvent) : undefined}
        onPointerMove={withApron ? (e) => onTilePointerMove?.(apronTile(e.point.x, e.point.z), e.nativeEvent) : undefined}
      >
        <planeGeometry args={[GRID_SIZE, APRON_DEPTH]} />
        <meshLambertMaterial color={meadow} />
      </mesh>

      {/* The forecourt below the apron, where the larger main buildings stand: only for a sweep to reach them, never drawn. */}
      {withApron && (
        <mesh
          visible={false}
          position={[0, APRON_Y, APRON_Z + (APRON_DEPTH + FORECOURT_DEPTH) / 2]}
          rotation-x={-Math.PI / 2}
          onPointerDown={(e) => onTilePointerDown?.(apronTile(e.point.x, e.point.z), e.nativeEvent)}
          onPointerMove={(e) => onTilePointerMove?.(apronTile(e.point.x, e.point.z), e.nativeEvent)}
        >
          <planeGeometry args={[GRID_SIZE, FORECOURT_DEPTH]} />
        </mesh>
      )}

      {/* The entrance tile and the approach in front of it look like path: two cobbled tiles of the best path type
          leading from the entrance (entrancePathType). */}
      <mesh position={[GATE_X, OVERLAY_LIFT, GATE_Z + 0.5]} rotation-x={-Math.PI / 2} receiveShadow>
        <primitive object={APPROACH} attach="geometry" />
        <meshStandardMaterial color={PATH_COLORS[approachType]} map={cobbleTexture()} />
      </mesh>

      <PropGroups groups={GATE} onPieceClick={undefined} />
    </group>
  );
}
