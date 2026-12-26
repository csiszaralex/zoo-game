import { afterEach, expect, it, vi } from 'vitest';
import { browserSetting } from './browserSetting';

const parse = (raw: unknown) => ({ n: typeof raw === 'object' && raw !== null && 'n' in raw && typeof raw.n === 'number' ? raw.n : 7 });
const withStorage = (stored: Record<string, string>) => {
  vi.stubGlobal('localStorage', { getItem: (k: string) => stored[k] ?? null, setItem: (k: string, v: string) => void (stored[k] = v) });
  return stored;
};

afterEach(() => vi.unstubAllGlobals());

it('keeps a change for the next visit', () => {
  const stored = withStorage({});
  browserSetting('a', parse).set({ n: 3 });
  expect(stored).toEqual({ a: '{"n":3}' });
  expect(browserSetting('a', parse).use.getState()).toEqual({ n: 3 });
});

it('starts from the default when what is stored is not JSON', () => {
  withStorage({ a: '{' });
  expect(browserSetting('a', parse).use.getState()).toEqual({ n: 7 });
});

it('still works while the page is open when the browser refuses to store', () => {
  const refuse = () => {
    throw new Error('refused');
  };
  vi.stubGlobal('localStorage', { getItem: refuse, setItem: refuse });
  const { use, set } = browserSetting('a', parse);
  set({ n: 3 });
  expect(use.getState()).toEqual({ n: 3 });
});
