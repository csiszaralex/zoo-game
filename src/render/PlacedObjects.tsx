import { memo, useEffect, useMemo, useState } from 'react';
import type { Object3D } from 'three';
import { CARE_TYPES, GRID_SIZE, type CareType } from '../data';
import { connectedObjectIds, footprint } from '../game';
import type { DecorObj, HabitatObj, PathObj, PlacedObject, ShopObj } from '../game';
import { useGameStore } from '../store/gameStore';
import { FenceInstances } from './FenceInstances';
import { HabitatPropInstances } from './HabitatPropInstances';
import { HabitatView } from './HabitatView';
import { InstancedPieces } from './InstancedPieces';
import { NotConnectedMarker } from './NotConnectedMarker';
import { PALETTE, SHOP_COLORS } from './palette';
import { isDragClick, type ClickProps } from './pointer';
import type { CareCounts } from './reactions';
import { MAIN_BUILDING_TILES, PATH_HEIGHT, extent, tileCenter, tilesCenter } from './tiles';
import { Visitors } from './Visitors';
import { walkableTiles } from './wander';

export type ObjectClickTarget = 'main' | number;

interface PlacedObjectsProps {
  onObjectClick: (target: ObjectClickTarget) => void;
  /** False in placement mode: objects then let clicks through to the ground tile below. */
  interactive: boolean;
}

/** Path tiles are slightly smaller than a tile so the grass grid shows between neighbours. */
const PATH_INSET = 0.94;
const MAX_PATHS = GRID_SIZE * GRID_SIZE;

/** Everything placed on the grid plus the main building, with the "no path" marker on unconnected ones. */
// Memoized: the hovered tile changes Scene state often, and the objects do not depend on it.
export const PlacedObjects = memo(function PlacedObjects({ onObjectClick, interactive }: PlacedObjectsProps) {
  const objects = useGameStore((s) => s.state.objects);
  const connected = useMemo(() => connectedObjectIds({ objects }), [objects]);
  const walkable = useMemo(() => walkableTiles(objects, connected), [objects, connected]);

  // Care events per habitat id and care type, read by the animals and CareEffects each frame. Subscribed once
  // here: this component is memoized, so hover changes in Scene never re-subscribe. The counters are mutated in
  // place (the Map is typed read-only for its readers).
  const [careCounts] = useState(() => new Map<number, Record<CareType, number>>());
  useEffect(
    () =>
      useGameStore.getState().subscribeEvents((e) => {
        if (e.type !== 'xpGained') return;
        let counts = careCounts.get(e.habitatId);
        if (!counts) {
          counts = Object.fromEntries(CARE_TYPES.map((c) => [c, 0])) as Record<CareType, number>;
          careCounts.set(e.habitatId, counts);
        }
        counts[e.care]++;
      }),
    [careCounts],
  );
  // Drop the counts of a habitat that is gone (ids are never reused, so nothing would read them again).
  useEffect(() => {
    for (const id of careCounts.keys()) {
      if (!objects.some((o) => o.id === id && o.kind === 'habitat')) careCounts.delete(id);
    }
  }, [objects, careCounts]);

  const clickProps = (target: ObjectClickTarget): ClickProps =>
    interactive
      ? {
          onClick: (e) => {
            e.stopPropagation();
            if (!isDragClick(e)) onObjectClick(target);
          },
        }
      : {};

  const paths = useMemo(() => objects.filter((o): o is PathObj => o.kind === 'path'), [objects]);
  const habitats = useMemo(() => objects.filter((o): o is HabitatObj => o.kind === 'habitat'), [objects]);

  return (
    <group>
      <PathTiles paths={paths} onPathClick={interactive ? onObjectClick : undefined} />
      <FenceInstances habitats={habitats} onHabitatClick={interactive ? onObjectClick : undefined} />
      <HabitatPropInstances habitats={habitats} onHabitatClick={interactive ? onObjectClick : undefined} />
      {objects.map((o) => (
        <ObjectView key={o.id} obj={o} connected={connected.has(o.id)} clickProps={clickProps(o.id)} careCounts={careCounts} />
      ))}
      <Visitors tiles={walkable} />
      <MainBuilding clickProps={clickProps('main')} />
    </group>
  );
});

interface ObjectViewProps {
  obj: PlacedObject;
  connected: boolean;
  clickProps: ClickProps;
  careCounts: CareCounts;
}

function ObjectView({ obj, connected, clickProps, careCounts }: ObjectViewProps) {
  switch (obj.kind) {
    case 'habitat':
      return <HabitatView obj={obj} connected={connected} clickProps={clickProps} careCounts={careCounts} />;
    case 'shop':
      return <ShopView obj={obj} connected={connected} clickProps={clickProps} />;
    case 'decor':
      return <DecorView obj={obj} clickProps={clickProps} />;
    case 'path':
      // Paths are drawn together by PathTiles.
      return null;
  }
}

function placePath(p: PathObj, target: Object3D) {
  const [x, , z] = tileCenter(p.x, p.y);
  target.position.set(x, PATH_HEIGHT / 2, z);
}

