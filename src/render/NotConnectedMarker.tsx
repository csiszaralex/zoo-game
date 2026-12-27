import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Mesh } from 'three';
import { PALETTE } from './palette';
import { HiddenInPhoto } from './PhotoParts';
import { motionTime } from '../store/viewSettings';

/**
 * Small spinning red diamond above a habitat or shop that no path connects to the entrance. Clicks go through it,
 * unless `clickable`: then a click on it reaches the clickable group around it (a shop's, PlacedObjects).
 */
export function NotConnectedMarker({ height, clickable = false }: { height: number; clickable?: boolean }) {
  const ref = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.y = motionTime(clock.elapsedTime) * 1.5;
  });
  return (
    <HiddenInPhoto>
      <mesh ref={ref} position={[0, height, 0]} raycast={clickable ? undefined : () => null}>
        <octahedronGeometry args={[0.16, 0]} />
        <meshStandardMaterial color={PALETTE.notConnected} emissive={PALETTE.notConnected} emissiveIntensity={0.35} flatShading />
      </mesh>
    </HiddenInPhoto>
  );
}
