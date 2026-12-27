import { CENTRE_SLOT_KINDS, getCentre, nextCentreSlot } from '../data';
import { findAnimal, type CentreObj } from '../game';
import { t } from '../i18n/t';
import { useGameStore } from '../store/gameStore';
import { durationText } from './animalInfo';
import { Button } from './Button';
import { Price } from './Cards';
import { blockedReason, runCommand } from './command';
import { FinishNow } from './FinishNow';
import { Icon } from './Icon';
import { KIND_ICON } from './icons';
import { Panel, PanelSection } from './Panel';
import { useNow } from './useNow';

/**
 * Panel of the breeding centre: its places with the animal in each and the time left, the next place to buy, and
 * selling the centre. Cubs are sent to the nursery and animals to the gene test from their own sheets (AnimalPanel).
 */
export function CentrePanel({ centreId, onClose }: { centreId: number; onClose: () => void }) {
  const state = useGameStore((s) => s.state);
  const at = useNow();
  const centre = state.objects.find((o): o is CentreObj => o.id === centreId && o.kind === 'centre');
  // App closes the panel once the centre is gone; until then render nothing.
  if (!centre) return null;

  const offers = CENTRE_SLOT_KINDS.flatMap((kind) => {
    const next = nextCentreSlot(centre.slots, kind);
    return next ? [{ next, cmd: { type: 'buyCentreSlot', centreId: centre.id, kind } as const }] : [];
  });
  const sellCmd = { type: 'sell', id: centre.id } as const;

  return (
    <Panel title={t('centre.title')} icon={KIND_ICON.centre} onClose={onClose}>
      <PanelSection>
        {centre.slots.map((slot, i) => {
          const animal = slot.job ? findAnimal(state, slot.job.animalId)?.animal : undefined;
          return (
            <div key={i} className="flex flex-col gap-2 rounded-card bg-mint/60 p-2.5 text-sm ring-1 ring-edge">
              <div className="flex items-center gap-2">
                <span className="font-extrabold">{t(`centre.${slot.kind}`)}</span>
                <span className="flex-1 text-right font-semibold text-ink-soft">
                  {slot.job ? `${animal?.name ?? ''} · ${durationText(slot.job.endsAt - at)}` : t('centre.free')}
                </span>
              </div>
              {slot.job && <FinishNow state={state} what="centre" habitatId={slot.job.habitatId} animalId={slot.job.animalId} endsAt={slot.job.endsAt} at={at} />}
            </div>
          );
        })}
      </PanelSection>

      {offers.map(({ next, cmd }) => (
        <Button key={next.kind} onClick={() => runCommand(cmd)} reason={blockedReason(state, cmd, at)}>
          <span className="flex items-center gap-1.5">
            <Icon name={KIND_ICON.centre} className="size-5" />
            {t('centre.buySlot', { kind: t(`centre.${next.kind}`) })}
            <Price coins={next.cost} />
          </span>
        </Button>
      ))}

      <Button variant="danger" onClick={() => runCommand(sellCmd)} reason={blockedReason(state, sellCmd, at)}>
        <span className="flex items-center gap-1.5">
          {t('centre.sell')}
          <Price coins={getCentre(centre.defId).resale} gain />
        </span>
      </Button>
    </Panel>
  );
}
