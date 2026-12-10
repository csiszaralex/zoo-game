import { afterEach, describe, expect, it, vi } from 'vitest';
import { cameraKeyOf, isFreeKey, ZOOM_KEY_FACTOR } from './keys';

const key = (k: string, over: Partial<Parameters<typeof isFreeKey>[0]> = {}) => ({
  key: k,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  defaultPrevented: false,
  target: null,
  ...over,
});

describe('isFreeKey', () => {
  it('takes a plain key, Shift included (a Hungarian keyboard types + with Shift)', () => {
    expect(isFreeKey(key('e'))).toBe(true);
    expect(isFreeKey(key('+'))).toBe(true);
  });

  it('leaves a key with Ctrl, Cmd or Alt, or one another handler took, to the browser', () => {
    expect(isFreeKey(key('e', { ctrlKey: true }))).toBe(false);
    expect(isFreeKey(key('e', { metaKey: true }))).toBe(false);
    expect(isFreeKey(key('e', { altKey: true }))).toBe(false);
    expect(isFreeKey(key('e', { defaultPrevented: true }))).toBe(false);
  });
});

describe('isFreeKey with a modal dialog', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('takes no shortcut while a modal dialog is open, wherever the focus is', () => {
    vi.stubGlobal('document', { querySelector: (sel: string) => (sel === '[aria-modal="true"]' ? {} : null) });
    expect(isFreeKey(key('e'))).toBe(false);
    expect(isFreeKey(key('+'))).toBe(false);
  });

  it('takes it again once the dialog is gone', () => {
    vi.stubGlobal('document', { querySelector: () => null });
    expect(isFreeKey(key('e'))).toBe(true);
  });
});

describe('cameraKeyOf', () => {
  it('zooms in on + or =, out on -, and centres the view on 0', () => {
    expect(cameraKeyOf('+')).toEqual({ type: 'zoom', factor: ZOOM_KEY_FACTOR });
    expect(cameraKeyOf('=')).toEqual({ type: 'zoom', factor: ZOOM_KEY_FACTOR });
    expect(cameraKeyOf('-')).toEqual({ type: 'zoom', factor: 1 / ZOOM_KEY_FACTOR });
    expect(cameraKeyOf('0')).toEqual({ type: 'center' });
    expect(cameraKeyOf('e')).toBeNull();
  });
});
