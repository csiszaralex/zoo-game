import { useGLTF } from '@react-three/drei';
import { Suspense, useEffect, useMemo } from 'react';
import { MeshStandardMaterial, type AnimationClip, type BufferGeometry, type Object3D } from 'three';
import { InstancedPieces, capacityFor } from './InstancedPieces';
import { ModelErrorBoundary } from './ModelErrorBoundary';
import { mergedProp } from './propGeometry';
import { castsShadow, propDef } from './props';

// The prop files use neither Draco nor Meshopt (tools/models/import-props.ts); turning both off keeps drei from
// setting up decoders. Nothing is preloaded: a prop file loads when the first piece using it is drawn.
const USE_DRACO = false;
const USE_MESHOPT = false;

/** One copy of a prop model in world coordinates: standing at `pos`, turned `rotY` around y, scaled uniformly. */
export interface PropPlacement {
  pos: [number, number, number];
  rotY: number;
  scale: number;
}

/** One material for every prop: the prop's material colors are baked into its vertex colors (mergedProp). */
export const PROP_MATERIAL = new MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 1 });

/** The loaded file of a prop kind (suspends until it has loaded; cached, so shared by every user of the kind). */
export function usePropGLTF(kind: string): { scene: Object3D; animations: AnimationClip[] } {
  return useGLTF(propDef(kind).url, USE_DRACO, USE_MESHOPT);
}

/**
 * The merged geometry of a prop kind (mergedProp), loaded on first use (suspends until then) and disposed with the
 * component.
 */
export function usePropGeometry(kind: string): BufferGeometry {
  const gltf = usePropGLTF(kind);
  const geometry = useMemo(() => mergedProp(gltf.scene), [gltf.scene]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return geometry;
}

function placeProp(p: PropPlacement, target: Object3D) {
  target.position.set(...p.pos);
  target.rotation.set(0, p.rotY, 0);
  target.scale.setScalar(p.scale);
}

interface PropKindProps<T extends PropPlacement> {
  kind: string;
  pieces: readonly T[];
  /** Called with the clicked piece; undefined lets clicks through (the mesh is then not raycast). */
  onPieceClick: ((piece: T) => void) | undefined;
  /** Whether the kind casts shadows; by default the tall kinds do (castsShadow). */
  castShadow?: boolean;
  receiveShadow?: boolean;
}

function PropKindInstances<T extends PropPlacement>({ kind, pieces, onPieceClick, castShadow, receiveShadow = true }: PropKindProps<T>) {
  const def = propDef(kind);
  const geometry = usePropGeometry(kind);
  const capacity = capacityFor(pieces.length);
  return (
    <InstancedPieces
      key={capacity}
      capacity={capacity}
      pieces={pieces}
      place={placeProp}
      onPieceClick={onPieceClick}
      castShadow={castShadow ?? castsShadow(def)}
      receiveShadow={receiveShadow}
    >
      <primitive object={geometry} attach="geometry" />
      <primitive object={PROP_MATERIAL} attach="material" />
    </InstancedPieces>
  );
}

interface PropGroupsProps<T extends PropPlacement> extends Omit<PropKindProps<T>, 'kind' | 'pieces'> {
  /** The pieces of each prop kind (a key of PROPS). */
  groups: ReadonlyMap<string, readonly T[]>;
}

/**
 * Prop pieces instanced by kind: one InstancedMesh per kind, so one draw call per kind and render pass (the shadow
 * pass only for the kinds that cast shadows). A prop file still loading draws nothing, one that fails to load draws
 * nothing either, and the other kinds keep theirs.
 */
export function PropGroups<T extends PropPlacement>({ groups, ...rest }: PropGroupsProps<T>) {
  return (
    <>
      {[...groups].map(([kind, pieces]) => (
        <ModelErrorBoundary key={kind}>
          <Suspense fallback={null}>
            <PropKindInstances kind={kind} pieces={pieces} {...rest} />
          </Suspense>
        </ModelErrorBoundary>
      ))}
    </>
  );
}
