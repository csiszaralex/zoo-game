import type { ThreeEvent } from '@react-three/fiber';
import { useLayoutEffect, useRef } from 'react';
import { Color, Object3D, type InstancedMesh } from 'three';
import { ENTRANCE, GRID_SIZE } from '../data';
import { PALETTE } from './palette';
import { isDragClick } from './pointer';
import { tileCenter, worldToTile, type TileXY } from './tiles';

const TILE_COUNT = GRID_SIZE * GRID_SIZE;
const TILE_THICKNESS = 0.2;
/** Tiny lift that keeps flat overlays (entrance approach, habitat ground) above the grass without z-fighting. */
export const OVERLAY_LIFT = 0.01;

interface GroundProps {
  onTileClick: (x: number, y: number) => void;
  /** Called with the tile under the pointer, or null when the pointer leaves the grid. */
  onTileHover: (tile: TileXY | null) => void;
  /** Raw pointer down / move for drag painting; the tile is null when the pointer is off the grid (move: it left). */
  onTilePointerDown?: (tile: TileXY | null, e: PointerEvent) => void;
  onTilePointerMove?: (tile: TileXY | null, e: PointerEvent) => void;
}

function tileOf(e: ThreeEvent<PointerEvent | MouseEvent>): TileXY | null {
  return worldToTile(e.point.x, e.point.z);
}

/** Checkerboard grass grid (one instanced mesh), the apron below the bottom edge and the entrance gate. */
export function Ground({ onTileClick, onTileHover, onTilePointerDown, onTilePointerMove }: GroundProps) {
  const tiles = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = tiles.current;
    if (!mesh) return;
    const dummy = new Object3D();
    const a = new Color(PALETTE.grassA);
    const b = new Color(PALETTE.grassB);
    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const i = y * GRID_SIZE + x;
        const [wx, , wz] = tileCenter(x, y);
        dummy.position.set(wx, -TILE_THICKNESS / 2, wz);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        mesh.setColorAt(i, (x + y) % 2 === 0 ? a : b);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, []);

  const [ex, , ez] = tileCenter(ENTRANCE.x, ENTRANCE.y);
  const [, , apronZ] = tileCenter(0, GRID_SIZE);

  return (
    <group>
      <instancedMesh
        ref={tiles}
        args={[undefined, undefined, TILE_COUNT]}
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
          if (isDragClick(e)) return;
          const t = tileOf(e);
          if (t) onTileClick(t.x, t.y);
        }}
      >
        <boxGeometry args={[1, TILE_THICKNESS, 1]} />
        <meshStandardMaterial flatShading />
      </instancedMesh>

      {/* Apron: one non-playable row beyond the bottom edge for the entrance approach and the main building. */}
      <mesh position={[0, -TILE_THICKNESS / 2 - 0.001, apronZ]} receiveShadow>
        <boxGeometry args={[GRID_SIZE, TILE_THICKNESS, 1]} />
        <meshStandardMaterial color={PALETTE.apron} flatShading />
      </mesh>

      {/* The entrance tile and the approach in front of it look like path. */}
      <mesh position={[ex, OVERLAY_LIFT, ez + 0.5]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[0.9, 2]} />
        <meshStandardMaterial color={PALETTE.path} />
      </mesh>

      <Gate position={[ex, 0, ez + 0.5]} />
    </group>
  );
}

/** Entrance gate standing on the bottom edge of the entrance tile. */
function Gate({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {[-0.45, 0.45].map((dx) => (
        <mesh key={dx} position={[dx, 0.5, 0]} castShadow>
          <boxGeometry args={[0.12, 1, 0.12]} />
          <meshStandardMaterial color={PALETTE.gate} flatShading />
        </mesh>
      ))}
      <mesh position={[0, 1.02, 0]} castShadow>
        <boxGeometry args={[1.1, 0.16, 0.16]} />
        <meshStandardMaterial color={PALETTE.roof} flatShading />
      </mesh>
    </group>
  );
}
