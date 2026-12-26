import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import type { DirectionalLight, Fog, HemisphereLight } from 'three';
import { now } from '../store/gameStore';
import { DAYLIGHT, currentSky, newSky } from './dayTime';
import { FOG_FAR, FOG_NEAR } from './fog';
import { GRID_HALF } from './tiles';

/**
 * Half-size of the directional light's shadow camera: the grid plus a 4-tile margin, so a tall building at the grid's
 * edge (the water tower, about 3 tiles high) still casts its whole shadow onto the land and the forest outside.
 */
const SHADOW_EXTENT = GRID_HALF + 4;

/** The lights and the fog of the scene, which follow the park's day (dayTime.ts). */
export function DayLight() {
  const hemisphere = useRef<HemisphereLight>(null);
  const sun = useRef<DirectionalLight>(null);
  const fog = useRef<Fog>(null);
  const [sky] = useState(newSky);
  useFrame(() => {
    if (!hemisphere.current || !sun.current || !fog.current) return;
    currentSky(now(), sky);
    hemisphere.current.color.copy(sky.above);
    hemisphere.current.groundColor.copy(sky.below);
    hemisphere.current.intensity = sky.ambient;
    sun.current.color.copy(sky.sun);
    sun.current.intensity = sky.sunStrength;
    fog.current.color.copy(sky.fog);
  });
  return (
    <>
      <fog ref={fog} attach="fog" args={[DAYLIGHT.fog, FOG_NEAR, FOG_FAR]} />
      <hemisphereLight ref={hemisphere} args={[DAYLIGHT.above, DAYLIGHT.below, DAYLIGHT.ambient]} />
      <directionalLight
        ref={sun}
        position={[8, 14, 5]}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-SHADOW_EXTENT}
        shadow-camera-right={SHADOW_EXTENT}
        shadow-camera-top={SHADOW_EXTENT}
        shadow-camera-bottom={-SHADOW_EXTENT}
        shadow-camera-near={0.5}
        shadow-camera-far={50}
        shadow-bias={-0.0005}
      />
    </>
  );
}
