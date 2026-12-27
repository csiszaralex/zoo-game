import { useRef, useState, type KeyboardEvent } from 'react';
import { SAFARI_CHOICE_PREMIUM, SAFARI_FLAT_COST, SAFARI_MIN_STEPS, SAFARI_REFILL, SAFARI_REGIONS, SAFARI_ROAD_COST, SAFARI_ROUGH_COST, SAFARI_SIZE, SAFARI_START, SAFARI_TRIPS_MAX, getGene, type SafariRegion, type Sex } from '../data';
import {
  albumOf, canDrive, cardCost, msToNextDay, safariChoices, parkRules, safariCoins, safariFound, safariQuarry, safariStuck, safariTrips, trackDirection, type GameState, type HabitatObj, type SafariCard, type SafariTrip,
} from '../game';
import { defName, formatNumber, t, type HuKey } from '../i18n/t';
import { useGameStore } from '../store/gameStore';
import { whenText } from './animalInfo';
import { Button } from './Button';
import { Portrait, PremiumPrice, Price } from './Cards';
import { blockedReason, runCommand } from './command';
import { habitatName } from './habitatName';
import { Icon } from './Icon';
import { sexIcon, stockIcon } from './icons';
import { Panel, PanelSection } from './Panel';
import { pushToast } from './Toasts';
import { useNow } from './useNow';
import { variantName } from './variantName';
import { Sign } from './Sign';

/** The safari (src/game/safari.ts): choosing a region, the trip itself, then the animal's new home. The trip waits while the panel is closed. */
export function SafariPanel({ onClose }: { onClose: () => void }) {
  const state = useGameStore((s) => s.state);
  const at = useNow();
  const { trip } = state.safari;
  return (
    <Panel title={trip ? t(`safari.region.${trip.region}`) : t('feature.safari')} icon="jeep" onClose={onClose}>
      {!trip ? <Regions state={state} at={at} /> : safariFound(trip) ? <Met state={state} trip={trip} at={at} /> : <Trip key={state.safari.made} state={state} trip={trip} />}
    </Panel>
  );
}

const lower = (text: string) => text.toLocaleLowerCase('hu');

function Regions({ state, at }: { state: GameState; at: number }) {
  const trips = safariTrips(state, at);
  return (
    <>
      <p className="text-sm font-semibold">{t('safari.intro')}</p>
      <p className="text-sm font-bold text-ink-soft">
        {trips > 0 ? t('safari.trips', { trips, max: SAFARI_TRIPS_MAX }) : t('safari.noTrips', { when: whenText(msToNextDay(at)) })}
      </p>
      {SAFARI_REGIONS.map((region) => (
        <Region key={region} state={state} region={region} canStart={trips > 0} />
      ))}
    </>
  );
}

/** The animal as it looks, with the rare colour it carries in the corner. */
function Quarry({ geneId, className, inset }: { geneId: string; className: string; inset: string }) {
  const { speciesId, dominant } = getGene(geneId);
  return (
    <span className="relative shrink-0">
      <Portrait id={dominant ? geneId : speciesId} className={className} />
      {!dominant && (
        <span className="absolute -right-1.5 -bottom-1.5">
          <Portrait id={geneId} className={inset} />
        </span>
      )}
    </span>
  );
}

