import { Suspense, useEffect, useMemo } from 'react';
import { MeshStandardMaterial, type AnimationClip, type BufferGeometry, type Object3D } from 'three';
import { clickBoxes, type ClickBox } from './clickBoxes';
import { InstancedPieces, capacityFor } from './InstancedPieces';
import { ModelErrorBoundary } from './ModelErrorBoundary';
import type { ObjectClickTarget } from './objectProps';
import { useModelFile } from './modelFile';
import { PALETTE } from './palette';
import { mergedProp } from './propGeometry';
import { castsShadow, propDef } from './props';
import type { PropLook } from './season';

/** One copy of a prop model in world coordinates: standing at `pos`, turned `rotY` around y, scaled uniformly. */
export interface PropPlacement {
  pos: [number, number, number];
  rotY: number;
  scale: number;
  /**
   * Width (x), height and depth (z) in world units of the box a click hits while the kind's model is not drawn (its
   * file still loading or failed, PropGroups); a piece without one cannot be clicked then.
   */
  clickSize?: readonly [number, number, number];
}

/** One material for every prop: the prop's material colors are baked into its vertex colors (mergedProp). */
export const PROP_MATERIAL = new MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 1 });

/**
 * The loaded file of a prop kind (suspends until it has loaded; cached, so shared by every user of the kind). Nothing is
 * preloaded: a prop file loads when the first piece using it is drawn.
 */
export function usePropGLTF(kind: string): { scene: Object3D; animations: AnimationClip[] } {
  return useModelFile(propDef(kind).url);
}

/**
 * The merged geometry of a prop kind (mergedProp), loaded on first use (suspends until then) and disposed with the
 * component; dressed for a season with a `look`.
 */
export function usePropGeometry(kind: string, look?: PropLook): BufferGeometry {
  const gltf = usePropGLTF(kind);
  const geometry = useMemo(() => mergedProp(gltf.scene, [], look && { ...look, kind }), [gltf.scene, kind, look]);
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
  /** The object a clickable piece belongs to, for the hand pointer (InstancedPieces). */
  pieceTarget?: (piece: T) => ObjectClickTarget;
  /** Whether the kind casts shadows; by default the tall kinds do (castsShadow). */
  castShadow?: boolean;
  receiveShadow?: boolean;
  /** The season the pieces are dressed for; without one they look as in their files. */
  look?: PropLook;
}

function PropKindInstances<T extends PropPlacement>({ kind, pieces, onPieceClick, pieceTarget, castShadow, receiveShadow = true, look }: PropKindProps<T>) {
  const def = propDef(kind);
  const geometry = usePropGeometry(kind, look);
  const capacity = capacityFor(pieces.length);
  return (
    <InstancedPieces
      key={capacity}
      capacity={capacity}
      pieces={pieces}
      place={placeProp}
      onPieceClick={onPieceClick}
      pieceTarget={pieceTarget}
      castShadow={castShadow ?? castsShadow(def)}
      receiveShadow={receiveShadow}
    >
      <primitive object={geometry} attach="geometry" />
      <primitive object={PROP_MATERIAL} attach="material" />
    </InstancedPieces>
  );
}

function placeClickBox(b: ClickBox<unknown>, target: Object3D) {
  target.position.set(...b.center);
  target.scale.set(...b.size);
}

interface PropClickBoxesProps<T extends PropPlacement> {
  pieces: readonly T[];
  onPieceClick: (piece: T) => void;
  pieceTarget: ((piece: T) => ObjectClickTarget) | undefined;
  /** False while the kind's file loads (nothing is seen, only clicks land), true once it failed. */
  visible: boolean;
}

/**
 * The click boxes of a kind's pieces (clickBoxes) in one InstancedMesh, in place of the kind's model: invisible while
 * its file loads, a plain wall-coloured box once it failed to load, so the object is still seen and can be clicked.
 */
function PropClickBoxes<T extends PropPlacement>({ pieces, onPieceClick, pieceTarget, visible }: PropClickBoxesProps<T>) {
  const boxes = useMemo(() => clickBoxes(pieces), [pieces]);
  const onBoxClick = useMemo(() => (b: ClickBox<T>) => onPieceClick(b.piece), [onPieceClick]);
  const boxTarget = useMemo(() => pieceTarget && ((b: ClickBox<T>) => pieceTarget(b.piece)), [pieceTarget]);
  if (boxes.length === 0) return null;
  const capacity = capacityFor(boxes.length);
  return (
    <InstancedPieces key={capacity} capacity={capacity} pieces={boxes} place={placeClickBox} onPieceClick={onBoxClick} pieceTarget={boxTarget} receiveShadow={visible}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color={PALETTE.wall} visible={visible} />
    </InstancedPieces>
  );
}

interface PropGroupsProps<T extends PropPlacement> extends Omit<PropKindProps<T>, 'kind' | 'pieces'> {
  /** The pieces of each prop kind (a key of PROPS). */
  groups: ReadonlyMap<string, readonly T[]>;
}

/**
 * Prop pieces instanced by kind: one InstancedMesh per kind, so one draw call per kind and render pass (the shadow
 * pass only for the kinds that cast shadows). While a kind's file loads, and for the rest of the session once it
 * failed to load (useGLTF keeps the failure), its pieces with a clickSize keep a click target (PropClickBoxes) if the
 * pieces are clickable; the others draw nothing then. The other kinds keep theirs.
 */
export function PropGroups<T extends PropPlacement>({ groups, ...rest }: PropGroupsProps<T>) {
  const { onPieceClick, pieceTarget } = rest;
  const clickTarget = (pieces: readonly T[], failed: boolean) =>
    onPieceClick ? <PropClickBoxes pieces={pieces} onPieceClick={onPieceClick} pieceTarget={pieceTarget} visible={failed} /> : null;
  return (
    <>
      {[...groups].map(([kind, pieces]) => (
        <ModelErrorBoundary key={kind} fallback={clickTarget(pieces, true)}>
          <Suspense fallback={clickTarget(pieces, false)}>
            <PropKindInstances kind={kind} pieces={pieces} {...rest} />
          </Suspense>
        </ModelErrorBoundary>
      ))}
    </>
  );
}
