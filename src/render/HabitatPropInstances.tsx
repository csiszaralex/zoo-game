import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import { Color, DataTexture, LinearFilter, RepeatWrapping, SRGBColorSpace, type Object3D } from 'three';
import type { HabitatObj } from '../game';
import { OVERLAY_LIFT } from './Ground';
import { habitatPieces, type WaterPiece } from './habitatProps';
import { InstancedPieces, capacityFor } from './InstancedPieces';
import { PropGroups } from './PropInstances';

/** Texture repeats along a strip's length; the ripples run across the strip. */
const WATER_REPEAT = 6;
/** How fast the ripples drift along the strip, in texture repeats per second. */
const WATER_FLOW = 0.05;
const WATER_TEXTURE_PX = 64;

function placeWater(w: WaterPiece, target: Object3D) {
  target.position.set(...w.pos);
  // The plane (in x-y, facing +z) is laid flat facing up, then turned by rotY around y; its length runs along x.
  target.rotation.set(-Math.PI / 2, w.rotY, 0, 'YXZ');
  target.scale.set(w.length, w.width, 1);
}

const waterTint = (w: WaterPiece, target: Color) => {
  target.set(w.color);
};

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
    <InstancedPieces key={capacity} capacity={capacity} pieces={pieces} place={placeWater} color={waterTint} onPieceClick={onPieceClick} pieceTarget={habitatOf} receiveShadow>
      <planeGeometry args={[1, 1]} />
      <meshStandardMaterial map={texture} metalness={0} roughness={0.35} />
    </InstancedPieces>
  );
}

const habitatOf = (p: { habitatId: number }) => p.habitatId;

interface HabitatPropInstancesProps {
  habitats: readonly HabitatObj[];
  /** Opens the clicked prop's habitat; undefined lets clicks through (placement mode). */
  onHabitatClick: ((id: number) => void) | undefined;
}

/**
 * The props and water strips of every habitat (habitatPieces), instanced like the fences: one InstancedMesh per
 * prop kind in use (PropGroups) and one for all water strips. A click on a prop or the water opens its habitat.
 */
export function HabitatPropInstances({ habitats, onHabitatClick }: HabitatPropInstancesProps) {
  const { props, water } = useMemo(() => habitatPieces(habitats, OVERLAY_LIFT), [habitats]);
  const onPieceClick = useMemo(() => onHabitatClick && ((p: { habitatId: number }) => onHabitatClick(p.habitatId)), [onHabitatClick]);
  return (
    <>
      <PropGroups groups={props} onPieceClick={onPieceClick} pieceTarget={habitatOf} />
      {water.length > 0 && <WaterInstances pieces={water} onPieceClick={onPieceClick} />}
    </>
  );
}
