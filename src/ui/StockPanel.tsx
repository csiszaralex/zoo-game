import { ALL_STOCK } from '../data';
import { stockCost } from '../game';
import { defName, t } from '../i18n/t';
import { useGameStore } from '../store/gameStore';
import { Button } from './Button';
import { blockedReason, runCommand } from './command';
import { Panel } from './Panel';

/** Amounts offered per purchase. */
const BUY_AMOUNTS = [10, 50] as const;

/** Every stock item with amount / capacity and buy buttons, disabled with the reason buyStock would give. */
export function StockPanel({ onClose }: { onClose: () => void }) {
  const state = useGameStore((s) => s.state);

  return (
    <Panel title={t('stockPanel.title')} onClose={onClose}>
      {ALL_STOCK.map((def) => (
        <div key={def.id} className="flex flex-col gap-1 border-b border-stone-200 pb-2">
          <div className="flex justify-between">
            <span className="font-semibold">{defName('stock', def.id)}</span>
            <span className="tabular-nums">
              {t('stockPanel.amount', { amount: state.stock[def.id], capacity: def.baseCapacity })}
            </span>
          </div>
          <div className="flex gap-2">
            {BUY_AMOUNTS.map((amount) => {
              const cmd = { type: 'buyStock', item: def.id, amount } as const;
              return (
                <Button
                  key={amount}
                  className="flex-1"
                  onClick={() => runCommand(cmd)}
                  reason={blockedReason(state, cmd)}
                >
                  {t('stockPanel.buy', { amount, cost: stockCost(def.id, amount) })}
                </Button>
              );
            })}
          </div>
        </div>
      ))}
    </Panel>
  );
}
