import { AREA_SHOP_TILES, getArea, type AreaId } from '../data';
import { parkRules } from '../game';
import { defName, t } from '../i18n/t';
import { useGameStore } from '../store/gameStore';
import { Price } from './Cards';
import { blockedReason, runCommand } from './command';
import { Dialog } from './Dialog';
import { DefPicture } from './Icon';

/** Asks whether to buy an area beside the plot: what it is, what it gives, its price, and that it is for good. */
export function AreaDialog({ area, onClose }: { area: AreaId; onClose: () => void }) {
  const state = useGameStore((s) => s.state);
  const { width, height, cost, unlockLevel } = getArea(area);
  const cmd = { type: 'buyArea', area } as const;
  const locked = state.level < unlockLevel ? t('build.unlockAt', { level: unlockLevel }) : null;
  return (
    <Dialog
      id="area-title"
      title={defName('area', area)}
      badge={<p className="text-sm font-bold">{t('area.badge')}</p>}
      okLabel={t('area.later')}
      onClose={onClose}
      action={{
        label: t('area.buy'),
        reason: locked ?? blockedReason(state, cmd),
        onClick: () => {
          if (runCommand(cmd)) onClose();
        },
      }}
    >
      <div className="flex flex-col items-center gap-3 text-center">
        <DefPicture kind="area" id={area} className="size-28" />
        <p className="text-sm font-semibold">{t(`desc.area.${area}`)}</p>
        <p className="text-sm font-semibold text-ink-soft">
          {t('area.gives', { long: Math.max(width, height), wide: Math.min(width, height), shops: AREA_SHOP_TILES })}
        </p>
        <p className="text-sm font-semibold text-ink-soft">{t('area.landscape', { pct: Math.round(parkRules(state).landscapeBonus * 100) })}</p>
        <Price coins={cost} />
      </div>
    </Dialog>
  );
}
