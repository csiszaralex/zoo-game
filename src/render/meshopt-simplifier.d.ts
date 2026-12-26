// three ships this file of meshoptimizer without types; only what simplified.ts uses.
declare module 'three/examples/jsm/libs/meshopt_simplifier.module.js' {
  export const MeshoptSimplifier: {
    ready: Promise<void>;
    /** The simplified indices and how far they leave the original shape, as a share of its size. */
    simplifyWithAttributes(
      indices: Uint32Array,
      positions: Float32Array,
      positionStride: number,
      attributes: Float32Array,
      attributeStride: number,
      attributeWeights: number[],
      vertexLock: Uint8Array | null,
      targetIndexCount: number,
      targetError: number,
      flags?: 'Permissive'[],
    ): [Uint32Array, number];
  };
}
