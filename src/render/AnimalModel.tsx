import { useFrame } from '@react-three/fiber';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  AnimationClip,
  AnimationMixer,
  Frustum,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  SkinnedMesh,
  Sphere,
  Vector3,
  type AnimationAction,
  type Camera,
  OrthographicCamera,
  type Group,
  type Object3D,
} from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { loadVariantTexture } from './variants';
import { CARE_TYPES, getSpecies, type EquipmentKind } from '../data';
import type { HabitatObj, Personality } from '../game';
import { now, useGameStore } from '../store/gameStore';
import { BEHAVIOURS, CUB_REST, companyOf, nextStop, type Stop } from './behaviour';
import type { AnimalAnchors } from './CareEffects';
import { EQUIPMENT_RADIUS } from './equipment';
import { FAVOURITE_USE_SHARE, JUMP_S, USE_SHARE, equipmentUse, jumpPoint, leanLift, type Use } from './equipmentUse';
import { equipmentPlace } from './habitatProps';
import { TRAY_RADIUS, eatingPlace, foodLeft, trayPlace } from './foodPile';
import { newFidget, stepFidget, type Fidget } from './fidget';
import { OVERLAY_LIFT } from './Ground';
import { findLimbs, poseLimbs, type Limbs } from './limbs';
import { useModelFile } from './modelFile';
import { MODELS, WALK_CLIP_RATE, modelHeight, type ModelDef } from './models';
import { QUALITIES, useQualityLevel } from './quality';
import { between } from './random';
import { HOP_S, hopHeight, reactionFor, type CareCounts } from './reactions';
import { pickShape, twoShapes } from './simplified';
import { TEMPERS, walkRate } from './temper';
import { animalArea, randomPointInArea, turnToward } from './wander';
import { lessMotion } from '../store/viewSettings';

// Nothing is preloaded: a model file loads when the first animal of its species is drawn.

const CROSSFADE_S = 0.3;
/** Turning speed in radians per second. */
const TURN_RATE = 3;
/** Distance to the target (world units) that counts as arrived. */
const ARRIVE_EPS = 0.03;
/** How many other places are tried when one lies on the feeding tray or the climbing frame. */
const STOP_TRIES = 4;
/** How fast an animal raises its front onto the climbing frame and lowers it again (radians per second). */
const LEAN_RATE = 1.5;
/** How much longer it stays at the equipment than at another stop, and how low its head hangs while it rests at the shelter. */
const USE_REST = 1.5;
const RESTING_DROOP = 0.35;

/** A point an animal jumps between: the ground or a deck of the climbing frame. */
interface JumpEnd {
  x: number;
  y: number;
  z: number;
}

// Performance: an animal that is off screen, or drawn small because the camera is zoomed far out,
// advances its mixer only every THROTTLE_EVERY frames (with the summed delta, so the clip keeps its
// speed). The frame phase is offset by the animal id so the throttled mixers spread over frames.
// Movement and facing still update every frame: they are cheap, and a stutter there would show.
const THROTTLE_EVERY = 3;
/** Below this orthographic zoom (screen pixels per world unit) the animals count as far away. */
const FAR_ZOOM_PX_PER_UNIT = 50;
/** Up to this zoom an animal shows its simpler shape (simplified.ts): the two look the same there. Its shadow always has it. */
const SIMPLE_ZOOM_PX_PER_UNIT = 90;
/**
 * Radius of the sphere around an animal's origin (at its feet) tested against the camera frustum. It covers the
 * tallest model: the giraffe's head is about 1.73 high and up to 0.91 forward of the origin while walking
 * (MODELS.giraffe), under 1.96 away.
 */
const CULL_RADIUS = 2;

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

