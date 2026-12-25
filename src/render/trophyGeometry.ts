import { BufferAttribute, BufferGeometry, Mesh, MeshStandardMaterial, Vector3, type Object3D } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PALETTE } from './palette';

/** A golden statue's animal is scaled to fit this on its base: the longer side of its foot, and its height (world units). */
export const TROPHY_LENGTH = 0.86;
export const TROPHY_HEIGHT = 0.95;

/** The material of every golden statue. */
export const TROPHY_GOLD = new MeshStandardMaterial({ color: PALETTE.gold, emissive: PALETTE.goldGlow, roughness: 0.45, metalness: 0 });

/**
 * An animal model as one still geometry in the pose it was modelled in, standing on y = 0 at the middle of its box and
 * scaled to fit TROPHY_LENGTH and TROPHY_HEIGHT. Positions only and not indexed, so its normals are those of the faces.
 */
export function trophyGeometry(scene: Object3D): BufferGeometry {
  scene.updateMatrixWorld(true);
  const parts: BufferGeometry[] = [];
  const v = new Vector3();
  scene.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const source = o.geometry as BufferGeometry;
    const index = source.index;
    const count = index ? index.count : source.getAttribute('position').count;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      // The vertex where the skeleton puts it (SkinnedMesh), then in the model's own space.
      o.getVertexPosition(index ? index.getX(i) : i, v).applyMatrix4(o.matrixWorld);
      positions.set([v.x, v.y, v.z], i * 3);
    }
    parts.push(new BufferGeometry().setAttribute('position', new BufferAttribute(positions, 3)));
  });
  const geometry = mergeGeometries(parts);
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  const size = box.getSize(new Vector3());
  const center = box.getCenter(new Vector3());
  const scale = Math.min(TROPHY_LENGTH / Math.max(size.x, size.z), TROPHY_HEIGHT / size.y);
  geometry.translate(-center.x, -box.min.y, -center.z).scale(scale, scale, scale);
  geometry.computeVertexNormals();
  return geometry;
}
