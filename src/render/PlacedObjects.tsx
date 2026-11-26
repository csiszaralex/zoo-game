import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { memo, useLayoutEffect, useMemo, useRef } from 'react';
import { Object3D, type InstancedMesh, type Mesh } from 'three';
import { GRID_SIZE, getHabitat } from '../data';
import { connectedObjectIds, footprint } from '../game';
import type { DecorObj, HabitatObj, PathObj, PlacedObject, ShopObj } from '../game';
import { useGameStore } from '../store/gameStore';
import { OVERLAY_LIFT } from './Ground';
import { PALETTE, SHOP_COLORS } from './palette';
import { isDragClick } from './pointer';
import { MAIN_BUILDING_TILES, tileCenter, tilesCenter, type TileXY } from './tiles';

export type ObjectClickTarget = 'main' | number;

interface PlacedObjectsProps {
  onObjectClick: (target: ObjectClickTarget) => void;
  /** False in placement mode: objects then let clicks through to the ground tile below. */
  interactive: boolean;
}

type ClickProps = { onClick?: (e: ThreeEvent<MouseEvent>) => void };

const PATH_HEIGHT = 0.04;
/** Path tiles are slightly smaller than a tile so the grass grid shows between neighbours. */
const PATH_INSET = 0.94;
const MAX_PATHS = GRID_SIZE * GRID_SIZE;

/** Everything placed on the grid plus the main building, with the "no path" marker on unconnected ones. */
// Memoized: the hovered tile changes Scene state often, and the objects do not depend on it.
export const PlacedObjects = memo(function PlacedObjects({ onObjectClick, interactive }: PlacedObjectsProps) {
  const objects = useGameStore((s) => s.state.objects);
  const connected = useMemo(() => connectedObjectIds({ objects }), [objects]);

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

  return (
    <group>
      <PathTiles paths={paths} onPathClick={interactive ? onObjectClick : undefined} />
      {objects.map((o) => (
        <ObjectView key={o.id} obj={o} connected={connected.has(o.id)} clickProps={clickProps(o.id)} />
      ))}
      <MainBuilding clickProps={clickProps('main')} />
    </group>
  );
});

function ObjectView({ obj, connected, clickProps }: { obj: PlacedObject; connected: boolean; clickProps: ClickProps }) {
  switch (obj.kind) {
    case 'habitat':
      return <HabitatView obj={obj} connected={connected} clickProps={clickProps} />;
    case 'shop':
      return <ShopView obj={obj} connected={connected} clickProps={clickProps} />;
    case 'decor':
      return <DecorView obj={obj} clickProps={clickProps} />;
    case 'path':
      // Paths are drawn together by PathTiles.
      return null;
  }
}

function PathTiles({ paths, onPathClick }: { paths: PathObj[]; onPathClick: ((id: number) => void) | undefined }) {
  const ref = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const dummy = new Object3D();
    paths.forEach((p, i) => {
      const [x, , z] = tileCenter(p.x, p.y);
      dummy.position.set(x, PATH_HEIGHT / 2, z);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.count = Math.min(paths.length, MAX_PATHS);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [paths]);

  return (
    <instancedMesh
      ref={ref}
      args={[undefined, undefined, MAX_PATHS]}
      receiveShadow
      onClick={
        onPathClick &&
        ((e) => {
          e.stopPropagation();
          const p = e.instanceId === undefined ? undefined : paths[e.instanceId];
          if (p && !isDragClick(e)) onPathClick(p.id);
        })
      }
    >
      <boxGeometry args={[PATH_INSET, PATH_HEIGHT, PATH_INSET]} />
      <meshStandardMaterial color={PALETTE.path} flatShading />
    </instancedMesh>
  );
}

/** Width (x) and depth (z) of a footprint in world units. */
function extent(tiles: readonly TileXY[]): [number, number] {
  const xs = tiles.map((t) => t.x);
  const ys = tiles.map((t) => t.y);
  return [Math.max(...xs) - Math.min(...xs) + 1, Math.max(...ys) - Math.min(...ys) + 1];
}

const FENCE_HEIGHT = 0.35;
const FENCE_INSET = 0.06;

function HabitatView({ obj, connected, clickProps }: { obj: HabitatObj; connected: boolean; clickProps: ClickProps }) {
  const tiles = footprint(obj);
  const center = tilesCenter(tiles);
  const [w, d] = extent(tiles);
  const hw = w / 2 - FENCE_INSET;
  const hd = d / 2 - FENCE_INSET;
  const posts: [number, number][] = [];
  for (let i = 0; i <= w; i++) {
    const x = -hw + (2 * hw * i) / w;
    posts.push([x, -hd], [x, hd]);
  }
  for (let j = 1; j < d; j++) {
    const z = -hd + (2 * hd * j) / d;
    posts.push([-hw, z], [hw, z]);
  }
  const rails: { pos: [number, number, number]; size: [number, number, number] }[] = [];
  for (const h of [FENCE_HEIGHT * 0.45, FENCE_HEIGHT * 0.85]) {
    rails.push(
      { pos: [0, h, -hd], size: [2 * hw, 0.05, 0.04] },
      { pos: [0, h, hd], size: [2 * hw, 0.05, 0.04] },
      { pos: [-hw, h, 0], size: [0.04, 0.05, 2 * hd] },
      { pos: [hw, h, 0], size: [0.04, 0.05, 2 * hd] },
    );
  }

  return (
    <group position={center} {...clickProps}>
      <mesh position={[0, OVERLAY_LIFT, 0]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[w - 0.04, d - 0.04]} />
        <meshStandardMaterial color={getHabitat(obj.defId).groundColor} />
      </mesh>
      {posts.map(([x, z]) => (
        <mesh key={`${x},${z}`} position={[x, FENCE_HEIGHT / 2, z]} castShadow>
          <boxGeometry args={[0.07, FENCE_HEIGHT, 0.07]} />
          <meshStandardMaterial color={PALETTE.fence} flatShading />
        </mesh>
      ))}
      {rails.map((r) => (
        <mesh key={r.pos.join(',')} position={r.pos} castShadow>
          <boxGeometry args={r.size} />
          <meshStandardMaterial color={PALETTE.wood} flatShading />
        </mesh>
      ))}
      {!connected && <NotConnectedMarker height={1.1} />}
    </group>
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

/** Small spinning red diamond above a habitat or shop that no path connects to the entrance. */
function NotConnectedMarker({ height }: { height: number }) {
  const ref = useRef<Mesh>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 1.5;
  });
  return (
    <mesh ref={ref} position={[0, height, 0]} raycast={() => null}>
      <octahedronGeometry args={[0.16, 0]} />
      <meshStandardMaterial color={PALETTE.notConnected} emissive={PALETTE.notConnected} emissiveIntensity={0.35} flatShading />
    </mesh>
  );
}
