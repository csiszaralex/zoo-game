import { describe, expect, it } from 'vitest';
import { appShortcutOf, toolAfterKey } from './shortcuts';

describe('appShortcutOf', () => {
  it('maps E, B and A to the build tools in either case, K to the stock, 1 to 9 to the build tabs', () => {
    expect(appShortcutOf('e')).toEqual({ type: 'tool', tool: 'build' });
    expect(appShortcutOf('B')).toEqual({ type: 'tool', tool: 'demolish' });
    expect(appShortcutOf('a')).toEqual({ type: 'tool', tool: 'move' });
    expect(appShortcutOf('k')).toEqual({ type: 'stock' });
    expect(appShortcutOf('1')).toEqual({ type: 'tab', index: 0 });
    expect(appShortcutOf('6')).toEqual({ type: 'tab', index: 5 });
  });

  it('ignores other keys, 0 included (it centres the view)', () => {
    expect(appShortcutOf('0')).toBeNull();
    expect(appShortcutOf('x')).toBeNull();
    expect(appShortcutOf('Enter')).toBeNull();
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
