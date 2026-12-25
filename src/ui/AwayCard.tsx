import { useEffect, useState } from 'react';
import type { CareType } from '../data';
import { t } from '../i18n/t';
import { now, useGameStore, type Away } from '../store/gameStore';
import { Button } from './Button';
import { AnimalPortrait, Price } from './Cards';
import { runCommand } from './command';
import { Dialog } from './Dialog';
import { Icon } from './Icon';
import { useLevelUpStore } from './levelUp';
import { sweepIcon } from './sweep';
import { useNow } from './useNow';
import { kindName } from './variantName';
import { awayAnimals, awayTip, lastSeenText, waitingCoins } from './whileAway';

/** More animals than this in one list of the card are summed up; the sum takes the last place of the two columns. */
const MAX_ANIMALS = 5;

type AnimalNews = ReturnType<typeof awayAnimals>[number];

interface AwayCardProps {
  onOpenAnimal: (habitatId: number, animalId: number) => void;
  onCare: (care: CareType) => void;
  onStock: () => void;
}

const coinsOf = (places: ReturnType<typeof waitingCoins>) => places.reduce((total, p) => total + p.coins, 0);

const closeAway = () => useGameStore.getState().closeAway();

/** The good news waiting for a player who comes back after AWAY_CARD_MS (gameStore's `away`); nothing without any. */
export function AwayCard(props: AwayCardProps) {
  const away = useGameStore((s) => s.away);
  return away && <Card away={away} {...props} />;
}

function Card({ away, onOpenAnimal, onCare, onStock }: AwayCardProps & { away: Away }) {
  const state = useGameStore((s) => s.state);
  const levelUp = useLevelUpStore((s) => s.summary !== null);
  const at = useNow();
  // What the button collected; null until it is pressed.
  const [collected, setCollected] = useState<number | null>(null);
  const waiting = waitingCoins(state, at);
  const animals = awayAnimals(state, away.events);
  const tip = awayTip(state, at);
  const empty = waiting.length === 0 && collected === null && animals.length === 0 && tip === null;
  useEffect(() => {
    if (empty) closeAway();
  }, [empty]);
  // A level-up is told first; the card comes after it.
  if (empty || levelUp) return null;

  const sum = coinsOf(waiting);
  const collectAll = () => {
    const places = waitingCoins(useGameStore.getState().state, now());
    for (const { target } of places) runCommand({ type: 'collect', target });
    setCollected(coinsOf(places));
  };
  const leaveFor = (go: () => void) => () => {
    closeAway();
    go();
  };
  const open = (n: AnimalNews) => leaveFor(() => onOpenAnimal(n.habitatId, n.animal.id))();
  return (
    <Dialog
      id="away-title"
      title={t('away.title')}
      badge={<p className="text-sm font-bold">{lastSeenText(away.ms)}</p>}
      okLabel={t('away.ok')}
      onClose={closeAway}
    >
      {(collected !== null || sum > 0) && (
        <section className="flex items-center justify-between gap-3 rounded-card bg-mint/60 p-3 ring-1 ring-edge">
          <span className="flex flex-col">
            <span className="text-sm font-bold">{t(collected === null ? 'away.coins' : 'away.collected')}</span>
            <Price coins={collected ?? sum} gain={collected !== null} className="text-lg" />
          </span>
          {collected === null && (
            <Button variant="primary" onClick={collectAll}>
              {t('away.collect')}
            </Button>
          )}
        </section>
      )}
      <AnimalList title={t('away.born')} news={animals.filter((n) => n.type === 'born')} onOpen={open} />
      <AnimalList title={t('away.done')} news={animals.filter((n) => n.type !== 'born')} onOpen={open} />
      {tip && (
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-extrabold text-ink-soft">{t('away.start')}</h3>
          <Button shape="card" onClick={leaveFor(() => (tip.kind === 'care' ? onCare(tip.care) : onStock()))}>
            <span className="flex items-center gap-3 text-left">
              <Icon name={tip.kind === 'care' ? sweepIcon(tip.care) : 'stock'} className="size-9" />
              <span className="flex flex-col">
                {tip.kind === 'care' ? t(`away.tip.${tip.care}`, { count: tip.count }) : t('away.tip.stock')}
                {tip.kind === 'care' && tip.double && <span className="text-xs text-ink-soft">{t('away.double')}</span>}
              </span>
            </span>
          </Button>
        </section>
      )}
    </Dialog>
  );
}

/** What happened to the animal, under its name; a born one says what it is. */
function newsText({ type, animal }: AnimalNews): string {
  if (type === 'born') return kindName(animal);
  return t(type === 'grownUp' ? 'away.grownUp' : 'away.geneTested');
}

/** Animals with news, each opening its sheet. */
function AnimalList({ title, news, onOpen }: { title: string; news: readonly AnimalNews[]; onOpen: (n: AnimalNews) => void }) {
  if (news.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-extrabold text-ink-soft">{title}</h3>
      <ul className="grid grid-cols-2 gap-2">
        {news.slice(0, MAX_ANIMALS).map((n) => (
          <li key={`${n.type}:${n.animal.id}`} className="flex min-w-0 flex-col">
            <Button shape="card" onClick={() => onOpen(n)}>
              <span className="flex min-w-0 items-center gap-2 text-left">
                <AnimalPortrait animal={n.animal} className="size-11" />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate">{n.animal.name}</span>
                  <span className="text-xs text-ink-soft">{newsText(n)}</span>
                </span>
              </span>
            </Button>
          </li>
        ))}
        {news.length > MAX_ANIMALS && (
          <li className="self-center px-2 text-sm font-bold text-ink-soft">{t('away.more', { count: news.length - MAX_ANIMALS })}</li>
        )}
      </ul>
    </section>
  );
}
