// Simulates herd vs free target choice for four animals in a habitat and prints how close they stay and how many
// targets land on the fence line. Usage: pnpm exec tsx tools/herdSim.ts [fenceHalfSize, default 1 = a size-2 habitat]
import { herdCentre, herdTarget } from '../src/render/herd';
import { animalArea, randomPointInArea } from '../src/render/wander';
import { MODELS } from '../src/render/models';
const fence = Number(process.argv[2] ?? 1);
for (const id of ['bison', 'zebra', 'goat', 'meerkat']) {
  const [hw, hd] = animalArea(fence, fence, MODELS[id]!.length);
  for (const mode of ['random', 'herd']) {
    let pos: [number, number][] = Array.from({ length: 4 }, () => randomPointInArea(hw, hd));
    let pair = 0, edge = 0, close = 0, n = 0, m = 0;
    for (let step = 0; step < 20000; step++) {
      const i = step % 4;
      const anchors = new Map(pos.map((p, k) => [k, { x: p[0], z: p[1], top: 0 }]));
      const t = mode === 'herd' ? herdTarget(herdCentre(anchors, i), hw, hd) : randomPointInArea(hw, hd);
      pos[i] = t; m++;
      if (Math.abs(Math.abs(t[0]) - hw) < 1e-9 || Math.abs(Math.abs(t[1]) - hd) < 1e-9) edge++;
      for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) { const d = Math.hypot(pos[a]![0] - pos[b]![0], pos[a]![1] - pos[b]![1]); pair += d; n++; if (d < MODELS[id]!.length * 0.5) close++; }
    }
    console.log(`${id} area ±${hw.toFixed(2)}x±${hd.toFixed(2)} ${mode}: mean pair dist ${(pair / n).toFixed(2)}, pairs closer than half a body ${(100 * close / n).toFixed(0)}%, targets on the fence ${(100 * edge / m).toFixed(0)}%`);
  }
}
