import { describe, expect, it } from 'vitest';
import { modelSourceName } from './source';

describe('modelSourceName', () => {
  it('reads the clip set file for a re-animated species', () => {
    expect(modelSourceName('zebra', 'horse')).toBe('model-trial/zebra/zebra-horse.glb');
    expect(modelSourceName('goat', 'dog')).toBe('model-trial/goat/goat.glb');
  });
});
