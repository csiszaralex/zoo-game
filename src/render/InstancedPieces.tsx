import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { Color, Object3D, type InstancedMesh } from 'three';
import { hoverHandlers } from './hoverCursor';
import type { ObjectClickTarget } from './objectProps';
import { isDragClick } from './pointer';

/**
 * Instance capacity for `n` pieces: the next power of two (at least 64). Key the mesh by it, so it is rebuilt
 * only when the pieces outgrow it, not on every new one.
 */
export function capacityFor(n: number): number {
  let c = 64;
  while (c < n) c *= 2;
  return c;
}

interface InstancedPiecesProps<T> {
  /** Instance slots of the mesh; pieces beyond it are not drawn. Changing it needs a remount (a new key). */
  capacity: number;
  pieces: readonly T[];
  /**
   * Sets the instance transform of one piece on the scratch object (position, scale...). Keep it a stable
   * (module-level) function: the instance matrices are rebuilt whenever it or `pieces` changes.
   */
  place: (piece: T, target: Object3D) => void;
  /** Sets the instance color of one piece (multiplied with the material color); a stable function, like `place`. */
  color?: (piece: T, target: Color) => void;
  /** Called with the clicked piece; undefined lets clicks through (the mesh is then not raycast). */
  onPieceClick: ((piece: T) => void) | undefined;
  /** The object a clickable piece belongs to, so the pointer shows a hand over it (hoverCursor); none by default. */
  pieceTarget?: (piece: T) => ObjectClickTarget;
  castShadow?: boolean;
  receiveShadow?: boolean;
  /** Geometry and material of the mesh. */
  children: ReactNode;
}

/**
 * Many copies of one geometry and material in one InstancedMesh: one draw call per render pass. A click
 * resolves the hit instance back to its piece, ignoring a pan drag (isDragClick).
 */
export function InstancedPieces<T>({
  capacity,
  pieces,
  place,
  color,
  onPieceClick,
  pieceTarget,
  castShadow = false,
  receiveShadow = false,
  children,
}: InstancedPiecesProps<T>) {
  const ref = useRef<InstancedMesh>(null);
  const hover = useMemo(
    () =>
      onPieceClick && pieceTarget
        ? hoverHandlers((e) => {
            const piece = e.instanceId === undefined ? undefined : pieces[e.instanceId];
            return piece === undefined ? undefined : pieceTarget(piece);
          })
        : undefined,
    [onPieceClick, pieceTarget, pieces],
  );

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const dummy = new Object3D();
    const tint = new Color();
    const count = Math.min(pieces.length, capacity);
    for (let i = 0; i < count; i++) {
      dummy.position.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      place(pieces[i]!, dummy);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      if (color) {
        color(pieces[i]!, tint);
        mesh.setColorAt(i, tint);
      }
    }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [pieces, place, color, capacity]);

  return (
    <instancedMesh
      ref={ref}
      args={[undefined, undefined, capacity]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
      {...hover}
      onClick={
        onPieceClick &&
        ((e) => {
          e.stopPropagation();
          const piece = e.instanceId === undefined ? undefined : pieces[e.instanceId];
          if (piece !== undefined && !isDragClick(e)) onPieceClick(piece);
        })
      }
    >
      {children}
    </instancedMesh>
  );
}
