import { useState } from 'react';
import { ALL_DECORATIONS, ALL_HABITATS, ALL_SHOPS, PATH_COST } from '../data';
import { defName, t, type HuKey } from '../i18n/t';
import type { Placement } from '../render/Scene';
import { useGameStore } from '../store/gameStore';
import { Button } from './Button';
import { Panel } from './Panel';

type Category = Placement['kind'];

const CATEGORIES: ReadonlyArray<{ kind: Category; label: HuKey }> = [
  { kind: 'habitat', label: 'build.cat.habitat' },
  { kind: 'shop', label: 'build.cat.shop' },
  { kind: 'decor', label: 'build.cat.decor' },
  { kind: 'path', label: 'build.cat.path' },
];

interface Item {
  key: string;
  placement: Placement;
  name: string;
  cost: number;
  unlockLevel: number;
}

type DefCategory = Exclude<Category, 'path'>;

function defItems(
  kind: DefCategory,
  defs: ReadonlyArray<{ id: string; size: number; cost: number; unlockLevel: number }>,
): Item[] {
  return defs.map((d) => ({
    key: d.id,
    placement: { kind, defId: d.id, size: d.size },
    name: defName(kind, d.id),
    cost: d.cost,
    unlockLevel: d.unlockLevel,
  }));
}

function itemsOf(kind: Category): Item[] {
  switch (kind) {
    case 'habitat':
      return defItems(kind, ALL_HABITATS);
    case 'shop':
      return defItems(kind, ALL_SHOPS);
    case 'decor':
      return defItems(kind, ALL_DECORATIONS);
    case 'path':
      // Paths have no unlock level in the game logic (always available).
      return [{ key: 'path', placement: { kind, size: 1 }, name: t('build.path'), cost: PATH_COST, unlockLevel: 1 }];
  }
}

/** Display name of what is being placed. */
export function placementName(p: Placement): string {
  return p.kind === 'path' ? t('build.path') : defName(p.kind, p.defId);
}

interface BuildMenuProps {
  onPick: (p: Placement) => void;
  onClose: () => void;
}

/** Build menu by category; items above the player's level are greyed out with their unlock level. */
export function BuildMenu({ onPick, onClose }: BuildMenuProps) {
  const level = useGameStore((s) => s.state.level);
  const [category, setCategory] = useState<Category>('habitat');

  return (
    <Panel title={t('build.title')} onClose={onClose}>
      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <Button key={c.kind} onClick={() => setCategory(c.kind)} active={c.kind === category}>
            {t(c.label)}
          </Button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {itemsOf(category).map((item) => (
          <Button
            key={item.key}
            onClick={() => onPick(item.placement)}
            reason={item.unlockLevel > level ? t('build.unlockAt', { level: item.unlockLevel }) : null}
          >
            <span className="block">{item.name}</span>
            <span className="block text-xs text-stone-500">{t('common.coins', { coins: item.cost })}</span>
          </Button>
        ))}
      </div>
    </Panel>
  );
}

/** Bottom bar of a map mode: its title, a hint, and the exit button (Escape also exits). */
function ModeBar({ title, hint, onExit }: { title: string; hint: string; onExit: () => void }) {
  return (
    <div className="pointer-events-auto absolute inset-x-2 bottom-2 mx-auto flex max-w-xl items-center gap-3 rounded-xl bg-white/90 p-2 shadow-md">
      <div className="flex flex-1 flex-col px-2">
        <span className="font-semibold">{title}</span>
        <span className="text-xs text-stone-500">{hint}</span>
      </div>
      <Button onClick={onExit} active>
        {t('build.done')}
      </Button>
    </div>
  );
}

/** Bar shown in placement mode: what is being placed and how. */
export function PlacementBar({ placement, onExit }: { placement: Placement; onExit: () => void }) {
  return (
    <ModeBar
      title={t('build.placing', { name: placementName(placement) })}
      hint={placement.kind === 'path' ? t('build.pathHint') : t('build.placeHint')}
      onExit={onExit}
    />
  );
}

/** Bar shown in demolish mode, so the player sees that a click sells. */
export function DemolishBar({ onExit }: { onExit: () => void }) {
  return <ModeBar title={t('demolish.title')} hint={t('demolish.hint')} onExit={onExit} />;
}

