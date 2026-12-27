import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { ALL_GENES, SPECIES_WITH_MODEL, getSpecies, liveGenesOf, type GeneDef } from '../data';
import { albumOf, birthdayAt, cakeStands, pageDone, parkAge, variantStep, type Album, type GameState } from '../game';
import { factsOf } from '../i18n/facts';
import { defName, formatDate, t } from '../i18n/t';
import type { Placement } from '../render/Scene';
import { useGameStore } from '../store/gameStore';
import { Button } from './Button';
import { cakePlacement } from './BirthdayDialog';
import { CakePicture, Portrait, Silhouette, TrophyPortrait } from './Cards';
import { Icon } from './Icon';
import { Fact, Panel, PanelSection } from './Panel';
import { useNow } from './useNow';
import { variantName } from './variantName';

interface AlbumPanelProps {
  /** The species whose page is open; the list of all species without one. */
  speciesId?: string;
  onOpen: (speciesId: string | undefined) => void;
  /** Starts placing the golden statue of a finished page. */
  onPlace: (p: Placement) => void;
  onClose: () => void;
}

/** The animal book: every species, the ones the zoo never had as a silhouette, each with its own page. */
export function AlbumPanel({ speciesId, onOpen, onPlace, onClose }: AlbumPanelProps) {
  const state = useGameStore((s) => s.state);
  const album = albumOf(state);
  // Back in the list, the species whose page was open is in view again.
  const last = useRef(speciesId);
  useEffect(() => {
    if (speciesId) last.current = speciesId;
  }, [speciesId]);
  return (
    <Panel key={speciesId} title={speciesId ? defName('species', speciesId) : t('album.title')} icon="book" onClose={onClose}>
      {speciesId ? <SpeciesPage state={state} album={album} speciesId={speciesId} onBack={() => onOpen(undefined)} onPlace={onPlace} /> : <SpeciesGrid state={state} album={album} last={last} onOpen={onOpen} onPlace={onPlace} />}
    </Panel>
  );
}

/** Whether the golden statue of a species stands in the zoo. */
const trophyStands = (state: GameState, speciesId: string) => state.objects.some((o) => o.kind === 'trophy' && o.defId === speciesId);

function SpeciesGrid({ state, album, last, onOpen, onPlace }: { state: GameState; album: Album; last: RefObject<string | undefined>; onOpen: (speciesId: string) => void; onPlace: (p: Placement) => void }) {
  const lastButton = useRef<HTMLButtonElement>(null);
  // In braces: newer browsers return a promise from scrollIntoView, and an effect may return only its cleanup.
  useEffect(() => {
    lastButton.current?.scrollIntoView({ block: 'center' });
  }, []);
  return (
    <>
      <p className="text-sm font-bold text-ink-soft">
        {t('album.progress', { species: album.species.size, allSpecies: SPECIES_WITH_MODEL.length, variants: album.variants.size, allVariants: ALL_GENES.length })}
      </p>
      <div className="grid grid-cols-3 gap-2">
        {SPECIES_WITH_MODEL.map(({ id }) => {
          const genes = liveGenesOf(id);
          const found = genes.filter((g) => album.variants.has(g.id)).length;
          return (
            <Button key={id} ref={id === last.current ? lastButton : undefined} shape="card" onClick={() => onOpen(id)}>
              <span className="flex w-full flex-col items-center gap-1 text-center text-xs">
                {album.species.has(id) ? <Portrait id={id} className="size-18" /> : <Silhouette speciesId={id} className="size-18" />}
                <span className="leading-tight">{defName('species', id)}</span>
                {pageDone(album, id) && !trophyStands(state, id) && <span className="rounded-full bg-sun px-1.5 text-ink">{t('album.trophyWaits')}</span>}
                {genes.length > 0 && (
                  <span className={`rounded-full px-1.5 tabular-nums ${found === genes.length ? 'bg-sun-soft text-ink' : 'bg-mint text-ink-soft'}`}>
                    <span aria-hidden>
                      {found} / {genes.length}
                    </span>
                    <span className="sr-only">{t('album.variantsFound', { found, all: genes.length })}</span>
                  </span>
                )}
              </span>
            </Button>
          );
        })}
      </div>
      <Birthdays state={state} onPlace={onPlace} />
    </>
  );
}

/** The park's birthdays: a cake for each one so far, and when the next one is. */
function Birthdays({ state, onPlace }: { state: GameState; onPlace: (p: Placement) => void }) {
  const age = parkAge(state, useNow());
  return (
    <PanelSection title={t('birthday.section')}>
      <Note>{t('birthday.next', { date: formatDate(birthdayAt(state, age + 1)) })}</Note>
      {Array.from({ length: age }, (_, i) => i + 1).map((year) => (
        <div key={year} className="flex items-center gap-3 rounded-card bg-mint/60 p-2.5 ring-1 ring-edge">
          <CakePicture className="size-18" />
          <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
            <span className="font-extrabold">{defName('birthday', String(year))}</span>
            {cakeStands(state, year) ? (
              <span className="text-xs font-semibold text-ink-soft">{t('birthday.stands')}</span>
            ) : (
              <Button variant="primary" onClick={() => onPlace(cakePlacement(year))}>
                {t('birthday.place')}
              </Button>
            )}
          </div>
        </div>
      ))}
    </PanelSection>
  );
}

