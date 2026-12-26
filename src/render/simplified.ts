import { BufferAttribute, BufferGeometry } from 'three';

// Simpler shapes of the animal models: most of what the graphics card did in a full park was moving the 3000 triangles of each
// animal, twice with its shadow, while the animal was some 30 pixels long.

/** Triangles of the simpler shape. */
export const SIMPLE_TRIANGLES = 1200;
/** The furthest the simpler shape may leave the original, as a share of the model's size, with the weighted texture shift counted in. */
const MAX_ERROR = 0.1;
/**
 * How much a shift of the texture counts beside one of the shape. Without it the stripes of the zebra and the tiger broke
 * into pieces: the mean colour error over eight species was 44 of 255 with 800 triangles, and 7 with this and 1200.
 */
const TEXTURE_WEIGHT = 8;

/** A geometry whose index holds the whole shape first and then the simpler one: a draw range picks one of them. */
export interface TwoShapes {
  geometry: BufferGeometry;
  /** Number of indices of each. */
  full: number;
  simple: number;
}

const made = new WeakMap<BufferGeometry, Promise<TwoShapes>>();

/**
 * `source` with a simpler shape beside its own. The two share the vertices of `source`, so nothing but the index takes more
 * memory. Made once per geometry in a few milliseconds; `source` itself stays as it is.
 */
export function twoShapes(source: BufferGeometry): Promise<TwoShapes> {
  let shapes = made.get(source);
  if (!shapes) {
    shapes = make(source);
    made.set(source, shapes);
  }
  return shapes;
}

async function make(source: BufferGeometry): Promise<TwoShapes> {
  const { MeshoptSimplifier } = await import('three/examples/jsm/libs/meshopt_simplifier.module.js');
  await MeshoptSimplifier.ready;
  const { index } = source;
  if (!index) throw new Error('Only an indexed geometry can be simplified');
  const position = source.getAttribute('position');
  const uv = source.getAttribute('uv');
  const positions = new Float32Array(position.count * 3);
  const uvs = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    positions.set([position.getX(i), position.getY(i), position.getZ(i)], i * 3);
    uvs.set([uv.getX(i), uv.getY(i)], i * 2);
  }
  const full = new Uint32Array(index.array);
  // 'Permissive': it may join triangles across the seams of the texture and of the flat shading, or it would hardly get simpler.
  const [simple] = MeshoptSimplifier.simplifyWithAttributes(
    full, positions, 3, uvs, 2, [TEXTURE_WEIGHT, TEXTURE_WEIGHT], null, SIMPLE_TRIANGLES * 3, MAX_ERROR, ['Permissive'],
  );
  const both = position.count > 0xffff ? new Uint32Array(full.length + simple.length) : new Uint16Array(full.length + simple.length);
  both.set(full);
  both.set(simple, full.length);

  const geometry = new BufferGeometry();
  for (const [name, attribute] of Object.entries(source.attributes)) geometry.setAttribute(name, attribute);
  geometry.setIndex(new BufferAttribute(both, 1));
  const shapes = { geometry, full: full.length, simple: simple.length };
  pickShape(shapes, false);
  return shapes;
}

/** Makes the next draw of the geometry show its simpler shape or its whole one. */
export function pickShape({ geometry, full, simple }: TwoShapes, simpler: boolean): void {
  if (simpler) geometry.setDrawRange(full, simple);
  else geometry.setDrawRange(0, full);
}
