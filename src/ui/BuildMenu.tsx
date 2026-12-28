import { useEffect, useState, type ReactNode } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { ALL_DECORATIONS, BASE_RULES, DECOR_THEMES, ALL_HABITATS, ALL_SHOPS, ALL_PATHS, ALL_STORAGE, BREEDING_CENTRE, HOLIDAY_IDS, SPECIES_WITH_MODEL, holidayAt, nextHoliday, type HolidayId, type ParkRules, type SpeciesDef } from '../data';
import { applyCommand, detachedBy, nextFirstStep, parkRules, shopFits, shopTileLimit, shopTilesUsed, type GameState } from '../game';
import { defName, formatDate, t, type HuKey } from '../i18n/t';
import type { Placement, PlacementVerdict } from '../render/Scene';
import { canTurn } from '../render/placement';
import { useHighlightStore } from '../render/highlight';
import { now, useGameStore } from '../store/gameStore';
import { Button } from './Button';
import { Portrait, Price, SpeciesCard } from './Cards';
import { pointsOf } from './firstSteps';
import { habitatName } from './habitatName';
import { DefPicture, Icon } from './Icon';
import { KeyHint } from './KeyHint';
import { isFreeKey } from '../render/keys';
import { TURN_KEY, appShortcutOf } from './shortcuts';
import { KIND_ICON } from './icons';
import { Panel } from './Panel';
import { buildInfo, speciesAtHome } from './valueInfo';

/**
 * A build-menu tab: one placement kind, or the species catalogue (animals are bought in a habitat, not placed). The
 * storage buildings have no tab of their own: they share the special tab ('centre') with the breeding centre. The golden
 * statues and the birthday cakes are placed from the animal book (AlbumPanel).
 */
type Category = Exclude<Placement['kind'], 'storage' | 'trophy' | 'birthday'> | 'animal';

/** The tabs in order; each tab's icon is KIND_ICON[kind] (src/ui/icons.ts). */
const CATEGORIES: ReadonlyArray<{ kind: Category; label: HuKey }> = [
  { kind: 'habitat', label: 'build.cat.habitat' },
  { kind: 'animal', label: 'build.cat.animal' },
  { kind: 'shop', label: 'build.cat.shop' },
  { kind: 'centre', label: 'build.cat.special' },
  { kind: 'decor', label: 'build.cat.decor' },
  { kind: 'path', label: 'build.cat.path' },
];

interface Item {
  key: string;
  placement: Placement;
  name: string;
  cost: number;
  unlockLevel: number;
  /** Background of the picture tile: the habitat's ground colour, otherwise none (the mint tile). */
  tileColor?: string;
  /** The hover bubble's text: what the item is, and for a shop what it earns. */
  info: string;
  /** The species at home in a habitat, shown as small portraits; the names are in the bubble. */
  home?: readonly SpeciesDef[];
}

function itemsOf(kind: Exclude<Category, 'animal' | 'decor'>, rules: ParkRules): Item[] {
  switch (kind) {
    case 'habitat':
      return ALL_HABITATS.map((d) => ({
        key: d.id,
        placement: { kind, defId: d.id, size: d.size },
        name: defName(kind, d.id),
        cost: d.cost,
        unlockLevel: d.unlockLevel,
        tileColor: d.groundColor,
        info: buildInfo(kind, d.id),
        home: speciesAtHome(d.id),
      }));
    case 'shop':
      return ALL_SHOPS.map((d) => catalogItem(kind, d, rules));
    case 'centre':
      return [
        {
          key: BREEDING_CENTRE.id,
          placement: { kind, defId: BREEDING_CENTRE.id, size: BREEDING_CENTRE.size },
          name: defName(kind, BREEDING_CENTRE.id),
          cost: BREEDING_CENTRE.cost,
          unlockLevel: BREEDING_CENTRE.unlockLevel,
          info: buildInfo(kind, BREEDING_CENTRE.id),
        },
        ...ALL_STORAGE.map((d) => ({
          key: d.id,
          placement: { kind: 'storage' as const, defId: d.id, size: d.size },
          name: defName('storage', d.id),
          cost: d.cost,
          unlockLevel: d.unlockLevel,
          info: buildInfo('storage', d.id),
        })),
      ];
    case 'path':
      // The path types, then the street furniture that goes on them.
      return [
        ...ALL_PATHS.map(
          (d): Item => ({
            key: d.id,
            placement: { kind, defId: d.id, size: 1 },
            name: defName(kind, d.id),
            cost: d.cost,
            unlockLevel: d.unlockLevel,
            info: buildInfo(kind, d.id),
          }),
        ),
        ...ALL_DECORATIONS.filter((d) => d.pathOnly).map((d) => catalogItem('decor', d, rules)),
      ];
  }
}

