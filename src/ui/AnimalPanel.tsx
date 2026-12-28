import { useEffect, useState } from 'react';
import { BREEDING, MAX_NAME_LENGTH, getSpecies, liveGenesOf, steerPremium } from '../data';
import {
  animalResale,
  childrenOf,
  findAnimal,
  geneTestFee,
  inCentre,
  isAdult,
  nurseryFee,
  pairFee,
  parkRules,
  pairingMs,
  personalityOf,
  siblingsOf,
  steerableGenes,
  visibleVariant,
  type Animal,
  type GameState,
  type HabitatObj,
} from '../game';
import { formatDate, t, type HuKey } from '../i18n/t';
import { setHighlight } from '../render/highlight';
import { useGameStore } from '../store/gameStore';
import { ageText, centreJobOf, durationText, geneLines, leavesNoPair, lifeStory, moveTargets, pairCandidates, variantChances } from './animalInfo';
import { Button } from './Button';
import { AnimalPortrait, PremiumPrice, Price } from './Cards';
import { blockedReason, runCommand } from './command';
import { FinishNow } from './FinishNow';
import { usePointed } from './firstSteps';
import { habitatName } from './habitatName';
import { Icon } from './Icon';
import { KIND_ICON, sexIcon } from './icons';
import { Fact, Panel, PanelSection } from './Panel';
import { useNow } from './useNow';
import { kindName, variantName } from './variantName';

interface AnimalPanelProps {
  habitatId: number;
  animalId: number;
  /** Opens the sheet of another animal of the zoo (a parent, sibling or cub). */
  onOpenAnimal: (habitatId: number, animalId: number) => void;
  onOpenAlbum: (speciesId: string) => void;
  onBack: () => void;
  /** Where onBack leads. */
  backTo: 'habitat' | 'centre';
  onClose: () => void;
}

/**
 * Sheet of one animal: portrait, the player's star, editable name, sex and age, then what can be done with it (pairing, genes, moving
 * it to another habitat), then what is only to read (life story, personality, family), and selling it last, as in every panel. App keeps `habitatId` current when the animal moves and returns to the habitat panel when it
 * is sold.
 */