interface Motion {
  mode: 'idle' | 'walk' | 'eat';
  /** Mode to return to when eating ends. */
  resume: 'idle' | 'walk';
  x: number;
  z: number;
  heading: number;
  targetX: number;
  targetZ: number;
  /** The heading to turn to while idling; null keeps the one it arrived with. */
  look: number | null;
  /** Whether it is on its way to the feeding tray, to eat there. */
  hungry: boolean;
  /** How it uses the equipment, or is on its way to; null otherwise. */
  use: Use | null;
  /** The piece `use` is about. */
  usedKind: EquipmentKind | undefined;
  /** Height of the deck it stands on, 0 on the ground, and where it jumps down to. */
  y: number;
  ground: { x: number; z: number };
  jump: { start: number; from: JumpEnd; to: JumpEnd } | null;
  /** How far its front is raised now (radians). */
  lean: number;
  /** Clock time (s) at which idling ends; NaN until the first frame sets it. */
  idleUntil: number;
  eatUntil: number;
  /** Care counts of the habitat seen so far, in CARE_TYPES order; a change starts that care's reaction. */
  careSeen: number[];
  /** Clock time (s) the current hop started; -Infinity when none. */
  hopStart: number;
  fidget: Fidget;
  frame: number;
  pendingDt: number;
  action: AnimationAction | null;
}

/** Where a cub's mother stands, or its father when she is not drawn in this habitat; null when neither is. */
const parentIn = (anchors: AnimalAnchors, motherId: number | null, fatherId: number | null) =>
  (motherId === null ? undefined : anchors.get(motherId)) ?? (fatherId === null ? undefined : anchors.get(fatherId)) ?? null;

const habitatOf = (id: number): HabitatObj | undefined => useGameStore.getState().state.objects.find((o): o is HabitatObj => o.id === id && o.kind === 'habitat');

interface AnimalModelProps {
  animalId: number;
  speciesId: string;
  habitatId: number;
  /** HabitatDef id. */
  habitatType: string;
  /** Half-size of the fence rectangle (habitat-local, centered); the animal stays inset from it by its own size. */
  fenceHalfW: number;
  fenceHalfD: number;
  /** The habitat's piece of equipment, if any (equipmentPlace). */
  equipment: EquipmentKind | undefined;
  careCounts: CareCounts;
  personality: Personality;
  /** Filled by this animal with its position each frame, for the habitat's CareEffects. */
  anchors: AnimalAnchors;
  /** Size relative to an adult (animalScale in HabitatView): below 1 for a cub. */
  sizeScale: number;
  /** The parents a cub stays close to, by animal id; null for an adult, and for a parent it never had. */
  motherId: number | null;
  fatherId: number | null;
  /** Base colour texture of the colour variant it shows (variantTextureUrl), or null for its species' own. */
  variantTexture: string | null;
}

/**
 * One animated animal wandering inside its habitat: walks to a random point, idles, goes to the tray to eat after the
 * habitat is fed (foodPile.ts) and drinks where it stands after it is watered, uses the habitat's equipment (equipmentUse.ts), and hops after a cuddle (hearts and
 * sparkles are CareEffects). The idle and eat lengths and the walk speed come from the species' temperament (TEMPERS in temper.ts), and each animal walks a little
 * faster or slower than its species (personalFactor). Its personality (BEHAVIOURS in behaviour.ts) changes how long it
 * rests and eats, where it walks and how it takes a cuddle. Its tail, ears and head move a little on top of the clips
 * (fidget.ts, limbs.ts), and a cub mostly follows its mother, or its father when she is not in the habitat. Motion state is render-only (never stored or saved) and lives in this
 * component, which is keyed by the animal id. Coordinates are local to the habitat group.
 */