/** A region with the animal whose tracks were seen there, or the one the player chose instead for premium. */
function Region({ state, region, canStart }: { state: GameState; region: SafariRegion; canStart: boolean }) {
  const [chosenId, setChosen] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const { variants } = albumOf(state);
  const tracked = safariQuarry(state, region);
  const others = safariChoices(state, region).filter((g) => g.id !== tracked?.id);
  const chosen = others.find((g) => g.id === chosenId);
  const quarry = chosen ?? tracked;
  const cmd = { type: 'startSafari', region, ...(chosen && { geneId: chosen.id }) } as const;
  return (
    <section className="flex flex-col gap-2 rounded-card bg-mint/60 p-2.5 ring-1 ring-edge">
      <h3 className="font-extrabold">{t(`safari.region.${region}`)}</h3>
      {quarry ? (
        <>
          <div className="flex items-center gap-4">
            <Quarry geneId={quarry.id} className="size-18" inset="size-9" />
            <div className="flex min-w-0 flex-1 flex-col items-start gap-1 text-sm font-semibold">
              {t(quarry.dominant ? 'safari.tracksShown' : 'safari.tracksOf', { species: defName('species', quarry.speciesId), variant: lower(variantName(quarry.id)) })}
              {!variants.has(quarry.id) && <span className="rounded-full bg-sun-soft px-2 text-xs font-bold">{t('safari.newVariant')}</span>}
            </div>
          </div>
          <Button variant="primary" disabled={!canStart} onClick={() => runCommand(cmd)} reason={chosen && canStart ? blockedReason(state, cmd) : null}>
            <span className="flex items-center gap-1.5">
              {t('safari.start')}
              {chosen && <PremiumPrice premium={SAFARI_CHOICE_PREMIUM} />}
            </span>
          </Button>
          {canStart && others.length > 0 && (
            <Button expanded={choosing} onClick={() => setChoosing(!choosing)}>
              {t('safari.choose')}
            </Button>
          )}
          {canStart && choosing && (
            <>
              <p className="text-xs font-semibold text-ink-soft">{t('safari.chooseNote', { premium: SAFARI_CHOICE_PREMIUM })}</p>
              <div className="grid grid-cols-2 gap-2">
                {others.map((g) => (
                  <Button key={g.id} shape="card" pressed={g === chosen} onClick={() => setChosen(g === chosen ? null : g.id)}>
                    <span className="flex w-full items-center gap-2 text-left">
                      <Portrait id={g.id} className="size-10" />
                      <span className="flex min-w-0 flex-1 flex-col">
                        {variantName(g.id)}
                        {!variants.has(g.id) && <span className="text-xs font-semibold">{t('safari.newVariant')}</span>}
                      </span>
                    </span>
                  </Button>
                ))}
              </div>
            </>
          )}
        </>
      ) : (
        <p className="text-sm font-semibold text-ink-soft">{t('safari.nobody')}</p>
      )}
    </section>
  );
}

const directionText = ({ dx, dy }: { dx: number; dy: number }) => t(`safari.dir.${dx},${dy}` as HuKey);
const STEPS: Readonly<Record<string, number>> = { ArrowUp: -SAFARI_SIZE, ArrowDown: SAFARI_SIZE, ArrowLeft: -1, ArrowRight: 1 };

function Trip({ state, trip }: { state: GameState; trip: SafariTrip }) {
  const board = useRef<HTMLDivElement>(null);
  const [sure, setSure] = useState(false);
  const stuck = safariStuck(trip);
  const drive = (to: number) => {
    setSure(false);
    if (canDrive(trip, to)) runCommand({ type: 'driveSafari', to });
    // The card just left its button, so the arrow keys go on from the board.
    board.current?.focus();
  };
  const onKey = (e: KeyboardEvent) => {
    const step = STEPS[e.key];
    if (step === undefined) return;
    e.preventDefault();
    drive(trip.at + step);
  };
  return (
    <>
      <div className="flex items-center gap-4">
        <Quarry geneId={trip.geneId} className="size-14" inset="size-7" />
        <Fuel trip={trip} />
      </div>
      <div
        ref={board}
        role="group"
        tabIndex={0}
        aria-label={t('safari.board')}
        onKeyDown={onKey}
        className="grid grid-cols-5 gap-1.5 rounded-card bg-leaf-soft p-1.5 ring-1 ring-edge focus-visible:outline-3 focus-visible:outline-sun"
      >
        {trip.cards.map((card, i) => (
          <Card key={i} trip={trip} card={card} i={i} onDrive={drive} />
        ))}
      </div>
      <p role="status" className="min-h-10 text-center text-sm font-bold">
        {stuck ? t(trip.refilled ? 'safari.stuck' : 'safari.stuckRefill') : hereText(trip)}
      </p>
      <Legend />
      <div className="flex gap-2">
        <Button className="flex-1" variant={stuck && !trip.refilled ? 'primary' : 'plain'} onClick={() => runCommand({ type: 'refillSafari' })} reason={trip.refilled ? t('safari.refilled') : blockedReason(state, { type: 'refillSafari' })}>
          {t('safari.refill', { fuel: SAFARI_REFILL.fuel })}
          <PremiumPrice premium={SAFARI_REFILL.premium} />
        </Button>
        <Button className="flex-1" variant={sure ? 'danger' : stuck && trip.refilled ? 'primary' : 'plain'} onClick={() => (stuck || sure ? runCommand({ type: 'endSafari' }) : setSure(true))}>
          {t(sure && !stuck ? 'safari.homeSure' : 'safari.home')}
        </Button>
      </div>
    </>
  );
}