function PathTiles({ paths, onPathClick }: { paths: PathObj[]; onPathClick: ((id: number) => void) | undefined }) {
  const onPieceClick = useMemo(() => onPathClick && ((p: PathObj) => onPathClick(p.id)), [onPathClick]);
  return (
    <InstancedPieces capacity={MAX_PATHS} pieces={paths} place={placePath} onPieceClick={onPieceClick} receiveShadow>
      <boxGeometry args={[PATH_INSET, PATH_HEIGHT, PATH_INSET]} />
      <meshStandardMaterial color={PALETTE.path} flatShading />
    </InstancedPieces>
  );
}

function ShopView({ obj, connected, clickProps }: { obj: ShopObj; connected: boolean; clickProps: ClickProps }) {
  const center = tilesCenter(footprint(obj));
  return (
    <group position={center} {...clickProps}>
      <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.7, 0.6, 0.7]} />
        <meshStandardMaterial color={SHOP_COLORS[obj.defId] ?? PALETTE.wall} flatShading />
      </mesh>
      {/* A four-sided cone turned 45 degrees is a pyramid roof aligned with the box. */}
      <mesh position={[0, 0.8, 0]} rotation-y={Math.PI / 4} castShadow>
        <coneGeometry args={[0.6, 0.4, 4]} />
        <meshStandardMaterial color={PALETTE.roof} flatShading />
      </mesh>
      {!connected && <NotConnectedMarker height={1.35} />}
    </group>
  );
}

function DecorView({ obj, clickProps }: { obj: DecorObj; clickProps: ClickProps }) {
  const center = tilesCenter(footprint(obj));
  return (
    <group position={center} {...clickProps}>
      <DecorShape defId={obj.defId} />
    </group>
  );
}

function DecorShape({ defId }: { defId: string }) {
  switch (defId) {
    case 'rock':
      return (
        <mesh position={[0, 0.18, 0]} scale={[1, 0.7, 0.85]} castShadow>
          <dodecahedronGeometry args={[0.28, 0]} />
          <meshStandardMaterial color={PALETTE.rock} flatShading />
        </mesh>
      );
    case 'bush':
      return (
        <mesh position={[0, 0.25, 0]} castShadow>
          <icosahedronGeometry args={[0.3, 0]} />
          <meshStandardMaterial color={PALETTE.bush} flatShading />
        </mesh>
      );
    case 'tree':
      return (
        <>
          <mesh position={[0, 0.25, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.08, 0.5, 6]} />
            <meshStandardMaterial color={PALETTE.trunk} flatShading />
          </mesh>
          <mesh position={[0, 0.85, 0]} castShadow>
            <coneGeometry args={[0.35, 0.9, 7]} />
            <meshStandardMaterial color={PALETTE.leaf} flatShading />
          </mesh>
        </>
      );
    case 'bench':
      // The bench shares its tile with a path, so it stands on top of the path tile.
      return (
        <group position={[0, PATH_HEIGHT, 0]}>
          <mesh position={[0, 0.16, 0]} castShadow>
            <boxGeometry args={[0.6, 0.05, 0.22]} />
            <meshStandardMaterial color={PALETTE.wood} flatShading />
          </mesh>
          <mesh position={[0, 0.3, -0.1]} castShadow>
            <boxGeometry args={[0.6, 0.18, 0.04]} />
            <meshStandardMaterial color={PALETTE.wood} flatShading />
          </mesh>
          {[-0.25, 0.25].map((x) => (
            <mesh key={x} position={[x, 0.07, 0]} castShadow>
              <boxGeometry args={[0.05, 0.14, 0.2]} />
              <meshStandardMaterial color={PALETTE.fence} flatShading />
            </mesh>
          ))}
        </group>
      );
    default:
      return (
        <mesh position={[0, 0.15, 0]} castShadow>
          <boxGeometry args={[0.3, 0.3, 0.3]} />
          <meshStandardMaterial color={PALETTE.rock} flatShading />
        </mesh>
      );
  }
}

function MainBuilding({ clickProps }: { clickProps: ClickProps }) {
  const center = tilesCenter(MAIN_BUILDING_TILES);
  const [w, d] = extent(MAIN_BUILDING_TILES);
  return (
    <group position={center} {...clickProps}>
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
        <boxGeometry args={[w - 0.2, 0.9, d - 0.2]} />
        <meshStandardMaterial color={PALETTE.mainWall} flatShading />
      </mesh>
      {/* Gable roof: a three-sided cylinder (prism) laid along x; the inner turn points one edge up. */}
      <group position={[0, 1.12, 0]} rotation-z={Math.PI / 2}>
        <mesh rotation-y={Math.PI / 2} castShadow>
          <cylinderGeometry args={[0.5, 0.5, w - 0.05, 3]} />
          <meshStandardMaterial color={PALETTE.mainRoof} flatShading />
        </mesh>
      </group>
    </group>
  );
}
