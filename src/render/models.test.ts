import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALL_SPECIES } from '../data/species';
import { MODELS, PENDING_MODELS, hasModel } from './models';

const PUBLIC_DIR = join(process.cwd(), 'public');

function glbClipNames(file: string): string[] {
  const buf = readFileSync(file);
  const jsonLength = buf.readUInt32LE(12); // first chunk (JSON) length, right after the 12 byte header
  const json = JSON.parse(buf.toString('utf8', 20, 20 + jsonLength)) as { animations?: { name: string }[] };
  return (json.animations ?? []).map((a) => a.name);
}

describe('models', () => {
  it('every species is either in MODELS or in PENDING_MODELS, never both', () => {
    for (const s of ALL_SPECIES) expect(Number(s.model in MODELS) + Number(PENDING_MODELS.has(s.model)), s.id).toBe(1);
  });

  it('hasModel follows MODELS', () => {
    expect(hasModel('zebra')).toBe(true);
    expect(hasModel('lion')).toBe(false);
  });

  it('every model file exists under public/models', () => {
    for (const [key, m] of Object.entries(MODELS)) expect(existsSync(join(PUBLIC_DIR, m.url)), key).toBe(true);
  });

  it('every clip named in MODELS exists in the glb animations', () => {
    for (const [key, m] of Object.entries(MODELS)) {
      const names = glbClipNames(join(PUBLIC_DIR, m.url));
      for (const clip of Object.values(m.clips)) expect(names, `${key}: ${clip}`).toContain(clip);
    }
  });
});
