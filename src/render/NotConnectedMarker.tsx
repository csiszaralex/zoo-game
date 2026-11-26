import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Mesh } from 'three';
import { PALETTE } from './palette';

/** Small spinning red diamond above a habitat or shop that no path connects to the entrance. */
export function NotConnectedMarker({ height }: { height: number }) {
  const ref = useRef<Mesh>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 1.5;
  });
  return (
    <mesh ref={ref} position={[0, height, 0]} raycast={() => null}>
      <octahedronGeometry args={[0.16, 0]} />
      <meshStandardMaterial color={PALETTE.notConnected} emissive={PALETTE.notConnected} emissiveIntensity={0.35} flatShading />
    </mesh>
  );
}
