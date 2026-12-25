import { Suspense } from 'react';
import type { BufferGeometry, Object3D } from 'three';
import { getSpecies } from '../data';
import { footprint, type TrophyObj } from '../game';
import { ModelErrorBoundary } from './ModelErrorBoundary';
import { useModelFile } from './modelFile';
import { MODELS } from './models';
import { PALETTE } from './palette';
import type { ClickProps } from './pointer';
import { tilesCenter } from './tiles';
import { TROPHY_GOLD, trophyGeometry } from './trophyGeometry';

/** The two steps of the stone base: edge length and height. */
const STEPS = [
  { size: 0.86, height: 0.1 },
  { size: 0.7, height: 0.16 },
] as const;
const BASE_HEIGHT = STEPS[0].height + STEPS[1].height;

/** The statue geometry of each loaded model file, made once and shared. */
const geometries = new WeakMap<Object3D, BufferGeometry>();

function geometryOf(scene: Object3D): BufferGeometry {
  let g = geometries.get(scene);
  if (!g) {
    g = trophyGeometry(scene);
    geometries.set(scene, g);
  }
  return g;
}

/** The golden statue of a finished page of the animal book: the species' own model in gold on a stone base, which is there while the model loads. */
export function TrophyView({ obj, clickProps }: { obj: TrophyObj; clickProps: ClickProps }) {
  return (
    <group position={tilesCenter(footprint(obj))} {...clickProps}>
      <mesh position-y={STEPS[0].height / 2} castShadow receiveShadow>
        <boxGeometry args={[STEPS[0].size, STEPS[0].height, STEPS[0].size]} />
        <meshStandardMaterial color={PALETTE.pathStone} />
      </mesh>
      <mesh position-y={STEPS[0].height + STEPS[1].height / 2} castShadow receiveShadow>
        <boxGeometry args={[STEPS[1].size, STEPS[1].height, STEPS[1].size]} />
        <meshStandardMaterial color={PALETTE.concrete} />
      </mesh>
      <ModelErrorBoundary>
        <Suspense fallback={null}>
          <GoldenAnimal speciesId={obj.defId} />
        </Suspense>
      </ModelErrorBoundary>
    </group>
  );
}

function GoldenAnimal({ speciesId }: { speciesId: string }) {
  const { scene } = useModelFile(MODELS[getSpecies(speciesId).model]!.url);
  return <mesh geometry={geometryOf(scene)} material={TROPHY_GOLD} position-y={BASE_HEIGHT} castShadow />;
}
