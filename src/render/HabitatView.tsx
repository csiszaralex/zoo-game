import { Suspense, useState } from 'react';
import { getHabitat } from '../data';
import { footprint } from '../game';
import type { Animal, HabitatObj } from '../game';
import { AnimalModel } from './AnimalModel';
import { CareEffects, type AnimalAnchors } from './CareEffects';
import { fenceHalfSize } from './fence';
import { ModelErrorBoundary } from './ModelErrorBoundary';
import { hasModel } from './models';
import { OVERLAY_LIFT } from './Ground';
import { NotConnectedMarker } from './NotConnectedMarker';
import type { ClickProps } from './pointer';
import type { CareCounts } from './reactions';
import { extent, tilesCenter } from './tiles';

interface HabitatViewProps {
  obj: HabitatObj;
  connected: boolean;
  clickProps: ClickProps;
  careCounts: CareCounts;
}

/**
 * The animals that can be drawn: a species without a model (PENDING_MODELS, for example in an imported save)
 * is left out of the scene but stays in the game.
 */
export function renderableAnimals(animals: readonly Animal[]): Animal[] {
  return animals.filter((a) => hasModel(a.speciesId));
}

/**
 * Key of a habitat's ModelErrorBoundary: its species, so a habitat emptied and restocked with another species gets
 * a fresh boundary instead of one that stays empty after the old species' model failed.
 */
export function modelBoundaryKey(animals: readonly Animal[]): string {
  return animals[0]?.speciesId ?? '';
}

/** A habitat: ground patch and its animated animals. The fences of all habitats are drawn together by FenceInstances. */
export function HabitatView({ obj, connected, clickProps, careCounts }: HabitatViewProps) {
  const [anchors] = useState<AnimalAnchors>(() => new Map());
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
      {/* A model still loading renders nothing instead of suspending the whole scene; one that fails to load
          renders nothing either, and the other habitats keep their animals. */}
      <ModelErrorBoundary key={modelBoundaryKey(obj.animals)}>
        <Suspense fallback={null}>
          {renderableAnimals(obj.animals).map((a) => (
            <AnimalModel
              key={a.id}
              animalId={a.id}
              speciesId={a.speciesId}
              habitatId={obj.id}
              fenceHalfW={hw}
              fenceHalfD={hd}
              careCounts={careCounts}
              anchors={anchors}
            />
          ))}
        </Suspense>
      </ModelErrorBoundary>
      <CareEffects habitatId={obj.id} careCounts={careCounts} anchors={anchors} />
      {!connected && <NotConnectedMarker height={1.1} />}
    </group>
  );
}