export function AnimalPanel({ habitatId, animalId, onOpenAnimal, onOpenAlbum, onBack, backTo, onClose }: AnimalPanelProps) {
  const state = useGameStore((s) => s.state);
  const at = useNow();
  const h = state.objects.find((o): o is HabitatObj => o.id === habitatId && o.kind === 'habitat');
  const animal = h?.animals.find((a) => a.id === animalId);
  const [draft, setDraft] = useState(animal?.name ?? '');
  // A move target under the pointer (or keyboard focus) is lit up on the map; nothing stays lit once the sheet closes.
  useEffect(() => () => setHighlight(null), []);
  // App switches away once the animal is gone; until then render nothing.
  if (!h || !animal) return null;

  const species = getSpecies(animal.speciesId);
  const personality = personalityOf(animal);
  const targets = moveTargets(state, h.id, animal.id);
  const pairing = h.pairing && (h.pairing.maleId === animal.id || h.pairing.femaleId === animal.id) ? h.pairing : null;
  const starred = animal.starred ?? false;
  const sellCmd = { type: 'sellAnimal', habitatId: h.id, animalId: animal.id } as const;

  // A refused name (empty or too long) shows its error as a toast and the old name comes back.
  const rename = () => {
    if (draft.trim() === animal.name) setDraft(animal.name);
    else if (!runCommand({ type: 'renameAnimal', habitatId: h.id, animalId: animal.id, name: draft })) setDraft(animal.name);
    else setDraft(draft.trim());
  };

  return (
    <Panel title={animal.name} icon="paw" onClose={onClose}>
      <Button onClick={onBack} className="self-start">
        <span className="flex items-center gap-1.5">
          <Icon name={KIND_ICON[backTo]} className="size-5" />
          {t(backTo === 'centre' ? 'animalPanel.backToCentre' : 'animalPanel.back')}
        </span>
      </Button>

      <div className="flex items-center gap-3">
        <AnimalPortrait animal={animal} className="size-24" />
        <span className="flex flex-col items-start gap-2">
          <span className="text-lg font-extrabold">{kindName(animal)}</span>
          <span className="flex flex-wrap gap-2">
            <Button onClick={() => onOpenAlbum(animal.speciesId)}>
              <span className="flex items-center gap-1.5">
                <Icon name="book" className="size-5" />
                {t('album.title')}
              </span>
            </Button>
            <Button pressed={starred} onClick={() => runCommand({ type: 'starAnimal', habitatId: h.id, animalId: animal.id, starred: !starred })}>
              <span className="flex items-center gap-1.5" title={t('animalPanel.starHint')}>
                <Icon name="star" className="size-5" />
                {t('animalPanel.star')}
              </span>
            </Button>
          </span>
        </span>
      </div>

      <label className="flex flex-col gap-1 text-sm font-bold">
        {t('animalPanel.name')}
        <input
          value={draft}
          maxLength={MAX_NAME_LENGTH}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={rename}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
          }}
          className="rounded-card bg-white px-3 py-2 text-base font-semibold ring-2 ring-edge outline-none focus:ring-leaf"
        />
      </label>

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-card bg-mint/60 p-2.5 text-sm ring-1 ring-edge">
        <Fact label={t('animalPanel.sex')}>
          <Icon name={sexIcon(animal.sex)} className="size-4" />
          {t(`sex.${animal.sex}`)}
        </Fact>
        <Fact label={t('animalPanel.age')}>{ageText(animal, at)}</Fact>
      </dl>

      <PanelSection title={t('animalPanel.pairing')}>
        <Pairing key={animal.id} state={state} h={h} animal={animal} pairing={pairing} at={at} />
      </PanelSection>

      <Genes state={state} h={h} animal={animal} at={at} />

      <PanelSection title={t('animalPanel.move')}>
        {targets.length === 0 ? (
          <p className="text-sm font-semibold text-ink-soft">{pairing ? t('error.busy') : inCentre(state, animal.id) ? t('error.inCentre') : t('animalPanel.noTarget')}</p>
        ) : (
          targets.map((target) => (
            <div
              key={target.id}
              className="flex flex-col"
              onPointerEnter={() => setHighlight(target.id)}
              onPointerLeave={() => setHighlight(null)}
              onFocus={() => setHighlight(target.id)}
              onBlur={() => setHighlight(null)}
            >
              <Button
                onClick={() => {
                  // The target leaves the list after the move, so no pointerleave would clear it.
                  setHighlight(null);
                  runCommand({ type: 'moveAnimal', fromHabitatId: h.id, animalId: animal.id, toHabitatId: target.id });
                }}
              >
                <span className="flex w-full items-center gap-1.5">
                  <Icon name={KIND_ICON.habitat} className="size-5" />
                  <span className="flex-1 text-left">{habitatName(target)}</span>
                  <span className="text-xs font-semibold text-ink-soft tabular-nums">
                    {t('animalPanel.targetCount', { count: target.animals.length, max: species.maxAdults })}
                  </span>
                </span>
              </Button>
            </div>
          ))
        )}
      </PanelSection>

      <PanelSection title={t('animalPanel.story')}>
        <ul className="flex flex-col gap-1 text-sm font-semibold">
          {lifeStory(state, animal).map(({ at: day, text }) => (
            <li key={text}>
              {day !== null && <span className="text-ink-soft">{formatDate(day)} </span>}
              {text}
            </li>
          ))}
        </ul>
      </PanelSection>

      <PanelSection title={t('animalPanel.personality', { personality: t(`personality.${personality}`) })}>
        <p className="text-sm font-semibold">{t(`personalityText.${personality}`)}</p>
        <p className="text-xs font-semibold text-ink-soft">{t('animalPanel.personalityNote')}</p>
      </PanelSection>

      <Family state={state} animal={animal} onOpenAnimal={onOpenAnimal} />

      {leavesNoPair(h, animal.id) && <p className="rounded-card bg-sun-soft p-2.5 text-sm font-semibold">{t('animalPanel.noPairWarning')}</p>}
      <Button variant="danger" onClick={() => runCommand(sellCmd)} reason={blockedReason(state, sellCmd, at)}>
        <span className="flex items-center gap-1.5">
          {t('animalPanel.sell')}
          <Price coins={animalResale(animal)} gain />
        </span>
      </Button>
    </Panel>
  );
}

