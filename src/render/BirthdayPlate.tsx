import { useEffect, useMemo } from 'react';
import { CanvasTexture, SRGBColorSpace } from 'three';
import { footprint, type BirthdayObj } from '../game';
import { PALETTE } from './palette';
import { tilesCenter } from './tiles';

/** The plate's edge length and its distance from the middle of the tile, on the front of the cake's base (BIRTHDAY_PROP). */
const SIZE = 0.24;
const FRONT = 0.405;
const HEIGHT = 0.155;
const PIXELS = 128;

/** Which birthday a cake is for, on the two sides of its base the camera sees. The cake itself is drawn with the other props. */
export function BirthdayPlate({ obj }: { obj: BirthdayObj }) {
  const texture = useMemo(() => numberTexture(obj.defId), [obj.defId]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <group position={tilesCenter(footprint(obj))}>
      {[0, Math.PI / 2].map((rotY) => (
        <group key={rotY} rotation-y={rotY}>
          <mesh position={[0, HEIGHT, FRONT]} raycast={() => null}>
            <planeGeometry args={[SIZE, SIZE]} />
            <meshLambertMaterial map={texture} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function numberTexture(text: string): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PIXELS;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(0, 0, PIXELS, PIXELS);
  ctx.fillStyle = PALETTE.goldGlow;
  ctx.font = `800 ${PIXELS * (text.length > 1 ? 0.7 : 0.85)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, PIXELS / 2, PIXELS * 0.54);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
