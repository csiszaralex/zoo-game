import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group } from 'three';
import { ENTRANCE } from '../data';
import { firstStepHabitat, footprint, nextFirstStep, type GameState } from '../game';
import { useGameStore } from '../store/gameStore';
import { MAIN_BUILDING_PROP } from './objectProps';
import { PALETTE } from './palette';
import { propHeight } from './props';
import { MAIN_BUILDING_TILES, tilesCenter } from './tiles';

/** Height of the arrow over a habitat, in world units: over the care bubble (CARE_BUBBLE_HEIGHT), which may be there too. */
const HABITAT_HEIGHT = 2.7;
/** The tile a path to the entrance ends on (connectedObjectIds), and the arrow's height over it. */
const GATE = { x: ENTRANCE.x, y: ENTRANCE.y - 1 };
const GROUND_HEIGHT = 0.8;
/** Gap between the main building's top and the arrow's centre: over its coin (CoinMarkers). */
const MAIN_CLEARANCE = 0.95;
const BOB_HEIGHT = 0.12;
const BOBS_PER_S = 1.2;

/** Where the arrow of the next first step stands: over the habitat, the main building or the tile to click, or nowhere. */
export function firstStepMarkerAt(state: GameState): [number, number, number] | null {
  const step = nextFirstStep(state);
  if (step === 'path') {
    if (state.objects.some((o) => footprint(o).some((t) => t.x === GATE.x && t.y === GATE.y))) return null;
    const [x, , z] = tilesCenter([GATE]);
    return [x, GROUND_HEIGHT, z];
  }
  if (step === 'collect') {
    const [x, , z] = tilesCenter(MAIN_BUILDING_TILES);
    return [x, propHeight(MAIN_BUILDING_PROP) + MAIN_CLEARANCE, z];
  }
  const h = firstStepHabitat(state);
  if (!h) return null;
  const [x, , z] = tilesCenter(footprint(h));
  return [x, HABITAT_HEIGHT, z];
}

/** A bobbing arrow over what the next first step asks to click on the map; clicks go through it. */
export function FirstStepMarker() {
  const state = useGameStore((s) => s.state);
  const at = firstStepMarkerAt(state);
  return at && <Arrow pos={at} />;
}

function Arrow({ pos: [x, y, z] }: { pos: [number, number, number] }) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.y = y + BOB_HEIGHT * Math.sin(clock.elapsedTime * BOBS_PER_S * 2 * Math.PI);
  });
  // Unlit, so it stands out from the lawn in its own full colour.
  const material = <meshBasicMaterial color={PALETTE.stepArrow} toneMapped={false} />;
  return (
    <group ref={ref} position={[x, y, z]}>
      <mesh rotation-x={Math.PI} position-y={-0.25} raycast={() => null}>
        <coneGeometry args={[0.36, 0.5, 20]} />
        {material}
      </mesh>
      <mesh position-y={0.22} raycast={() => null}>
        <cylinderGeometry args={[0.14, 0.14, 0.46, 16]} />
        {material}
      </mesh>
    </group>
  );
}
