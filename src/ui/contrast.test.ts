import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * The theme colours of src/index.css (`--color-<name>: #rrggbb;`), read from the file so the test follows every change.
 * Read from disk (Vitest runs from the project root): Vitest hands CSS imports over empty.
 */
const css = readFileSync('src/index.css', 'utf8');
function color(name: string): string {
  const m = new RegExp(`--color-${name}:\\s*(#[0-9a-f]{6});`, 'i').exec(css);
  if (!m?.[1]) throw new Error(`no --color-${name} in index.css`);
  return m[1];
}

/** WCAG 2 relative luminance and contrast ratio. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** WCAG AA for normal text. */
const AA = 4.5;

describe('theme contrast', () => {
  it('white text on the leaf, berry and XP colours meets WCAG AA (buttons, toasts, the XP gain)', () => {
    for (const name of ['leaf', 'berry', 'xp']) expect(contrast(color(name), color('board')), name).toBeGreaterThanOrEqual(AA);
  });

  it('berry and soft ink text on the white board meet WCAG AA (errors, hints)', () => {
    for (const name of ['berry', 'ink-soft']) expect(contrast(color(name), color('board')), name).toBeGreaterThanOrEqual(AA);
  });

  it('soft ink on mint meets WCAG AA (disabled buttons, locked cards)', () => {
    expect(contrast(color('ink-soft'), color('mint'))).toBeGreaterThanOrEqual(AA);
  });
});
