import { readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { glbIO } from './glbFile';
import { separateFeet } from './joinedFeet';

it('no animal of the game has its left and right feet joined', async () => {
  const io = await glbIO();
  const joined: string[] = [];
  for (const file of readdirSync('public/models').filter((f) => f.endsWith('.glb'))) {
    if (separateFeet(await io.read(`public/models/${file}`)) > 0) joined.push(file);
  }
  expect(joined).toEqual([]);
});
