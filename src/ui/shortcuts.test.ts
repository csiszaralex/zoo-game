import { describe, expect, it } from 'vitest';
import { appShortcutOf, toolAfterKey } from './shortcuts';

/** A key press as appShortcutOf reads it, not held down. */
const press = (key: string, repeat = false) => appShortcutOf({ key, repeat });

describe('appShortcutOf', () => {
  it('maps E, B and A to the build tools in either case, K to the stock, F to the animal book, S to the safari, H to the help, M to muting, R to turning, P to photo mode, 1 to 9 to the build tabs', () => {
    expect(press('e')).toEqual({ type: 'tool', tool: 'build' });
    expect(press('B')).toEqual({ type: 'tool', tool: 'demolish' });
    expect(press('a')).toEqual({ type: 'tool', tool: 'move' });
    expect(press('k')).toEqual({ type: 'stock' });
    expect(press('f')).toEqual({ type: 'album' });
    expect(press('s')).toEqual({ type: 'safari' });
    expect(press('h')).toEqual({ type: 'help' });
    expect(press('m')).toEqual({ type: 'mute' });
    expect(press('r')).toEqual({ type: 'turn' });
    expect(press('p')).toEqual({ type: 'photo' });
    expect(press('1')).toEqual({ type: 'tab', index: 0 });
    expect(press('6')).toEqual({ type: 'tab', index: 5 });
  });

  it('ignores the repeats of a held key, so holding E does not switch build mode on and off', () => {
    expect(press('e', true)).toBeNull();
    expect(press('k', true)).toBeNull();
    expect(press('3', true)).toBeNull();
  });

  it('ignores other keys, 0 included (it centres the view)', () => {
    expect(press('0')).toBeNull();
    expect(press('x')).toBeNull();
    expect(press('Enter')).toBeNull();
  });
});

describe('toolAfterKey', () => {
  it('switches build mode on with the pressed tool, or to it from another tool', () => {
    expect(toolAfterKey(null, 'demolish')).toBe('demolish');
    expect(toolAfterKey('build', 'move')).toBe('move');
  });

  it("switches build mode off on the active tool's key", () => {
    expect(toolAfterKey('build', 'build')).toBeNull();
    expect(toolAfterKey('demolish', 'demolish')).toBeNull();
  });
});
