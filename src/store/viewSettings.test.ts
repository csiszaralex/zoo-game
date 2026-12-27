import { afterEach, describe, expect, it } from 'vitest';
import { lessMotion, motionTime, parseViewSettings, setLessMotion, setTextSize, startView, useViewSettings } from './viewSettings';

afterEach(() => useViewSettings.setState(parseViewSettings(null)));

describe('view settings', () => {
  it('reads what is stored, and takes the default for whatever is missing or wrong', () => {
    const defaults = { textSize: 100, lessMotion: null };
    for (const raw of [null, 3, {}, { textSize: 400, lessMotion: 'yes' }]) expect(parseViewSettings(raw)).toEqual(defaults);
    expect(parseViewSettings({ textSize: 130, lessMotion: false })).toEqual({ textSize: 130, lessMotion: false });
  });

  // Without a browser there is no operating system setting either, which counts as "motion is fine".
  it('stores a choice only while it differs from the operating system', () => {
    setLessMotion(true);
    expect([lessMotion(), useViewSettings.getState().lessMotion]).toEqual([true, true]);
    setLessMotion(false);
    expect([lessMotion(), useViewSettings.getState().lessMotion]).toEqual([false, null]);
  });

  it('stops the clock of decorative motion', () => {
    expect(motionTime(7)).toBe(7);
    setLessMotion(true);
    expect(motionTime(7)).toBe(0);
  });

  it('keeps the root element at the chosen view', () => {
    const attributes = new Set<string>();
    const root = { style: { fontSize: '' }, toggleAttribute: (name: string, on: boolean) => (on ? attributes.add(name) : attributes.delete(name)) };
    startView(root as unknown as HTMLElement);
    expect([root.style.fontSize, attributes.size]).toEqual(['100%', 0]);
    setTextSize(130);
    setLessMotion(true);
    expect([root.style.fontSize, [...attributes]]).toEqual(['130%', ['data-less-motion']]);
  });
});
