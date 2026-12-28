import { useEffect, useRef } from 'react';
import { ALL_STOCK, STOCK_PACKS, stockDiscountPercent, type StockItem } from '../data';
import { knownStock, lowStock } from './relevantStock';
import { fillCost, missingStock, stockCapacity, stockCost, type GameState } from '../game';
import { defName, t } from '../i18n/t';
import { useGameStore } from '../store/gameStore';
import { Button } from './Button';
import { Price } from './Cards';
import { blockedReason, runCommand } from './command';
import { usePointed } from './firstSteps';
import { Icon } from './Icon';
import { stockIcon } from './icons';
import { Panel } from './Panel';
import { stockCapacityLine } from './valueInfo';

/** Filling all at once is offered from this many items on: before that it saves no clicks, and a new player would spend nearly every coin on it. */
const FILL_ALL_FROM = 3;

/**
 * Every stock item with icon, fill bar, amount / capacity (and where the capacity comes from) and a buy button per
 * STOCK_PACKS (with its discount), disabled with the reason buyStock would give, and one that fills it to the capacity.
 * On top a button that fills them all (FillAllButton).
 * The `focus` item (a HUD stock pill was clicked) is scrolled into view and ringed.
 */
export function StockPanel({ focus, onClose }: { focus?: StockItem; onClose: () => void }) {
  const state = useGameStore((s) => s.state);
  const focused = useRef<HTMLDivElement>(null);
  const pointed: Partial<Record<StockItem, boolean>> = { grass: usePointed('stock:grass'), water: usePointed('stock:water') };
  // Food no buyable animal eats yet stays hidden (unless the stock already holds some).
  const known = knownStock(state);
  const low = lowStock(state);
  useEffect(() => {
    focused.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [focus]);

  return (
    <Panel title={t('stockPanel.title')} icon="stock" onClose={onClose}>
      {known.length >= FILL_ALL_FROM && <FillAllButton state={state} items={known} />}
      {ALL_STOCK.filter((def) => known.includes(def.id)).map((def) => {
        const amount = state.stock[def.id];
        const capacity = stockCapacity(state, def.id);
        const room = capacity - amount;
        return (
          <div
            key={def.id}
            ref={def.id === focus ? focused : undefined}
            className={`flex flex-col gap-2 rounded-card bg-mint/60 p-2.5 ${def.id === focus ? 'ring-3 ring-sun' : 'ring-1 ring-edge'}`}
          >
            <div className="flex items-center gap-2.5">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white ring-1 ring-edge">
                <Icon name={stockIcon(def.id)} className="size-7" />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                {/* The capacity line wraps as a whole under the name when the row is too narrow for both. */}
                <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                  <span className="font-extrabold">{defName('stock', def.id)}</span>
                  <span className="text-sm font-bold whitespace-nowrap tabular-nums text-ink-soft">
                    {stockCapacityLine(state, def.id)}
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-white ring-1 ring-edge">
                  <div
                    className="h-full rounded-full bg-leaf"
                    style={{ width: `${Math.min(100, (amount / capacity) * 100)}%` }}
                  />
                </div>
              </div>
            </div>
            {low.has(def.id) && <p className="text-xs font-bold text-berry-dark">{t('stockPanel.low')}</p>}
            <div className="flex gap-2">
              {STOCK_PACKS.map(({ amount: n, discountPercent }, i) => {
                const cmd = { type: 'buyStock', item: def.id, amount: n } as const;
                return (
                  <Button key={n} shape="tab" className="flex-1" pointed={i === 0 && pointed[def.id]} onClick={() => runCommand(cmd)} reason={blockedReason(state, cmd)}>
                    <span className="flex flex-col items-center">
                      <span className="flex items-baseline gap-1 whitespace-nowrap">
                        {t('stockPanel.buy', { amount: n })}
                        <Discount percent={discountPercent} />
                      </span>
                      <Price coins={stockCost(def.id, n)} className="text-xs" />
                    </span>
                  </Button>
                );
              })}
            </div>
            {room > 0 ? <FillButton state={state} item={def.id} amount={room} /> : <Button onClick={() => {}} disabled>{t('stockPanel.full')}</Button>}
          </div>
        );
      })}
    </Panel>
  );
}

function Discount({ percent }: { percent: number }) {
  if (percent === 0) return null;
  return <span className="text-xs text-leaf">{t('stockPanel.discount', { percent })}</span>;
}

/** Fills every item at once. When the coins are too few for all it buys nothing, and says how many are missing. */
function FillAllButton({ state, items }: { state: GameState; items: readonly StockItem[] }) {
  if (missingStock(state, items).length === 0) {
    return (
      <Button onClick={() => {}} disabled>
        {t('stockPanel.allFull')}
      </Button>
    );
  }
  const cost = fillCost(state, items);
  const short = Math.ceil(cost - state.coins);
  return (
    <Button variant="primary" onClick={() => runCommand({ type: 'fillStock', items })} reason={short > 0 ? t('stockPanel.short', { coins: short }) : null}>
      <span className="flex items-center gap-2 whitespace-nowrap">
        {t('stockPanel.fillAll')}
        <Price coins={cost} />
      </span>
    </Button>
  );
}

/** Buys what is missing to the capacity, with the discount that amount earns. */
function FillButton({ state, item, amount }: { state: GameState; item: StockItem; amount: number }) {
  const cmd = { type: 'buyStock', item, amount } as const;
  return (
    <Button onClick={() => runCommand(cmd)} reason={blockedReason(state, cmd)}>
      <span className="flex items-center gap-2 whitespace-nowrap">
        {t('stockPanel.fill', { amount })}
        <Discount percent={stockDiscountPercent(amount)} />
        <Price coins={stockCost(item, amount)} className="text-xs" />
      </span>
    </Button>
  );
}
