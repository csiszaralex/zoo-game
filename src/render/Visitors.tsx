import { useFrame } from '@react-three/fiber';
import { Suspense, memo, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import {
  DynamicDrawUsage,
  InstancedBufferAttribute,
  Object3D,
  type AnimationClip,
  type BufferGeometry,
  type DataTexture,
  type InstancedMesh,
  type MeshStandardMaterial,
} from 'three';
import { tileKey, visitorsPerHour } from '../game';
import { now, useGameStore } from '../store/gameStore';
import { ModelErrorBoundary } from './ModelErrorBoundary';
import { PATH_CURB_WIDTH } from './pathCurbs';
import { mergedProp } from './propGeometry';
import { PROP_MATERIAL, usePropGLTF } from './PropInstances';
import { VISITOR_PROPS, kindCount, propDef } from './props';
import { between } from './random';
import { PATH_HEIGHT, TILE_HALF, tileCenter, type TileXY } from './tiles';
import {
  IDLE_CLIP,
  VISITOR_CLIPS,
  LOADED_VISITOR_JOINT_ATTRIBUTE,
  WALK_CLIP,
  frameTimes,
  packJointMatrices,
  sampleClip,
  visitorJointNames,
  walkCycleLength,
} from './visitorAnimation';
import { VISITOR_ANIM, VISITOR_JOINT, jointTexture, visitorMaterial } from './visitorMaterial';
import { hush, lookTime, mayThink, passChatTime, passGuestTime, setGuests, think, thinkOfWant, watchHeading, type Guest } from './visitorChat';
import { chooseSight, isSpecial, type Sight } from './visitorInterest';
import { nearestAnimal } from './animalPlaces';
import { MAX_VISITORS, entranceTile, nextTile, spreadOffset, turnToward, visitorFigureCount } from './wander';
import { lessMotion } from '../store/viewSettings';

/** Visitor i is drawn as figure kind i % FIGURE_KINDS, in slot i / FIGURE_KINDS (rounded down) of that kind's mesh. */
const FIGURE_KINDS = VISITOR_PROPS.length;
const SLOTS_PER_KIND = Math.ceil(MAX_VISITORS / FIGURE_KINDS);
/** Uniform scale of each figure kind, by its index in VISITOR_PROPS. */
const FIGURE_SCALES = VISITOR_PROPS.map((kind) => propDef(kind).scale);
/** Foot radius of the widest figure at its scale, its lowered arms included (measureProp, propGeometry.ts). */
const FIGURE_RADIUS = Math.max(...VISITOR_PROPS.map((kind) => propDef(kind).rawRadius * propDef(kind).scale));
/**
 * Each visitor walks up to this far off the tile center (per axis), at a fixed offset of its own.
 * A path tile is a whole tile with a curb PATH_CURB_WIDTH (pathCurbs.ts) wide along its open sides, so
 * LATERAL_OFFSET + FIGURE_RADIUS stays on the tile and off the curb.
 */
const LATERAL_OFFSET = TILE_HALF - PATH_CURB_WIDTH - FIGURE_RADIUS;
const SPEED_MIN = 0.3;
const SPEED_MAX = 0.45;
/** Each tile-to-tile segment walks at the visitor's own speed times a factor in this range. */
const SEGMENT_SPEED_JITTER = 0.15;
/** Visitors who walk in through the entrance wait up to this long first, so they come in one by one. */
const ENTER_STAGGER_S = 8;
/** New visitors wait up to this long before their first step, so a batch does not start as one blob. */
const START_STAGGER_S = 3;
/** Chance to stop for a moment on reaching a tile, and how long. */
const PAUSE_CHANCE = 0.25;
const PAUSE_MIN_S = 0.5;
const PAUSE_MAX_S = 2.5;
/** Chance of a heart over a visitor that stops at a habitat, and at one with something special (isSpecial); chance to miss something on reaching a tile. */
const HEART_CHANCE = 0.35;
const SPECIAL_HEART_CHANCE = 0.9;
const WANT_CHANCE = 0.3;
/** Seconds a figure takes to blend from its idle clip to its walk clip, or back. */
const CLIP_BLEND_S = 0.2;
const ARRIVE_EPS = 0.02;
/** How fast a figure turns toward where it walks (radians per second). */
const TURN_SPEED = 8;

interface Walker extends Guest {
  from: TileXY;
  to: TileXY;
  /** World center of `to`, cached by headFor so the frame loop allocates nothing. */
  toX: number;
  toZ: number;
  ox: number;
  oz: number;
  /** The visitor's own walking speed; `speed` is this times the current segment's jitter. */
  baseSpeed: number;
  speed: number;
  /** The object it looked at last, until it has left it behind; it does not stop there twice. */
  seenId: number | null;
  /** Walk and idle clip phases in cycles (0..1) and the walk clip's weight (VISITOR_ANIM, visitorMaterial.ts). */
  walkPhase: number;
  idlePhase: number;
  walkWeight: number;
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

/**
 * Puts a walker on the entrance, heading into the zoo, after a longer random wait than seat's, so new visitors come
 * in through the gate one by one instead of appearing somewhere on the paths.
 */
function enter(w: Walker, tiles: readonly TileXY[], keys: ReadonlySet<string>): void {
  hush(w);
  w.watch = null;
  const from = entranceTile(tiles);
  const [fx, , fz] = tileCenter(from.x, from.y);
  w.from = from;
  headFor(w, nextTile(from, from, keys));
  w.x = fx + w.ox;
  w.z = fz + w.oz;
  w.speed = segmentSpeed(w);
  w.wait = between(0, ENTER_STAGGER_S);
}

/**
 * A new walker: spread over the paths when the scene first fills up (they were in the zoo already), otherwise at the
 * entrance (`entering`).
 */
function newWalker(index: number, tiles: readonly TileXY[], keys: ReadonlySet<string>, entering: boolean): Walker {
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
    watch: null,
    seenId: null,
    thoughtS: 0,
    talkS: 0,
    lastLine: null,
    walkPhase: Math.random(),
    idlePhase: Math.random(),
    walkWeight: 0,
    heading: Math.random() * 2 * Math.PI,
  };
  if (entering) enter(w, tiles, keys);
  else seat(w, tiles, keys);
  return w;
}

/** A walker that reached a tile with `sights` beside it: it stops to look at one, for a moment, or walks on; now and then with an icon. */
function pauseAt(w: Walker, sights: readonly Sight[]): void {
  if (!sights.some((s) => s.id === w.seenId)) w.seenId = null;
  w.watch = null;
  const sight = chooseSight(sights, w.seenId);
  const animalId = sight?.kind === 'habitat' ? nearestAnimal(sight.id, w.x, w.z) : null;
  // A habitat whose animals are not drawn (still loading, or all in the nursery) has nothing to look at.
  if (sight && (sight.kind !== 'habitat' || animalId !== null)) {
    w.watch = { id: sight.id, animalId, x: sight.x, z: sight.z };
    w.seenId = sight.id;
    w.wait = lookTime();
    if (sight.kind === 'habitat' && mayThink('heart')) {
      const habitat = useGameStore.getState().state.objects.find((o) => o.id === sight.id);
      if (habitat?.kind === 'habitat' && Math.random() < (isSpecial(habitat, now()) ? SPECIAL_HEART_CHANCE : HEART_CHANCE)) think(w, 'heart');
    }
    return;
  }
  if (Math.random() < PAUSE_CHANCE) w.wait = between(PAUSE_MIN_S, PAUSE_MAX_S);
  if (mayThink('want') && Math.random() < WANT_CHANCE) thinkOfWant(w);
}

const NO_SIGHTS: readonly Sight[] = [];
const dummy = new Object3D();

/** A loaded figure kind, as the frame loop drives it. */
interface Figure {
  mesh: InstancedMesh;
  /** The mesh's per-instance VISITOR_ANIM attribute. */
  anim: InstancedBufferAttribute;
  /** World units one walk cycle carries the figure (walkCycleLength at the kind's scale). */
  walkCycle: number;
  /** Seconds of one idle loop. */
  idleDuration: number;
}

interface FigureData {
  geometry: BufferGeometry;
  material: MeshStandardMaterial;
  texture: DataTexture;
  anim: InstancedBufferAttribute;
  walkCycle: number;
  idleDuration: number;
}

/** The geometry, joint texture and material of one figure kind from its loaded file (visitorAnimation.ts). */
function buildFigure(file: { scene: Object3D; animations: AnimationClip[] }, scale: number): FigureData {
  const names = visitorJointNames(file.scene);
  const clips = VISITOR_CLIPS.map((name) => {
    const clip = file.animations.find((a) => a.name === name);
    if (!clip) throw new Error(`visitor file without clip ${name}`);
    return clip;
  });
  const texture = jointTexture(packJointMatrices(clips.map((clip) => sampleClip(file.scene, names, clip, frameTimes(clip.duration)))));
  const geometry = mergedProp(file.scene, [LOADED_VISITOR_JOINT_ATTRIBUTE]);
  geometry.setAttribute(VISITOR_JOINT, geometry.getAttribute(LOADED_VISITOR_JOINT_ATTRIBUTE));
  geometry.deleteAttribute(LOADED_VISITOR_JOINT_ATTRIBUTE);
  const anim = new InstancedBufferAttribute(new Float32Array(SLOTS_PER_KIND * 3), 3).setUsage(DynamicDrawUsage);
  geometry.setAttribute(VISITOR_ANIM, anim);
  return {
    geometry,
    material: visitorMaterial(PROP_MATERIAL, texture),
    texture,
    anim,
    walkCycle: walkCycleLength(file.scene, names, clips[WALK_CLIP]!) * scale,
    idleDuration: clips[IDLE_CLIP]!.duration,
  };
}

/**
 * One figure kind's InstancedMesh. Its model loads on first use (nothing is preloaded); while it loads, or if it fails
 * to, the kind draws nothing and the other kinds walk on.
 */
function FigureKind({ kind, onFigure }: { kind: string; onFigure: (figure: Figure | null) => void }) {
  const file = usePropGLTF(kind);
  const data = useMemo(() => buildFigure(file, propDef(kind).scale), [file, kind]);
  useEffect(
    () => () => {
      data.geometry.dispose();
      data.material.dispose();
      data.texture.dispose();
    },
    [data],
  );
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    // Nothing is drawn until useFrame has written the matrices.
    mesh.count = 0;
    onFigure({ mesh, anim: data.anim, walkCycle: data.walkCycle, idleDuration: data.idleDuration });
    return () => onFigure(null);
  }, [data, onFigure]);
  // frustumCulled off: the instances move every frame, so a bounding sphere would go stale at once.
  // Visitors carry no event handlers and sit under no group that has one, so r3f never raycasts them.
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, SLOTS_PER_KIND]} frustumCulled={false}>
      <primitive object={data.geometry} attach="geometry" />
      <primitive object={data.material} attach="material" />
    </instancedMesh>
  );
}

