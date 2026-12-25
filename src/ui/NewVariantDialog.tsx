import { useEffect } from 'react';
import { ALL_GENES } from '../data';
import { albumOf, findAnimal } from '../game';
import { t } from '../i18n/t';
import { useGameStore } from '../store/gameStore';
import { Portrait } from './Cards';
import { ConfettiBurst } from './ConfettiBurst';
import { Dialog } from './Dialog';
import { useLevelUpStore } from './levelUp';
import { dismissNewVariant, recordNewVariant, useNewVariantStore } from './newVariant';
import { variantName } from './variantName';

/** Celebrates each colour variant the zoo has for the first time, one after the other; a level-up and the away card go first. */
export function NewVariantDialog() {
  const next = useNewVariantStore((s) => s.queue[0]);
  const state = useGameStore((s) => s.state);
  const busy = useGameStore((s) => s.away !== null);
  const levelUp = useLevelUpStore((s) => s.summary !== null);
  useEffect(() => useGameStore.getState().subscribeEvents((e) => recordNewVariant(useGameStore.getState().state, e)), []);

  if (!next || busy || levelUp) return null;
  return (
    <Dialog
      key={next.gene}
      id="new-variant-title"
      title={variantName(next.gene)}
      badge={<p className="text-sm font-bold">{t('newVariant.title')}</p>}
      okLabel={t('levelUp.ok')}
      onClose={dismissNewVariant}
      over={<ConfettiBurst />}
    >
      <div className="flex flex-col items-center gap-3 text-center">
        <Portrait id={next.gene} className="size-48" />
        <p className="text-lg font-extrabold">{findAnimal(state, next.animalId)?.animal.name}</p>
        <p className="text-sm font-semibold text-ink-soft">
          {t('newVariant.count', { count: albumOf(state).variants.size, all: ALL_GENES.length })}
        </p>
      </div>
    </Dialog>
  );
}
