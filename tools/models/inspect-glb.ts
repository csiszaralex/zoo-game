// Prints, for each GLB path given, its size, vertex count, materials, textures and animation clips.
// Used to inventory third-party asset packs before choosing which files to import.
import { statSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';

const io = new NodeIO();
for (const path of process.argv.slice(2)) {
  const doc = await io.read(path);
  const root = doc.getRoot();
  let vertices = 0;
  for (const mesh of root.listMeshes())
    for (const prim of mesh.listPrimitives()) vertices += prim.getAttribute('POSITION')?.getCount() ?? 0;
  const clips = root.listAnimations().map((a) => a.getName());
  const name = path.split(/[\\/]/).pop();
  const kib = Math.round(statSync(path).size / 1024);
  console.log(
    `${name}\t${kib} KiB\tverts ${vertices}\tmats ${root.listMaterials().length}\ttex ${root.listTextures().length}\tskins ${root.listSkins().length}\tclips ${clips.join(',') || '-'}`,
  );
}
