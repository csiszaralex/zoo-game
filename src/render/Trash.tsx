import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import type { Color, Mesh, Object3D } from 'three';
import { BIN_CAPACITY, BIN_ID, TRASH_MAX_PER_TILE } from '../data';
import type { DecorObj, GameState, PathObj } from '../game';
import { objectAt } from './highlight';
import { InstancedPieces } from './InstancedPieces';
import { objectPropPieces } from './objectProps';
import { PALETTE } from './palette';
import { HiddenInPhoto } from './PhotoParts';
import { propDef } from './props';
import { MAX_LAND_TILES, type TileXY } from './tiles';
import { binFillLine, trashPieces, type TrashPiece } from './trashLayout';
import { MAP_LABEL_Z_RANGE } from './view';
import { motionTime } from '../store/viewSettings';

/** Every path tile full of trash: the most pieces there can be, so the mesh never needs rebuilding. */
const MAX_PIECES = MAX_LAND_TILES * TRASH_MAX_PER_TILE;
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
      <HiddenInPhoto>
        {full.map((b) => (
          <FullBinMark key={b.id} bin={b} />
        ))}
      </HiddenInPhoto>
    </>
  );
}

/** A red ball pulsing over a full bin, like the coin over a full shop (CoinMarkers). */
function FullBinMark({ bin }: { bin: DecorObj }) {
  const ref = useRef<Mesh>(null);
  const pos = useMemo(() => overBin(bin, CLEARANCE), [bin]);
  useFrame(({ clock }) => {
    ref.current?.scale.setScalar(1 + 0.18 * Math.sin(motionTime(clock.elapsedTime) * PULSE_PER_S * 2 * Math.PI));
  });
  return (
    <mesh ref={ref} position={pos} raycast={() => null}>
      <sphereGeometry args={[MARK_RADIUS, 16, 12]} />
      <meshStandardMaterial color={PALETTE.binFull} emissive={PALETTE.binFull} emissiveIntensity={0.4} />
    </mesh>
  );
}

/** Where a bin's mark or label goes: over the bin model, `clearance` above its top. */
function overBin(bin: DecorObj, clearance: number): readonly [number, number, number] {
  const piece = objectPropPieces([bin]).get('bin')?.[0];
  const def = propDef('bin');
  const [x, y, z] = piece?.pos ?? [0, 0, 0];
  return [x, y + def.rawHeight * def.scale + clearance, z];
}

/** The fill of the bin under the pointer (`tile`), as "12/20" in a small label over it; nothing on any other tile. */
export function BinFillLabel({ state, tile }: { state: GameState; tile: TileXY }) {
  const id = objectAt(state, tile);
  const bin = state.objects.find((o): o is DecorObj => o.id === id && o.kind === 'decor' && o.defId === BIN_ID);
  if (!bin) return null;
  return (
    <Html position={overBin(bin, CLEARANCE)} center pointerEvents="none" zIndexRange={MAP_LABEL_Z_RANGE}>
      <span className="rounded-full bg-board/90 px-2 py-0.5 text-xs font-extrabold whitespace-nowrap text-ink shadow-board ring-1 ring-edge">
        {binFillLine(bin.fill)}
      </span>
    </Html>
  );
}
