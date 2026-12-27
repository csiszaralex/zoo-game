// Prints, for each GLB path given, its size, vertex count, materials, textures, animation clips and bounding box
// (glTF units, min and max x,y,z; for placing parts in COMPOSITES, tools/models/import-props.ts).
// Used to inventory third-party asset packs before choosing which files to import.
import { statSync } from 'node:fs';
import { getBounds } from '@gltf-transform/core';
import { glbIO } from './glbFile';

const io = await glbIO();
for (const path of process.argv.slice(2)) {
  const doc = await io.read(path);
  const root = doc.getRoot();
  let vertices = 0;
  for (const mesh of root.listMeshes())
    for (const prim of mesh.listPrimitives()) vertices += prim.getAttribute('POSITION')?.getCount() ?? 0;
  const clips = root.listAnimations().map((a) => a.getName());
  const name = path.split(/[\\/]/).pop();
  const kib = Math.round(statSync(path).size / 1024);
  const scene = root.listScenes()[0];
  const box = scene ? getBounds(scene) : null;
  const fmt = (v: readonly number[]) => v.map((n) => n.toFixed(2)).join(',');
  console.log(
    `${name}\t${kib} KiB\tverts ${vertices}\tmats ${root.listMaterials().length}\ttex ${root.listTextures().length}\tskins ${root.listSkins().length}\tclips ${clips.join(',') || '-'}	box ${box ? `${fmt(box.min)} .. ${fmt(box.max)}` : '-'}`,
  );
}