interface FamilyProps {
  state: GameState;
  animal: Animal;
  onOpenAnimal: AnimalPanelProps['onOpenAnimal'];
}

interface Relative {
  animal: Animal;
  /** The habitat it lives in, or null once it is sold. */
  home: number | null;
  note: string | null;
}

/**
 * Links to an animal's parents, siblings and cubs; a sold one is greyed out and cannot be opened. Sold siblings and
 * cubs pile up over time, so they wait behind one button (FamilyGroup).
 */
function Family({ state, animal, onOpenAnimal }: FamilyProps) {
  const relative = (a: Animal, note: string | null = null): Relative => ({ animal: a, home: findAnimal(state, a.id)?.habitatId ?? null, note });
  const parents = [animal.motherId, animal.fatherId].flatMap((id) => {
    const found = id === null ? undefined : findAnimal(state, id)?.animal;
    return found ? [relative(found)] : [];
  });
  const siblings = siblingsOf(state, animal.id).map((s) => relative(s.animal, s.full ? null : t('animalPanel.halfSibling')));
  const children = childrenOf(state, animal.id).map((a) => relative(a));
  return (
    <>
      <FamilyGroup title={t('animalPanel.parents')} relatives={parents} onOpenAnimal={onOpenAnimal} />
      <FamilyGroup title={t('animalPanel.siblings')} relatives={siblings} foldSold onOpenAnimal={onOpenAnimal} />
      <FamilyGroup title={t('animalPanel.children')} relatives={children} foldSold onOpenAnimal={onOpenAnimal} />
    </>
  );
}

interface FamilyGroupProps {
  title: string;
  relatives: readonly Relative[];
  /** Whether the sold ones are hidden behind a "+N eladott" button until it is clicked. */
  foldSold?: boolean;
  onOpenAnimal: AnimalPanelProps['onOpenAnimal'];
}

function FamilyGroup({ title, relatives, foldSold = false, onOpenAnimal }: FamilyGroupProps) {
  const [unfolded, setUnfolded] = useState(false);
  if (relatives.length === 0) return null;
  const sold = relatives.filter((r) => r.home === null);
  const folding = foldSold && sold.length > 0;
  const shown = folding ? [...relatives.filter((r) => r.home !== null), ...(unfolded ? sold : [])] : relatives;
  return (
    <PanelSection title={title}>
      <div className="flex flex-wrap gap-2">
        {shown.map(({ animal: a, home, note }) => {
          const label = (
            <span className="flex items-center gap-1">
              <Icon name={sexIcon(a.sex)} className="size-4" />
              {a.name}
              {note && <span className="text-xs font-semibold text-ink-soft">({note})</span>}
            </span>
          );
          return home === null ? (
            <span key={a.id} className="flex items-center gap-1 rounded-card bg-white/60 px-3 py-2 text-sm font-semibold text-ink-soft ring-1 ring-edge">
              {label}
              <span className="text-xs">{t('animalPanel.gone')}</span>
            </span>
          ) : (
            <Button key={a.id} onClick={() => onOpenAnimal(home, a.id)}>
              {label}
            </Button>
          );
        })}
        {folding && (
          <Button expanded={unfolded} onClick={() => setUnfolded(!unfolded)}>
            {unfolded ? t('animalPanel.hideSold') : t('animalPanel.showSold', { count: sold.length })}
          </Button>
        )}
      </div>
    </PanelSection>
  );
}

