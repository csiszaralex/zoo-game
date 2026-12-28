import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { SAFARI_UNLOCK_LEVEL, type StockItem } from '../data';
import { attractiveness, safariTrips, xpToNext } from '../game';
import { defName, formatNumber, t } from '../i18n/t';
import { useGameStore } from '../store/gameStore';
import { Button } from './Button';
import { useCountUp } from './countUp';
import { Icon } from './Icon';
import { KeyHint } from './KeyHint';
import { ALBUM_KEY, PHOTO_KEY, SAFARI_KEY, STOCK_KEY, TOOL_KEYS } from './shortcuts';
import { usePointed } from './firstSteps';
import { lowStock, relevantStock } from './relevantStock';
import { stockIcon, type IconName } from './icons';
import type { BuildTool } from './mode';
import { setToastClearance } from './Toasts';
import { useNow } from './useNow';
import { parkSummary } from './valueInfo';

/** Look of the level details box under the badge. */
const BOX = 'pointer-events-auto rounded-board bg-board/90 p-1.5 text-ink shadow-board ring-1 ring-edge backdrop-blur';

/**
 * Look of the coin and premium pills, which only show a value: a soft drop shadow and no press edge, so they read
 * differently from the clickable stock pills (Button shape 'pill', standing on its edge).
 */
const MONEY_PILL = 'pointer-events-auto flex items-center rounded-full text-ink shadow-board ring-1 ring-edge';

interface HudProps {
  onStockItem: (item: StockItem) => void;
  onAlbum: () => void;
  onSafari: () => void;
  onPhoto: () => void;
  onSettings: () => void;
  /** The build mode's tool in use (buildToolOf), or null when build mode is off: then no tool picker shows. */
  tool: BuildTool | null;
  onTool: (tool: BuildTool) => void;
}

/**
 * Top row floating over the scene: the feed stock pills on the left, the level badge in the middle (in build mode with
 * the tool picker under it), the coin and premium pills, the animal book, safari, photo mode and settings buttons on the right. The gaps between them
 * let clicks through to the scene. The pills wrap inside their column on narrow screens.
 */
export function Hud({ onStockItem, onAlbum, onSafari, onPhoto, onSettings, tool, onTool }: HudProps) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div ref={ref} className="pointer-events-none grid grid-cols-[1fr_auto_1fr] items-start gap-2 p-2">
      <StockBox onPick={onStockItem} />
      {/* The tool picker hangs under the badge without growing the HUD, so the dock under the HUD does not move. */}
      <div className="relative flex flex-col items-center">
        <LevelBadge hud={ref} />
        {tool && <ToolPicker hud={ref} tool={tool} onTool={onTool} />}
      </div>
      <MoneyBox hud={ref} onAlbum={onAlbum} onSafari={onSafari} onPhoto={onPhoto} onSettings={onSettings} />
    </div>
  );
}

const TOOLS: ReadonlyArray<{ tool: BuildTool; icon: IconName; label: 'hud.build' | 'hud.demolish' | 'hud.move' }> = [
  { tool: 'build', icon: 'build', label: 'hud.build' },
  { tool: 'demolish', icon: 'demolish', label: 'hud.demolish' },
  { tool: 'move', icon: 'move', label: 'hud.move' },
];

/**
 * Build mode's tools side by side under the level badge; the one in use is pressed (demolish in red). The toasts move
 * below it (useToastClearance); the level details box opens over it (z-10).
 */
function ToolPicker({ hud, tool, onTool }: { hud: RefObject<HTMLDivElement | null>; tool: BuildTool; onTool: (tool: BuildTool) => void }) {
  const box = useRef<HTMLDivElement>(null);
  useToastClearance(true, hud, box);
  return (
    <div ref={box} role="group" aria-label={t('hud.buildMode')} className={`${BOX} absolute top-full left-1/2 mt-2 flex -translate-x-1/2 gap-1`}>
      {TOOLS.map((x) => (
        <Button
          key={x.tool}
          onClick={() => onTool(x.tool)}
          pressed={x.tool === tool}
          variant={x.tool !== tool ? 'plain' : x.tool === 'demolish' ? 'danger' : 'primary'}
          shape="dock"
          className="relative pr-4"
        >
          <KeyHint k={TOOL_KEYS[x.tool]} />
          <span className="flex items-center gap-1.5">
            <Icon name={x.icon} className="size-5" />
            <span className="text-xs">{t(x.label)}</span>
          </span>
        </Button>
      ))}
    </div>
  );
}

