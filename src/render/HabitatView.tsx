import { Suspense } from 'react';
import { getHabitat } from '../data';
import { footprint } from '../game';
import type { HabitatObj } from '../game';
import { AnimalModel, type FeedCounts } from './AnimalModel';
import { OVERLAY_LIFT } from './Ground';
import { NotConnectedMarker } from './NotConnectedMarker';
import { PALETTE } from './palette';
import type { ClickProps } from './pointer';
import { FENCE_INSET, extent, tilesCenter } from './tiles';

const FENCE_HEIGHT = 0.35;

interface HabitatViewProps {
  obj: HabitatObj;
  connected: boolean;
  clickProps: ClickProps;
  feedCounts: FeedCounts;
}

/** A habitat: ground patch, fence, and its animated animals. */
export function HabitatView({ obj, connected, clickProps, feedCounts }: HabitatViewProps) {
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
      {/* A model still loading renders nothing instead of suspending the whole scene. */}
      <Suspense fallback={null}>
        {obj.animals.map((a) => (
          <AnimalModel
            key={a.id}
            animalId={a.id}
            speciesId={a.speciesId}
            habitatId={obj.id}
            fenceHalfW={hw}
            fenceHalfD={hd}
            feedCounts={feedCounts}
          />
        ))}
      </Suspense>
      {!connected && <NotConnectedMarker height={1.1} />}
    </group>
  );
}
