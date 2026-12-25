import { getShop } from '../data';
import type { ShopObj } from '../game';
import { defName, t, type HuKey } from '../i18n/t';
import { useGameStore } from '../store/gameStore';
import { durationText, whenText } from './animalInfo';
import { Button } from './Button';
import { Price } from './Cards';
import { blockedReason, runCommand } from './command';
import { defIcon } from './icons';
import { Fact, Panel } from './Panel';
import { shopInfo } from './shopInfo';
import { useNow } from './useNow';

/** Panel of a shop: what it earns, when its next coins come and when it is full, collecting what waits, selling it. */
export function ShopPanel({ shopId, onClose }: { shopId: number; onClose: () => void }) {
  const state = useGameStore((s) => s.state);
  const at = useNow();
  const shop = state.objects.find((o): o is ShopObj => o.id === shopId && o.kind === 'shop');
  // App closes the panel once the shop is gone; until then render nothing.
  if (!shop) return null;

  const { earn, periodMs, resale } = getShop(shop.defId);
  const { coinsPerHour, pending, times } = shopInfo(state, shop, at);
  const sellCmd = { type: 'sell', id: shop.id } as const;

  return (
    <Panel title={defName('shop', shop.defId)} icon={defIcon('shop', shop.defId)} onClose={onClose}>
      <p className="text-sm font-semibold text-ink-soft">{t(`desc.shop.${shop.defId}` as HuKey)}</p>
      {!times && <p className="rounded-card bg-sun-soft p-2.5 text-sm font-semibold">{t('error.notConnected')}</p>}
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-card bg-mint/60 p-2.5 text-sm ring-1 ring-edge">
        <Fact label={t('shopPanel.income')}>{t('shopPanel.perHour', { coins: Math.round(coinsPerHour) })}</Fact>
        <Fact label={t('shopPanel.portion')}>{t('build.earns', { coins: earn, period: durationText(periodMs) })}</Fact>
        {times && times.nextMs !== null && <Fact label={t('shopPanel.next')}>{whenText(times.nextMs)}</Fact>}
        {times && <Fact label={t('shopPanel.full')}>{times.fullMs > 0 ? whenText(times.fullMs) : t('shopPanel.isFull')}</Fact>}
      </dl>
      {pending > 0 && (
        <Button variant="primary" onClick={() => runCommand({ type: 'collect', target: shop.id })}>
          <span className="flex items-center gap-1.5">
            {t('shopPanel.collect')}
            <Price coins={pending} gain />
          </span>
        </Button>
      )}
      <Button variant="danger" onClick={() => runCommand(sellCmd)} reason={blockedReason(state, sellCmd, at)}>
        <span className="flex items-center gap-1.5">
          {t('shopPanel.sell')}
          {/* A sale pays the coins waiting in the shop too (sell). */}
          <Price coins={resale + pending} gain />
        </span>
      </Button>
    </Panel>
  );
}
