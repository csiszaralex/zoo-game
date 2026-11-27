import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { Object3D, type InstancedMesh } from 'three';
import { isDragClick } from './pointer';

interface InstancedPiecesProps<T> {
  /** Instance slots of the mesh; pieces beyond it are not drawn. Changing it needs a remount (a new key). */
  capacity: number;
  pieces: readonly T[];
  /**
   * Sets the instance transform of one piece on the scratch object (position, scale...). Keep it a stable
   * (module-level) function: the instance matrices are rebuilt whenever it or `pieces` changes.
   */
  place: (piece: T, target: Object3D) => void;
  /** Called with the clicked piece; undefined lets clicks through (the mesh is then not raycast). */
  onPieceClick: ((piece: T) => void) | undefined;
  castShadow?: boolean;
  receiveShadow?: boolean;
  /** Geometry and material of the mesh. */
  children: ReactNode;
}

/**
 * Many copies of one geometry and material in one InstancedMesh: one draw call per render pass. A click
 * resolves the hit instance back to its piece, ignoring a pan drag (isDragClick).
 */
export function InstancedPieces<T>({ capacity, pieces, place, onPieceClick, castShadow = false, receiveShadow = false, children }: InstancedPiecesProps<T>) {
  const ref = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const dummy = new Object3D();
    const count = Math.min(pieces.length, capacity);
    for (let i = 0; i < count; i++) {
      dummy.position.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      place(pieces[i]!, dummy);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [pieces, place, capacity]);

  return (
    <instancedMesh
      ref={ref}
      args={[undefined, undefined, capacity]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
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
