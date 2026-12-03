import { useMemo, type ReactNode } from 'react';
import { ALL_SPECIES, ALL_STOCK, type StockItem } from '../data';
import { xpToNext } from '../game';
import { defName, formatNumber, t } from '../i18n/t';
import { useGameStore } from '../store/gameStore';
import { Button } from './Button';
import { Icon } from './Icon';
import { stockIcon, type IconName } from './icons';

/** Stock items the player can use at this level: the feed of every unlocked species, plus water. */
function relevantStock(level: number): StockItem[] {
  const used = new Set<StockItem>(['water']);
  for (const s of ALL_SPECIES) if (s.unlockLevel <= level) used.add(s.feed);
  return ALL_STOCK.map((s) => s.id).filter((id) => used.has(id));
}

/** Top bar: coins, premium, level badge with XP bar, and the stock of every feed in use. It wraps on narrow screens. */
export function Hud() {
  const coins = useGameStore((s) => s.state.coins);
  const premium = useGameStore((s) => s.state.premium);
  const level = useGameStore((s) => s.state.level);
  const xp = useGameStore((s) => s.state.xp);
  const stock = useGameStore((s) => s.state.stock);
  const next = xpToNext(level);
  const items = useMemo(() => relevantStock(level), [level]);

  return (
    <div className="pointer-events-auto m-2 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-board bg-board/90 p-2 text-ink shadow-board ring-1 ring-edge backdrop-blur">
      <Currency icon="coin" label={t('hud.coins')} value={coins} className="bg-sun-soft" />
      <Currency icon="premium" label={t('hud.premium')} value={premium} className="bg-gem-soft" />
      <div className="flex items-center gap-2">
        <span
          className="grid size-10 shrink-0 place-items-center rounded-full bg-leaf text-xl font-extrabold text-white shadow-press-leaf"
          title={t('hud.level', { level })}
        >
          <span aria-hidden>{level}</span>
          <span className="sr-only">{t('hud.level', { level })}</span>
        </span>
        <div className="flex w-36 flex-col gap-0.5">
          <div className="flex items-center gap-1">
            <Icon name="xp" className="size-4" />
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-xp/15">
              <div className="h-full rounded-full bg-xp" style={{ width: `${Math.min(100, (xp / next) * 100)}%` }} />
            </div>
          </div>
          <span className="text-xs font-semibold text-ink-soft tabular-nums">{t('hud.xp', { xp, next })}</span>
        </div>
      </div>
      <ul className="flex flex-wrap gap-1.5">
        {items.map((id) => (
          <li
            key={id}
            title={defName('stock', id)}
            className="flex items-center gap-1 rounded-full bg-mint py-1 pl-1.5 pr-2.5 text-sm font-bold tabular-nums ring-1 ring-edge"
          >
            <Icon name={stockIcon(id)} />
            <span className="sr-only">{defName('stock', id)}:</span>
            {formatNumber(stock[id])}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Currency({ icon, label, value, className }: { icon: IconName; label: string; value: number; className: string }) {
  return (
    <div title={label} className={`flex items-center gap-1.5 rounded-full py-1 pl-1 pr-3 ${className}`}>
      <Icon name={icon} className="size-7" />
      <span className="sr-only">{label}:</span>
      <span className="text-xl font-extrabold tabular-nums">{formatNumber(value)}</span>
    </div>
  );
}

interface ActionDockProps {
  onBuild: () => void;
  /** Toggles demolish mode; `demolishing` highlights the button while it is on. */
  onDemolish: () => void;
  demolishing: boolean;
  onStock: () => void;
  onSettings: () => void;
}

/** Column of the main actions at the left edge, under the HUD: build, demolish, stock, settings. */
export function ActionDock({ onBuild, onDemolish, demolishing, onStock, onSettings }: ActionDockProps) {
  return (
    <nav className="pointer-events-auto absolute left-2 top-2 flex flex-col gap-2.5">
      <DockButton icon="build" label={t('hud.build')} onClick={onBuild} />
      <DockButton
        icon="demolish"
        label={t('hud.demolish')}
        onClick={onDemolish}
        variant={demolishing ? 'danger' : 'plain'}
        pressed={demolishing}
      />
      <DockButton icon="stock" label={t('hud.stock')} onClick={onStock} />
      <DockButton icon="settings" label={t('hud.settings')} onClick={onSettings} />
    </nav>
  );
}

function DockButton({
  icon,
  label,
  onClick,
  variant = 'plain',
  pressed,
}: {
  icon: IconName;
  label: string;
  onClick: () => void;
  variant?: 'plain' | 'danger';
  /** Set only on a toggle (demolish). */
  pressed?: boolean;
}): ReactNode {
  return (
    <Button onClick={onClick} variant={variant} pressed={pressed} shape="dock" className="w-22">
      <span className={`grid size-10 place-items-center rounded-full ${variant === 'danger' ? 'bg-white' : 'bg-mint'}`}>
        <Icon name={icon} className="size-7" />
      </span>
      <span className="text-xs">{label}</span>
    </Button>
  );
}
