import { useState, type ReactNode } from 'react';
import { CENTRE_SLOT_KINDS, getCentre, nextCentreSlot } from '../data';
import { findAnimal, parkRules, type CentreObj, type GameState } from '../game';
import { defName, t } from '../i18n/t';
import { useGameStore } from '../store/gameStore';
import { durationText } from './animalInfo';
import { Button } from './Button';
import { geneTestCandidates, nurseryCandidates, pairOffers, type CentreCandidate, type PairOffer } from './centreInfo';
import { Price } from './Cards';
import { blockedReason, runCommand } from './command';
import { FinishNow } from './FinishNow';
import { Icon } from './Icon';
import { KIND_ICON } from './icons';
import { Panel, PanelSection } from './Panel';
import { useNow } from './useNow';
import { kindName, variantName } from './variantName';

/** How many rows a list of the panel shows before it is unfolded. */
const FIRST_ROWS = 4;

/**
 * Panel of the breeding centre: its places with the animal in each and the time left, who could go into a free one, the
 * next place to buy, the pairs of the whole zoo, and selling the centre. A pairing itself starts on the animal's sheet
 * (AnimalPanel), where its cost and the family tie are in sight.
 */
export function CentrePanel({ centreId, onOpenAnimal, onClose }: { centreId: number; onOpenAnimal: (habitatId: number, animalId: number) => void; onClose: () => void }) {
  const state = useGameStore((s) => s.state);
  const at = useNow();
  const centre = state.objects.find((o): o is CentreObj => o.id === centreId && o.kind === 'centre');
  // App closes the panel once the centre is gone; until then render nothing.
  if (!centre) return null;

  const offers = CENTRE_SLOT_KINDS.flatMap((kind) => {
    const next = nextCentreSlot(centre.slots, kind);
    return next ? [{ next, cmd: { type: 'buyCentreSlot', centreId: centre.id, kind } as const }] : [];
  });
  const isFree = (kind: CentreObj['slots'][number]['kind']) => centre.slots.some((s) => s.kind === kind && !s.job);
  const sellCmd = { type: 'sell', id: centre.id } as const;

  return (
    <Panel title={t('centre.title')} icon={KIND_ICON.centre} onClose={onClose}>
      <PanelSection>
        {centre.slots.map((slot, i) => {
          const { job } = slot;
          const animal = job ? findAnimal(state, job.animalId)?.animal : undefined;
          return (
            <div key={i} className="flex flex-col gap-2 rounded-card bg-mint/60 p-2.5 text-sm ring-1 ring-edge">
              <div className="flex items-center gap-2">
                <span className="font-extrabold">{t(`centre.${slot.kind}`)}</span>
                <span className="flex-1 text-right font-semibold text-ink-soft">{job ? durationText(job.endsAt - at) : t('centre.free')}</span>
                {job && animal && <Button onClick={() => onOpenAnimal(job.habitatId, animal.id)}>{animal.name}</Button>}
              </div>
              {job && <FinishNow state={state} what="centre" habitatId={job.habitatId} animalId={job.animalId} endsAt={job.endsAt} at={at} />}
            </div>
          );
        })}
      </PanelSection>

      {isFree('nursery') && (
        <Rows title={t('centre.cubs')} none={t('centre.noCub')}>
          {nurseryCandidates(state, at).map((c) => (
            <Send key={c.animal.id} state={state} type="startNursery" candidate={c} note={t('centre.saves', { time: durationText(c.saved) })} at={at} />
          ))}
        </Rows>
      )}
      {isFree('geneTest') && (
        <Rows title={t('centre.testable')} none={t('centre.noTest')}>
          {geneTestCandidates(state).map((c) => (
            <Send key={c.animal.id} state={state} type="startGeneTest" candidate={c} note={c.mayCarry ? t('centre.mayCarry') : t('centre.takes', { time: durationText(parkRules(state).geneTestMs) })} at={at} />
          ))}
        </Rows>
      )}

      {offers.map(({ next, cmd }) => (
        <Button key={next.kind} onClick={() => runCommand(cmd)} reason={blockedReason(state, cmd, at)}>
          <span className="flex items-center gap-1.5">
            <Icon name={KIND_ICON.centre} className="size-5" />
            {t('centre.buySlot', { kind: t(`centre.${next.kind}`) })}
            <Price coins={next.cost} />
          </span>
        </Button>
      ))}

      <Rows title={t('centre.breeding')} hint={t('centre.breedingHint')} none={t('centre.noPair')}>
        {pairOffers(state, at).map((o) => (
          <Pair key={o.habitat.id} offer={o} onOpen={() => onOpenAnimal(o.habitat.id, o.male.id)} />
        ))}
      </Rows>

      <Button variant="danger" onClick={() => runCommand(sellCmd)} reason={blockedReason(state, sellCmd, at)}>
        <span className="flex items-center gap-1.5">
          {t('centre.sell')}
          <Price coins={getCentre(centre.defId).resale} gain />
        </span>
      </Button>
    </Panel>
  );
}

