import { useEffect } from 'react';
import { ALL_GENES } from '../data';
import { albumOf, findAnimal, type GameState } from '../game';
import { defName, t } from '../i18n/t';
import { useGameStore } from '../store/gameStore';
import { AnimalPortrait, Portrait, TrophyPortrait } from './Cards';
import { dismissCelebration, recordCelebration, useCelebrationStore, type Celebration } from './celebration';
import { ConfettiBurst } from './ConfettiBurst';
import { Dialog } from './Dialog';
import { variantName } from './variantName';

/** Celebrates the first cub (before the level-ups it brings), each new colour variant and each finished page of the animal book, one after the other. */
export function CelebrationDialog({ onOpenAnimal }: { onOpenAnimal: (habitatId: number, animalId: number) => void }) {
  const next = useCelebrationStore((s) => s.queue[0]);
  const state = useGameStore((s) => s.state);
  useEffect(() => useGameStore.getState().subscribeEvents((e) => recordCelebration(useGameStore.getState().state, e)), []);

  if (!next) return null;
  const { key, title, badge, picture, name, text } = partsOf(next, state);
  const found = next.kind === 'firstCub' ? findAnimal(state, next.animalId) : undefined;
  const cub = found?.habitatId != null ? { animal: found.animal, habitatId: found.habitatId } : null;
  return (
    <Dialog
      key={key}
      id={next.kind === 'firstCub' ? 'first-cub' : 'celebration'}
      title={title}
      badge={badge && <p className="text-sm font-bold">{badge}</p>}
      okLabel={t('levelUp.ok')}
      action={
        cub ? {
          label: t('firstCub.open'),
          reason: null,
          onClick: () => {
            dismissCelebration();
            onOpenAnimal(cub.habitatId, cub.animal.id);
          },
        } : undefined
      }
      onClose={dismissCelebration}
      over={<ConfettiBurst />}
    >
      <div className="flex flex-col items-center gap-3 text-center">
        {picture}
        {name && <p className="text-lg font-extrabold">{name}</p>}
        <p className="text-sm font-semibold text-ink-soft">{text}</p>
      </div>
    </Dialog>
  );
}

function partsOf(c: Celebration, state: GameState) {
  if (c.kind === 'firstCub') {
    const cub = findAnimal(state, c.animalId)?.animal;
    return {
      key: 'firstCub',
      title: t('firstCub.title'),
      badge: cub ? defName('species', cub.speciesId) : null,
      picture: cub && <AnimalPortrait animal={cub} className="size-48" />,
      name: cub?.name,
      text: t('firstCub.text'),
    };
  }
  if (c.kind === 'variant') {
    return {
      key: c.gene,
      title: variantName(c.gene),
      badge: t('newVariant.title'),
      picture: <Portrait id={c.gene} className="size-48" />,
      name: findAnimal(state, c.animalId)?.animal.name,
      text: t('newVariant.count', { count: albumOf(state).variants.size, all: ALL_GENES.length }),
    };
  }
  return {
    key: `page:${c.speciesId}`,
    title: defName('trophy', c.speciesId),
    badge: t('pageDone.title', { species: defName('species', c.speciesId) }),
    picture: <TrophyPortrait speciesId={c.speciesId} className="size-48" />,
    name: undefined,
    text: t('pageDone.text'),
  };
}
