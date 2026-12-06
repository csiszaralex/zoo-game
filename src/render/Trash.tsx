import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import type { Color, Mesh, Object3D } from 'three';
import { BIN_CAPACITY, BIN_ID, GRID_SIZE, TRASH_MAX_PER_TILE } from '../data';
import type { DecorObj, PathObj } from '../game';
import { InstancedPieces } from './InstancedPieces';
import { objectPropPieces } from './objectProps';
import { PALETTE } from './palette';
import { propDef } from './props';
import { trashPieces, type TrashPiece } from './trashLayout';

/** Every path tile full of trash: the most pieces there can be, so the mesh never needs rebuilding. */
const MAX_PIECES = GRID_SIZE * GRID_SIZE * TRASH_MAX_PER_TILE;
/** Gap between the top of a full bin and its mark's center. */
const CLEARANCE = 0.2;
const MARK_RADIUS = 0.09;
const PULSE_PER_S = 3;

/** The colour of each look of a piece (TrashPiece.look): litter reads as trash, not as gravel. */
const TRASH_COLORS = [PALETTE.trashPaper, PALETTE.trashCan, PALETTE.trashBottle];

function placePiece(p: TrashPiece, target: Object3D) {
  target.position.set(...p.pos);
  target.scale.setScalar(p.scale);
}

function colorPiece(p: TrashPiece, target: Color) {
  target.set(TRASH_COLORS[p.look % TRASH_COLORS.length]!);
}

/**
 * The trash on the paths, one InstancedMesh of small heaps (trashPieces), and a pulsing red mark over every full bin.
 * Neither takes clicks: a click goes through to the path tile or the bin, which cleans it (objectClickAction).
 */
export function Trash({ paths, bins }: { paths: readonly PathObj[]; bins: readonly DecorObj[] }) {
  const pieces = useMemo(() => trashPieces(paths), [paths]);
  const full = useMemo(() => bins.filter((b) => b.defId === BIN_ID && b.fill >= BIN_CAPACITY), [bins]);
  return (
    <>
      <InstancedPieces capacity={MAX_PIECES} pieces={pieces} place={placePiece} color={colorPiece} onPieceClick={undefined} castShadow>
        <icosahedronGeometry args={[1, 0]} />
        {/* White: each piece's colour is its instance colour (colorPiece). */}
        <meshStandardMaterial color="#ffffff" flatShading />
      </InstancedPieces>
      {full.map((b) => (
        <FullBinMark key={b.id} bin={b} />
      ))}
    </>
  );
}

/** A red ball pulsing over a full bin, like the coin over a full shop (CoinMarkers). */
function FullBinMark({ bin }: { bin: DecorObj }) {
  const ref = useRef<Mesh>(null);
  const pos = useMemo(() => {
    const piece = objectPropPieces([bin]).get('bin')?.[0];
    const def = propDef('bin');
    const [x, y, z] = piece?.pos ?? [0, 0, 0];
    return [x, y + def.rawHeight * def.scale + CLEARANCE, z] as const;
  }, [bin]);
  useFrame(({ clock }) => {
    ref.current?.scale.setScalar(1 + 0.18 * Math.sin(clock.elapsedTime * PULSE_PER_S * 2 * Math.PI));
  });
  return (
    <mesh ref={ref} position={pos} raycast={() => null}>
      <sphereGeometry args={[MARK_RADIUS, 16, 12]} />
      <meshStandardMaterial color={PALETTE.binFull} emissive={PALETTE.binFull} emissiveIntensity={0.4} />
    </mesh>
  );
}
