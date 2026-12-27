import { useEffect, useMemo } from 'react';
import { BufferGeometry, Float32BufferAttribute } from 'three';
import { useGameStore } from '../store/gameStore';
import { OVERLAY_LIFT } from './Ground';
import { WATER_Y } from './habitatProps';
import { BAYS, BROOK_BANK, brookEdges, landscapeProps } from './landscapeLayout';
import { PALETTE } from './palette';
import { PropGroups } from './PropInstances';
import { useSeasonLook } from './seasonSetting';
import { useWaterTexture } from './water';

/** World units of the brook per unit of the water texture's u: longer ripples than in a habitat's narrow strip. */
const RIPPLE_LENGTH = 4;

/** Corners of a bay's outline, and how much each second one is drawn in, so the pond looks grown, not cut out. */
const BAY_CORNERS = 14;
const BAY_WAVE = 0.07;

/** The brook and its bays as one flat piece facing up, reaching `extra` farther than the water on every side. */
function brookGeometry(extra: number): BufferGeometry {
  const edges = brookEdges(extra);
  const positions = edges.flatMap(({ left, right }) => [left[0], 0, left[1], right[0], 0, right[1]]);
  const uvs = edges.flatMap(({ along }) => [along / RIPPLE_LENGTH, 0, along / RIPPLE_LENGTH, 1]);
  const index = edges.slice(1).flatMap((_, i) => [2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2]);
  for (const bay of BAYS) {
    const middle = positions.length / 3;
    const add = (x: number, z: number) => {
      positions.push(x, 0, z);
      uvs.push(z / RIPPLE_LENGTH, x);
    };
    add(bay.x, bay.z);
    for (let i = 0; i < BAY_CORNERS; i++) {
      const a = (i / BAY_CORNERS) * 2 * Math.PI;
      const r = bay.radius * (1 - (i % 2) * BAY_WAVE) + extra;
      add(bay.x + r * Math.cos(a), bay.z + r * Math.sin(a));
      index.push(middle, middle + 1 + ((i + 1) % BAY_CORNERS), middle + 1 + i);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(positions.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  return geometry;
}

function Brook() {
  const texture = useWaterTexture();
  const [bank, water] = useMemo(() => [brookGeometry(BROOK_BANK), brookGeometry(0)], []);
  useEffect(() => () => {
    bank.dispose();
    water.dispose();
  }, [bank, water]);
  return (
    <>
      <mesh geometry={bank} position={[0, OVERLAY_LIFT, 0]} receiveShadow>
        <meshLambertMaterial color={PALETTE.brookBank} />
      </mesh>
      <mesh geometry={water} position={[0, WATER_Y, 0]} receiveShadow>
        <meshStandardMaterial color={PALETTE.brookWater} map={texture} metalness={0} roughness={0.35} />
      </mesh>
    </>
  );
}

/** What stands on the landscape features of the areas bought (landscapeLayout); clicks go through it to the ground. */
export function Landscape() {
  const areas = useGameStore((s) => s.state.areas);
  const props = useMemo(() => landscapeProps(areas), [areas]);
  const look = useSeasonLook();
  return (
    <group>
      {areas.includes('brook') && <Brook />}
      <PropGroups groups={props} onPieceClick={undefined} look={look} />
    </group>
  );
}
