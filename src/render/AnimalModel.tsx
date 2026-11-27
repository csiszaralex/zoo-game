import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  AnimationClip,
  AnimationMixer,
  Frustum,
  Matrix4,
  Mesh,
  SkinnedMesh,
  Sphere,
  Vector3,
  type AnimationAction,
  type Camera,
  type Group,
  type Object3D,
} from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { getSpecies } from '../data';
import { OVERLAY_LIFT } from './Ground';
import { mergeSkinnedParts } from './mergeSkinned';
import { MODELS, type ModelDef } from './models';
import { animalArea, randomBetween, randomPointInArea, turnToward } from './wander';

/** Feed events seen so far per habitat id; AnimalModel compares it with its own count to start eating. */
export type FeedCounts = ReadonlyMap<number, number>;

// The model files use neither Draco nor Meshopt; turning both off keeps drei from setting up decoders.
const USE_DRACO = false;
const USE_MESHOPT = false;
for (const m of Object.values(MODELS)) useGLTF.preload(m.url, USE_DRACO, USE_MESHOPT);

const IDLE_MIN_S = 2;
const IDLE_MAX_S = 8;
const EAT_S = 4;
const CROSSFADE_S = 0.3;
/** Turning speed in radians per second. */
const TURN_RATE = 3;
/** Distance to the target (world units) that counts as arrived. */
const ARRIVE_EPS = 0.03;

// Performance: an animal that is off screen, or drawn small because the camera is zoomed far out,
// advances its mixer only every THROTTLE_EVERY frames (with the summed delta, so the clip keeps its
// speed). The frame phase is offset by the animal id so the throttled mixers spread over frames.
// Movement and facing still update every frame: they are cheap, and a stutter there would show.
const THROTTLE_EVERY = 3;
/** Below this orthographic zoom (screen pixels per world unit) the animals count as far away. */
const FAR_ZOOM_PX_PER_UNIT = 50;
/** Radius of the sphere around an animal's origin tested against the camera frustum. */
const CULL_RADIUS = 1;

// Scratch objects shared by every animal (useFrame callbacks run one after another).
const projScreen = new Matrix4();
const sphere = new Sphere(new Vector3(), CULL_RADIUS);
// The camera frustum is built once per frame and shared: r3f advances the clock once per frame, so
// every animal's useFrame in the same frame sees the same clock.elapsedTime.
const frustum = new Frustum();
let frustumTime = Number.NaN;

function frameFrustum(camera: Camera, time: number): Frustum {
  if (time !== frustumTime) {
    projScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projScreen);
    frustumTime = time;
  }
  return frustum;
}

// The model of each species with its parts merged into one SkinnedMesh (mergeSkinnedParts), built once per
// cached gltf scene and cloned per animal: one draw call per animal and pass instead of one per part.
// Lives as long as the gltf in drei's cache; never disposed, like the gltf itself.
const mergedScenes = new WeakMap<Object3D, Object3D>();

function mergedScene(scene: Object3D, label: string): Object3D {
  let merged = mergedScenes.get(scene);
  if (!merged) {
    merged = mergeSkinnedParts(scene, label);
    mergedScenes.set(scene, merged);
  }
  return merged;
}

interface Motion {
  mode: 'idle' | 'walk' | 'eat';
  /** Mode to return to when eating ends. */
  resume: 'idle' | 'walk';
  x: number;
  z: number;
  heading: number;
  targetX: number;
  targetZ: number;
  /** Clock time (s) at which idling ends; NaN until the first frame sets it. */
  idleUntil: number;
  eatUntil: number;
  feedSeen: number;
  frame: number;
  pendingDt: number;
  action: AnimationAction | null;
}

interface AnimalModelProps {
  animalId: number;
  speciesId: string;
  habitatId: number;
  /** Half-size of the fence rectangle (habitat-local, centered); the animal stays inset from it by its own size. */
  fenceHalfW: number;
  fenceHalfD: number;
  feedCounts: FeedCounts;
}

/**
 * One animated animal wandering inside its habitat: walks to a random point, idles 2-8 s, and eats for
 * 4 s after the habitat is fed. Motion state is render-only (never stored or saved) and lives in this
 * component, which is keyed by the animal id. Coordinates are local to the habitat group.
 */
