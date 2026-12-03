import { useFrame } from '@react-three/fiber';
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Color, Object3D, type InstancedMesh } from 'three';
import { tileKey, visitorsPerHour } from '../game';
import { useGameStore } from '../store/gameStore';
import { PALETTE, VISITOR_SHIRTS } from './palette';
import { between } from './random';
import { PATH_HEIGHT, tileCenter, type TileXY } from './tiles';
import { MAX_VISITORS, nextTile, spreadOffset, visitorFigureCount } from './wander';

const BODY_RADIUS = 0.07;
/** Length of the capsule's straight middle part; the whole body is this plus two radii tall. */
const BODY_MID = 0.2;
const BODY_HEIGHT = BODY_MID + 2 * BODY_RADIUS;
const HEAD_RADIUS = 0.065;
const HEAD_Y = BODY_HEIGHT + HEAD_RADIUS * 0.7;
/**
 * Each visitor walks up to this far off the tile center (per axis), at a fixed offset of its own.
 * A path tile is a whole tile with a curb CURB_WIDTH (pathCurbs.ts) wide along its open sides, so LATERAL_OFFSET +
 * BODY_RADIUS stays on the tile and off the curb.
 */
const LATERAL_OFFSET = 0.3;
const SPEED_MIN = 0.3;
const SPEED_MAX = 0.45;
/** Each tile-to-tile segment walks at the visitor's own speed times a factor in this range. */
const SEGMENT_SPEED_JITTER = 0.15;
/** New visitors wait up to this long before their first step, so a batch does not start as one blob. */
const START_STAGGER_S = 3;
/** Chance to stop for a moment on reaching a tile, and how long. */
const PAUSE_CHANCE = 0.25;
const PAUSE_MIN_S = 0.5;
const PAUSE_MAX_S = 2.5;
const BOB_HEIGHT = 0.025;
/** Bob cycles per world unit walked. */
const BOB_FREQ = 4;
const ARRIVE_EPS = 0.02;

interface Walker {
  from: TileXY;
  to: TileXY;
  /** World center of `to`, cached by headFor so the frame loop allocates nothing. */
  toX: number;
  toZ: number;
  x: number;
  z: number;
  ox: number;
  oz: number;
  /** The visitor's own walking speed; `speed` is this times the current segment's jitter. */
  baseSpeed: number;
  speed: number;
  /** Seconds left standing still before walking on. */
  wait: number;
  bob: number;
}

function pick(tiles: readonly TileXY[]): TileXY {
  const t = tiles[Math.floor(Math.random() * tiles.length)];
  if (!t) throw new Error('pick needs at least one tile');
  return t;
}

/** Sends the walker toward tile `to`, caching its world center. */
function headFor(w: Walker, to: TileXY): void {
  const [cx, , cz] = tileCenter(to.x, to.y);
  w.to = to;
  w.toX = cx;
  w.toZ = cz;
}

const segmentSpeed = (w: Walker): number => w.baseSpeed * between(1 - SEGMENT_SPEED_JITTER, 1 + SEGMENT_SPEED_JITTER);

/**
 * Puts a walker at a random point between a random walkable tile and one of its neighbours, heading
 * for the neighbour, after a random short wait: walkers seated together spread over the whole path
 * network and do not set off in step.
 */
function seat(w: Walker, tiles: readonly TileXY[], keys: ReadonlySet<string>): void {
  const from = pick(tiles);
  const to = nextTile(from, from, keys);
  const [fx, , fz] = tileCenter(from.x, from.y);
  const along = Math.random();
  w.from = from;
  headFor(w, to);
  w.x = fx + (w.toX - fx) * along + w.ox;
  w.z = fz + (w.toZ - fz) * along + w.oz;
  w.speed = segmentSpeed(w);
  w.wait = between(0, START_STAGGER_S);
}

function newWalker(index: number, tiles: readonly TileXY[], keys: ReadonlySet<string>): Walker {
  const [ox, oz] = spreadOffset(index, LATERAL_OFFSET);
  const w: Walker = {
    from: { x: 0, y: 0 },
    to: { x: 0, y: 0 },
    toX: 0,
    toZ: 0,
    x: 0,
    z: 0,
    ox,
    oz,
    baseSpeed: between(SPEED_MIN, SPEED_MAX),
    speed: 0,
    wait: 0,
    bob: Math.random(),
  };
  seat(w, tiles, keys);
  return w;
}

