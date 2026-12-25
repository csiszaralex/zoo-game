import { useEffect } from 'react';
import { ALL_GENES } from '../data';
import { albumOf, findAnimal, type GameState } from '../game';
import { defName, t } from '../i18n/t';
import { useGameStore } from '../store/gameStore';
import { Portrait, TrophyPortrait } from './Cards';
import { dismissCelebration, recordCelebration, useCelebrationStore, type Celebration } from './celebration';
import { ConfettiBurst } from './ConfettiBurst';
import { Dialog } from './Dialog';
import { useLevelUpStore } from './levelUp';
import { variantName } from './variantName';

/** Celebrates each new colour variant and each finished page of the animal book, one after the other; a level-up and the away card go first. */
export function CelebrationDialog() {
  const next = useCelebrationStore((s) => s.queue[0]);
  const state = useGameStore((s) => s.state);
  const busy = useGameStore((s) => s.away !== null);
  const levelUp = useLevelUpStore((s) => s.summary !== null);
  useEffect(() => useGameStore.getState().subscribeEvents((e) => recordCelebration(useGameStore.getState().state, e)), []);

  if (!next || busy || levelUp) return null;
  const { key, title, badge, picture, name, text } = partsOf(next, state);
  return (
    <Dialog
      key={key}
      id="celebration-title"
      title={title}
      badge={<p className="text-sm font-bold">{badge}</p>}
      okLabel={t('levelUp.ok')}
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