export const AnimalModel = memo(function AnimalModel({ animalId, speciesId, habitatId, fenceHalfW, fenceHalfD, feedCounts }: AnimalModelProps) {
  const def: ModelDef | undefined = MODELS[getSpecies(speciesId).model];
  if (!def) throw new Error(`No model for species ${speciesId}`);
  const gltf = useGLTF(def.url, USE_DRACO, USE_MESHOPT);
  const [halfW, halfD] = animalArea(fenceHalfW, fenceHalfD, def.length);
  const group = useRef<Group>(null);

  const model = useMemo(() => {
    const root = cloneSkinned(mergedScene(gltf.scene, def.url));
    root.traverse((o) => {
      if (o instanceof Mesh) {
        o.castShadow = true;
        // A skinned-mesh raycast applies the bone transforms to every vertex, and the habitat group's
        // click handler makes r3f raycast the animals on every pointer event except moves (down, up,
        // click, wheel). Without it the click lands on the habitat ground below, which opens the same habitat.
        o.raycast = () => {};
      }
    });
    return root;
  }, [gltf.scene, def.url]);

  // Own mixer instead of drei's useAnimations: useAnimations updates its mixer every frame in its own
  // useFrame, which leaves no way to throttle it.
  const { mixer, clips } = useMemo(() => {
    const mix = new AnimationMixer(model);
    const action = (name: string): AnimationAction => {
      const clip = AnimationClip.findByName(gltf.animations, name);
      if (!clip) throw new Error(`${def.url} has no clip ${name}`);
      return mix.clipAction(clip);
    };
    return { mixer: mix, clips: { idle: action(def.clips.idle), walk: action(def.clips.walk), eat: action(def.clips.eat) } };
  }, [model, gltf.animations, def]);

  const [m] = useState<Motion>(() => {
    const [x, z] = randomPointInArea(halfW, halfD);
    return {
      mode: 'idle',
      resume: 'idle',
      x,
      z,
      heading: randomBetween(-Math.PI, Math.PI),
      targetX: x,
      targetZ: z,
      idleUntil: Number.NaN,
      eatUntil: 0,
      feedSeen: feedCounts.get(habitatId) ?? 0,
      frame: animalId % THROTTLE_EVERY,
      pendingDt: 0,
      action: null,
    };
  });

  const play = (next: AnimationAction) => {
    if (m.action === next) return;
    next.reset().fadeIn(CROSSFADE_S).play();
    m.action?.fadeOut(CROSSFADE_S);
    m.action = next;
  };

  useEffect(() => {
    // Start from the clip of the current mode. StrictMode runs this again after the cleanup below, on the
    // same model and actions. The cleanup therefore only stops the actions and never calls
    // mixer.uncacheRoot: replaying an action after uncacheRoot throws in three 0.187 once the mixer has
    // updated (_removeInactiveBinding leaves a stale binding cache index). The mixer's caches are garbage
    // collected with the mixer. The renderer recreates a disposed bone texture on the next draw
    // (WebGLRenderer: `if ( skeleton.boneTexture === null ) skeleton.computeBoneTexture()`).
    const first = clips[m.mode];
    first.reset().play();
    m.action = first;
    return () => {
      mixer.stopAllAction();
      m.action = null;
      // Each clone has its own Skeleton, whose bone DataTexture r3f never disposes for a <primitive>.
      // Geometry and material are shared with the cached merged scene, so they are left alone.
      model.traverse((o) => {
        if (o instanceof SkinnedMesh) o.skeleton.dispose();
      });
    };
  }, [mixer, clips, m, model]);

  useFrame(({ clock, camera }, dt) => {
    const g = group.current;
    if (!g) return;
    const t = clock.elapsedTime;
    if (Number.isNaN(m.idleUntil)) m.idleUntil = t + randomBetween(0, IDLE_MAX_S);

    const fed = feedCounts.get(habitatId) ?? 0;
    if (fed !== m.feedSeen) {
      m.feedSeen = fed;
      if (m.mode !== 'eat') m.resume = m.mode;
      if (m.mode === 'idle') m.idleUntil += EAT_S;
      m.mode = 'eat';
      m.eatUntil = t + EAT_S;
      play(clips.eat);
    }

    if (m.mode === 'eat' && t >= m.eatUntil) {
      m.mode = m.resume;
      play(clips[m.mode]);
    }
    if (m.mode === 'idle' && t >= m.idleUntil) {
      [m.targetX, m.targetZ] = randomPointInArea(halfW, halfD);
      m.mode = 'walk';
      play(clips.walk);
    }
    if (m.mode === 'walk') {
      const dx = m.targetX - m.x;
      const dz = m.targetZ - m.z;
      const dist = Math.hypot(dx, dz);
      if (dist < ARRIVE_EPS) {
        m.mode = 'idle';
        m.idleUntil = t + randomBetween(IDLE_MIN_S, IDLE_MAX_S);
        play(clips.idle);
      } else {
        // The models face +Z, so heading 0 looks along +Z and atan2(dx, dz) faces the target.
        const want = Math.atan2(dx, dz);
        m.heading = turnToward(m.heading, want, TURN_RATE * dt);
        // Walk at full speed only when facing the target: turning in place first avoids sideways sliding
        // and orbiting around a close target. The step never passes the target, so a straight line
        // between two points of the rectangle keeps the animal inside the fence.
        const facing = Math.max(0, Math.cos(want - m.heading));
        const step = Math.min(dist, def.walkSpeed * facing * dt);
        m.x += (dx / dist) * step;
        m.z += (dz / dist) * step;
      }
    }
    g.position.set(m.x, OVERLAY_LIFT, m.z);
    g.rotation.y = m.heading;

    m.pendingDt += dt;
    m.frame++;
    let throttled = camera.zoom < FAR_ZOOM_PX_PER_UNIT;
    if (!throttled) {
      g.getWorldPosition(sphere.center);
      throttled = !frameFrustum(camera, clock.elapsedTime).intersectsSphere(sphere);
    }
    if (!throttled || m.frame % THROTTLE_EVERY === 0) {
      mixer.update(m.pendingDt);
      m.pendingDt = 0;
    }
  });

  return (
    <group ref={group} scale={def.scale}>
      <primitive object={model} />
    </group>
  );
});