const dummy = new Object3D();

/**
 * Visitor figures (capsule body, sphere head) on random walks over the walkable tiles: one figure per
 * VISITORS_PER_FIGURE visitors per hour, at most MAX_VISITORS. Two instanced meshes, matrices written
 * in useFrame; the walkers' state is render-only and lives in this component.
 */
export const Visitors = memo(function Visitors({ tiles }: { tiles: readonly TileXY[] }) {
  // A number: the component re-renders only when the figure count changes.
  const target = useGameStore((s) => visitorFigureCount(visitorsPerHour(s.state)));
  const count = tiles.length === 0 ? 0 : target;
  const body = useRef<InstancedMesh>(null);
  const head = useRef<InstancedMesh>(null);
  const [walkers] = useState<Walker[]>(() => []);
  const keys = useMemo(() => new Set(tiles.map((t) => tileKey(t.x, t.y))), [tiles]);

  useLayoutEffect(() => {
    const mesh = body.current;
    if (!mesh) return;
    const c = new Color();
    for (let i = 0; i < MAX_VISITORS; i++) mesh.setColorAt(i, c.set(VISITOR_SHIRTS[i % VISITOR_SHIRTS.length] ?? PALETTE.wall));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, []);

  // The path set changed: walkers whose tile is gone (or who were heading onto one) start over elsewhere.
  useEffect(() => {
    // No walkable tiles: count is 0, so no walker is drawn. They keep their stale tiles until paths return
    // and this effect re-seats them.
    if (tiles.length === 0) return;
    for (const w of walkers) {
      if (!keys.has(tileKey(w.from.x, w.from.y)) || !keys.has(tileKey(w.to.x, w.to.y))) seat(w, tiles, keys);
    }
  }, [keys, tiles, walkers]);

  useFrame((_, dt) => {
    const b = body.current;
    const h = head.current;
    if (!b || !h) return;
    while (walkers.length < count) walkers.push(newWalker(walkers.length, tiles, keys));
    for (let i = 0; i < count; i++) {
      const w = walkers[i];
      if (!w) continue;
      const dx = w.toX + w.ox - w.x;
      const dz = w.toZ + w.oz - w.z;
      const dist = Math.hypot(dx, dz);
      if (w.wait > 0) {
        w.wait -= dt;
      } else if (dist < ARRIVE_EPS) {
        const next = nextTile(w.from, w.to, keys);
        w.from = w.to;
        headFor(w, next);
        w.speed = segmentSpeed(w);
        if (Math.random() < PAUSE_CHANCE) w.wait = between(PAUSE_MIN_S, PAUSE_MAX_S);
      } else {
        const step = Math.min(dist, w.speed * dt);
        w.x += (dx / dist) * step;
        w.z += (dz / dist) * step;
        w.bob += step * BOB_FREQ;
      }
      const lift = PATH_HEIGHT + Math.abs(Math.sin(w.bob * Math.PI)) * BOB_HEIGHT;
      dummy.position.set(w.x, lift + BODY_HEIGHT / 2, w.z);
      dummy.updateMatrix();
      b.setMatrixAt(i, dummy.matrix);
      dummy.position.set(w.x, lift + HEAD_Y, w.z);
      dummy.updateMatrix();
      h.setMatrixAt(i, dummy.matrix);
    }
    b.count = count;
    h.count = count;
    b.instanceMatrix.needsUpdate = true;
    h.instanceMatrix.needsUpdate = true;
  });

  // frustumCulled off: the instances move every frame, so a bounding sphere would go stale at once.
  // Visitors carry no event handlers and sit under no group that has one, so r3f never raycasts them.
  return (
    <>
      <instancedMesh ref={body} args={[undefined, undefined, MAX_VISITORS]} frustumCulled={false}>
        <capsuleGeometry args={[BODY_RADIUS, BODY_MID, 2, 6]} />
        <meshStandardMaterial color="#ffffff" flatShading />
      </instancedMesh>
      <instancedMesh ref={head} args={[undefined, undefined, MAX_VISITORS]} frustumCulled={false}>
        <sphereGeometry args={[HEAD_RADIUS, 8, 6]} />
        <meshStandardMaterial color={PALETTE.visitorSkin} flatShading />
      </instancedMesh>
    </>
  );
});