interface VisitorsProps {
  tiles: readonly TileXY[];
  sights: ReadonlyMap<string, readonly Sight[]>;
}

/**
 * Visitor figures (Mini Characters people, VISITOR_PROPS) on random walks over the walkable tiles, as many as
 * visitorFigureCount gives for the visitors per hour. One instanced mesh per figure kind, matrices and
 * animation state written in useFrame; a figure turns to face its way and plays its walk clip while it moves (at the
 * pace of its steps), its idle clip while it stands, blending between them. Beside a sight (`sights`, by tile key) it often
 * stops and turns to it, following an animal with its look (pauseAt). The walkers' state is render-only and lives in this
 * component; VisitorBubbles draws what is over their heads.
 */
export const Visitors = memo(function Visitors({ tiles, sights }: VisitorsProps) {
  // A number: the component re-renders only when the figure count changes.
  const target = useGameStore((s) => visitorFigureCount(visitorsPerHour(s.state, now())));
  const count = tiles.length === 0 ? 0 : target;
  // Refs, not state: the frame loop mutates both in place, and neither change needs a re-render.
  const walkersRef = useRef<Walker[]>([]);
  // Whether the first frame has run (its walkers are spread over the paths); from then on new ones walk in.
  const filled = useRef(false);
  /** Each figure kind once loaded and mounted, by its index in VISITOR_PROPS; null before and after. */
  const figuresRef = useRef<(Figure | null)[]>(VISITOR_PROPS.map(() => null));
  const onFigure = useMemo(
    () =>
      VISITOR_PROPS.map((_, k) => (figure: Figure | null) => {
        figuresRef.current[k] = figure;
      }),
    [],
  );
  const keys = useMemo(() => new Set(tiles.map((t) => tileKey(t.x, t.y))), [tiles]);

  // The path set changed: walkers whose tile is gone (or who were heading onto one) walk in again from the entrance.
  useEffect(() => {
    // No walkable tiles: count is 0, so no walker is drawn. They keep their stale tiles until paths return
    // and this effect re-seats them.
    if (tiles.length === 0) return;
    for (const w of walkersRef.current) {
      if (!keys.has(tileKey(w.from.x, w.from.y)) || !keys.has(tileKey(w.to.x, w.to.y))) (lessMotion() ? seat : enter)(w, tiles, keys);
    }
  }, [keys, tiles]);

  useEffect(
    () => () => {
      for (const w of walkersRef.current) hush(w);
      setGuests([]);
    },
    [],
  );

  useFrame((_, dt) => {
    // With less motion the visitors stand where they are, and new ones appear on the paths instead of walking in.
    const calm = lessMotion();
    const walkers = walkersRef.current;
    const figures = figuresRef.current;
    // The walkers of the first frame (the zoo as loaded) are spread over the paths; every later one, also the first
    // visitors of a new zoo, comes in through the entrance. Walkers above the count leave for good, so a later rise
    // brings new ones through the entrance instead of the old ones reappearing where they vanished.
    const entering = filled.current && !calm;
    filled.current = true;
    if (walkers.length > count) for (const gone of walkers.splice(count)) hush(gone);
    while (walkers.length < count) walkers.push(newWalker(walkers.length, tiles, keys, entering));
    setGuests(walkers);
    passChatTime(dt);
    for (let i = 0; i < count; i++) {
      const w = walkers[i];
      if (!w) continue;
      passGuestTime(w, dt);
      const kind = i % FIGURE_KINDS;
      const figure = figures[kind];
      const dx = w.toX + w.ox - w.x;
      const dz = w.toZ + w.oz - w.z;
      const dist = Math.hypot(dx, dz);
      const walking = w.wait <= 0 && !calm;
      if (calm) {
        // Neither its wait nor its idle clip goes on.
      } else if (!walking) {
        w.wait -= dt;
        const look = watchHeading(w);
        if (look !== null) w.heading = turnToward(w.heading, look, TURN_SPEED * dt);
      } else if (dist < ARRIVE_EPS) {
        const next = nextTile(w.from, w.to, keys);
        w.from = w.to;
        headFor(w, next);
        w.speed = segmentSpeed(w);
        pauseAt(w, sights.get(tileKey(w.from.x, w.from.y)) ?? NO_SIGHTS);
      } else {
        const step = Math.min(dist, w.speed * dt);
        w.x += (dx / dist) * step;
        w.z += (dz / dist) * step;
        w.heading = turnToward(w.heading, Math.atan2(dx, dz), TURN_SPEED * dt);
        // The walk clip advances with the distance walked, so the steps keep pace with the ground.
        if (figure) w.walkPhase = (w.walkPhase + step / figure.walkCycle) % 1;
      }
      w.walkWeight = walking ? Math.min(1, w.walkWeight + dt / CLIP_BLEND_S) : Math.max(0, w.walkWeight - dt / CLIP_BLEND_S);
      if (!figure) continue;
      if (!calm) w.idlePhase = (w.idlePhase + dt / figure.idleDuration) % 1;
      const slot = Math.floor(i / FIGURE_KINDS);
      dummy.position.set(w.x, PATH_HEIGHT, w.z);
      dummy.rotation.set(0, w.heading, 0);
      dummy.scale.setScalar(FIGURE_SCALES[kind] ?? 1);
      dummy.updateMatrix();
      figure.mesh.setMatrixAt(slot, dummy.matrix);
      figure.anim.setXYZ(slot, w.walkPhase, w.idlePhase, w.walkWeight);
    }
    for (let kind = 0; kind < figures.length; kind++) {
      const figure = figures[kind];
      if (!figure) continue;
      figure.mesh.count = kindCount(count, kind);
      figure.mesh.instanceMatrix.needsUpdate = true;
      figure.anim.needsUpdate = true;
    }
  });

  // A kind is mounted, and its model loaded, only once a visitor is drawn as it.
  return (
    <>
      {VISITOR_PROPS.map((kind, k) =>
        kindCount(count, k) > 0 ? (
          <ModelErrorBoundary key={kind}>
            <Suspense fallback={null}>
              <FigureKind kind={kind} onFigure={onFigure[k]!} />
            </Suspense>
          </ModelErrorBoundary>
        ) : null,
      )}
    </>
  );
});