/** What is under the car. */
function hereText(trip: SafariTrip): string {
  if (trip.at === SAFARI_START) return t('safari.at.start', { steps: SAFARI_MIN_STEPS });
  const { hides } = trip.cards[trip.at]!;
  if (hides === 'tracks') return t('safari.at.tracks', { dir: directionText(trackDirection(trip, trip.at)) });
  if (hides === 'flat') return t('safari.at.flat', { cost: SAFARI_FLAT_COST });
  return hides === 'animal' ? '' : t(`safari.at.${hides}`);
}

/** The fuel left, and beside it what was found so far. */
function Fuel({ trip }: { trip: SafariTrip }) {
  const { fuel } = trip;
  const tank = parkRules({ traits: useGameStore((s) => s.state.traits) }).safariFuel;
  const low = fuel <= 3;
  return (
    <div className="flex flex-1 flex-col gap-1">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-sm font-extrabold">
          {t('safari.fuel', { fuel })}
          {low && <Sign bad />}
        </span>
        <Loot trip={trip} />
      </div>
      <span aria-hidden className="flex gap-0.5">
        {Array.from({ length: Math.max(tank, fuel) }, (_, i) => (
          <span key={i} className={`h-3 flex-1 rounded-sm ${i >= fuel ? 'bg-edge' : low ? 'bg-berry' : 'bg-leaf'}`} />
        ))}
      </span>
    </div>
  );
}

const ROAD = 'bg-sun/45';
const ROUGH = 'bg-leaf/45';

function Legend() {
  return (
    <p className="flex items-center justify-center gap-1.5 text-xs font-semibold text-ink-soft">
      <span aria-hidden className={`size-4 rounded-sm ring-1 ring-edge ${ROAD}`} />
      <span aria-hidden className={`grid size-4 place-items-center rounded-sm ring-1 ring-edge ${ROUGH}`}>
        <Icon name="tree" className="size-3" />
      </span>
      {t('safari.legend', { road: SAFARI_ROAD_COST, rough: SAFARI_ROUGH_COST })}
    </p>
  );
}

/** One card of the board: its ground, what was found on it, the car; a button while the car can drive there. */
function Card({ trip, card, i, onDrive }: { trip: SafariTrip; card: SafariCard; i: number; onDrive: (i: number) => void }) {
  const face = (
    <span className={`absolute inset-0 grid place-items-center overflow-hidden rounded-control ${card.rough ? ROUGH : ROAD}`}>
      {card.rough && <Icon name="tree" className={`size-7 ${card.open ? 'opacity-25' : 'opacity-70'}`} />}
      {card.open && <span className="absolute inset-0 grid place-items-center bg-white/75">{trip.at !== i && <Hidden trip={trip} card={card} i={i} />}</span>}
      {trip.at === i && <Icon name="jeep" className="absolute size-11" />}
    </span>
  );
  if (!canDrive(trip, i)) return <span className="relative aspect-square">{face}</span>;
  const [dx, dy] = [(i % SAFARI_SIZE) - (trip.at % SAFARI_SIZE), Math.floor(i / SAFARI_SIZE) - Math.floor(trip.at / SAFARI_SIZE)];
  return (
    <Button shape="icon" className="relative aspect-square ring-3 ring-leaf" label={t('safari.driveTo', { dir: directionText({ dx, dy }), cost: cardCost(card) })} onClick={() => onDrive(i)}>
      {face}
    </Button>
  );
}

