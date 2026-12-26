import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, useState } from 'react';
import { AdditiveBlending, DataTexture, LinearFilter, MeshBasicMaterial, PlaneGeometry, type Group, type Object3D } from 'three';
import { now } from '../store/gameStore';
import { currentSky, newSky } from './dayTime';
import { InstancedPieces, capacityFor } from './InstancedPieces';
import { lampSpots, type LampSpot } from './lampSpots';
import { PALETTE } from './palette';
import type { PropPlacement } from './PropInstances';
import { CURB_TOP } from './tiles';
import { CAMERA_POSITION } from './view';

const GLOW_PX = 64;
/** A round glow: white, fading out from the middle to the edge. */
function glowTexture(): DataTexture {
  const data = new Uint8Array(GLOW_PX * GLOW_PX * 4).fill(255);
  for (let y = 0; y < GLOW_PX; y++) {
    for (let x = 0; x < GLOW_PX; x++) {
      const edge = Math.min(1, Math.hypot(x + 0.5 - GLOW_PX / 2, y + 0.5 - GLOW_PX / 2) / (GLOW_PX / 2));
      data[(y * GLOW_PX + x) * 4 + 3] = Math.round(255 * (1 - edge) ** 2 * (1 + 2 * edge));
    }
  }
  const texture = new DataTexture(data, GLOW_PX, GLOW_PX);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// Painted light, added onto what is drawn under it: a real light source per lamp would slow every material down.
const glowMaterial = (map: DataTexture) =>
  new MeshBasicMaterial({ color: PALETTE.lampGlow, map, transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false });
const GLOW = glowTexture();
const POOL_MATERIAL = glowMaterial(GLOW);
const HALO_MATERIAL = glowMaterial(GLOW);
const PLANE = new PlaneGeometry(1, 1);

/** Opacity of the lit ground and of the halo around a lamp at full strength. */
const POOL_OPACITY = 0.5;
const HALO_OPACITY = 0.9;
/** Width of the halo. */
const HALO_SIZE = 0.75;
/** The lit ground lies just over the curbs of the paths. */
const POOL_Y = CURB_TOP + 0.01;

const placePool = ({ x, z, reach }: LampSpot, target: Object3D) => {
  target.position.set(x, POOL_Y, z);
  target.rotation.set(-Math.PI / 2, 0, 0);
  target.scale.setScalar(reach * 2);
};
const placeHalo = ({ x, y = 0, z }: LampSpot, target: Object3D) => {
  target.position.set(x, y, z);
  // Facing the camera, which never turns.
  target.lookAt(x + CAMERA_POSITION[0], y + CAMERA_POSITION[1], z + CAMERA_POSITION[2]);
  target.scale.setScalar(HALO_SIZE);
};

/** The light of the lamps after dark (lampSpots): a pool on the ground and a halo around the bulb. It takes no clicks. */
export function LampLights({ groups }: { groups: ReadonlyMap<string, readonly PropPlacement[]> }) {
  const spots = useMemo(() => lampSpots(groups), [groups]);
  const halos = useMemo(() => spots.filter((s) => s.y !== undefined), [spots]);
  const all = useRef<Group>(null);
  const [sky] = useState(newSky);
  useFrame(() => {
    if (!all.current) return;
    const { lamps } = currentSky(now(), sky);
    all.current.visible = lamps > 0;
    POOL_MATERIAL.opacity = POOL_OPACITY * lamps;
    HALO_MATERIAL.opacity = HALO_OPACITY * lamps;
  });
  const capacity = capacityFor(spots.length);
  return (
    <group ref={all} visible={false}>
      <InstancedPieces key={`pool-${capacity}`} capacity={capacity} pieces={spots} place={placePool} onPieceClick={undefined}>
        <primitive object={PLANE} attach="geometry" />
        <primitive object={POOL_MATERIAL} attach="material" />
      </InstancedPieces>
      <InstancedPieces key={`halo-${capacity}`} capacity={capacity} pieces={halos} place={placeHalo} onPieceClick={undefined}>
        <primitive object={PLANE} attach="geometry" />
        <primitive object={HALO_MATERIAL} attach="material" />
      </InstancedPieces>
    </group>
  );
}
