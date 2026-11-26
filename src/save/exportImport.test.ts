import { describe, expect, it } from 'vitest';
import { createNewGame } from '../game';
import { exportSave, importSave } from './exportImport';

describe('exportSave / importSave', () => {
  it('round-trips a state through a pretty-printed JSON file', async () => {
    const s = { ...createNewGame(1_000_000, 'p1', 3), coins: 123 };
    const blob = exportSave(s);
    expect(blob.type).toBe('application/json');
    const text = await blob.text();
    expect(text).toBe(JSON.stringify(s, null, 2));
    expect(await importSave(new File([text], 'zoo.json'))).toEqual(s);
  });

  it('rejects an invalid file', async () => {
    await expect(importSave(new File(['nope'], 'zoo.json'))).rejects.toThrow();
    await expect(importSave(new File(['{"version":99}'], 'zoo.json'))).rejects.toThrow();
  });
});
