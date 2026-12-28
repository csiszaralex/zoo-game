import { useRef, useState } from 'react';
import { ALL_HABITATS, CARE_SCALE_STEPS, CARE_TYPES, EQUIPMENT_KINDS, EQUIPMENT_UNLOCK_LEVEL, HOME_BONUS, SPECIES_WITH_MODEL, equipmentBonus, equipmentCost, getHabitat, getSpecies, hasModel, type CareType, type Sex, type SpeciesDef } from '../data';
import { atHome, attractivenessOf, careBonusActive, conversionCost, equipmentResale, firstStepHabitat, freeSlots, habitatNeeds, habitatResale, inCentre, isAdult, isUrgentStep, meterStep, type GameState, type HabitatObj } from '../game';
import { defName, t } from '../i18n/t';
import { useGameStore } from '../store/gameStore';
import { carriedText, durationText, speciesOffer } from './animalInfo';
import { Button } from './Button';
import { AnimalPortrait, Price, SpeciesCard } from './Cards';
import { CareButton } from './CareButton';
import { blockedReason, runCommand } from './command';
import { usePointed } from './firstSteps';
import { conversionLoss } from './conversion';
import { habitatName } from './habitatName';
import { DefPicture, Icon } from './Icon';
import { careIcon, KIND_ICON, sexIcon } from './icons';
import { MeterSteps } from './MeterSteps';
import { Panel, PanelSection } from './Panel';
import { Question } from './Question';
import { useNow } from './useNow';
import { habitatAttractivenessLine } from './valueInfo';
import { kindName } from './variantName';

const SEXES: readonly Sex[] = ['m', 'f'];

interface HabitatPanelProps {
  habitatId: number;
  /** Opens the sheet of one of the habitat's animals. */
  onOpenAnimal: (animalId: number) => void;
  onClose: () => void;
}

