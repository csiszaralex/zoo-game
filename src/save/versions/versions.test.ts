import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { SAVE_VERSION } from '../../game';
import { migrate } from '../migrate';
import { gameStateSchema } from '../schema';

// The saves and shapes of every version; README.md beside this file says what to do when a test here fails.
const DIR = 'src/save/versions';
const FROZEN = readdirSync(DIR).filter((f) => /^\d+(-\w+)?\.json$/.test(f));
const read = (file: string): Record<string, unknown> => JSON.parse(readFileSync(`${DIR}/${file}`, 'utf8')) as Record<string, unknown>;

/** What a save may hold: its fields, and every id of the catalogs (catalogId's meta in schema.ts). */
const shape = z.toJSONSchema(gameStateSchema);

describe('save versions', () => {
  it('every version has a frozen save', () => {
    const versions = new Set(FROZEN.map((f) => read(f).version));
    expect([...versions].sort((a, b) => Number(a) - Number(b))).toEqual(Array.from({ length: SAVE_VERSION }, (_, i) => i + 1));
  });

  it.each(FROZEN)('the game opens %s with everything in it', (file) => {
    const save = read(file);
    const loaded = migrate(save);
    expect(loaded.version).toBe(SAVE_VERSION);
    expect(loaded).toMatchObject({ playerId: save.playerId, level: save.level, stock: save.stock });
    const animals = (s: unknown) => (s as typeof loaded).objects.flatMap((o) => (o.kind === 'habitat' ? o.animals.map((a) => a.name) : []));
    expect(animals(loaded)).toEqual(animals(save));
  });

  it('the frozen save of today loads unchanged and holds every kind of object', () => {
    const today = read(`${SAVE_VERSION}.json`);
    const loaded = migrate(today);
    expect(loaded).toEqual(today);
    const { items } = shape.properties!.objects as { items: { oneOf: { properties: { kind: { const: string } } }[] } };
    expect(new Set(loaded.objects.map((o) => o.kind))).toEqual(new Set(items.oneOf.map((o) => o.properties.kind.const)));
  });

  it('what a save may hold changes only with SAVE_VERSION', async () => {
    await expect(`${JSON.stringify(shape, null, 1)}\n`).toMatchFileSnapshot(`shape-${SAVE_VERSION}.json`);
  });

  it('the oldest save gets the values of a park from before each field', () => {
    const save = read('1-oldest.json');
    const loaded = migrate(save);
    expect(loaded).toMatchObject({ playedAt: 0, areas: [], traits: [], studbook: [], trashAt: null, firstSteps: null, birthdaySeen: 0, safari: { trips: 3, made: 0, trip: null } });
    expect(loaded.goals.opening).toEqual([]);
    // The lantern beside the path is paid back.
    expect(loaded.coins).toBe((save.coins as number) + 100);
    expect(loaded.objects.some((o) => o.kind === 'decor' && o.defId === 'lantern')).toBe(false);
  });
});