function SpeciesPage({ state, album, speciesId, onBack, onPlace }: { state: GameState; album: Album; speciesId: string; onBack: () => void; onPlace: (p: Placement) => void }) {
  const record = album.species.get(speciesId);
  const { unlockLevel } = getSpecies(speciesId);
  const genes = liveGenesOf(speciesId);
  return (
    <>
      <Button onClick={onBack} className="self-start">
        {t('album.back')}
      </Button>
      <div className="flex justify-center">{record ? <Portrait id={speciesId} className="size-44" /> : <Silhouette speciesId={speciesId} className="size-44" />}</div>
      <PanelSection title={t('album.facts')}>
        <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm font-semibold marker:text-leaf">
          {factsOf(speciesId).map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
        </ul>
      </PanelSection>
      <PanelSection title={t('album.records')}>
        {record ? (
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-card bg-mint/60 p-2.5 text-sm ring-1 ring-edge">
            <Fact label={t('album.first')}>{t('album.firstOne', { name: record.first.name, date: formatDate(record.first.bornAt) })}</Fact>
            <Fact label={t('album.had')}>{t('album.count', { count: record.had })}</Fact>
            <Fact label={t('album.born')}>{t('album.count', { count: record.born })}</Fact>
          </dl>
        ) : (
          <Note>{unlockLevel > state.level ? t('album.lockedSpecies', { level: unlockLevel }) : t('album.neverHad')}</Note>
        )}
      </PanelSection>
      {genes.length > 0 && (
        <PanelSection title={t('goals.variants')}>
          {genes.map((gene) => (
            <Variant key={gene.id} state={state} album={album} gene={gene} />
          ))}
        </PanelSection>
      )}
      <Reward state={state} album={album} speciesId={speciesId} onPlace={onPlace} />
    </>
  );
}

/** The page's reward, the golden statue: what is still missing for it, or the button that places it. */
function Reward({ state, album, speciesId, onPlace }: { state: GameState; album: Album; speciesId: string; onPlace: (p: Placement) => void }) {
  const record = album.species.get(speciesId);
  const genes = liveGenesOf(speciesId);
  const found = genes.filter((g) => album.variants.has(g.id)).length;
  const done = pageDone(album, speciesId);
  const stands = trophyStands(state, speciesId);
  return (
    <PanelSection title={t('album.reward')}>
      <div className="flex items-center gap-3 rounded-card bg-mint/60 p-2.5 ring-1 ring-edge">
        {done ? <TrophyPortrait speciesId={speciesId} className="size-18" /> : <Silhouette speciesId={speciesId} className="size-18" />}
        <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
          <span className="font-extrabold">{defName('trophy', speciesId)}</span>
          <span className="text-xs font-semibold text-ink-soft">{t(stands ? 'album.rewardStands' : done ? 'album.rewardReady' : 'album.rewardHint')}</span>
          {!done && (
            <ul className="flex flex-col gap-0.5 text-xs font-semibold">
              <Task done={record !== undefined}>{t('album.taskHad')}</Task>
              <Task done={(record?.born ?? 0) > 0}>{t('album.taskBorn')}</Task>
              {genes.length > 0 && <Task done={found === genes.length}>{t('album.taskVariants', { found, all: genes.length })}</Task>}
            </ul>
          )}
          {done && !stands && (
            <Button variant="primary" onClick={() => onPlace({ kind: 'trophy', defId: speciesId, size: 1 })}>
              <span className="flex items-center gap-1.5">
                <Icon name="statue" className="size-5" />
                {t('album.placeTrophy')}
              </span>
            </Button>
          )}
        </div>
      </div>
    </PanelSection>
  );
}

function Task({ done, children }: { done: boolean; children: ReactNode }) {
  return (
    <li className={done ? 'text-leaf' : 'text-ink-soft'}>
      <span aria-hidden>{done ? '✓ ' : '○ '}</span>
      {children}
      {done && <span className="sr-only"> ({t('album.taskDone')})</span>}
    </li>
  );
}

const Note = ({ children }: { children: ReactNode }) => <p className="rounded-card bg-mint/60 p-2.5 text-sm font-semibold text-ink-soft ring-1 ring-edge">{children}</p>;

/** A colour variant: the first animal that showed it, or its silhouette and what to do for it. */
function Variant({ state, album, gene }: { state: GameState; album: Album; gene: GeneDef }) {
  const first = album.variants.get(gene.id);
  return (
    <div className="flex items-center gap-3 rounded-card bg-mint/60 p-2.5 ring-1 ring-edge">
      {first ? <Portrait id={gene.id} className="size-18" /> : <Silhouette speciesId={gene.speciesId} className="size-18" />}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-extrabold">{variantName(gene.id)}</span>
        <span className="text-xs font-semibold text-ink-soft">
          {first ? t('album.firstOne', { name: first.name, date: formatDate(first.bornAt) }) : stepText(state, gene)}
        </span>
      </div>
    </div>
  );
}

/** What to do for a variant the zoo never had (variantStep). */
function stepText(state: GameState, gene: GeneDef): string {
  const step = variantStep(state, gene);
  switch (step.kind) {
    case 'locked':
      return t('album.lockedSpecies', { level: step.level });
    case 'pair':
      return t('album.step.pair', { male: step.male.name, female: step.female.name });
    case 'partner':
      return t(step.sex === 'm' ? 'album.step.partnerM' : 'album.step.partnerF', { name: step.carrier.name });
    case 'test':
      return t('album.step.test', { count: step.untested });
    case 'noCarrier':
    case 'lucky':
      return t(`album.step.${step.kind}`, { every: Math.round(1 / gene.carrierChance) });
    case 'buy':
      return t('album.step.buy');
  }
}
