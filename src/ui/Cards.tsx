import type { ReactNode } from 'react';
import { HOME_BONUS, getHabitat, type SpeciesDef } from '../data';
import { parkRules, variantOf, type Animal } from '../game';
import { defName, formatNumber, t } from '../i18n/t';
import { useGameStore } from '../store/gameStore';
import { Icon } from './Icon';
import { BIRTHDAY_PROP } from '../render/objectProps';
import { PORTRAIT_PX, decorUrl, portraitUrl, silhouetteUrl, trophyUrl } from './icons';
import { animalDetails, animalFigures } from './valueInfo';

/**
 * A coin amount: the coin icon and the number; screen readers get the full "N érme". `gain` marks money the
 * player receives (a sale) with a "+" before the number.
 */
export function Price({ coins, gain = false, className = '' }: { coins: number; gain?: boolean; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 font-extrabold tabular-nums ${className}`}>
      <Icon name="coin" className="size-4" />
      <span aria-hidden>
        {gain && '+'}
        {formatNumber(coins)}
      </span>
      <span className="sr-only">{t('common.coins', { coins })}</span>
    </span>
  );
}

/** An amount of premium with its icon and name, as a price on a button. */
export function PremiumPrice({ premium }: { premium: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs font-extrabold tabular-nums">
      <Icon name="premium" className="size-4" />
      {t('common.premium', { premium })}
    </span>
  );
}

/** "Unlocks at level N" with a padlock. */
export function Locked({ level }: { level: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs font-bold text-ink">
      <Icon name="lock" className="size-4" />
      {t('build.unlockAt', { level })}
    </span>
  );
}

/** The portrait of a species or of a colour variant (`id`: species or gene id; public/portraits, white background) in a rounded frame. */
export function Portrait({ id, className = 'size-16' }: { id: string; className?: string }) {
  return <Picture src={portraitUrl(id)} className={`bg-white ${className}`} />;
}

/** The portrait of one animal: in the colours of the variant it shows, if any. */
export function AnimalPortrait({ animal, className }: { animal: Animal; className?: string }) {
  return <Portrait id={variantOf(animal) ?? animal.speciesId} className={className} />;
}

/** The flat shape of a species (public/silhouettes), for one the zoo never had, in the frame of a Portrait. */
export function Silhouette({ speciesId, className = 'size-16' }: { speciesId: string; className?: string }) {
  return <Picture src={silhouetteUrl(speciesId)} className={`bg-mint ${className}`} />;
}

/** The picture of a species' golden statue (public/trophies), in the frame of a Portrait. */
export function TrophyPortrait({ speciesId, className = 'size-16' }: { speciesId: string; className?: string }) {
  return <Picture src={trophyUrl(speciesId)} className={`bg-white ${className}`} />;
}

/** The picture of the cake of the park's birthdays, in the frame of a Portrait. */
export function CakePicture({ className = 'size-16' }: { className?: string }) {
  return <Picture src={decorUrl(BIRTHDAY_PROP)} className={`bg-white ${className}`} />;
}

function Picture({ src, className }: { src: string; className: string }) {
  return (
    <img
      src={src}
      alt=""
      aria-hidden
      draggable={false}
      loading="lazy"
      width={PORTRAIT_PX}
      height={PORTRAIT_PX}
      className={`shrink-0 rounded-card object-cover ring-2 ring-edge ${className}`}
    />
  );
}

/** A small rounded label with an icon or a colour swatch in front. */
function Chip({ title, children }: { title: string; children: ReactNode }) {
  return (
    <span title={title} className="inline-flex items-center gap-1 rounded-full bg-mint px-2 py-0.5 text-xs font-bold">
      {children}
    </span>
  );
}

/**
 * Species card: portrait, name, the habitat it is at home in (with its ground colour), price or unlock level, its three
 * figures (animalFigures) and the rest folded under "Részletek".
 * `children` (the buy buttons) go under it and are shown only while the species is unlocked.
 */
export function SpeciesCard({ species, level, children }: { species: SpeciesDef; level: number; children?: ReactNode }) {
  const traits = useGameStore((s) => s.state.traits);
  const locked = species.unlockLevel > level;
  const habitat = getHabitat(species.habitat);
  return (
    <div className="flex flex-col gap-2 rounded-card bg-mint/60 p-2 ring-1 ring-edge">
      <div className="flex items-center gap-3">
        <Portrait id={species.id} className={`size-16 ${locked ? 'opacity-60 grayscale' : ''}`} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate text-base font-extrabold">{defName('species', species.id)}</span>
          <div className="flex flex-wrap gap-1">
            <Chip title={t('card.habitat', { pct: Math.round(HOME_BONUS * 100) })}>
              <Icon name="leaf" className="size-4" />
              <span className="size-3 rounded-full ring-1 ring-ink/20" style={{ backgroundColor: habitat.groundColor }} />
              <span className="sr-only">{t('card.habitat', { pct: Math.round(HOME_BONUS * 100) })}:</span>
              {defName('habitat', habitat.id)}
            </Chip>
          </div>
          {locked ? <Locked level={species.unlockLevel} /> : <Price coins={species.cost} className="text-sm" />}
        </div>
      </div>
      <ul className="grid grid-cols-3 gap-1.5">
        {animalFigures(species).map((f) => (
          <li key={f.icon} title={f.hint} className="flex flex-col items-center rounded-card bg-board px-1 py-1.5 text-center leading-tight">
            <Icon name={f.icon} />
            <span className="text-sm font-extrabold">{f.value}</span>
            <span className="text-xs font-semibold text-ink-soft">{f.label}</span>
          </li>
        ))}
      </ul>
      {!locked && children}
      <details className="text-xs font-semibold text-ink-soft">
        <summary className="cursor-pointer rounded-control py-2 font-bold text-ink focus-visible:outline-3 focus-visible:outline-sun">{t('card.details')}</summary>
        {animalDetails(species, parkRules({ traits }))}
      </details>
    </div>
  );
}
