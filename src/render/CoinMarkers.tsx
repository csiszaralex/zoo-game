import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import type { Group } from 'three';
import { connectedObjectIds, footprint, pendingMainBuilding, pendingShop, type GameState } from '../game';
import { now, useGameStore } from '../store/gameStore';
import { collectLevel, mainFill, shopFill, type CollectLevel } from './collectLevel';
import { MAIN_BUILDING_PROP, objectProp } from './objectProps';
import { PALETTE } from './palette';
import { propDef } from './props';
import { MAIN_BUILDING_TILES, tilesCenter } from './tiles';

/** How often the markers are worked out again: coins pile up slowly, so not every frame. */
const RECHECK_MS = 5000;
/** Coin radius per level; a full store's coin also pulses. */
const RADIUS: Record<Exclude<CollectLevel, 'none'>, number> = { small: 0.13, large: 0.22, full: 0.22 };
/** Gap between the top of the building and the coin's center. */
const CLEARANCE = 0.35;
const SPIN_PER_S = 1.6;
const PULSE_PER_S = 3;

interface Marker {
  key: string;
  pos: [number, number, number];
  level: Exclude<CollectLevel, 'none'>;
}

const heightOf = (kind: string | undefined): number => {
  const def = kind === undefined ? undefined : propDef(kind);
  return def ? def.rawHeight * def.scale : 0;
};

/** A coin over the main building and every shop whose coins are worth collecting (collectLevel). */
export function coinMarkers(state: GameState, at: number): Marker[] {
  const markers: Marker[] = [];
  const add = (key: string, tiles: Parameters<typeof tilesCenter>[0], height: number, level: CollectLevel) => {
    if (level === 'none') return;
    const [x, , z] = tilesCenter(tiles);
    markers.push({ key, pos: [x, height + CLEARANCE, z], level });
  };
  add('main', MAIN_BUILDING_TILES, heightOf(MAIN_BUILDING_PROP), collectLevel(mainFill(state, at), pendingMainBuilding(state, at)));
  const connected = connectedObjectIds(state);
  for (const o of state.objects) {
    if (o.kind !== 'shop') continue;
    add(String(o.id), footprint(o), heightOf(objectProp(o)), collectLevel(shopFill(o, at), pendingShop(o, connected.has(o.id), at)));
  }
  return markers;
}

/** The coin markers, worked out on every state change and every RECHECK_MS; clicks go through to the building. */
export function CoinMarkers() {
  const state = useGameStore((s) => s.state);
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick((n) => n + 1), RECHECK_MS);
    return () => clearInterval(timer);
  }, []);
  return (
    <>
      {coinMarkers(state, now()).map((m) => (
        <Coin key={m.key} pos={m.pos} level={m.level} />
      ))}
    </>
  );
}

function Coin({ pos, level }: Marker) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    g.rotation.y = clock.elapsedTime * SPIN_PER_S;
    const pulse = level === 'full' ? 1 + 0.18 * Math.sin(clock.elapsedTime * PULSE_PER_S * 2 * Math.PI) : 1;
    g.scale.setScalar(pulse);
  });
  const r = RADIUS[level];
  return (
    <group ref={ref} position={pos}>
      {/* Standing on its edge, so the spin shows its face; a flat cylinder reads as a coin from any side. */}
      <mesh rotation-x={Math.PI / 2} raycast={() => null}>
        <cylinderGeometry args={[r, r, r * 0.25, 20]} />
        <meshStandardMaterial color={PALETTE.coin} emissive={PALETTE.coin} emissiveIntensity={0.3} metalness={0.2} roughness={0.4} />
      </mesh>
    </group>
  );
}