/**
 * The stock of every feed in use, one pill each; a click opens the stock panel at that item (`onPick`). Each pill sits
 * in a 44 px high row item, the height its touch area needs (Button shape 'pill'). One that runs low has a "!" (lowStock).
 */
function StockBox({ onPick }: { onPick: (item: StockItem) => void }) {
  const level = useGameStore((s) => s.state.level);
  const stock = useGameStore((s) => s.state.stock);
  const pointed: Partial<Record<StockItem, boolean>> = { grass: usePointed('stock:grass'), water: usePointed('stock:water') };
  const objects = useGameStore((s) => s.state.objects);
  const items = useMemo(() => relevantStock(level), [level]);
  const low = useMemo(() => lowStock({ objects, stock }), [objects, stock]);
  return (
    <ul className="flex flex-wrap gap-1.5 justify-self-start">
      {items.map((id) => (
        <li key={id} className="pointer-events-auto flex min-h-11 items-center">
          <Button
            onClick={() => onPick(id)}
            pointed={pointed[id]}
            variant="mint"
            shape="pill"
            label={t(low.has(id) ? 'hud.stockItemLow' : 'hud.stockItem', { item: defName('stock', id), amount: formatNumber(stock[id]), key: STOCK_KEY })}
          >
            <span className="flex items-center gap-1 tabular-nums">
              <Icon name={stockIcon(id)} />
              {formatNumber(stock[id])}
              {low.has(id) && <span className="grid size-4.5 place-items-center rounded-full bg-berry text-xs font-extrabold text-white">!</span>}
            </span>
          </Button>
        </li>
      ))}
    </ul>
  );
}

/**
 * A details box under a HUD control: open state, and the refs of the control's wrapper (`root`) and the box (`box`).
 * The box closes on Escape (taken before App's Escape, which then leaves the panel and mode alone) and on a press
 * anywhere outside `root`. While it reaches into the area under the HUD (`hud`, which App lays out right above that
 * area), the toasts move down below it (setToastClearance).
 */
function useHudBox(hud: RefObject<HTMLDivElement | null>) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      setOpen(false);
    };
    // Capture phase, so a handler further down that stops the event's propagation cannot hide the press from it.
    const onPointer = (e: PointerEvent) => {
      if (!(e.target instanceof Node) || !root.current?.contains(e.target)) setOpen(false);
    };
    // On document, so it runs before App's Escape listener on window.
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer, true);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer, true);
    };
  }, [open]);

  useToastClearance(open, hud, box);
  return { open, setOpen, root, box };
}

/**
 * While `active`, keeps the toasts below `box`, a box hanging from the HUD (`hud`) into the area under it
 * (setToastClearance), measured again whenever either changes size.
 */
function useToastClearance(active: boolean, hud: RefObject<HTMLDivElement | null>, box: RefObject<HTMLDivElement | null>) {
  const source = useId();
  useLayoutEffect(() => {
    const hudEl = hud.current;
    const boxEl = box.current;
    if (!active || !hudEl || !boxEl) return;
    const measure = () => setToastClearance(source, boxEl.getBoundingClientRect().bottom - hudEl.getBoundingClientRect().bottom);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(hudEl);
    observer.observe(boxEl);
    return () => {
      observer.disconnect();
      setToastClearance(source, 0);
    };
  }, [active, hud, box, source]);
}

/** Radius of the XP ring around the level badge, in its 48x48 viewBox; the stroke stays inside the badge. */
const RING_R = 21;
const RING_LENGTH = 2 * Math.PI * RING_R;

/**
 * The level in a round badge ringed by the XP progress; a click shows the level and the XP in a box under it, which
 * closes on the badge too (useHudBox). From the lg breakpoint (1024 px) it is centred under the badge;
 * narrower, it hangs from the badge's right edge and opens to the left, away from the side panel (Panel, at the right
 * edge), so the two stay apart down to 768 px width; below that it paints over the panel (z-10) instead of under it.
 */
