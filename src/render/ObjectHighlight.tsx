import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { MeshStandardMaterial } from 'three';
import { useGameStore } from '../store/gameStore';
import { highlightedFootprint, useHighlightStore } from './highlight';
import { PALETTE } from './palette';
import { tileCenter } from './tiles';
import { motionTime } from '../store/viewSettings';
import { CrossMark } from './CrossMark';

const HEIGHT = 0.6;
/** The box pulses between these opacities, once per PULSE_S seconds. */
const MIN_OPACITY = 0.35;
const MAX_OPACITY = 0.7;
const PULSE_S = 1.2;

/** A pulsing translucent box over the highlighted object's footprint (src/render/highlight.ts), red and crossed out (CrossMark) when it is about to be demolished. */
export function ObjectHighlight() {
  const id = useHighlightStore((s) => s.id);
  const tone = useHighlightStore((s) => s.tone);
  const state = useGameStore((s) => s.state);
  const material = useRef<MeshStandardMaterial>(null);
  useFrame(({ clock }) => {
    if (!material.current) return;
    const wave = (1 - Math.cos((motionTime(clock.elapsedTime) / PULSE_S) * 2 * Math.PI)) / 2;
    material.current.opacity = MIN_OPACITY + (MAX_OPACITY - MIN_OPACITY) * wave;
  });
  const fp = highlightedFootprint(state, id);
  if (!fp) return null;
  // The corner tile is the footprint's minimum corner (as in footprint), so the box extends toward +x and +z.
  const [ax, , az] = tileCenter(fp.x, fp.y);
  const offset = (fp.size - 1) / 2;
  return (
    <>
      <mesh position={[ax + offset, HEIGHT / 2, az + offset]} raycast={() => null}>
        <boxGeometry args={[fp.size - 0.04, HEIGHT, fp.size - 0.04]} />
        <meshStandardMaterial ref={material} color={tone === 'demolish' ? PALETTE.demolish : PALETTE.highlight} transparent opacity={MIN_OPACITY} depthWrite={false} />
      </mesh>
      {tone === 'demolish' && <CrossMark position={[ax + offset, HEIGHT, az + offset]} size={fp.size} />}
    </>
  );
}
