import { useRef } from 'react';
import { CARE_TYPES, SPECIES_WITH_MODEL, getHabitat, getSpecies, hasModel, type CareType, type Sex, type SpeciesDef } from '../data';
import { applyCommand, attractivenessOf, careStockNeed, freeSlots, habitatNeeds, inCentre, isAdult, type HabitatObj } from '../game';
import { defName, t } from '../i18n/t';
import { useGameStore } from '../store/gameStore';
import { durationText } from './animalInfo';
import { Button } from './Button';
import { Portrait, Price, SpeciesCard } from './Cards';
import { blockedReason, runCommand } from './command';
import { Icon } from './Icon';
import { careIcon, KIND_ICON, sexIcon, stockIcon } from './icons';
import { Panel, PanelSection } from './Panel';
import { careState } from './careState';
import { useNow } from './useNow';
import { habitatAttractivenessLine } from './valueInfo';

const SEXES: readonly Sex[] = ['m', 'f'];

/** Bar colour of each care meter; the same hues as the care icons (--color-care-*, src/index.css). */
const METER_FILL: Record<CareType, string> = {
  feed: 'bg-care-feed',
  water: 'bg-care-water',
  groom: 'bg-care-groom',
  cuddle: 'bg-care-cuddle',
};

/** Below this fullness a meter is drawn as urgent (red track and percentage). */
const LOW_FULLNESS = 0.3;

interface HabitatPanelProps {
  habitatId: number;
  /** Opens the sheet of one of the habitat's animals. */
  onOpenAnimal: (animalId: number) => void;
  onClose: () => void;
}