interface Section {
  title?: HuKey;
  /** A line under the title. */
  note?: string;
  /** Its cards cannot be picked now. */
  closed?: boolean;
  items: Item[];
}

/**
 * The cards of a tab, the decorations under a heading for each theme (DECOR_THEMES) and each holiday: the one that is on
 * at `at` first, the others last, with the day they come back.
 */
export function sectionsOf(kind: Exclude<Category, 'animal'>, at: number, rules: ParkRules = BASE_RULES): Section[] {
  if (kind !== 'decor') return [{ items: itemsOf(kind, rules) }];
  const on = holidayAt(at);
  const holiday = (id: HolidayId): Section => ({
    title: `holiday.${id}`,
    note: id === on ? t('build.holidayOn') : t('build.holidayNext', { date: formatDate(nextHoliday(id, at)) }),
    closed: id !== on,
    items: ALL_DECORATIONS.filter((d) => d.holiday === id).map((d) => catalogItem('decor', d, rules)),
  });
  const others = HOLIDAY_IDS.filter((id) => id !== on).sort((a, b) => nextHoliday(a, at) - nextHoliday(b, at));
  return [
    ...(on ? [holiday(on)] : []),
    ...DECOR_THEMES.map((theme) => ({
      title: `build.theme.${theme}` as const,
      items: ALL_DECORATIONS.filter((d) => d.theme === theme).map((d) => catalogItem('decor', d, rules)),
    })),
    ...others.map(holiday),
  ];
}

/** The card of a shop or decoration. */
function catalogItem(kind: 'shop' | 'decor', d: { id: string; size: number; cost: number; unlockLevel: number }, rules: ParkRules): Item {
  return { key: d.id, placement: { kind, defId: d.id, size: d.size }, name: defName(kind, d.id), cost: d.cost, unlockLevel: d.unlockLevel, info: buildInfo(kind, d.id, rules) };
}

/** Display name of what is being placed. */
export function placementName(p: Placement): string {
  return defName(p.kind, p.defId);
}

/**
 * The tab last open, kept for the session: build mode returns to the menu after each placement (stepBack), and the
 * menu should open where the player was.
 */
let lastCategory: Category = 'habitat';

interface BuildMenuProps {
  onPick: (p: Placement) => void;
  onClose: () => void;
}

/**
 * Build menu by category, as picture cards; items above the player's level are greyed out with their unlock
 * level. The animal tab is a catalogue of the species that can be bought (they are bought in a habitat panel).
 */
