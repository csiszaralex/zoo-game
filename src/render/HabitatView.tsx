import { Suspense, useEffect, useState } from 'react';
import { DataTexture, LinearFilter, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from 'three';
import { getHabitat, hasModel } from '../data';
import { footprint, isAdult, personalityOf } from '../game';
import type { Animal, HabitatObj } from '../game';
import { now } from '../store/gameStore';
import { AnimalModel } from './AnimalModel';
import { registerAnimals } from './animalPlaces';
import { variantTextureUrl } from './variants';
import { CareEffects, type AnimalAnchors } from './CareEffects';
import { fenceHalfSize } from './fence';
import { ModelErrorBoundary } from './ModelErrorBoundary';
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
  /** Animals away in the breeding centre's nursery: not drawn here. */
  away: ReadonlySet<number>;
}

/** Edge of the ground pattern texture in texels, and how often it repeats across a habitat's ground. */
const GROUND_NOISE_PX = 32;
const GROUND_NOISE_REPEAT = 2;
/** Darkest texel of the ground pattern: the habitat color is shaded down to this fraction of itself. */
const GROUND_NOISE_MIN = 0.86;

/** Hash of a lattice point to [0, 1), wrapped every `period`, so the noise tiles without a seam. */
function lattice(x: number, y: number, period: number): number {
  let h = Math.imul((x % period) * 374761393 + (y % period) * 668265263, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Soft value noise (8 x 8 lattice, smoothly interpolated) from GROUND_NOISE_MIN to 1: a light, deterministic
 * pattern the habitat ground color is multiplied with, shared by every habitat type.
 */
function groundNoise(): DataTexture {
  const n = GROUND_NOISE_PX;
  const cells = 8;
  const data = new Uint8Array(n * n * 4);
  const smooth = (t: number) => t * t * (3 - 2 * t);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const gx = (x / n) * cells;
      const gy = (y / n) * cells;
      const x0 = Math.floor(gx);
      const y0 = Math.floor(gy);
      const tx = smooth(gx - x0);
      const ty = smooth(gy - y0);
      const top = lattice(x0, y0, cells) * (1 - tx) + lattice(x0 + 1, y0, cells) * tx;
      const bottom = lattice(x0, y0 + 1, cells) * (1 - tx) + lattice(x0 + 1, y0 + 1, cells) * tx;
      const v = Math.round(255 * (GROUND_NOISE_MIN + (1 - GROUND_NOISE_MIN) * (top * (1 - ty) + bottom * ty)));
      data.set([v, v, v, 255], (y * n + x) * 4);
    }
  }
  const t = new DataTexture(data, n, n);
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.repeat.set(GROUND_NOISE_REPEAT, GROUND_NOISE_REPEAT);
  // A DataTexture filters nearest by default, which would show the soft noise as blocks.
  t.magFilter = LinearFilter;
  t.minFilter = LinearFilter;
  t.colorSpace = SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

let noise: DataTexture | undefined;
/** Ground material per HabitatDef.id, made on first use and shared by every habitat of the type. */
const groundMaterials = new Map<string, MeshStandardMaterial>();

function groundMaterial(defId: string): MeshStandardMaterial {
  let m = groundMaterials.get(defId);
  if (!m) {
    noise ??= groundNoise();
    m = new MeshStandardMaterial({ color: getHabitat(defId).groundColor, map: noise, roughness: 1, metalness: 0 });
    groundMaterials.set(defId, m);
  }
  return m;
}

/** How much smaller a cub is drawn than an adult (spec "Kölyök": the adult model scaled down). */
export const CUB_SCALE = 0.55;

/** The animal's size on the map at `at`: CUB_SCALE until it grows up. */
export function animalScale(a: Animal, at: number): number {
  return isAdult(a, at) ? 1 : CUB_SCALE;
}

/**
 * The animals that can be drawn: a species without a model (PENDING_MODELS in src/data/models.ts, for example in an
 * imported save) and a cub in the breeding centre's nursery (`away`) are left out of the scene but stay in the game.
 */
export function renderableAnimals(animals: readonly Animal[], away: ReadonlySet<number>): Animal[] {
  return animals.filter((a) => hasModel(a.speciesId) && !away.has(a.id));
}

/**
 * Key of a habitat's ModelErrorBoundary: its species, so a habitat emptied and restocked with another species gets
 * a fresh boundary instead of one that stays empty after the old species' model failed.
 */
export function modelBoundaryKey(animals: readonly Animal[]): string {
  return animals[0]?.speciesId ?? '';
}

/**
 * A habitat: ground patch in its type's color and pattern, and its animated animals. The fences, props and water
 * of all habitats are drawn together by FenceInstances and HabitatPropInstances.
 */
export function HabitatView({ obj, connected, clickProps, careCounts, away }: HabitatViewProps) {
  const [anchors] = useState<AnimalAnchors>(() => new Map());
  const tiles = footprint(obj);
  const center = tilesCenter(tiles);
  const [w, d] = extent(tiles);
  const [hw, hd] = fenceHalfSize(w, d);
  const [cx, , cz] = center;
  useEffect(() => registerAnimals(obj.id, { x: cx, z: cz, anchors }), [obj.id, cx, cz, anchors]);

  return (
    <group position={center} {...clickProps}>
      <mesh position={[0, OVERLAY_LIFT, 0]} rotation-x={-Math.PI / 2} material={groundMaterial(obj.defId)} receiveShadow>
        <planeGeometry args={[w - 0.04, d - 0.04]} />
      </mesh>
      {/* A model still loading renders nothing instead of suspending the whole scene; one that fails to load
          renders nothing either, and the other habitats keep their animals. */}
      <ModelErrorBoundary key={modelBoundaryKey(obj.animals)}>
        <Suspense fallback={null}>
          {renderableAnimals(obj.animals, away).map((a) => (
            <AnimalModel
              key={a.id}
              animalId={a.id}
              speciesId={a.speciesId}
              habitatId={obj.id}
              habitatType={obj.defId}
              fenceHalfW={hw}
              fenceHalfD={hd}
              equipment={obj.equipment?.kind}
              careCounts={careCounts}
              personality={personalityOf(a)}
              anchors={anchors}
              sizeScale={animalScale(a, now())}
              motherId={isAdult(a, now()) ? null : a.motherId}
              fatherId={isAdult(a, now()) ? null : a.fatherId}
              variantTexture={variantTextureUrl(a)}
            />
          ))}
        </Suspense>
      </ModelErrorBoundary>
      <CareEffects habitatId={obj.id} careCounts={careCounts} anchors={anchors} />
      {!connected && <NotConnectedMarker height={1.1} />}
    </group>
  );
}