function LevelBadge({ hud }: { hud: RefObject<HTMLDivElement | null> }) {
  const level = useGameStore((s) => s.state.level);
  const xp = useGameStore((s) => s.state.xp);
  const next = xpToNext(level);
  const share = Math.min(1, xp / next);
  const { open, setOpen, root, box } = useHudBox(hud);

  return (
    <div ref={root} className="pointer-events-auto relative flex flex-col items-center">
      <Button
        onClick={() => setOpen((o) => !o)}
        variant="primary"
        shape="badge"
        expanded={open}
        label={t('hud.level', { level })}
        className="relative size-12"
      >
        <svg viewBox="0 0 48 48" className="absolute inset-0 size-full -rotate-90" aria-hidden>
          <circle cx="24" cy="24" r={RING_R} fill="none" strokeWidth="4" className="stroke-white/35" />
          <circle
            cx="24"
            cy="24"
            r={RING_R}
            fill="none"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={RING_LENGTH}
            strokeDashoffset={RING_LENGTH * (1 - share)}
            className="stroke-xp"
          />
        </svg>
        <span aria-hidden className="text-xl font-extrabold">
          {level}
        </span>
      </Button>
      {open && (
        <div ref={box} className={`${BOX} absolute right-0 top-full z-10 mt-2 flex w-40 lg:right-auto lg:left-1/2 lg:-translate-x-1/2 flex-col gap-1 px-2.5 py-2`}>
          <span className="text-sm font-extrabold">{t('hud.level', { level })}</span>
          <div className="flex items-center gap-1">
            <Icon name="xp" className="size-4" />
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-xp/15">
              <div className="h-full rounded-full bg-xp" style={{ width: `${share * 100}%` }} />
            </div>
          </div>
          <span className="text-xs font-semibold text-ink-soft tabular-nums">{t('hud.xp', { xp, next })}</span>
        </div>
      )}
    </div>
  );
}

/** The zoo's attractiveness, then coins and premium, one pill each, then the round buttons of the animal book, the safari, photo mode and the settings. */
function MoneyBox({ hud, onAlbum, onSafari, onPhoto, onSettings }: { hud: RefObject<HTMLDivElement | null>; onAlbum: () => void; onSafari: () => void; onPhoto: () => void; onSettings: () => void }) {
  const coins = useGameStore((s) => s.state.coins);
  const premium = useGameStore((s) => s.state.premium);
  return (
    <div className="flex flex-wrap justify-end gap-1.5 justify-self-end">
      <AttractivenessPill hud={hud} />
      <Currency icon="coin" label={t('hud.coins')} value={coins} className="bg-sun-soft" />
      <Currency icon="premium" label={t('hud.premium')} title={t('hud.premiumUse')} value={premium} className="bg-gem-soft" />
      <div className="pointer-events-auto flex min-h-11 items-center gap-1.5">
        <Button onClick={onAlbum} variant="mint" shape="badge" label={t('hud.album', { key: ALBUM_KEY })} className="size-11">
          <Icon name="book" className="size-6" />
        </Button>
        <SafariButton onClick={onSafari} />
        <Button onClick={onPhoto} variant="mint" shape="badge" label={t('hud.photo', { key: PHOTO_KEY })} className="size-11">
          <Icon name="camera" className="size-6" />
        </Button>
        <Button onClick={onSettings} variant="mint" shape="badge" label={t('hud.settings')} className="size-11">
          <Icon name="settings" className="size-6" />
        </Button>
      </div>
    </div>
  );
}