export function BuildMenu({ onPick, onClose }: BuildMenuProps) {
  const level = useGameStore((s) => s.state.level);
  const traits = useGameStore((s) => s.state.traits);
  const rules = parkRules({ traits });
  // A zoo has one breeding centre (place refuses a second with alreadyBuilt); its card says so up front.
  const hasCentre = useGameStore((s) => s.state.objects.some((o) => o.kind === 'centre'));
  // The shop tab says how many shop tiles are taken of what the level allows (place refuses a shop over it: shopLimit).
  const shopTiles = useGameStore((s) => shopTilesUsed(s.state));
  const shopLimit = useGameStore((s) => shopTileLimit(s.state));
  // The unlocked shops that do not fit any more; the reason stands on their cards.
  const noRoom: readonly string[] = useGameStore(useShallow((s) => ALL_SHOPS.filter((d) => d.unlockLevel <= s.state.level && !shopFits(s.state, d.size)).map((d) => d.id)));
  // The tab and the card the next first step points at (pointsOf).
  const points: readonly string[] = useGameStore(useShallow((s) => pointsOf(s.state)));
  const [category, setCategoryState] = useState<Category>(lastCategory);
  const setCategory = (c: Category) => {
    lastCategory = c;
    setCategoryState(c);
  };
  // The digit keys pick the tabs in order (appShortcutOf), as the digit on each tab shows.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const shortcut = isFreeKey(e) ? appShortcutOf(e) : null;
      const tab = shortcut?.type === 'tab' ? CATEGORIES[shortcut.index] : undefined;
      if (!tab) return;
      lastCategory = tab.kind;
      setCategoryState(tab.kind);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <Panel title={t('build.title')} icon="build" onClose={onClose}>
      <div className="grid grid-cols-3 gap-1.5">
        {CATEGORIES.map((c, i) => (
          <Button
            key={c.kind}
            onClick={() => setCategory(c.kind)}
            pressed={c.kind === category}
            pointed={c.kind !== category && points.includes(`tab:${c.kind}`)}
            shape="tab"
            className="relative"
          >
            <KeyHint k={String(i + 1)} />
            <Icon name={KIND_ICON[c.kind]} className="size-6" />
            <span className="max-w-full text-center text-xs leading-tight break-words">{t(c.label)}</span>
          </Button>
        ))}
      </div>
      {category === 'shop' && (
        <p className={`text-sm font-semibold ${noRoom.length > 0 ? 'rounded-card bg-sun-soft p-2.5' : 'text-ink-soft'}`}>
          {t('build.shopTiles', { used: shopTiles, limit: shopLimit })}
          {noRoom.length > 0 && ` ${t('build.shopTilesMore')}`}
        </p>
      )}
      {category === 'animal' ? (
        <>
          <p className="text-sm font-semibold text-ink-soft">{t('build.animalHint')}</p>
          {SPECIES_WITH_MODEL.map((s) => (
            <SpeciesCard key={s.id} species={s} level={level} />
          ))}
        </>
      ) : (
        sectionsOf(category, now(), rules).map((section) => (
          <section key={section.title ?? category} className="flex flex-col gap-1.5">
            {section.title && <h3 className="text-sm font-extrabold">{t(section.title)}</h3>}
            {section.note && <p className="text-xs font-semibold text-ink-soft">{section.note}</p>}
            <div className="grid grid-cols-2 gap-2.5 pb-1">
              {section.items.map((item) => {
                const locked = section.closed || item.unlockLevel > level;
                const full = item.placement.kind === 'shop' && noRoom.includes(item.placement.defId);
                const built = item.placement.kind === 'centre' && hasCentre;
                return (
                  // The bubble shows on hover and on keyboard focus, above the card, without moving the grid.
                  <div key={item.key} className="group relative flex flex-col">
                    <Button
                      onClick={() => onPick(item.placement)}
                      reason={section.closed ? t('error.offSeason') : locked ? t('build.unlockAt', { level: item.unlockLevel }) : built ? t('error.alreadyBuilt') : full ? t('build.shopNoRoom') : null}
                      pointed={points.includes(`card:${item.key}`)}
                      shape="card"
                    >
                      <span
                        className="relative grid h-20 place-items-center rounded-card bg-mint"
                        style={item.tileColor ? { backgroundColor: item.tileColor } : undefined}
                      >
                        {item.placement.kind === 'decor' ? (
                          <DefPicture kind="decor" id={item.placement.defId} className="size-19" />
                        ) : (
                          <span className="grid size-14 place-items-center rounded-full bg-white/90">
                            <DefPicture kind={item.placement.kind} id={item.placement.defId} className="size-10" />
                          </span>
                        )}
                        <span className="absolute left-1 top-1 rounded-full bg-white/90 px-1.5 text-xs font-bold text-ink-soft">
                          {t('build.size', { size: item.placement.size })}
                        </span>
                        {locked && (
                          <span className="absolute right-1 top-1 grid size-7 place-items-center rounded-full bg-white">
                            <Icon name="lock" className="size-5 opacity-100!" />
                          </span>
                        )}
                      </span>
                      <span className="truncate text-center text-sm font-extrabold">{item.name}</span>
                      <Price coins={item.cost} className="justify-center text-sm" />
                      {item.home && (
                        <span className="flex flex-wrap justify-center gap-0.5">
                          {item.home.map((s) => (
                            <Portrait key={s.id} id={s.id} className={`size-7 ${s.unlockLevel > level ? 'opacity-60 grayscale' : ''}`} />
                          ))}
                        </span>
                      )}
                    </Button>
                    <span
                      role="tooltip"
                      className="pointer-events-none absolute inset-x-1 bottom-full z-10 mb-1 hidden rounded-card bg-ink px-2.5 py-1.5 text-xs font-semibold text-white shadow-board group-focus-within:block group-hover:block"
                    >
                      {item.info}
                  </span>
                  </div>
                );
              })}
            </div>
          </section>
        ))
      )}
    </Panel>
  );
}

