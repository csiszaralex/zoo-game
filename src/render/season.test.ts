import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Color, Mesh, type MeshStandardMaterial } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { expect, it } from 'vitest';
import { YARDS, clearingDistance } from './entranceLayout';
import { forestLayout } from './forestLayout';
import { mergedProp } from './propGeometry';
import { propDef } from './props';
import { clearance, hidesZoo, meadowFlowers } from './sceneryLayout';
import { SEASONS, SEASON_LOOKS, SNOW, seasonAt } from './season';
import { parseSeasonSettings } from './seasonSetting';

const load = async (kind: string) => {
  const buf = readFileSync(join(process.cwd(), 'public', propDef(kind).url));
  return (await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer, '')).scene;
};

it('seasonAt follows the months of the calendar, winter over the new year', () => {
  const months = Array.from({ length: 12 }, (_, m) => seasonAt(new Date(2027, m, 1).getTime()));
  expect(months).toEqual(['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter']);
  expect(seasonAt(new Date(2027, 1, 28, 23, 59).getTime())).toBe('winter');
});

it('parseSeasonSettings lets the seasons pass unless the setting says otherwise', () => {
  expect([null, 3, {}, { alwaysSummer: 'yes' }, { alwaysSummer: true }].map((raw) => parseSeasonSettings(raw).alwaysSummer)).toEqual([false, false, false, false, true]);
});

it('a season repaints the canopy without moving a crown', () => {
  const bare = (look = SEASON_LOOKS.summer) => forestLayout([], YARDS.apron, look).map((c) => ({ ...c, color: '' }));
  const summer = bare();
  for (const s of SEASONS) {
    expect(bare(SEASON_LOOKS[s])).toEqual(summer);
    const used = new Set(forestLayout([], YARDS.apron, SEASON_LOOKS[s]).map((c) => c.color));
    expect([...used].sort()).toEqual(SEASON_LOOKS[s].crowns.map((c) => c.color).sort());
  }
});

it('dresses real tree files: the leaves named by the look exist, summer leaves a model as it is, winter puts snow on top', async () => {
  const kinds = new Set(SEASONS.flatMap((s) => Object.keys(SEASON_LOOKS[s].leaves)));
  for (const kind of kinds) {
    const scene = await load(kind);
    const names: string[] = [];
    scene.traverse((o) => o instanceof Mesh && names.push((o.material as MeshStandardMaterial).name));
    expect(names.some((n) => n.startsWith('leafs')), `${kind}: ${names.join()}`).toBe(true);
    const colors = (look?: (typeof SEASON_LOOKS)['summer']) => Array.from(mergedProp(scene, [], look && { ...look, kind }).getAttribute('color').array);
    expect(colors(SEASON_LOOKS.summer)).toEqual(colors());
    expect(colors(SEASON_LOOKS.autumn)).not.toEqual(colors());
    const g = mergedProp(scene, [], { ...SEASON_LOOKS.winter, kind });
    const [normal, color, snow] = [g.getAttribute('normal'), g.getAttribute('color'), new Color(SNOW)];
    let up = 0;
    for (let i = 0; i < normal.count; i++) {
      if (normal.getY(i) < 0.9) continue;
      up++;
      expect(color.getX(i)).toBeCloseTo(snow.r, 5);
    }
    expect(up, kind).toBeGreaterThan(0);
  }
});

it('wild flowers grow around the zoo, off its land, the road and the parking lot, and hide nothing of it', () => {
  const flowers = [...meadowFlowers()].flatMap(([kind, list]) => list.map((p) => ({ kind, p })));
  expect(flowers.length).toBeGreaterThan(60);
  for (const { kind, p } of flowers) {
    const [x, , z] = p.pos;
    expect(clearance(x, z)).toBeGreaterThanOrEqual(0);
    expect(clearingDistance(x, z)).toBeGreaterThan(0);
    expect(hidesZoo(x, z, propDef(kind).rawHeight * p.scale, 0)).toBe(false);
  }
});