interface PairingProps {
  state: GameState;
  h: HabitatObj;
  animal: Animal;
  /** The habitat's running pairing when this animal is in it. */
  pairing: HabitatObj['pairing'];
  at: number;
}

/** The pairing part of the sheet: growing up, a running pairing, resting, or the partners to pair with. */
function Pairing({ state, h, animal, pairing, at }: PairingProps) {
  const pointed = usePointed('partner');
  const [picked, setPicked] = useState<string | null>(null);
  const note = (text: string) => <p className="text-sm font-semibold text-ink-soft">{text}</p>;
  if (!isAdult(animal, at)) {
    const job = centreJobOf(state, animal.id, 'nursery');
    if (job) {
      return (
        <>
          {note(t('animalPanel.inNursery', { time: durationText(job.endsAt - at) }))}
          <FinishNow state={state} what="centre" habitatId={h.id} animalId={animal.id} endsAt={job.endsAt} at={at} />
        </>
      );
    }
    const cmd = { type: 'startNursery', habitatId: h.id, animalId: animal.id } as const;
    const species = getSpecies(animal.speciesId);
    return (
      <>
        {note(t('animalPanel.growsUp', { time: durationText(animal.adultAt - at) }))}
        <Button onClick={() => runCommand(cmd)} reason={blockedReason(state, cmd, at)}>
          <span className="flex items-center gap-1.5">
            <Icon name={KIND_ICON.centre} className="size-5" />
            {t('animalPanel.nursery')} · {durationText(Math.min(animal.adultAt - at, BREEDING.nurseryMs[species.rarity - 1]!))}
            <Price coins={nurseryFee(species)} className="text-sm" />
          </span>
        </Button>
      </>
    );
  }
  if (pairing) {
    const partnerId = pairing.maleId === animal.id ? pairing.femaleId : pairing.maleId;
    const partner = h.animals.find((a) => a.id === partnerId)?.name ?? '';
    const { steer } = pairing;
    const steering = steer && h.animals.find((a) => a.id === steer.animalId);
    return (
      <>
        {note(t('animalPanel.pairingRunning', { partner, time: durationText(pairing.endsAt - at) }))}
        {steering && note(t('animalPanel.steering', { name: steering.name, variant: variantName(steer.geneId) }))}
        <FinishNow state={state} what="pairing" habitatId={h.id} animalId={animal.id} endsAt={pairing.endsAt} at={at} />
      </>
    );
  }
  if (animal.restUntil > at) return note(t('animalPanel.resting', { time: durationText(animal.restUntil - at) }));
  const candidates = pairCandidates(state, h.id, animal.id, at);
  if (candidates.length === 0) return note(t('animalPanel.noPartner'));
  const species = getSpecies(animal.speciesId);
  const duration = durationText(pairingMs(state, species));
  const genes = steerableGenes(animal);
  // The gene picked can be gone from the list once the animal's sheet changes.
  const steerGene = genes.some((g) => g.id === picked) ? picked : null;
  const steer = steerGene === null ? undefined : { animalId: animal.id, geneId: steerGene };
  const premium = steerPremium(species);
  return (
    <>
      {genes.length > 0 && (
        <div className="flex flex-col gap-2 rounded-card bg-gem-soft p-2.5">
          <p className="text-sm font-semibold">{t('animalPanel.steer', { name: animal.name })}</p>
          {genes.map((g) => (
            <Button key={g.id} pressed={g.id === steerGene} onClick={() => setPicked(g.id === steerGene ? null : g.id)} reason={state.premium < premium ? t('error.notEnoughPremium') : null}>
              <span className="flex items-center gap-1.5">
                {variantName(g.id)}
                <PremiumPrice premium={premium} />
              </span>
            </Button>
          ))}
          <p className="text-xs font-semibold text-ink-soft">{t('animalPanel.steerBack')}</p>
        </div>
      )}
      {candidates.map(({ animal: partner, chance, relation, error }) => {
        const [maleId, femaleId] = animal.sex === 'm' ? [animal.id, partner.id] : [partner.id, animal.id];
        return (
          <Button
            key={partner.id}
            pointed={pointed && !error}
            onClick={() => {
              // The next pairing starts without it, so premium is never spent by habit.
              if (runCommand({ type: 'startPairing', habitatId: h.id, maleId, femaleId, steer })) setPicked(null);
            }}
            reason={error && t(`error.${error}`)}
          >
            <span className="flex w-full flex-col gap-0.5 text-left">
              <span className="flex items-center gap-1.5">
                <Icon name={sexIcon(partner.sex)} className="size-4" />
                <span className="flex-1 font-bold">{partner.name}</span>
                <Price coins={pairFee(species)} className="text-sm" />
                {steer && <PremiumPrice premium={premium} />}
              </span>
              <span className="text-xs font-semibold text-ink-soft">
                {t('animalPanel.chance', { percent: Math.round(chance * 100) })} · {duration}
              </span>
              {variantChances(animal, partner, steerGene).map(({ gene, chance: ofCub }) => (
                <span key={gene.id} className="text-xs font-bold text-leaf">
                  {t('animalPanel.variantChance', { variant: variantName(gene.id), percent: Math.round(ofCub * 1000) / 10 })}
                </span>
              ))}
              {relation && <span className="text-xs font-bold text-berry">{t(`relation.${relation}`)}</span>}
            </span>
          </Button>
        );
      })}
    </>
  );
}

