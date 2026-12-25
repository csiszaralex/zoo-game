import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALL_DECORATIONS, ALL_SHOPS, ALL_STORAGE } from '../data';
import { DEF_ICONS, ICON_NAMES, KIND_ICON, decorUrl, defIcon, iconUrl } from './icons';

const PUBLIC_DIR = join(process.cwd(), 'public');

describe('icons', () => {
  it('every IconName has a file under public/icons', () => {
    for (const name of ICON_NAMES) expect(existsSync(join(PUBLIC_DIR, iconUrl(name))), name).toBe(true);
  });

  it('the breeding centre and its places have their own icon', () => {
    expect(KIND_ICON.centre).toBe('centre');
    expect(defIcon('centre', 'breedingCentre')).toBe('centre');
    expect(defIcon('centreSlot', 'nursery')).toBe('centre');
  });

  it('every shop, decoration and storage building has a build-menu picture', () => {
    for (const d of ALL_SHOPS) expect(DEF_ICONS.shop[d.id], d.id).toBeDefined();
    for (const d of ALL_DECORATIONS) expect(existsSync(join(PUBLIC_DIR, decorUrl(d.id))), d.id).toBe(true);
    for (const d of ALL_STORAGE) expect(DEF_ICONS.storage[d.id], d.id).toBeDefined();
  });
});
