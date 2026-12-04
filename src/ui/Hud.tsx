import { useMemo, useState, type ReactNode } from 'react';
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

/** Look of the level details box under the badge. */
const BOX = 'pointer-events-auto rounded-board bg-board/90 p-1.5 text-ink shadow-board ring-1 ring-edge backdrop-blur';

/** Every pill in the top row floats on its own over the scene: no box around them, a shadow and an edge each. */
const PILL = 'pointer-events-auto flex items-center rounded-full text-ink shadow-board ring-1 ring-edge';

/**
 * Top row floating over the scene: the feed stock pills on the left, the level badge in the middle, the coin and
 * premium pills on the right. The gaps between them let clicks through to the scene. The pills wrap inside their
 * column on narrow screens.
 */
export function Hud({ onStockItem }: { onStockItem: (item: StockItem) => void }) {
  return (
    <div className="pointer-events-none grid grid-cols-[1fr_auto_1fr] items-start gap-2 p-2">
      <StockBox onPick={onStockItem} />
      <LevelBadge />
      <MoneyBox />
    </div>
  );
}

/** The stock of every feed in use, one pill each; a click opens the stock panel at that item (`onPick`). */
function StockBox({ onPick }: { onPick: (item: StockItem) => void }) {
  const level = useGameStore((s) => s.state.level);
  const stock = useGameStore((s) => s.state.stock);
  const items = useMemo(() => relevantStock(level), [level]);
  return (
    <ul className="flex flex-wrap gap-1.5 justify-self-start">
      {items.map((id) => (
        <li key={id} className="pointer-events-auto">
          <Button
            onClick={() => onPick(id)}
            variant="bare"
            shape="pill"
            label={t('hud.stockItem', { item: defName('stock', id), amount: formatNumber(stock[id]) })}
          >
            <span className={`${PILL} gap-1 bg-mint py-1 pl-1.5 pr-2.5 text-sm font-bold tabular-nums`}>
              <Icon name={stockIcon(id)} />
              {formatNumber(stock[id])}
            </span>
          </Button>
        </li>
      ))}
    </ul>
  );
}

/** Radius of the XP ring around the level badge, in its 48x48 viewBox; the stroke stays inside the badge. */
const RING_R = 21;
const RING_LENGTH = 2 * Math.PI * RING_R;

/** The level in a round badge ringed by the XP progress; a click shows the level and the XP under it. */
function LevelBadge() {
  const level = useGameStore((s) => s.state.level);
  const xp = useGameStore((s) => s.state.xp);
  const next = xpToNext(level);
  const share = Math.min(1, xp / next);
  const [open, setOpen] = useState(false);
  return (
    <div className="pointer-events-auto relative flex flex-col items-center">
      <Button
        onClick={() => setOpen((o) => !o)}
        variant="primary"
        shape="badge"
        expanded={open}
        label={t('hud.level', { level })}
        className="relative size-12"
      >
        <svg viewBox="0 0 48 48" className="absolute inset-0 size-full -rotate-90" aria-hidden>
          <circle cx="24" cy="24" r={RING_R} fill="none" strokeWidth="4" className="stroke-white/35" />
          <circle
            cx="24"
            cy="24"
            r={RING_R}
            fill="none"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={RING_LENGTH}
            strokeDashoffset={RING_LENGTH * (1 - share)}
            className="stroke-xp"
          />
        </svg>
        <span aria-hidden className="text-xl font-extrabold">
          {level}
        </span>
      </Button>
      {open && (
        <div className={`${BOX} absolute top-full mt-2 flex w-40 flex-col gap-1 px-2.5 py-2`}>
          <span className="text-sm font-extrabold">{t('hud.level', { level })}</span>
          <div className="flex items-center gap-1">
            <Icon name="xp" className="size-4" />
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-xp/15">
              <div className="h-full rounded-full bg-xp" style={{ width: `${share * 100}%` }} />
            </div>
          </div>
          <span className="text-xs font-semibold text-ink-soft tabular-nums">{t('hud.xp', { xp, next })}</span>
        </div>
      )}
    </div>
  );
}

/** Coins and premium, one pill each. */
function MoneyBox() {
  const coins = useGameStore((s) => s.state.coins);
  const premium = useGameStore((s) => s.state.premium);
  return (
    <div className="flex flex-wrap justify-end gap-1.5 justify-self-end">
      <Currency icon="coin" label={t('hud.coins')} value={coins} className="bg-sun-soft" />
      <Currency icon="premium" label={t('hud.premium')} value={premium} className="bg-gem-soft" />
    </div>
  );
}

function Currency({ icon, label, value, className }: { icon: IconName; label: string; value: number; className: string }) {
  return (
    <div title={label} className={`${PILL} gap-1.5 py-1 pl-1 pr-3 ${className}`}>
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

/**
 * Column of the main actions at the left edge, under the stock box: build, demolish, stock, settings. The column is as
 * wide as its widest button and the others stretch to it.
 */
export function ActionDock({ onBuild, onDemolish, demolishing, onStock, onSettings }: ActionDockProps) {
  return (
    <nav className="pointer-events-auto absolute left-2 top-0 flex flex-col items-stretch gap-2">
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
    <Button onClick={onClick} variant={variant} pressed={pressed} shape="dock">
      <span className={`grid size-8 place-items-center rounded-full ${variant === 'danger' ? 'bg-white' : 'bg-mint'}`}>
        <Icon name={icon} className="size-6" />
      </span>
      <span className="text-xs">{label}</span>
    </Button>
  );
}
