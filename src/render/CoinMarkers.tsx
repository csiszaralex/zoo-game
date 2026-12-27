import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import type { Group } from 'three';
import { connectedObjectIds, footprint, parkRules, pendingMainBuilding, pendingShop, type GameState } from '../game';
import { now, useGameStore } from '../store/gameStore';
import { collectLevel, mainFill, shopCollectLevel, shopFill, type CollectLevel } from './collectLevel';
import { mainBuildingAt } from './mainBuilding';
import { objectProp } from './objectProps';
import { PALETTE } from './palette';
import { propHeight } from './props';
import { tilesCenter } from './tiles';
import { CAMERA_AZIMUTH } from './view';
import { motionTime } from '../store/viewSettings';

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
  scale: number;
}

/** A coin over the main building and every shop with coins to collect (collectLevel, shopCollectLevel). */
export function coinMarkers(state: GameState, at: number): Marker[] {
  const markers: Marker[] = [];
  const add = (key: string, [x, y, z]: readonly [number, number, number], level: CollectLevel, scale = 1) => {
    if (level === 'none') return;
    markers.push({ key, pos: [x, y + CLEARANCE, z], level, scale });
  };
  const main = mainBuildingAt(state.level);
  add('main', main.top, collectLevel(mainFill(state, at), pendingMainBuilding(state, at)), main.coinScale);
  const connected = connectedObjectIds(state);
  const rules = parkRules(state);
  for (const o of state.objects) {
    if (o.kind !== 'shop') continue;
    const [x, , z] = tilesCenter(footprint(o));
    add(String(o.id), [x, propHeight(objectProp(o)), z], shopCollectLevel(shopFill(o, at, rules), pendingShop(o, connected.has(o.id), at, rules)));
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
        <Coin key={m.key} pos={m.pos} level={m.level} scale={m.scale} />
      ))}
    </>
  );
}

function Coin({ pos, level, scale }: Omit<Marker, 'key'>) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const t = motionTime(clock.elapsedTime);
    // At rest it faces the camera.
    g.rotation.y = CAMERA_AZIMUTH + t * SPIN_PER_S;
    const pulse = level === 'full' ? 1 + 0.18 * Math.sin(t * PULSE_PER_S * 2 * Math.PI) : 1;
    g.scale.setScalar(pulse);
  });
  const r = RADIUS[level] * scale;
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
