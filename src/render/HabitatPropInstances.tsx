import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { Suspense, useEffect, useMemo } from 'react';
import { Color, DataTexture, LinearFilter, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, type Object3D } from 'three';
import type { HabitatObj } from '../game';
import { OVERLAY_LIFT } from './Ground';
import { habitatPieces, type PropPiece, type WaterPiece } from './habitatProps';
import { InstancedPieces, capacityFor } from './InstancedPieces';
import { ModelErrorBoundary } from './ModelErrorBoundary';
import { mergedProp } from './propGeometry';
import { PROPS, castsShadow } from './props';

// The prop files use neither Draco nor Meshopt (tools/models/import-props.ts); turning both off keeps drei from
// setting up decoders. Nothing is preloaded: a prop file loads when the first habitat using it is drawn.
const USE_DRACO = false;
const USE_MESHOPT = false;

/** Texture repeats along a strip's length; the ripples run across the strip. */
const WATER_REPEAT = 6;
/** How fast the ripples drift along the strip, in texture repeats per second. */
const WATER_FLOW = 0.05;
const WATER_TEXTURE_PX = 64;

/** One material for every prop: the prop's material colors are baked into its vertex colors (mergedProp). */
const PROP_MATERIAL = new MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 1 });

function placeProp(p: PropPiece, target: Object3D) {
  target.position.set(...p.pos);
  target.rotation.set(0, p.rotY, 0);
  target.scale.setScalar(p.scale);
}

function placeWater(w: WaterPiece, target: Object3D) {
  target.position.set(...w.pos);
  // The plane (in x-y, facing +z) is laid flat facing up, then turned by rotY around y; its length runs along x.
  target.rotation.set(-Math.PI / 2, w.rotY, 0, 'YXZ');
  target.scale.set(w.length, w.width, 1);
}

const waterTint = (w: WaterPiece, target: Color) => {
  target.set(w.color);
};

interface PropKindProps {
  kind: string;
  pieces: readonly PropPiece[];
  onPieceClick: ((p: PropPiece) => void) | undefined;
}

function PropKindInstances({ kind, pieces, onPieceClick }: PropKindProps) {
  const def = PROPS[kind];
  if (!def) throw new Error(`No prop ${kind}`);
  const gltf = useGLTF(def.url, USE_DRACO, USE_MESHOPT);
  const geometry = useMemo(() => mergedProp(gltf.scene), [gltf.scene]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const capacity = capacityFor(pieces.length);
  return (
    <InstancedPieces
      key={capacity}
      capacity={capacity}
      pieces={pieces}
      place={placeProp}
      onPieceClick={onPieceClick}
      castShadow={castsShadow(def)}
      receiveShadow
    >
      <primitive object={geometry} attach="geometry" />
      <primitive object={PROP_MATERIAL} attach="material" />
    </InstancedPieces>
  );
}

/** Ripples across the strip: a light texture the instance color tints, seamless in both directions. */
function waterTexture(): DataTexture {
  const n = WATER_TEXTURE_PX;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      // Whole periods along both axes, so the texture tiles without a seam.
      const wave = Math.sin(2 * Math.PI * (x / n) * 2 + 0.6 * Math.sin((2 * Math.PI * y) / n));
      const v = Math.round(255 * (0.82 + 0.18 * (0.5 + 0.5 * wave)));
      data.set([v, v, v, 255], (y * n + x) * 4);
    }
  }
  const t = new DataTexture(data, n, n);
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.repeat.set(WATER_REPEAT, 1);
  // A DataTexture filters nearest by default, which would show the ripples as blocks.
  t.magFilter = LinearFilter;
  t.minFilter = LinearFilter;
  t.colorSpace = SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

let water: DataTexture | undefined;
/** The water texture, made on first use; its offset drifts every frame, so every strip ripples alike. */
function sharedWaterTexture(): DataTexture {
  water ??= waterTexture();
  return water;
}

function WaterInstances({ pieces, onPieceClick }: { pieces: readonly WaterPiece[]; onPieceClick: ((w: WaterPiece) => void) | undefined }) {
  const texture = sharedWaterTexture();
  useFrame((_, dt) => {
    const t = sharedWaterTexture();
    t.offset.x = (t.offset.x + dt * WATER_FLOW) % 1;
  });
  const capacity = capacityFor(pieces.length);
  return (
    <InstancedPieces key={capacity} capacity={capacity} pieces={pieces} place={placeWater} color={waterTint} onPieceClick={onPieceClick} receiveShadow>
      <planeGeometry args={[1, 1]} />
      <meshStandardMaterial map={texture} metalness={0} roughness={0.35} />
    </InstancedPieces>
  );
}

interface HabitatPropInstancesProps {
  habitats: readonly HabitatObj[];
  /** Opens the clicked prop's habitat; undefined lets clicks through (placement mode). */
  onHabitatClick: ((id: number) => void) | undefined;
}

/**
 * The props and water strips of every habitat (habitatPieces), instanced like the fences: one InstancedMesh per
 * prop kind in use, so one draw call per kind and pass (the shadow pass only for the tall kinds, castsShadow),
 * and one for all water strips. A prop file still loading draws nothing, one that fails to load draws nothing
 * either, and the other kinds keep theirs. A click on a prop or the water opens its habitat.
 */
export function HabitatPropInstances({ habitats, onHabitatClick }: HabitatPropInstancesProps) {
  const { props, water } = useMemo(() => habitatPieces(habitats, OVERLAY_LIFT), [habitats]);
  const onPieceClick = useMemo(() => onHabitatClick && ((p: { habitatId: number }) => onHabitatClick(p.habitatId)), [onHabitatClick]);
  return (
    <>
      {[...props].map(([kind, pieces]) => (
        <ModelErrorBoundary key={kind}>
          <Suspense fallback={null}>
            <PropKindInstances kind={kind} pieces={pieces} onPieceClick={onPieceClick} />
          </Suspense>
        </ModelErrorBoundary>
      ))}
      {water.length > 0 && <WaterInstances pieces={water} onPieceClick={onPieceClick} />}
    </>
  );
}
