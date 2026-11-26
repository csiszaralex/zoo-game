import { Canvas } from '@react-three/fiber';
import { useCallback, useState } from 'react';
import { GRID_SIZE } from '../data';
import { Ground } from './Ground';
import { IsoCamera } from './IsoCamera';
import { PALETTE } from './palette';
import { PlacedObjects, type ObjectClickTarget } from './PlacedObjects';
import { PlacementGhost, type Placement } from './PlacementGhost';
import type { TileXY } from './tiles';

export type { ObjectClickTarget } from './PlacedObjects';
export type { Placement } from './PlacementGhost';

interface SceneProps {
  onTileClick: (x: number, y: number) => void;
  /** 'main' for the main building, otherwise the PlacedObject id. Not called in placement mode. */
  onObjectClick: (target: ObjectClickTarget) => void;
  /** Non-null puts the scene in placement mode: a ghost follows the hovered tile and objects ignore clicks. */
  placement: Placement | null;
}

/** Half-size of the directional light's shadow camera: covers the grid plus the apron row. */
const SHADOW_EXTENT = GRID_SIZE / 2 + 2;

/** Full-size canvas with the isometric zoo: ground grid, placed objects, main building and placement ghost. */
export function Scene({ onTileClick, onObjectClick, placement }: SceneProps) {
  const [hover, setHover] = useState<TileXY | null>(null);
  // Bail out of re-rendering when the hovered tile did not change (pointermove fires every pixel).
  const onTileHover = useCallback((t: TileXY | null) => {
    setHover((prev) => (prev?.x === t?.x && prev?.y === t?.y ? prev : t));
  }, []);

  return (
    <Canvas shadows="percentage" dpr={[1, 2]}>
      <color attach="background" args={[PALETTE.background]} />
      <IsoCamera />
      <hemisphereLight args={['#fff6e5', '#b9a27a', 0.9]} />
      <directionalLight
        position={[8, 14, 5]}
        intensity={1.6}
        color="#fff1dc"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-SHADOW_EXTENT}
        shadow-camera-right={SHADOW_EXTENT}
        shadow-camera-top={SHADOW_EXTENT}
        shadow-camera-bottom={-SHADOW_EXTENT}
        shadow-camera-near={0.5}
        shadow-camera-far={50}
        shadow-bias={-0.0005}
      />
      <Ground onTileClick={onTileClick} onTileHover={onTileHover} />
      <PlacedObjects onObjectClick={onObjectClick} interactive={placement === null} />
      {placement && hover && <PlacementGhost placement={placement} tile={hover} />}
    </Canvas>
  );
}