export const AnimalModel = memo(function AnimalModel({
  animalId,
  speciesId,
  habitatId,
  habitatType,
  fenceHalfW,
  fenceHalfD,
  equipment,
  careCounts,
  personality,
  anchors,
  sizeScale,
  motherId,
  fatherId,
  variantTexture,
}: AnimalModelProps) {
  const def: ModelDef | undefined = MODELS[getSpecies(speciesId).model];
  if (!def) throw new Error(`No model for species ${speciesId}`);
  const gltf = useModelFile(def.url);
  const [halfW, halfD] = animalArea(fenceHalfW, fenceHalfD, def.length);
  const group = useRef<Group>(null);
  const temper = TEMPERS[def.temper];
  const behaviour = BEHAVIOURS[personality];
  const company = companyOf(speciesId);
  const rate = walkRate(temper, animalId) * behaviour.speed;
  const eatS = temper.eatS * behaviour.eat;
  const resting = useMemo(() => ({ ...behaviour, droop: Math.max(behaviour.droop, RESTING_DROOP) }), [behaviour]);
  const length = def.length * sizeScale;
  const { favourite } = getSpecies(speciesId);

  const model = useMemo(() => {
    // Each Meshy model is a single skinned mesh, so the clone is drawn with one call per pass.
    const root = cloneSkinned(gltf.scene);
    root.traverse((o) => {
      if (o instanceof Mesh) {
        // A skinned-mesh raycast applies the bone transforms to every vertex, and the habitat group's
        // pointer handlers (click, and the hover handlers of the hand pointer) make r3f raycast the animals on
        // every pointer event, moves included. Without it the click lands on the habitat ground below, which
        // opens the same habitat.
        o.raycast = () => {};
      }
    });
    return root;
  }, [gltf.scene]);

  // Until its simpler shape is ready, and if it cannot be made, the animal is drawn whole.
  useEffect(() => {
    let cancelled = false;
    model.traverse((o) => {
      if (!(o instanceof SkinnedMesh)) return;
      twoShapes(o.geometry).then(
        (shapes) => {
          if (cancelled) return;
          o.geometry = shapes.geometry;
          // The geometry is shared by the species, so each animal picks the shape right before it is drawn.
          o.onBeforeShadow = () => pickShape(shapes, true);
          o.onBeforeRender = (_gl, _scene, camera) => pickShape(shapes, camera instanceof OrthographicCamera && camera.zoom <= SIMPLE_ZOOM_PX_PER_UNIT);
        },
        (err: unknown) => console.warn(`No simpler shape for ${def.url}`, err),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [model, def.url]);

  const { animalShadows } = QUALITIES[useQualityLevel()];
  useEffect(() => {
    model.traverse((o) => {
      if (o instanceof Mesh) o.castShadow = animalShadows;
    });
  }, [model, animalShadows]);

  // A colour variant gets its own copy of the material with the variant's base colour map; the shared material of the
  // cached glTF (and so every other animal of the species) stays as it is. Until the texture has loaded the animal keeps
  // its species' look instead of disappearing behind a suspense fallback.
  useEffect(() => {
    if (!variantTexture) return;
    const copies: MeshStandardMaterial[] = [];
    let cancelled = false;
    void loadVariantTexture(variantTexture).then((map) => {
      if (cancelled) return;
      model.traverse((o) => {
        if (o instanceof Mesh && o.material instanceof MeshStandardMaterial) {
          const copy = o.material.clone();
          copy.map = map;
          o.material = copy;
          copies.push(copy);
        }
      });
    });
    return () => {
      cancelled = true;
      for (const m of copies) m.dispose();
    };
  }, [model, variantTexture]);

  // Own mixer instead of drei's useAnimations: useAnimations updates its mixer every frame in its own
  // useFrame, which leaves no way to throttle it.
  const { mixer, clips } = useMemo(() => {
    const mix = new AnimationMixer(model);
    const action = (name: string): AnimationAction => {
      const clip = AnimationClip.findByName(gltf.animations, name);
      if (!clip) throw new Error(`${def.url} has no clip ${name}`);
      return mix.clipAction(clip);
    };
    const walk = action(def.clips.walk);
    // The same temperament factor scales the step in useFrame, and WALK_CLIP_RATE matches the clip set's stride to
    // walkSpeed, so the feet keep pace with the ground. The mixer (and so the action) belongs to this animal alone,
    // and reset() leaves timeScale alone, so setting it once is enough.
    walk.timeScale = rate * WALK_CLIP_RATE[def.clipSet];
    return { mixer: mix, clips: { idle: action(def.clips.idle), walk, eat: action(def.clips.eat) } };
  }, [model, gltf.animations, def, rate]);

  // Found on the first frame, once the idle clip has put the bones in their standing pose.
  const limbs = useRef<{ model: Object3D; found: Limbs } | null>(null);

  const [m] = useState<Motion>(() => {
    const [x, z] = randomPointInArea(halfW, halfD);
    return {
      mode: 'idle',
      resume: 'idle',
      x,
      z,
      heading: between(-Math.PI, Math.PI),
      targetX: x,
      targetZ: z,
      look: null,
      hungry: false,
      use: null,
      usedKind: undefined,
      y: 0,
      ground: { x, z },
      jump: null,
      lean: 0,
      idleUntil: Number.NaN,
      eatUntil: 0,
      careSeen: CARE_TYPES.map((c) => careCounts.get(habitatId)?.[c] ?? 0),
      hopStart: Number.NEGATIVE_INFINITY,
      fidget: newFidget(),
      frame: animalId % THROTTLE_EVERY,
      pendingDt: 0,
      action: null,
    };
  });

  /** Sends it to its place at the habitat's tray, where it eats. */
  const goToTray = (h: HabitatObj) => {
    const ids = [...anchors.keys()].sort((a, b) => a - b);
    const place = eatingPlace(trayPlace(h, fenceHalfW, fenceHalfD), ids.indexOf(animalId), ids.length, length, [halfW, halfD]);
    m.hungry = true;
    walkTo(place, null);
  };

  /** Sends it to a place, which is at the equipment when `use` says how it uses that. */
  const walkTo = (stop: Stop, use: Use | null) => {
    m.targetX = stop.x;
    m.targetZ = stop.z;
    m.look = stop.look;
    m.use = use;
    m.usedKind = equipment;
    const anchor = anchors.get(animalId);
    if (anchor) anchor.spot = use?.spot ?? null;
    m.mode = 'walk';
    play(clips.walk);
  };

  /** A use of the equipment that is free now, on some of its walks. */
  const pickUse = (): Use | null => {
    if (!equipment || Math.random() >= (equipment === favourite ? FAVOURITE_USE_SHARE : USE_SHARE)) return null;
    const place = equipmentPlace(equipment, { id: habitatId, defId: habitatType }, fenceHalfW, fenceHalfD);
    const taken = new Set([...anchors].flatMap(([id, a]) => (id !== animalId && a.spot ? [a.spot] : [])));
    const body = { length, height: modelHeight(def) * sizeScale, climbs: favourite === 'climber' };
    return equipmentUse(equipment, place, body, [halfW, halfD], taken);
  };

  const play = (next: AnimationAction) => {
    if (m.action === next) return;
    next.reset().fadeIn(CROSSFADE_S).play();
    m.action?.fadeOut(CROSSFADE_S);
    m.action = next;
  };

  useEffect(() => {
    const anchor = { x: 0, z: 0, top: def.length, spot: null };
    anchors.set(animalId, anchor);
    return () => {
      anchors.delete(animalId);
    };
  }, [anchors, animalId, def.length]);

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
      // Geometry and material are shared with the cached gltf scene, so they are left alone (a colour variant's own
      // material copy is disposed by its effect).
      model.traverse((o) => {
        if (o instanceof SkinnedMesh) o.skeleton.dispose();
      });
    };
  }, [mixer, clips, m, model]);

  useFrame(({ clock, camera }, dt) => {
    const g = group.current;
    if (!g) return;
    const t = clock.elapsedTime;
    // With less motion it stands where it is: a walk ends at once (a jump first lands), and waiting never does. It still
    // eats when it is cared for.
    const calm = lessMotion();
    if (calm && m.mode === 'walk' && m.y === 0 && !m.jump) {
      m.mode = 'idle';
      m.use = null;
      m.look = null;
      m.hungry = false;
      const own = anchors.get(animalId);
      if (own) own.spot = null;
      play(clips.idle);
    }
    if (Number.isNaN(m.idleUntil) || (calm && t >= m.idleUntil)) m.idleUntil = t + between(0, temper.idleMaxS);

    const counts = careCounts.get(habitatId);
    if (counts) {
      for (let i = 0; i < CARE_TYPES.length; i++) {
        const care = CARE_TYPES[i]!;
        if (counts[care] === m.careSeen[i]) continue;
        m.careSeen[i] = counts[care];
        const reaction = reactionFor(care);
        if (reaction === 'hop') {
          if (!calm) m.hopStart = t;
        } else if (care === 'feed' && !calm) {
          const h = habitatOf(habitatId);
          if (h) goToTray(h);
        } else if (reaction === 'eat') {
          if (m.mode !== 'eat') m.resume = m.mode;
          if (m.mode === 'idle') m.idleUntil += eatS;
          m.mode = 'eat';
          m.eatUntil = t + eatS;
          play(clips.eat);
        }
      }
    }

    if (m.mode === 'eat' && t >= m.eatUntil) {
      m.mode = m.resume;
      play(clips[m.mode]);
    }
    if (m.use && m.usedKind !== equipment) {
      // The player swapped the piece it was using: it goes on to somewhere else at once.
      m.use = null;
      m.mode = 'idle';
      m.idleUntil = t;
    }
    const h = m.mode === 'idle' && t >= m.idleUntil && Math.random() < behaviour.snack ? habitatOf(habitatId) : undefined;
    const use = m.mode === 'idle' && t >= m.idleUntil && !h ? pickUse() : null;
    if (h && foodLeft(h, now())) goToTray(h);
    else if (use) walkTo(use, use);
    else if (m.mode === 'idle' && t >= m.idleUntil) {
      const others = [...anchors].filter(([id]) => id !== animalId).map(([, a]) => a);
      const parent = parentIn(anchors, motherId, fatherId);
      const home = { id: habitatId, defId: habitatType };
      const tray = trayPlace(home, fenceHalfW, fenceHalfD);
      const climber = equipment === 'climber' ? equipmentPlace(equipment, home, fenceHalfW, fenceHalfD) : null;
      // In the pool and under the shelter it may stand, but not on the tray or in the climbing frame, unless it is too large to find another place in a few tries.
      const taken = (p: { x: number; z: number }) =>
        Math.hypot(p.x - tray.x, p.z - tray.z) < TRAY_RADIUS + def.length * 0.2 ||
        (climber !== null && Math.hypot(p.x - climber.x, p.z - climber.z) < EQUIPMENT_RADIUS + def.length * 0.2);
      let stop = nextStop(behaviour, company, [halfW, halfD], def.length, others, Math.random, parent);
      for (let i = 0; i < STOP_TRIES && taken(stop); i++)
        stop = nextStop(behaviour, company, [halfW, halfD], def.length, others, Math.random, parent);
      walkTo(stop, null);
    }
    // With its front feet on the frame it first lowers itself, and from a deck it first jumps down.
    const leanTo = m.mode === 'walk' ? 0 : (m.use?.lean ?? 0);
    m.lean += Math.max(-LEAN_RATE * dt, Math.min(LEAN_RATE * dt, leanTo - m.lean));
    if (m.mode === 'walk' && m.y > 0 && !m.jump) m.jump = { start: t, from: { x: m.x, y: m.y, z: m.z }, to: { ...m.ground, y: 0 } };
    if (m.jump) {
      const { start, from, to } = m.jump;
      const share = (t - start) / JUMP_S;
      ({ x: m.x, y: m.y, z: m.z } = jumpPoint(from, to, share));
      m.heading = turnToward(m.heading, Math.atan2(to.x - from.x, to.z - from.z), 3 * TURN_RATE * dt);
      if (share >= 1) m.jump = null;
    } else if (m.mode === 'walk' && m.lean === 0) {
      const dx = m.targetX - m.x;
      const dz = m.targetZ - m.z;
      const dist = Math.hypot(dx, dz);
      if (dist < ARRIVE_EPS) {
        m.idleUntil = t + between(temper.idleMinS, temper.idleMaxS) * behaviour.rest * (parentIn(anchors, motherId, fatherId) ? CUB_REST : 1) * (m.use ? USE_REST : 1);
        const deck = m.use?.deck;
        if (deck) {
          m.ground = { x: m.x, z: m.z };
          m.jump = { start: t, from: { x: m.x, y: 0, z: m.z }, to: { x: deck.x, y: deck.top, z: deck.z } };
        }
        if (m.hungry || m.use?.act === 'drink' || (!m.use && Math.random() < behaviour.graze)) {
          const eats = m.hungry ? eatS : temper.eatS;
          m.hungry = false;
          m.resume = 'idle';
          m.idleUntil += eats;
          m.mode = 'eat';
          m.eatUntil = t + eats;
          play(clips.eat);
        } else {
          m.mode = 'idle';
          play(clips.idle);
        }
      } else {
        // The models face +Z, so heading 0 looks along +Z and atan2(dx, dz) faces the target.
        const want = Math.atan2(dx, dz);
        m.heading = turnToward(m.heading, want, TURN_RATE * dt);
        // Walk at full speed only when facing the target: turning in place first avoids sideways sliding
        // and orbiting around a close target. The step never passes the target, so a straight line
        // between two points of the rectangle keeps the animal inside the fence.
        const facing = Math.max(0, Math.cos(want - m.heading));
        const step = Math.min(dist, def.walkSpeed * rate * facing * dt);
        m.x += (dx / dist) * step;
        m.z += (dz / dist) * step;
      }
    }
    // Drinking in the middle of a walk keeps the heading: `look` belongs to the place it is walking to.
    const arrived = m.mode === 'idle' || (m.mode === 'eat' && m.resume === 'idle');
    if (arrived && !m.jump && m.look !== null) m.heading = turnToward(m.heading, m.look, TURN_RATE * dt);
    // The hop height is in world units; the group is scaled by def.scale, so it goes onto the position, not the model.
    const hopping = t - m.hopStart;
    const hop = hopping < HOP_S * behaviour.hops ? hopHeight(hopping % HOP_S) * behaviour.hopHeight : 0;
    g.position.set(m.x, OVERLAY_LIFT + m.y + leanLift(length, m.lean) + hop, m.z);
    const anchor = anchors.get(animalId);
    if (anchor) {
      anchor.x = m.x;
      anchor.z = m.z;
    }
    // Turned first and then raised around its own side axis.
    g.rotation.set(-m.lean, m.heading, 0, 'YXZ');

    m.pendingDt += dt;
    m.frame++;
    let throttled = camera.zoom < FAR_ZOOM_PX_PER_UNIT;
    if (!throttled) {
      g.getWorldPosition(sphere.center);
      throttled = !frameFrustum(camera, clock.elapsedTime).intersectsSphere(sphere);
    }
    if (!throttled || m.frame % THROTTLE_EVERY === 0) {
      mixer.update(m.pendingDt);
      if (limbs.current?.model !== model) limbs.current = { model, found: findLimbs(model) };
      stepFidget(m.fidget, m.use?.act === 'rest' ? resting : behaviour, m.pendingDt, m.mode === 'idle', t - m.hopStart);
      poseLimbs(limbs.current.found, m.fidget);
      m.pendingDt = 0;
    }
  });

  return (
    <group ref={group} scale={def.scale * sizeScale}>
      <primitive object={model} position-y={-def.rawFloorY} />
    </group>
  );
});
