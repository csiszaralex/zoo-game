import { PALETTE } from './palette';

/** Length and thickness of a bar, as a share of the footprint's side. */
const BAR = 0.8;
const THICK = 0.12;

/**
 * A white cross lying over a footprint `size` tiles wide that is drawn in red, so the refusal or the danger does not
 * hang on telling red from green. Its bars run along the tiles, which the camera's 45 degrees turns into an X on the screen. Drawn over everything, since the model in the footprint would hide it.
 */
export function CrossMark({ position, size }: { position: [number, number, number]; size: number }) {
  return (
    <group position={position}>
      {[0, Math.PI / 2].map((turn) => (
        <mesh key={turn} rotation-y={turn} renderOrder={10} raycast={() => null}>
          <boxGeometry args={[size * BAR, 0.02, size * THICK]} />
          <meshBasicMaterial color={PALETTE.cross} toneMapped={false} transparent depthTest={false} />
        </mesh>
      ))}
    </group>
  );
}
