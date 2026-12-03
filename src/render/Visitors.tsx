import { useFrame } from '@react-three/fiber';
import { Suspense, memo, useEffect, useMemo, useRef } from 'react';
import { Object3D, type InstancedMesh } from 'three';
import { tileKey, visitorsPerHour } from '../game';
import { useGameStore } from '../store/gameStore';
import { ModelErrorBoundary } from './ModelErrorBoundary';
import { CURB_WIDTH } from './pathCurbs';
import { PROP_MATERIAL, usePropGeometry } from './PropInstances';
import { VISITOR_PROPS, propDef } from './props';
import { between } from './random';
import { PATH_HEIGHT, TILE_HALF, tileCenter, type TileXY } from './tiles';
import { MAX_VISITORS, nextTile, spreadOffset, turnToward, visitorFigureCount } from './wander';

/** Visitor i is drawn as figure kind i % FIGURE_KINDS, in slot i / FIGURE_KINDS (rounded down) of that kind's mesh. */
const FIGURE_KINDS = VISITOR_PROPS.length;
const SLOTS_PER_KIND = Math.ceil(MAX_VISITORS / FIGURE_KINDS);
/** Uniform scale of each figure kind, by its index in VISITOR_PROPS. */
const FIGURE_SCALES = VISITOR_PROPS.map((kind) => propDef(kind).scale);
/** Foot radius of the widest figure at its scale, its lowered arms included (measureProp, propGeometry.ts). */
const FIGURE_RADIUS = Math.max(...VISITOR_PROPS.map((kind) => propDef(kind).rawRadius * propDef(kind).scale));
/**
 * Each visitor walks up to this far off the tile center (per axis), at a fixed offset of its own.
 * A path tile is a whole tile with a curb CURB_WIDTH (pathCurbs.ts) wide along its open sides, so LATERAL_OFFSET +
 * FIGURE_RADIUS stays on the tile and off the curb.
 */
const LATERAL_OFFSET = TILE_HALF - CURB_WIDTH - FIGURE_RADIUS;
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
/** How fast a figure turns toward where it walks (radians per second). */
const TURN_SPEED = 8;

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
  /** Turn around y; the figures face +z, so a heading of atan2(dx, dz) faces the direction (dx, dz). */
  heading: number;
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
    heading: Math.random() * 2 * Math.PI,
  };
  seat(w, tiles, keys);
  return w;
}

const dummy = new Object3D();

/** Figures of kind `kind` drawn when `count` visitors are (visitor i is kind i % FIGURE_KINDS). */
const kindCount = (count: number, kind: number): number => Math.max(0, Math.ceil((count - kind) / FIGURE_KINDS));

/**
 * One figure kind's InstancedMesh. Its model loads on first use (nothing is preloaded); while it loads, or if it fails
 * to, the kind draws nothing and the other kinds walk on.
 */
function FigureKind({ kind, meshRef }: { kind: string; meshRef: (mesh: InstancedMesh | null) => void }) {
  const geometry = usePropGeometry(kind);
  // frustumCulled off: the instances move every frame, so a bounding sphere would go stale at once.
  // Visitors carry no event handlers and sit under no group that has one, so r3f never raycasts them.
  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, SLOTS_PER_KIND]} frustumCulled={false}>
      <primitive object={geometry} attach="geometry" />
      <primitive object={PROP_MATERIAL} attach="material" />
    </instancedMesh>
  );
}

/**
 * Visitor figures (Mini Characters people, VISITOR_PROPS) on random walks over the walkable tiles: one figure per
 * VISITORS_PER_FIGURE visitors per hour, at most MAX_VISITORS. One instanced mesh per figure kind, matrices written in
 * useFrame; a figure bobs as it walks and turns to face its way. The walkers' state is render-only and lives in this
 * component.
 */
export const Visitors = memo(function Visitors({ tiles }: { tiles: readonly TileXY[] }) {
  // A number: the component re-renders only when the figure count changes.
  const target = useGameStore((s) => visitorFigureCount(visitorsPerHour(s.state)));
  const count = tiles.length === 0 ? 0 : target;
  // Refs, not state: the frame loop mutates both in place, and neither change needs a re-render.
  const walkersRef = useRef<Walker[]>([]);
  /** The mounted mesh of each figure kind, by its index in VISITOR_PROPS; null while it is not drawn or loading. */
  const meshesRef = useRef<(InstancedMesh | null)[]>(VISITOR_PROPS.map(() => null));
  const meshRefs = useMemo(
    () =>
      VISITOR_PROPS.map((_, k) => (mesh: InstancedMesh | null) => {
        // Nothing is drawn until useFrame has written the matrices.
        if (mesh) mesh.count = 0;
        meshesRef.current[k] = mesh;
      }),
    [],
  );
  const keys = useMemo(() => new Set(tiles.map((t) => tileKey(t.x, t.y))), [tiles]);

  // The path set changed: walkers whose tile is gone (or who were heading onto one) start over elsewhere.
  useEffect(() => {
    // No walkable tiles: count is 0, so no walker is drawn. They keep their stale tiles until paths return
    // and this effect re-seats them.
    if (tiles.length === 0) return;
    for (const w of walkersRef.current) {
      if (!keys.has(tileKey(w.from.x, w.from.y)) || !keys.has(tileKey(w.to.x, w.to.y))) seat(w, tiles, keys);
    }
  }, [keys, tiles]);

  useFrame((_, dt) => {
    const walkers = walkersRef.current;
    const meshes = meshesRef.current;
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
        w.heading = turnToward(w.heading, Math.atan2(dx, dz), TURN_SPEED * dt);
      }
      const kind = i % FIGURE_KINDS;
      const mesh = meshes[kind];
      if (!mesh) continue;
      const lift = PATH_HEIGHT + Math.abs(Math.sin(w.bob * Math.PI)) * BOB_HEIGHT;
      dummy.position.set(w.x, lift, w.z);
      dummy.rotation.set(0, w.heading, 0);
      dummy.scale.setScalar(FIGURE_SCALES[kind] ?? 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(Math.floor(i / FIGURE_KINDS), dummy.matrix);
    }
    meshes.forEach((mesh, kind) => {
      if (!mesh) return;
      mesh.count = kindCount(count, kind);
      mesh.instanceMatrix.needsUpdate = true;
    });
  });

  // A kind is mounted, and its model loaded, only once a visitor is drawn as it.
  return (
    <>
      {VISITOR_PROPS.map((kind, k) =>
        kindCount(count, k) > 0 ? (
          <ModelErrorBoundary key={kind}>
            <Suspense fallback={null}>
              <FigureKind kind={kind} meshRef={meshRefs[k]!} />
            </Suspense>
          </ModelErrorBoundary>
        ) : null,
      )}
    </>
  );
});
