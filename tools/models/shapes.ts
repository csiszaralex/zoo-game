import { Document } from '@gltf-transform/core';
import { BoxGeometry, CylinderGeometry, ExtrudeGeometry, IcosahedronGeometry, LatheGeometry, Path, Shape, TorusGeometry, Vector2, type BufferGeometry } from 'three';

// Simple shapes of our own for what the kits have no file for. Flat shaded like the kits, about one unit in size.

function heart(scale = 1): Shape {
  const s = new Shape();
  const p = (x: number, y: number) => [x * scale, (y - 0.5) * scale + 0.5] as const;
  s.moveTo(...p(0, 0));
  s.bezierCurveTo(...p(-0.18, 0.2), ...p(-0.5, 0.38), ...p(-0.5, 0.66));
  s.bezierCurveTo(...p(-0.5, 0.98), ...p(-0.1, 1.02), ...p(0, 0.76));
  s.bezierCurveTo(...p(0.1, 1.02), ...p(0.5, 0.98), ...p(0.5, 0.66));
  s.bezierCurveTo(...p(0.5, 0.38), ...p(0.18, 0.2), ...p(0, 0));
  return s;
}

/** `shape` as a plate `depth` thick, its middle on z = 0. */
const plate = (shape: Shape, depth: number): BufferGeometry => new ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -depth / 2);

const polygon = (points: readonly (readonly [number, number])[]): Shape => new Shape(points.map(([x, y]) => new Vector2(x, y)));

const lathe = (profile: readonly (readonly [number, number])[]): BufferGeometry => new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), 10);

/** The plates (heart, star, tri, grin) stand upright and face +z. */
const SHAPES = {
  /** Around the origin. */
  ball: () => new IcosahedronGeometry(0.5, 2),
  /** Standing on the ground, as the following ones. */
  box: () => new BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
  rod: () => new CylinderGeometry(0.5, 0.5, 1, 8).translate(0, 0.5, 0),
  egg: () => lathe([[0, 0], [0.2, 0.05], [0.33, 0.18], [0.37, 0.36], [0.33, 0.56], [0.22, 0.77], [0.1, 0.93], [0, 0.97]]),
  /** A stripe around the egg, on its widest part. */
  band: () => lathe([[0.355, 0.24], [0.385, 0.36], [0.365, 0.48]]),
  /** A sheet over a round head, wider at the hem. */
  ghost: () => lathe([[0, 0.06], [0.42, 0], [0.35, 0.25], [0.29, 0.5], [0.28, 0.72], [0.22, 0.88], [0.11, 0.97], [0, 1]]),
  heart: () => plate(heart(), 0.24),
  /** Its opening is wide enough to look through. */
  heartRing: () => {
    const outer = heart();
    outer.holes.push(new Path(heart(0.66).getPoints(6)));
    return plate(outer, 0.2);
  },
  star: () => plate(polygon(Array.from({ length: 10 }, (_, i) => [Math.sin((i * Math.PI) / 5) * (i % 2 ? 0.22 : 0.5), Math.cos((i * Math.PI) / 5) * (i % 2 ? 0.22 : 0.5)] as const)), 0.2),
  tri: () => plate(polygon([[-0.5, 0], [0.5, 0], [0, 0.8]]), 0.2),
  /** A wide smile with two teeth. */
  grin: () => plate(polygon([[-0.5, 0.3], [-0.28, 0.08], [0, 0], [0.28, 0.08], [0.5, 0.3], [0.24, 0.2], [0.2, 0.3], [0.06, 0.18], [-0.1, 0.17], [-0.16, 0.28], [-0.28, 0.21]]), 0.2),
  /** Lying ring around y. */
  ring: () => new TorusGeometry(0.42, 0.1, 5, 12).rotateX(Math.PI / 2),
  /** Points from the origin along +z. */
  spike: () => new CylinderGeometry(0, 0.5, 1, 7).rotateX(Math.PI / 2).translate(0, 0, 0.5),
  /** Points from the origin along +x and up. */
  twig: () => new CylinderGeometry(0.03, 0.05, 1, 5).translate(0, 0.5, 0).rotateZ(-1),
} satisfies Record<string, () => BufferGeometry>;

export type ShapeName = keyof typeof SHAPES;

/** The shape as a glTF document of one material named `shape`, for Part.colors. */
export function shapeDocument(name: ShapeName): Document {
  const made = SHAPES[name]();
  const geometry = made.index ? made.toNonIndexed() : made;
  geometry.computeVertexNormals();
  const doc = new Document();
  const buffer = doc.createBuffer();
  const attribute = (key: string) => doc.createAccessor().setType('VEC3').setArray(new Float32Array(geometry.getAttribute(key)!.array)).setBuffer(buffer);
  const prim = doc.createPrimitive().setMaterial(doc.createMaterial('shape')).setAttribute('POSITION', attribute('position')).setAttribute('NORMAL', attribute('normal'));
  doc.createScene(name).addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)));
  return doc;
}
