import { readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';

it('the browser may keep every folder of public/ for a year: assetUrl gives a changed file a new address', () => {
  const folders = readdirSync('public', { withFileTypes: true }).filter((f) => f.isDirectory()).map((f) => f.name);
  const kept = [...readFileSync('public/_headers', 'utf8').matchAll(/^\/(\S+)\/\*\n {2}Cache-Control: public, max-age=31536000, immutable$/gm)].map((m) => m[1]);
  expect(new Set(kept)).toEqual(new Set(['assets', ...folders]));
});

it('a missing file has a page of its own: else the host answers with the game\'s page, and the browser keeps that in the file\'s place', () => {
  expect(readFileSync('public/404.html', 'utf8')).toContain('<a href="/">');
});
