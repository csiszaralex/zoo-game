import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { DoubleSide, Shape, ShapeGeometry, type Group, type Mesh, type MeshBasicMaterial } from 'three';
import { ALL_SPECIES, CARE_TYPES, type CareType } from '../data';
import { PALETTE } from './palette';
import { fxProgress, seedSeen, startFx, type CareCounts, type FxState } from './reactions';
import { motionTime } from '../store/viewSettings';

/** Where an animal is, in its habitat's local coordinates; AnimalModel updates it in place every frame. */
export interface AnimalAnchor {
  x: number;
  z: number;
  /** Rough height of the animal in world units (its model length), where the hearts float up from. */
  top: number;
  /** The part of the equipment it uses or walks to (Use.spot in equipmentUse.ts), or null. */
  spot: string | null;
}

/** Anchors of the animals of one habitat, by animal id. */
export type AnimalAnchors = Map<number, AnimalAnchor>;

/**
 * The effects follow up to this many animals: the largest habitat population (maxAdults of any species), so every
 * animal of a full habitat gets its heart. The meshes are hidden while no effect plays.
 */
const MAX_ANIMALS = Math.max(...ALL_SPECIES.map((s) => s.maxAdults));
/** Sparkles in the pool; they are shared out over the followed animals (a lone animal gets all of them). */
const SPARKLES = 12;
const HEART_SIZE = 0.16;
/** Star scale (its outer radius is 1 before scaling), times the animal's length; a bit smaller than a heart. */
const SPARKLE_SIZE = 0.13;
/** Orbit radius, height and rise as fractions of the animal's length (anchor.top): tight around the upper body and head. */
const SPARKLE_RADIUS = 0.3;
const SPARKLE_BASE = 0.55;
const SPARKLE_SPREAD = 0.4;
const SPARKLE_RISE = 0.15;
/** Drawn after the opaque scene and the other transparent meshes. */
const FX_RENDER_ORDER = 10;
const HEART_RISE = 0.45;

function heartGeometry(): ShapeGeometry {
  const s = new Shape();
  s.moveTo(0, -0.5);
  s.bezierCurveTo(-0.9, 0.1, -0.5, 0.8, 0, 0.35);
  s.bezierCurveTo(0.5, 0.8, 0.9, 0.1, 0, -0.5);
  return new ShapeGeometry(s);
}

function starGeometry(): ShapeGeometry {
  // Four-pointed star: outer radius 1, inner radius 0.3.
  const s = new Shape();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? 1 : 0.3;
    const a = (i / 8) * Math.PI * 2;
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return new ShapeGeometry(s);
}

// Geometries shared by every habitat's CareEffects and never disposed: they are passed as mesh props, which R3F does
// not dispose, and they live as long as the page. The materials are per CareEffects instance (declared in the JSX).
const HEART_GEO = heartGeometry();
const SPARKLE_GEO = starGeometry();

interface CareEffectsProps {
  habitatId: number;
  careCounts: CareCounts;
  anchors: AnimalAnchors;
}

/**
 * The care effects of one habitat (one instance per habitat, not per animal): hearts that float up and fade after
 * a cuddle, sparkles around the animals after a groom. A new hop or sparkle event restarts the one running effect
 * (startFx), so fast clicking never stacks them. Meshes are pooled and the frame loop allocates nothing.
 */