/** Panel of one habitat: four meters, care buttons, the animals (each opens its sheet), its equipment, buying animals, its type, selling the habitat. */
export function HabitatPanel({ habitatId, onOpenAnimal, onClose }: HabitatPanelProps) {
  const state = useGameStore((s) => s.state);
  const at = useNow();
  const pointedSex: Record<Sex, boolean> = { m: usePointed('sex:m'), f: usePointed('sex:f') };
  const pointedAnimal = usePointed('animal');
  const buySection = useRef<HTMLDivElement>(null);
  const [showLater, setShowLater] = useState(false);
  const h = state.objects.find((o): o is HabitatObj => o.id === habitatId && o.kind === 'habitat');
  // App closes the panel once the habitat is gone; until then render nothing.
  if (!h) return null;

  // The first steps are about one habitat; another one's panel points at nothing.
  const isStepHabitat = firstStepHabitat(state)?.id === h.id;
  const first = h.animals[0];
  const species = first ? getSpecies(first.speciesId) : null;
  const needs = habitatNeeds(h, at);
  // An occupied habitat takes only its own species, and only if it has a model (a species without one can be in an
  // imported save; it is not drawn, so no more of it is sold); an empty habitat takes any species that has a model.
  // A full habitat offers nothing to buy (freeSlots counts a running pairing's place too).
  const full = species !== null && freeSlots(h, species) <= 0;
  const buyable: readonly SpeciesDef[] = full ? [] : species ? (hasModel(species.id) ? [species] : []) : SPECIES_WITH_MODEL;
  const { open, later } = speciesOffer(buyable, h.defId, state.level);
  const sellCmd = { type: 'sell', id: h.id } as const;
  const bonusLeftMs = careBonusActive(h, at) ? h.careBonusUntil - at : 0;

  return (
    <Panel title={habitatName(h)} icon={KIND_ICON.habitat} onClose={onClose}>
      <p className="text-sm font-bold text-ink-soft">{habitatAttractivenessLine(attractivenessOf(state, h, at), bonusLeftMs)}</p>
      {species && <Home state={state} habitat={h} species={species} at={at} />}
      {species ? (
        <>
          <section className="flex flex-col gap-2 rounded-card bg-mint/60 p-2.5 ring-1 ring-edge">
            {CARE_TYPES.map((c) => (
              <Meter key={c} care={c} fullness={1 - needs[c]} />
            ))}
          </section>
          <section className="grid grid-cols-2 gap-2.5">
            {CARE_TYPES.map((c) => (
              <CareButton key={c} state={state} habitat={h} species={species} care={c} emptiness={needs[c]} at={at} />
            ))}
          </section>
        </>
      ) : (
        <p className="rounded-card bg-mint p-3 text-sm font-semibold text-ink-soft">{t('habitatPanel.empty')}</p>
      )}

      {species && (
        <PanelSection title={t('habitatPanel.animals', { count: h.animals.length, max: species.maxAdults })}>
          {h.animals.map((a, i) => (
            <Button key={a.id} pointed={i === 0 && isStepHabitat && pointedAnimal} onClick={() => onOpenAnimal(a.id)}>
              <span className="flex w-full items-center gap-2 text-left">
                <AnimalPortrait animal={a} className="size-11" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex items-center gap-1 font-bold">
                    <span className="truncate">{a.name}</span>
                    {a.starred && (
                      <span title={t('animalPanel.star')}>
                        <Icon name="star" className="size-4" />
                        <span className="sr-only">{t('animalPanel.star')}</span>
                      </span>
                    )}
                    <Icon name={sexIcon(a.sex)} className="size-4" />
                    <span className="sr-only">{t(`sex.${a.sex}`)}</span>
                  </span>
                  <span className="flex items-center gap-1 truncate text-xs font-semibold text-ink-soft">
                    {kindName(a)}
                    {carriedText(a) && (
                      <span className="rounded-full bg-gem-soft px-1.5 text-ink" title={carriedText(a)}>
                        {t('animalPanel.geneCarrier')}
                      </span>
                    )}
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

      {species && state.level >= EQUIPMENT_UNLOCK_LEVEL && <Equipment state={state} habitat={h} species={species} at={at} />}

      {buyable.length > 0 && (
        <div ref={buySection}>
          <PanelSection title={t('habitatPanel.buy')}>
            {open.map((s) => (
              <SpeciesCard key={s.id} species={s} level={state.level}>
                <div className="flex gap-2">
                  {SEXES.map((sex) => {
                    const cmd = { type: 'buyAnimal', habitatId: h.id, speciesId: s.id, sex } as const;
                    // After a purchase the buttons stay in view, so several animals are bought without scrolling.
                    const buy = () => {
                      if (runCommand(cmd)) requestAnimationFrame(() => buySection.current?.scrollIntoView({ block: 'nearest' }));
                    };
                    return (
                      <Button key={sex} pointed={isStepHabitat && s === open[0] && pointedSex[sex]} className="flex-1" onClick={buy} reason={blockedReason(state, cmd, at)}>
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
            {later.length > 0 && (
              <Button expanded={showLater} onClick={() => setShowLater(!showLater)}>
                <span className="flex items-center gap-1.5">
                  <Icon name="lock" className="size-4" />
                  {t('habitatPanel.lockedSpecies', { count: later.length })}
                </span>
              </Button>
            )}
            {showLater && later.map((s) => <SpeciesCard key={s.id} species={s} level={state.level} />)}
          </PanelSection>
        </div>
      )}

      <Types state={state} habitat={h} species={species} at={at} />

      {/* Only an empty habitat can be sold (sell: habitatNotEmpty), so the button shows only then. */}
      {h.animals.length === 0 && (
        <Button variant="danger" onClick={() => runCommand(sellCmd)} reason={blockedReason(state, sellCmd, at)}>
          <span className="flex items-center gap-1.5">
            {t('habitatPanel.sellHabitat')}
            <Price coins={habitatResale(h)} gain />
          </span>
        </Button>
      )}
    </Panel>
  );
}

/** That the animals live in their own type, or the button that turns the habitat into it. */
function Home({ state, habitat, species, at }: { state: GameState; habitat: HabitatObj; species: SpeciesDef; at: number }) {
  const pct = Math.round(HOME_BONUS * 100);
  const cmd = { type: 'convertHabitat', habitatId: habitat.id, to: species.habitat } as const;
  const type = defName('habitat', species.habitat).toLocaleLowerCase('hu');
  if (atHome(habitat)) {
    return (
      <p className="flex items-center gap-1.5 text-sm font-bold">
        <Icon name="leaf" />
        {t('habitatPanel.atHome', { pct })}
      </p>
    );
  }
  return (
    <section className="flex flex-col gap-2 rounded-card bg-sun-soft p-2.5 ring-1 ring-edge">
      <p className="flex items-start gap-1.5 text-sm font-semibold">
        <Icon name="leaf" />
        {t('habitatPanel.notAtHome', { type, pct })}
      </p>
      <Button onClick={() => runCommand(cmd)} reason={blockedReason(state, cmd, at)}>
        <span className="flex items-center gap-1.5">
          {t('habitatPanel.convert')}
          <ConversionPrice coins={conversionCost(habitat, getHabitat(species.habitat))} />
        </span>
      </Button>
    </section>
  );
}

const ConversionPrice = ({ coins }: { coins: number }) => (coins === 0 ? <span className="font-extrabold">{t('habitatPanel.free')}</span> : <Price coins={coins} />);

/** The other types this habitat can become: the unlocked ones, with the difference in price. One that takes something away (conversionLoss) asks first. */
function Types({ state, habitat, species, at }: { state: GameState; habitat: HabitatObj; species: SpeciesDef | null; at: number }) {
  const types = ALL_HABITATS.filter((d) => d.id !== habitat.defId && d.unlockLevel <= state.level);
  const [askedId, setAskedId] = useState<string | null>(null);
  const asked = types.find((d) => d.id === askedId);
  const loss = asked && conversionLoss(habitat, asked);
  const convert = (to: string) => {
    setAskedId(null);
    runCommand({ type: 'convertHabitat', habitatId: habitat.id, to });
  };
  return (
    <PanelSection title={t('habitatPanel.types')}>
      <p className="text-xs font-semibold text-ink-soft">{t('habitatPanel.typesHint')}</p>
      <div className="grid grid-cols-2 gap-2">
        {types.map((d) => {
          const cmd = { type: 'convertHabitat', habitatId: habitat.id, to: d.id } as const;
          return (
            <Button key={d.id} onClick={() => (conversionLoss(habitat, d) ? setAskedId(d.id) : convert(d.id))} reason={blockedReason(state, cmd, at)}>
              <span className="flex items-center gap-1.5">
                <span className="size-3 rounded-full ring-1 ring-ink/20" style={{ backgroundColor: d.groundColor }} />
                {defName('habitat', d.id)}
                {species?.habitat === d.id && <Icon name="leaf" className="size-4" />}
              </span>
              <ConversionPrice coins={conversionCost(habitat, d)} />
            </Button>
          );
        })}
      </div>
      {asked && loss && (
        <Question key={asked.id} yes={t('habitatPanel.convert')} onYes={() => convert(asked.id)} onNo={() => setAskedId(null)}>
          {t('habitatPanel.convertSure', { type: defName('habitat', asked.id) })}
          {loss.home && ` ${t('habitatPanel.convertHome', { pct: Math.round(HOME_BONUS * 100) })}`}
          {loss.back > 0 && ` ${t('habitatPanel.convertBack', { coins: loss.back })}`}
        </Question>
      )}
    </PanelSection>
  );
}

/** The pieces of equipment to choose from: what each brings to the species living here, and its price or that it is the one in place. */
function Equipment({ state, habitat, species, at }: { state: GameState; habitat: HabitatObj; species: SpeciesDef; at: number }) {
  const cost = equipmentCost(getHabitat(habitat.defId), species);
  const refund = equipmentResale(habitat);
  return (
    <PanelSection title={t('habitatPanel.equipment')}>
      <p className="text-xs font-semibold text-ink-soft">
        {t('habitatPanel.equipmentHint')}
        {refund > 0 && ` ${t('habitatPanel.equipmentRefund', { coins: refund })}`}
      </p>
      <div className="grid grid-cols-3 gap-2">
        {EQUIPMENT_KINDS.map((kind) => {
          const cmd = { type: 'equip', habitatId: habitat.id, equipment: kind } as const;
          const inPlace = habitat.equipment?.kind === kind;
          return (
            <div key={kind} className={`flex flex-col items-center gap-1 rounded-card p-2 text-center ring-edge ${inPlace ? 'bg-sun-soft ring-2' : 'bg-mint/60 ring-1'}`}>
              <DefPicture kind="equipment" id={kind} className="size-14" />
              <span className="flex items-center gap-1 text-sm font-extrabold">
                {defName('equipment', kind)}
                {kind === species.favourite && (
                  <span title={t('habitatPanel.favourite')}>
                    <Icon name="heart" className="size-4" />
                    <span className="sr-only">{t('habitatPanel.favourite')}</span>
                  </span>
                )}
              </span>
              <span className="text-xs font-semibold text-ink-soft">
                {t('habitatPanel.equipmentBonus', { pct: Math.round(equipmentBonus(kind, species) * 100) })}
              </span>
              {inPlace ? (
                <span className="py-1.5 text-xs font-bold">{t('habitatPanel.equipped')}</span>
              ) : (
                <Button onClick={() => runCommand(cmd)} reason={blockedReason(state, cmd, at)}>
                  <span className="sr-only">{defName('equipment', kind)}</span>
                  <Price coins={cost} />
                </Button>
              )}
            </div>
          );
        })}
      </div>
    </PanelSection>
  );
}

function Meter({ care, fullness }: { care: CareType; fullness: number }) {
  const step = meterStep(fullness);
  return (
    <div className="flex items-center gap-2 text-sm font-bold">
      <Icon name={careIcon(care)} className="size-6" />
      <span className="w-20">{t(`meter.${care}`)}</span>
      <MeterSteps care={care} step={step} />
      <span aria-hidden className={`w-10 text-right tabular-nums ${isUrgentStep(step) ? 'text-berry' : ''}`}>
        {t('meter.steps', { step, max: CARE_SCALE_STEPS })}
      </span>
    </div>
  );
}
