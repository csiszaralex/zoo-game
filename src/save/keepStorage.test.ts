import { describe, expect, it, vi } from 'vitest';
import { createStorageKeeper } from './keepStorage';

const storage = (persisted: boolean) => ({ persisted: vi.fn(async () => persisted), persist: vi.fn(async () => true) });
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('createStorageKeeper', () => {
  it('asks once, from level 2 on', async () => {
    const s = storage(false);
    const keep = createStorageKeeper(s);
    keep({ level: 1 });
    await settle();
    expect(s.persisted).not.toHaveBeenCalled();
    keep({ level: 2 });
    keep({ level: 3 });
    await settle();
    expect(s.persist).toHaveBeenCalledOnce();
  });

  it('does not ask when the storage is kept already, or when the browser cannot keep it', async () => {
    const s = storage(true);
    createStorageKeeper(s)({ level: 5 });
    await settle();
    expect(s.persist).not.toHaveBeenCalled();
    expect(() => createStorageKeeper(undefined)({ level: 5 })).not.toThrow();
  });
});
