import { useMemo } from 'react';
import { ConeGeometry, type Color, type Object3D } from 'three';
import type { HabitatObj } from '../game';
import { useNow } from '../ui/useNow';
import { OVERLAY_LIFT } from './Ground';
import { InstancedPieces, capacityFor } from './InstancedPieces';
import { PropGroups } from './PropInstances';
import { TRAY_HEIGHT, TRAY_RADIUS, foodLeft, foodPieces, type Heap } from './foodPile';
import { PALETTE } from './palette';
import { propDef } from './props';
import { between, seeded } from './random';

/** Width and height of a full heap; a smaller one is lower and a little narrower. */
const HEAP_RADIUS = TRAY_RADIUS * 0.88;
const HEAP_HEIGHT = 0.17;
const HEAP_COLORS = { hay: PALETTE.hay, grain: PALETTE.grain } as const;

/** A flat-shaded mound with an uneven side, 1 wide (radius) and 1 high, its foot at y = 0. */
function moundGeometry(): ConeGeometry {
  const g = new ConeGeometry(1, 1, 11, 4);
  const rand = seeded(7);
  const pos = g.attributes.position!;
  const moved = new Map<string, [number, number, number]>();
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = [pos.getX(i), pos.getY(i) + 0.5, pos.getZ(i)];
    // A vertex on the seam comes twice and must move alike.
    const key = [x, y, z].map((v) => v.toFixed(3)).join();
    let to = moved.get(key);
    if (!to) {
      // Rounder than a cone: wide until close to the top.
      const swell = y > 0 && y < 1 ? Math.sqrt(1 - y * y) / (1 - y) : 1;
      const uneven = y > 0 && y < 1 ? between(0.86, 1.06, rand) : 1;
      moved.set(key, (to = [x * swell * uneven, y * (y < 1 ? between(0.92, 1.08, rand) : 1), z * swell * uneven]));
    }
    pos.setXYZ(i, ...to);
  }
  return g;
}
const MOUND = moundGeometry();

const placeTray = (pos: [number, number, number], target: Object3D) => {
  target.position.set(pos[0], pos[1] + TRAY_HEIGHT / 2, pos[2]);
};
const placeHeap = ({ pos, share }: Heap, target: Object3D) => {
  const width = HEAP_RADIUS * (0.55 + 0.45 * share);
  target.position.set(...pos);
  target.scale.set(width, HEAP_HEIGHT * (0.3 + 0.7 * share), width);
};
const colorHeap = ({ heap }: Heap, target: Color) => {
  target.set(HEAP_COLORS[heap]);
};

/**
 * The feeding tray of every inhabited habitat with what is left on it (foodPieces). None of it takes clicks: a click goes
 * through to the habitat's ground.
 */
export function FoodPiles({ habitats }: { habitats: readonly HabitatObj[] }) {
  const at = useNow();
  // The pieces are laid out anew only when a habitat's step changes, not with every tick of the clock.
  const steps = habitats.map((h) => foodLeft(h, at) ?? '').join();
  const { trays, heaps, props } = useMemo(() => {
    const left = new Map(steps.split(',').map((s, i) => [habitats[i]?.id ?? 0, Number(s)]));
    return foodPieces(habitats, left, OVERLAY_LIFT, (kind) => propDef(kind).scale);
  }, [habitats, steps]);
  const capacity = capacityFor(trays.length);
  return (
    <>
      <InstancedPieces key={`tray-${capacity}`} capacity={capacity} pieces={trays} place={placeTray} onPieceClick={undefined} receiveShadow>
        <cylinderGeometry args={[TRAY_RADIUS, TRAY_RADIUS * 0.92, TRAY_HEIGHT, 14]} />
        <meshStandardMaterial color={PALETTE.wood} />
      </InstancedPieces>
      <InstancedPieces key={`heap-${capacity}`} capacity={capacity} pieces={heaps} place={placeHeap} color={colorHeap} onPieceClick={undefined} receiveShadow>
        <primitive object={MOUND} attach="geometry" />
        {/* White: each heap's colour is its instance colour (colorHeap). */}
        <meshStandardMaterial color="#ffffff" flatShading roughness={1} />
      </InstancedPieces>
      <PropGroups groups={props} onPieceClick={undefined} />
    </>
  );
}