/** How a mode bar's hint reads: a plain hint, a warning (the click works but the object will not count), or a refusal. */
type HintTone = 'plain' | 'warn' | 'bad';

/**
 * The look of each hint tone, its font weight included: a weight on the hint's own span as well would be two classes for
 * one property, and Tailwind's stylesheet order, not the class order, would pick one (semibold won over bold).
 */
const HINT_CLASS: Record<HintTone, string> = {
  plain: 'font-semibold text-ink-soft',
  warn: 'rounded-md bg-sun-soft px-1.5 font-bold text-ink',
  bad: 'font-bold text-berry',
};

/**
 * The hint of the hovered tile in placement or move mode (placementVerdict): the error a click would get there, or a
 * warning that the object would stand off the paths to the entrance or repeat the decorations nearby; null when the click is fine or nothing is hovered.
 */
function verdictHint(verdict: PlacementVerdict | null): { hint: string; tone: HintTone } | null {
  if (!verdict) return null;
  if (!verdict.ok) return { hint: t(`error.${verdict.error}`), tone: 'bad' };
  // The path is the next of the first steps, so a right first click gets no warning.
  if (verdict.unconnected && nextFirstStep(useGameStore.getState().state) === 'habitat') return { hint: t('build.pathNext'), tone: 'plain' };
  if (verdict.unconnected) return { hint: t('build.unconnected'), tone: 'warn' };
  if (!verdict.repeat) return null;
  const { rank, attractiveness, alone } = verdict.repeat;
  return { hint: t('build.repeat', { rank, amount: Math.round(attractiveness * 10) / 10, alone: Math.round(alone * 10) / 10 }), tone: 'warn' };
}

/** Bottom bar of a map mode: its picture and title, a hint, the turn button when there is something to turn, and the exit button (Escape also exits). */
function ModeBar({
  picture,
  title,
  hint,
  tone = 'plain',
  onTurn,
  onExit,
}: {
  picture: ReactNode;
  title: string;
  hint: string;
  tone?: HintTone;
  onTurn?: () => void;
  onExit: () => void;
}) {
  return (
    <div className="pointer-events-auto absolute inset-x-2 bottom-2 mx-auto flex max-w-xl items-center gap-3 rounded-board border-4 border-leaf bg-board p-2 text-ink shadow-board">
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-mint">
        {picture}
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-extrabold">{title}</span>
        <span className={`self-start text-xs ${HINT_CLASS[tone]}`}>{hint}</span>
      </div>
      {onTurn && (
        <Button onClick={onTurn} shape="wide" className="relative">
          {t('build.turn')}
          <KeyHint k={TURN_KEY} />
        </Button>
      )}
      <Button onClick={onExit} variant="primary" shape="wide">
        {t('build.done')}
      </Button>
    </div>
  );
}

/** Bar shown in placement mode: what is being placed and how. */
export function PlacementBar({
  placement,
  preview,
  verdict,
  onTurn,
  onExit,
}: {
  placement: Placement;
  /** A path line's price before its second click, and how many of its tiles cannot be laid. */
  preview: { cost: number; blocked: number } | null;
  /** What a click on the hovered tile would do (Scene); not shown for a path (placementBarHint). */
  verdict: PlacementVerdict | null;
  /** Offered for what can be turned (canTurn). */
  onTurn: () => void;
  onExit: () => void;
}) {
  const title = t('build.placing', { name: placementName(placement) });
  const hint = placementBarHint(placement, preview, verdict);
  return <ModeBar picture={<DefPicture kind={placement.kind} id={placement.defId} className={placement.kind === 'decor' ? 'size-10' : 'size-7'} />} title={title} hint={hint.hint} tone={hint.tone} onTurn={canTurn(placement) ? onTurn : undefined} onExit={onExit} />;
}