/** Panel of one habitat: four meters, care buttons, the animals (each opens its sheet), buying animals, selling the habitat. */
export function HabitatPanel({ habitatId, onOpenAnimal, onClose }: HabitatPanelProps) {
  const state = useGameStore((s) => s.state);
  const at = useNow();
  const buySection = useRef<HTMLDivElement>(null);
  const h = state.objects.find((o): o is HabitatObj => o.id === habitatId && o.kind === 'habitat');
  // App closes the panel once the habitat is gone; until then render nothing.
  if (!h) return null;

  const def = getHabitat(h.defId);
  const first = h.animals[0];
  const species = first ? getSpecies(first.speciesId) : null;
  const needs = habitatNeeds(h, at);
  // An occupied habitat takes only its own species, and only if it has a model (a species without one can be in an
  // imported save; it is not drawn, so no more of it is sold); an empty habitat takes any species that has a model.
  // A full habitat offers nothing to buy (freeSlots counts a running pairing's place too).
  const full = species !== null && freeSlots(h, species) <= 0;
  const buyable: readonly SpeciesDef[] = full ? [] : species ? (hasModel(species.id) ? [species] : []) : SPECIES_WITH_MODEL;
  const sellCmd = { type: 'sell', id: h.id } as const;

  return (
    <Panel title={defName('habitat', h.defId)} icon={KIND_ICON.habitat} onClose={onClose}>
      <p className="text-sm font-bold text-ink-soft">{habitatAttractivenessLine(attractivenessOf(state, h, at))}</p>
      {species ? (
        <>
          <section className="flex flex-col gap-2 rounded-card bg-mint/60 p-2.5 ring-1 ring-edge">
            {CARE_TYPES.map((c) => (
              <Meter key={c} care={c} fullness={1 - needs[c]} />
            ))}
          </section>
          <section className="grid grid-cols-2 gap-2.5">
            {CARE_TYPES.map((c) => {
              const need = careStockNeed(species, h.animals.length, c, needs[c]);
              const cmd = { type: 'care', habitatId: h.id, care: c } as const;
              const result = applyCommand(state, cmd, at);
              const look = careState(result);
              // Always two lines (the second one cut to one line), so a button keeps its height in every state.
              return (
                <Button
                  key={c}
                  onClick={() => runCommand(cmd)}
                  disabled={look !== 'ready'}
                  className={look === 'short' ? 'ring-2 ring-sun disabled:opacity-90' : ''}
                >
                  <span className="flex items-center gap-1.5">
                    <Icon name={careIcon(c)} className="size-7" />
                    {t(`care.${c}`)}
                  </span>
                  <span className={`flex h-4 items-center gap-1 truncate text-xs font-semibold ${look === 'short' ? 'text-ink' : 'text-ink-soft'}`}>
                    {/* The dose shows in every state; only a care without stock (groom, cuddle) says why it is not needed. */}
                    {look === 'notNeeded' && !need && !result.ok && t(`error.${result.error}`)}
                    {need && (
                      <>
                        <Icon name={stockIcon(need.item)} className="size-4 shrink-0" />
                        <span className="truncate">
                          {look === 'short' && !result.ok
                            ? t('habitatPanel.careShort', { amount: need.units, item: defName('stock', need.item) })
                            : t('common.amount', { amount: need.units, item: defName('stock', need.item) })}
                        </span>
                      </>
                    )}
                  </span>
                </Button>
              );
            })}
          </section>
        </>
      ) : (
        <p className="rounded-card bg-mint p-3 text-sm font-semibold text-ink-soft">{t('habitatPanel.empty')}</p>
      )}

      {species && (
        <PanelSection title={t('habitatPanel.animals', { count: h.animals.length, max: species.maxAdults })}>
          {h.animals.map((a) => (
            <Button key={a.id} onClick={() => onOpenAnimal(a.id)}>
              <span className="flex w-full items-center gap-2 text-left">
                <Portrait speciesId={a.speciesId} className="size-11" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex items-center gap-1 font-bold">
                    <span className="truncate">{a.name}</span>
                    <Icon name={sexIcon(a.sex)} className="size-4" />
                    <span className="sr-only">{t(`sex.${a.sex}`)}</span>
                  </span>
                  <span className="flex items-center gap-1 truncate text-xs font-semibold text-ink-soft">
                    {defName('species', a.speciesId)}
                    {!isAdult(a, at) && <span className="rounded-full bg-sun-soft px-1.5 text-ink">{t('habitatPanel.cub')}</span>}
                    {inCentre(state, a.id) === 'nursery' && <span className="rounded-full bg-mint px-1.5 text-ink">{t('habitatPanel.inNursery')}</span>}
                    {h.pairing && (h.pairing.maleId === a.id || h.pairing.femaleId === a.id) && (
                      <span className="flex items-center gap-0.5 text-ink">
                        <Icon name={careIcon('cuddle')} className="size-4" />
                        {durationText(h.pairing.endsAt - at)}
                      </span>
                    )}
                  </span>
                </span>
              </span>
            </Button>
          ))}
        </PanelSection>
      )}

      {buyable.length > 0 && (
        <div ref={buySection}>
          <PanelSection title={t('habitatPanel.buy')}>
            {buyable.map((s) => (
              <SpeciesCard key={s.id} species={s} level={state.level}>
                <div className="flex gap-2">
                  {SEXES.map((sex) => {
                    const cmd = { type: 'buyAnimal', habitatId: h.id, speciesId: s.id, sex } as const;
                    // After a purchase the buttons stay in view, so several animals are bought without scrolling.
                    const buy = () => {
                      if (runCommand(cmd)) requestAnimationFrame(() => buySection.current?.scrollIntoView({ block: 'nearest' }));
                    };
                    return (
                      <Button key={sex} className="flex-1" onClick={buy} reason={blockedReason(state, cmd, at)}>
                        <span className="flex items-center gap-1">
                          <Icon name={sexIcon(sex)} className="size-4" />
                          {t(`sex.${sex}`)}
                        </span>
                      </Button>
                    );
                  })}
                </div>
              </SpeciesCard>
            ))}
          </PanelSection>
        </div>
      )}

      {/* Only an empty habitat can be sold (sell: habitatNotEmpty), so the button shows only then. */}
      {h.animals.length === 0 && (
        <Button variant="danger" onClick={() => runCommand(sellCmd)} reason={blockedReason(state, sellCmd, at)}>
          <span className="flex items-center gap-1.5">
            {t('habitatPanel.sellHabitat')}
            <Price coins={def.resale} gain />
          </span>
        </Button>
      )}
    </Panel>
  );
}

function Meter({ care, fullness }: { care: CareType; fullness: number }) {
  const pct = Math.round(fullness * 100);
  const low = fullness < LOW_FULLNESS;
  return (
    <div className="flex items-center gap-2 text-sm font-bold">
      <Icon name={careIcon(care)} className="size-6" />
      <span className="w-20">{t(`meter.${care}`)}</span>
      <div className={`h-3.5 flex-1 overflow-hidden rounded-full ${low ? 'bg-berry-soft' : 'bg-white ring-1 ring-edge'}`}>
        <div className={`h-full rounded-full ${METER_FILL[care]}`} style={{ width: `${pct}%` }} />
      </div>
      <span className={`w-10 text-right tabular-nums ${low ? 'text-berry' : ''}`}>{pct}%</span>
    </div>
  );
}
