import { Suspense } from 'react';
import { getHabitat } from '../data';
import { footprint } from '../game';
import type { HabitatObj } from '../game';
import { AnimalModel, type FeedCounts } from './AnimalModel';
import { fenceHalfSize } from './fence';
import { OVERLAY_LIFT } from './Ground';
import { NotConnectedMarker } from './NotConnectedMarker';
import type { ClickProps } from './pointer';
import { extent, tilesCenter } from './tiles';

interface HabitatViewProps {
  obj: HabitatObj;
  connected: boolean;
  clickProps: ClickProps;
  feedCounts: FeedCounts;
}

/** A habitat: ground patch and its animated animals. The fences of all habitats are drawn together by FenceInstances. */
export function HabitatView({ obj, connected, clickProps, feedCounts }: HabitatViewProps) {
  const tiles = footprint(obj);
  const center = tilesCenter(tiles);
  const [w, d] = extent(tiles);
  const [hw, hd] = fenceHalfSize(w, d);

  return (
    <group position={center} {...clickProps}>
      <mesh position={[0, OVERLAY_LIFT, 0]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[w - 0.04, d - 0.04]} />
        <meshStandardMaterial color={getHabitat(obj.defId).groundColor} />
      </mesh>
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
