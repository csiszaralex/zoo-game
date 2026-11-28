import { useMemo } from 'react';
import { ALL_SPECIES, ALL_STOCK, type StockItem } from '../data';
import { xpToNext } from '../game';
import { defName, formatNumber, t } from '../i18n/t';
import { useGameStore } from '../store/gameStore';
import { Button } from './Button';

interface HudProps {
  onBuild: () => void;
  /** Toggles demolish mode; `demolishing` highlights the button while it is on. */
  onDemolish: () => void;
  demolishing: boolean;
  onStock: () => void;
  onSettings: () => void;
}

/** Stock items the player can use at this level: the feed of every unlocked species, plus water. */
function relevantStock(level: number): StockItem[] {
  const used = new Set<StockItem>(['water']);
  for (const s of ALL_SPECIES) if (s.unlockLevel <= level) used.add(s.feed);
  return ALL_STOCK.map((s) => s.id).filter((id) => used.has(id));
}

/** Top bar: coins, premium, level with XP bar, a short stock summary, and the stock, build, demolish and settings buttons. */
export function Hud({ onBuild, onDemolish, demolishing, onStock, onSettings }: HudProps) {
  const coins = useGameStore((s) => s.state.coins);
  const premium = useGameStore((s) => s.state.premium);
  const level = useGameStore((s) => s.state.level);
  const xp = useGameStore((s) => s.state.xp);
  const stock = useGameStore((s) => s.state.stock);
  const next = xpToNext(level);
  const items = useMemo(() => relevantStock(level), [level]);

  return (
    <div className="pointer-events-auto absolute inset-x-2 top-2 flex flex-wrap items-center gap-2 rounded-xl bg-white/85 p-2 text-stone-800 shadow-md backdrop-blur">
      <Stat label={t('hud.coins')} value={coins} />
      <Stat label={t('hud.premium')} value={premium} />
      <div className="flex min-w-40 flex-col px-2">
        <span className="text-sm font-semibold">{t('hud.level', { level })}</span>
        <div className="h-2 w-full overflow-hidden rounded-full bg-stone-200">
          <div className="h-full bg-amber-500" style={{ width: `${Math.min(100, (xp / next) * 100)}%` }} />
        </div>
        <span className="text-xs text-stone-500">{t('hud.xp', { xp, next })}</span>
      </div>
      <div className="flex flex-wrap gap-3 px-2 text-sm">
        {items.map((id) => (
          <span key={id}>
            {t('common.amount', { amount: stock[id], item: defName('stock', id) })}
          </span>
        ))}
      </div>
      <div className="ml-auto flex gap-2">
        <Button onClick={onStock}>{t('hud.stock')}</Button>
        <Button onClick={onBuild}>{t('hud.build')}</Button>
        <Button onClick={onDemolish} active={demolishing}>
          {t('hud.demolish')}
        </Button>
        <Button onClick={onSettings}>{t('hud.settings')}</Button>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col px-2">
      <span className="text-xs text-stone-500">{label}</span>
      <span className="text-lg font-bold tabular-nums">{formatNumber(value)}</span>
    </div>
  );
}