/** A list of the panel: its first rows, and the rest once unfolded; `none` stands in place of an empty one. */
function Rows({ title, hint, none, children }: { title: string; hint?: string; none: string; children: ReactNode[] }) {
  const [unfolded, setUnfolded] = useState(false);
  return (
    <PanelSection title={title}>
      {children.length === 0 ? <p className="text-sm font-semibold text-ink-soft">{none}</p> : hint && <p className="text-xs font-semibold text-ink-soft">{hint}</p>}
      {unfolded ? children : children.slice(0, FIRST_ROWS)}
      {children.length > FIRST_ROWS && (
        <Button expanded={unfolded} onClick={() => setUnfolded(!unfolded)}>
          {unfolded ? t('centre.less') : t('centre.all', { count: children.length })}
        </Button>
      )}
    </PanelSection>
  );
}

/** Sends an animal into a free place of the centre. */
function Send({ state, type, candidate, note, at }: { state: GameState; type: 'startNursery' | 'startGeneTest'; candidate: CentreCandidate; note: string; at: number }) {
  const { habitatId, animal, fee } = candidate;
  const cmd = { type, habitatId, animalId: animal.id } as const;
  return (
    <Button onClick={() => runCommand(cmd)} reason={blockedReason(state, cmd, at)}>
      <span className="flex w-full flex-col gap-0.5 text-left">
        <span className="flex items-center gap-1.5">
          <span className="flex-1 font-bold">
            {animal.name} <span className="font-semibold text-ink-soft">({kindName(animal)})</span>
          </span>
          <Price coins={fee} className="text-sm" />
        </span>
        <span className="text-xs font-semibold text-ink-soft">{note}</span>
      </span>
    </Button>
  );
}

/** The best pair of a habitat; it opens the male's sheet, where the pairing starts. */
function Pair({ offer: { male, female, chance, variants, fee, error }, onOpen }: { offer: PairOffer; onOpen: () => void }) {
  return (
    <Button onClick={onOpen}>
      <span className="flex w-full flex-col gap-0.5 text-left">
        <span className="flex items-center gap-1.5">
          <span className="flex-1 font-bold">
            {male.name} + {female.name} <span className="font-semibold text-ink-soft">({defName('species', male.speciesId)})</span>
          </span>
          <Price coins={fee} className="text-sm" />
        </span>
        <span className="text-xs font-semibold text-ink-soft">{t('animalPanel.chance', { percent: Math.round(chance * 100) })}</span>
        {variants.map(({ gene, chance: ofCub }) => (
          <span key={gene.id} className="text-xs font-bold text-leaf">
            {t('animalPanel.variantChance', { variant: variantName(gene.id), percent: Math.round(ofCub * 1000) / 10 })}
          </span>
        ))}
        {error && <span className="text-xs font-bold text-berry">{t(`error.${error}`)}</span>}
      </span>
    </Button>
  );
}