/**
 * The colour genes of the animal's species that are in play: the variant it shows is visible to all; after a gene
 * test every gene reads shows, carrier or none; before it, the gene test button (or its countdown).
 */
function Genes({ state, h, animal, at }: { state: GameState; h: HabitatObj; animal: Animal; at: number }) {
  const genes = liveGenesOf(animal.speciesId);
  if (genes.length === 0) return null;
  const rules = parkRules(state);
  const shown = visibleVariant(animal, genes);
  const job = centreJobOf(state, animal.id, 'geneTest');
  const cmd = { type: 'startGeneTest', habitatId: h.id, animalId: animal.id } as const;
  const status = { shows: 'animalPanel.geneShows', carrier: 'animalPanel.geneCarrier', clear: 'animalPanel.geneClear' } as const;
  return (
    <PanelSection title={t('animalPanel.genes')}>
      {shown && <p className="text-sm font-extrabold">{t(`gene.${shown.id}` as HuKey)}</p>}
      {animal.geneTested ? (
        <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 rounded-card bg-mint/60 p-2.5 text-sm ring-1 ring-edge">
          {geneLines(animal, genes).map(({ gene, status: s }) => (
            <Fact key={gene.id} label={t(`gene.${gene.id}` as HuKey)}>
              {t(status[s])}
            </Fact>
          ))}
        </dl>
      ) : job ? (
        <>
          <p className="text-sm font-semibold text-ink-soft">{t('animalPanel.geneTestRunning', { time: durationText(job.endsAt - at) })}</p>
          <FinishNow state={state} what="centre" habitatId={h.id} animalId={animal.id} endsAt={job.endsAt} at={at} />
        </>
      ) : (
        <>
          <p className="text-sm font-semibold text-ink-soft">{t('animalPanel.geneUnknown')}</p>
          <Button onClick={() => runCommand(cmd)} reason={blockedReason(state, cmd, at)}>
            <span className="flex items-center gap-1.5">
              <Icon name={KIND_ICON.centre} className="size-5" />
              {t('animalPanel.geneTest')} · {durationText(rules.geneTestMs)}
              <Price coins={geneTestFee(getSpecies(animal.speciesId), rules)} className="text-sm" />
            </span>
          </Button>
        </>
      )}
    </PanelSection>
  );
}
