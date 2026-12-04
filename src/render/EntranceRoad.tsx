import { useMemo } from 'react';
import type { Color, Object3D } from 'three';
import { carPaintGeometry, carTrimGeometry, concreteGeometry, curbGeometry, stallLineGeometry } from './entranceGeometry';
import { ROAD_TOP, parkedCars, type CarPiece } from './entranceLayout';
import { InstancedPieces } from './InstancedPieces';
import { PALETTE } from './palette';

function placeCar(c: CarPiece, target: Object3D) {
  target.position.set(c.x, ROAD_TOP, c.z);
  target.rotation.set(0, c.rotY, 0);
}

function paintCar(c: CarPiece, target: Color) {
  target.set(c.color);
}

/**
 * The entrance road from the forest's edge to the cobbled approach, and the parking lot beside it with parked cars
 * (entranceLayout). Render only, not clickable (no handlers, so R3F does not raycast it), no shadows. Five draw calls:
 * the concrete, the curbs, the stall lines, the cars' paint and the cars' windows and tyres.
 */
export function EntranceRoad() {
  const concrete = useMemo(() => concreteGeometry(), []);
  const curbs = useMemo(() => curbGeometry(), []);
  const lines = useMemo(() => stallLineGeometry(), []);
  const cars = useMemo(() => parkedCars(), []);
  const paint = useMemo(() => carPaintGeometry(), []);
  const trim = useMemo(() => carTrimGeometry(), []);
  return (
    <group>
      <mesh geometry={concrete}>
        <meshLambertMaterial color={PALETTE.concrete} />
      </mesh>
      <mesh geometry={curbs}>
        <meshLambertMaterial color={PALETTE.roadCurb} />
      </mesh>
      <mesh geometry={lines}>
        <meshLambertMaterial color={PALETTE.parkingLine} />
      </mesh>
      <InstancedPieces capacity={cars.length} pieces={cars} place={placeCar} color={paintCar} onPieceClick={undefined}>
        <primitive object={paint} attach="geometry" />
        <meshLambertMaterial />
      </InstancedPieces>
      <InstancedPieces capacity={cars.length} pieces={cars} place={placeCar} onPieceClick={undefined}>
        <primitive object={trim} attach="geometry" />
        <meshLambertMaterial vertexColors />
      </InstancedPieces>
    </group>
  );
}
