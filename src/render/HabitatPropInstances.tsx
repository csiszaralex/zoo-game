import { useMemo } from 'react';
import type { Color, Object3D } from 'three';
import type { HabitatObj } from '../game';
import { OVERLAY_LIFT } from './Ground';
import { habitatPieces, type WaterPiece } from './habitatProps';
import { InstancedPieces, capacityFor } from './InstancedPieces';
import { PropGroups } from './PropInstances';
import { useWaterTexture } from './water';

function placeWater(w: WaterPiece, target: Object3D) {
  target.position.set(...w.pos);
  // The plane (in x-y, facing +z) is laid flat facing up, then turned by rotY around y; its length runs along x.
  target.rotation.set(-Math.PI / 2, w.rotY, 0, 'YXZ');
  target.scale.set(w.length, w.width, 1);
}

const waterTint = (w: WaterPiece, target: Color) => {
  target.set(w.color);
};

function WaterInstances({ pieces, onPieceClick }: { pieces: readonly WaterPiece[]; onPieceClick: ((w: WaterPiece) => void) | undefined }) {
  const texture = useWaterTexture();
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