export function CareEffects({ habitatId, careCounts, anchors }: CareEffectsProps) {
  const root = useRef<Group>(null);
  const hearts = useRef<(Mesh | null)[]>([]);
  const sparkles = useRef<(Mesh | null)[]>([]);
  const fx = useRef<FxState | null>(null);
  // Last seen count per care type, in CARE_TYPES order. Seeded from the current counts on the first frame (seedSeen),
  // so the effect starts from new events only and never replays old ones.
  const seen = useRef<number[] | null>(null);
  // Number of animals the running effect follows.
  const active = useRef(0);
  // Ids of the animals the running effect follows (-1 = unused slot).
  const ids = useRef<number[]>(Array.from({ length: MAX_ANIMALS }, () => -1));
  useFrame(({ clock, camera }) => {
    const g = root.current;
    if (!g) return;
    const t = clock.elapsedTime;

    const counts = careCounts.get(habitatId);
    seen.current ??= seedSeen(counts);
    if (counts) {
      for (let i = 0; i < CARE_TYPES.length; i++) {
        const care: CareType = CARE_TYPES[i]!;
        if (counts[care] === seen.current[i]) continue;
        seen.current[i] = counts[care];
        const next = startFx(fx.current, care, t);
        if (next !== fx.current) {
          fx.current = next;
          ids.current.fill(-1);
          let n = 0;
          for (const id of anchors.keys()) {
            if (n === MAX_ANIMALS) break;
            ids.current[n++] = id;
          }
          active.current = n;
        }
      }
    }

    const p = fxProgress(fx.current, t);
    if (p === null) {
      if (g.visible) g.visible = false;
      return;
    }
    g.visible = true;
    const hop = fx.current!.kind === 'hop';
    // How far they have risen, turned and twinkled: with less motion they only appear and fade.
    const moved = motionTime(p);
    // Fade out over the second half.
    const opacity = p < 0.5 ? 1 : 1 - (p - 0.5) * 2;

    for (let i = 0; i < MAX_ANIMALS; i++) {
      const id = ids.current[i]!;
      const anchor = id >= 0 ? anchors.get(id) : undefined;
      const heart = hearts.current[i];
      if (heart) {
        heart.visible = hop && !!anchor;
        if (anchor && hop) {
          (heart.material as MeshBasicMaterial).opacity = opacity;
          heart.position.set(anchor.x, anchor.top + 0.1 + moved * HEART_RISE, anchor.z);
          heart.quaternion.copy(camera.quaternion);
          heart.scale.setScalar(HEART_SIZE * (0.6 + 0.4 * Math.min(1, p * 4)) * Math.max(0.6, anchor.top));
        }
      }
    }

    // Sparkles: sparkle k belongs to followed animal k % active. All are visible for the whole second (they pop in,
    // pulse and fade out together), so the burst reads as one.
    const n = active.current;
    const pop = Math.min(1, p * 6);
    const sparkleOpacity = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
    for (let k = 0; k < SPARKLES; k++) {
      const sp = sparkles.current[k];
      if (!sp) continue;
      const id = n > 0 ? ids.current[k % n]! : -1;
      const anchor = id >= 0 ? anchors.get(id) : undefined;
      sp.visible = !hop && !!anchor;
      if (anchor && !hop) {
        (sp.material as MeshBasicMaterial).opacity = sparkleOpacity;
        const slot = Math.floor(k / n);
        const perAnimal = Math.ceil(SPARKLES / n);
        // A fixed pseudo-random fraction per sparkle spreads radius and height.
        const frac = (k * 0.618) % 1;
        const angle = (slot / perAnimal) * Math.PI * 2 + moved * 3 + k % n;
        const r = SPARKLE_RADIUS * Math.max(0.6, anchor.top) * (0.7 + 0.6 * frac);
        sp.position.set(
          anchor.x + Math.cos(angle) * r,
          anchor.top * (SPARKLE_BASE + SPARKLE_SPREAD * frac) + moved * SPARKLE_RISE,
          anchor.z + Math.sin(angle) * r,
        );
        sp.quaternion.copy(camera.quaternion);
        // Twinkle: a fast scale pulse, a different phase per sparkle.
        sp.scale.setScalar(SPARKLE_SIZE * Math.max(0.6, anchor.top) * pop * (0.75 + 0.25 * Math.sin(moved * 30 + k * 2)));
      }
    }
  });

  return (
    <group ref={root} visible={false}>
      {Array.from({ length: MAX_ANIMALS }, (_, i) => (
        <mesh
          key={`h${i}`}
          ref={(m) => {
            hearts.current[i] = m;
          }}
          geometry={HEART_GEO}
          visible={false}
          raycast={() => {}}
        >
          <meshBasicMaterial color={PALETTE.heart} transparent side={DoubleSide} depthWrite={false} />
        </mesh>
      ))}
      {Array.from({ length: SPARKLES }, (_, i) => (
        <mesh
          key={`s${i}`}
          ref={(m) => {
            sparkles.current[i] = m;
          }}
          geometry={SPARKLE_GEO}
          renderOrder={FX_RENDER_ORDER}
          visible={false}
          raycast={() => {}}
        >
          {/* depthTest off: the sparkles stay visible when the animal's body is in front of them. */}
          <meshBasicMaterial color={PALETTE.sparkle} transparent side={DoubleSide} depthWrite={false} depthTest={false} />
        </mesh>
      ))}
    </group>
  );
}