function Hidden({ trip, card, i }: { trip: SafariTrip; card: SafariCard; i: number }) {
  switch (card.hides) {
    case 'tracks': {
      const { dx, dy } = trackDirection(trip, i);
      return (
        <span style={{ rotate: `${Math.atan2(dy, dx)}rad` }} className="grid place-items-center">
          <Icon name="arrow" className="size-8" />
        </span>
      );
    }
    case 'coins':
      return <Icon name="coin" className="size-7 opacity-60" />;
    case 'feed':
      return <Icon name={stockIcon(trip.feed)} className="size-7 opacity-60" />;
    case 'flat':
      return <Icon name="tyre" className="size-7" />;
    // The car is on the animal's card once it is open.
    case 'animal':
    case 'nothing':
      return null;
  }
}

/** What the trip has brought so far; it is already paid. */
function Loot({ trip }: { trip: SafariTrip }) {
  if (trip.coins === 0 && trip.feedGot === 0) return null;
  return (
    <p title={t('safari.found')} className="flex items-center justify-center gap-3 text-sm">
      <span className="sr-only">{t('safari.found')}</span>
      {trip.coins > 0 && <Price coins={trip.coins} gain />}
      {trip.feedGot > 0 && (
        <span className="inline-flex items-center gap-1 font-extrabold">
          <Icon name={stockIcon(trip.feed)} className="size-4" />+{formatNumber(trip.feedGot)}
          <span className="sr-only">{defName('stock', trip.feed)}</span>
        </span>
      )}
    </p>
  );
}

const SEXES: readonly Sex[] = ['m', 'f'];

/** The animal was found: it moves into a habitat with room, or goes free for coins. */
function Met({ state, trip, at }: { state: GameState; trip: SafariTrip; at: number }) {
  const { speciesId, dominant } = getGene(trip.geneId);
  const command = (habitatId: number, sex: Sex) => ({ type: 'endSafari', home: { habitatId, sex } }) as const;
  const homes = state.objects.filter((o): o is HabitatObj => o.kind === 'habitat' && blockedReason(state, command(o.id, 'f'), at) === null);
  // The ones where it finds its own kind come first.
  homes.sort((a, b) => b.animals.length - a.animals.length);
  const coins = safariCoins(state, trip, at);
  return (
    <>
      <div className="flex flex-col items-center gap-2 text-center">
        <Quarry geneId={trip.geneId} className="size-36" inset="size-14" />
        <p className="text-lg font-extrabold">{t('safari.met', { species: lower(defName('species', speciesId)) })}</p>
        <p className="text-sm font-semibold">{t(dominant ? 'safari.metShown' : 'safari.metGene', { variant: lower(variantName(trip.geneId)) })}</p>
      </div>
      <Loot trip={trip} />
      <PanelSection title={t('safari.where')}>
        {homes.length === 0 && <p className="text-sm font-semibold text-ink-soft">{t('safari.noRoom')}</p>}
        {homes.map((h) => (
          <div key={h.id} className="flex flex-col gap-1.5 rounded-card bg-mint/60 p-2.5 ring-1 ring-edge">
            <span className="text-sm font-extrabold">{habitatName(h)}</span>
            <div className="flex gap-2">
              {SEXES.map((sex) => (
                <Button key={sex} className="flex-1" onClick={() => runCommand(command(h.id, sex))}>
                  <span className="flex items-center gap-1.5">
                    <Icon name={sexIcon(sex)} className="size-4" />
                    {t(`sex.${sex}`)}
                  </span>
                </Button>
              ))}
            </div>
          </div>
        ))}
      </PanelSection>
      <Button
        onClick={() => {
          if (runCommand({ type: 'endSafari' })) pushToast(t('safari.letGoCoins', { coins }));
        }}
      >
        {t('safari.letGo')}
        <Price coins={coins} gain />
      </Button>
    </>
  );
}
