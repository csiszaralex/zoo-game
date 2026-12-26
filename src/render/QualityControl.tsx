import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import { usePhotoMode } from './photo';
import { QUALITIES, lowerLevel, newFrameWatch, useAutoLevel, useQualityLevel, useQualitySettings, watchFrame } from './quality';

/**
 * Redraws the shadows as often as the quality level of now says (quality.ts); Scene sees to the resolution and AnimalModel to
 * the animals' shadows. While the player leaves it to 'auto', lasting slowness steps a level down.
 */
export function QualityControl() {
  const level = useQualityLevel();
  const { shadowEvery } = QUALITIES[level];
  const get = useThree((s) => s.get);
  const frame = useRef(0);
  const [watch] = useState(newFrameWatch);

  useEffect(() => {
    const { shadowMap } = get().gl;
    shadowMap.autoUpdate = false;
    return () => {
      shadowMap.autoUpdate = true;
    };
  }, [get]);
  // A level chosen or left starts the counting over.
  useEffect(() => {
    Object.assign(watch, newFrameWatch());
  }, [watch, level]);

  useFrame(({ gl }, dt) => {
    if (frame.current++ % shadowEvery === 0) gl.shadowMap.needsUpdate = true;
    if (useQualitySettings.getState().choice !== 'auto' || usePhotoMode.getState().on) return;
    if (watchFrame(watch, dt)) useAutoLevel.setState({ level: lowerLevel(useAutoLevel.getState().level) });
  });
  return null;
}