/**
 * The hint of the placement bar. A path shows its line's price once the line has a start, and its usage before: the
 * verdict on the hovered tile does not fit a path, since the first click only marks where the line starts (valid on
 * any tile, an existing path included) and the line skips the tiles it cannot take (preview.blocked says how many).
 * Anything else shows why it cannot go on the tile, or that it would earn nothing there (verdictHint).
 */
export function placementBarHint(
  placement: Placement,
  preview: { cost: number; blocked: number } | null,
  verdict: PlacementVerdict | null,
): { hint: string; tone: HintTone } {
  if (placement.kind === 'path') {
    if (!preview) return { hint: t('build.pathHint'), tone: 'plain' };
    let hint = t('build.pathLine', { coins: preview.cost });
    if (preview.blocked > 0) hint += ` ${t('build.pathBlocked', { count: preview.blocked })}`;
    return { hint, tone: 'plain' };
  }
  return verdictHint(verdict) ?? { hint: t('build.placeHint'), tone: 'plain' };
}

/** Bar shown in move mode: first asks for the object to move, then for its new tile, naming the picked object. */
export function MoveBar({
  picked,
  verdict,
  onTurn,
  onExit,
}: {
  picked: Placement | null;
  /** What a click on the hovered tile would do with the picked object (Scene). */
  verdict: PlacementVerdict | null;
  /** Offered once an object that can be turned is picked (canTurn). */
  onTurn: () => void;
  onExit: () => void;
}) {
  const hint = (picked && verdictHint(verdict)) || {
    hint: picked ? t('move.placeHint', { name: placementName(picked) }) : t('move.pickHint'),
    tone: 'plain' as const,
  };
  return <ModeBar picture={<Icon name="move" className="size-7" />} title={t('move.title')} hint={hint.hint} tone={hint.tone} onTurn={picked && canTurn(picked) ? onTurn : undefined} onExit={onExit} />;
}

/**
 * What the demolish bar says while a click would sell object `id` (null: nothing under the pointer): its name, and what
 * the sale would pay or why it is refused (a dry run of the command), with a warning when it would cut others off the
 * paths to the entrance (detachedBy).
 */
export function demolishBarText(state: GameState, id: number | null, at: number): { title: string; hint: string; tone: HintTone } {
  const obj = id === null ? undefined : state.objects.find((o) => o.id === id);
  if (!obj) return { title: t('demolish.title'), hint: t('demolish.hint'), tone: 'plain' };
  const title = t('demolish.target', { name: obj.kind === 'habitat' ? habitatName(obj) : defName(obj.kind, obj.kind === 'path' ? obj.pathType : obj.defId) });
  const result = applyCommand(state, { type: 'sell', id: obj.id }, at);
  if (!result.ok) return { title, hint: t(`error.${result.error}`), tone: 'bad' };
  if (obj.kind === 'trophy' || obj.kind === 'birthday') return { title, hint: t('demolish.trophy'), tone: 'plain' };
  const refund = t('demolish.refund', { coins: result.state.coins - state.coins });
  const detached = detachedBy(state, obj.id);
  if (detached === 0) return { title, hint: refund, tone: 'plain' };
  return { title, hint: `${refund} ${t('demolish.detaches', { count: detached })}`, tone: 'warn' };
}

/** Bar shown in demolish mode: what a click on the object under the pointer (lit up red by Scene) would sell. */
export function DemolishBar({ onExit }: { onExit: () => void }) {
  const state = useGameStore((s) => s.state);
  const target = useHighlightStore((s) => (s.tone === 'demolish' ? s.id : null));
  const { title, hint, tone } = demolishBarText(state, target, now());
  return <ModeBar picture={<Icon name="demolish" className="size-7" />} title={title} hint={hint} tone={tone} onExit={onExit} />;
}