/** Opens the safari, from the level that unlocks it: with the number of trips that wait, or an exclamation mark while one is running. */
function SafariButton({ onClick }: { onClick: () => void }) {
  const state = useGameStore((s) => s.state);
  const trips = safariTrips(state, useNow());
  if (state.level < SAFARI_UNLOCK_LEVEL) return null;
  const running = state.safari.trip !== null;
  return (
    <Button onClick={onClick} variant="mint" shape="badge" label={t(running ? 'hud.safariRunning' : 'hud.safari', { trips, key: SAFARI_KEY })} className="relative size-11">
      <Icon name="jeep" className="size-7" />
      {(running || trips > 0) && (
        <span aria-hidden className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-sun text-xs font-extrabold text-ink ring-2 ring-white">
          {running ? '!' : trips}
        </span>
      )}
    </Button>
  );
}

/**
 * The zoo's attractiveness in a pill; a click shows the park summary (attractiveness, visitors an hour, the trash
 * penalty) in a box under it, like the level badge's (useHudBox).
 */
function AttractivenessPill({ hud }: { hud: RefObject<HTMLDivElement | null> }) {
  const state = useGameStore((s) => s.state);
  const at = useNow();
  const { open, setOpen, root, box } = useHudBox(hud);
  const value = Math.round(attractiveness(state, at));
  return (
    <div ref={root} className="pointer-events-auto relative flex min-h-11 items-center">
      <Button onClick={() => setOpen((o) => !o)} variant="mint" shape="pill" expanded={open} label={t('hud.attractiveness', { amount: value })}>
        <span className="flex items-center gap-1 tabular-nums">
          <Icon name="heart" />
          {formatNumber(value)}
        </span>
      </Button>
      {open && (
        <div ref={box} className={`${BOX} absolute right-0 top-full z-10 mt-2 w-56 px-2.5 py-2 text-sm font-semibold`}>
          {parkSummary(state, at)}
        </div>
      )}
    </div>
  );
}

/** A money pill: on a change the number runs to the new value and the pill pulses (useCountUp). */
function Currency({ icon, label, value, className, title = label }: { icon: IconName; label: string; value: number; className: string; title?: string }) {
  const { shown, changes } = useCountUp(value);
  return (
    <div
      key={changes}
      title={title}
      className={`${MONEY_PILL} gap-1.5 py-1 pl-1 pr-3 motion-reduce:animate-none ${changes > 0 ? 'animate-bump' : ''} ${className}`}
    >
      <Icon name={icon} className="size-7" />
      <span className="sr-only">{label}:</span>
      {/* Screen readers get the final value at once, not every step of the run. */}
      <span className="text-xl font-extrabold tabular-nums" aria-hidden>
        {formatNumber(shown)}
      </span>
      <span className="sr-only">{formatNumber(value)}</span>
    </div>
  );
}

/**
 * The build mode button at the left edge, under the stock box: switches build mode on and off (`building` highlights
 * it while on). Its tools (build, demolish, move) are picked under the level badge (Hud). The stock panel opens from
 * the HUD's stock pills, the settings from the button next to the money.
 */
export function ActionDock({ building, onBuildMode }: { building: boolean; onBuildMode: () => void }) {
  const pointed = usePointed('buildMode');
  return (
    <nav className="pointer-events-auto absolute left-2 top-0 flex flex-col items-stretch gap-2">
      <DockButton
        icon="build"
        label={t('hud.buildMode')}
        shortcut={TOOL_KEYS.build}
        onClick={onBuildMode}
        variant={building ? 'primary' : 'plain'}
        pressed={building}
        pointed={pointed && !building}
      />
    </nav>
  );
}

function DockButton({
  icon,
  label,
  shortcut,
  onClick,
  variant = 'plain',
  pressed,
  pointed,
}: {
  icon: IconName;
  label: string;
  /** The key that does the same (KeyHint). */
  shortcut: string;
  onClick: () => void;
  variant?: 'plain' | 'primary' | 'danger';
  /** Set only on a toggle (build mode). */
  pressed?: boolean;
  pointed?: boolean;
}): ReactNode {
  return (
    <Button onClick={onClick} variant={variant} pressed={pressed} pointed={pointed} shape="dock" className="relative">
      <KeyHint k={shortcut} />
      <span className={`grid size-8 place-items-center rounded-full ${variant === 'plain' ? 'bg-mint' : 'bg-white'}`}>
        <Icon name={icon} className="size-6" />
      </span>
      <span className="text-xs">{label}</span>
    </Button>
  );
}
