import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALL_DECORATIONS, ALL_SHOPS } from '../data';
import { DEF_ICONS, ICON_NAMES, iconUrl } from './icons';

const PUBLIC_DIR = join(process.cwd(), 'public');

describe('icons', () => {
  it('every IconName has a file under public/icons', () => {
    for (const name of ICON_NAMES) expect(existsSync(join(PUBLIC_DIR, iconUrl(name))), name).toBe(true);
  });

  it('every shop and decoration has a build-menu icon', () => {
    for (const d of ALL_SHOPS) expect(DEF_ICONS.shop[d.id], d.id).toBeDefined();
    for (const d of ALL_DECORATIONS) expect(DEF_ICONS.decor[d.id], d.id).toBeDefined();
  });
});
