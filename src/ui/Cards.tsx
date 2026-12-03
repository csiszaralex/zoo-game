import type { ReactNode } from 'react';
import { ALL_SPECIES, getHabitat, type SpeciesDef } from '../data';
import { defName, formatNumber, t } from '../i18n/t';
import { hasModel } from '../render/models';
import { Icon } from './Icon';
import { portraitUrl, stockIcon } from './icons';

/** Species the player can buy: those whose model has arrived (PENDING_MODELS, src/render/models.ts). */
export const SPECIES_WITH_MODEL: readonly SpeciesDef[] = ALL_SPECIES.filter((s) => hasModel(s.id));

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

/** "Unlocks at level N" with a padlock. */
export function Locked({ level }: { level: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs font-bold text-ink-soft">
      <Icon name="lock" className="size-4" />
      {t('build.unlockAt', { level })}
    </span>
  );
}

/** A species portrait (public/portraits, white background) in a rounded frame. */
export function Portrait({ speciesId, className = 'size-16' }: { speciesId: string; className?: string }) {
  return (
    <img
      src={portraitUrl(speciesId)}
      alt=""
      aria-hidden
      draggable={false}
      loading="lazy"
      width={256}
      height={256}
      className={`shrink-0 rounded-card bg-white object-cover ring-2 ring-edge ${className}`}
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
 * Species card: portrait, name, suggested habitat (with its ground colour), feed, price or unlock level.
 * `children` (the buy buttons) go under it and are shown only while the species is unlocked.
 */
export function SpeciesCard({ species, level, children }: { species: SpeciesDef; level: number; children?: ReactNode }) {
  const locked = species.unlockLevel > level;
  const habitat = getHabitat(species.habitat);
  return (
    <div className="flex flex-col gap-2 rounded-card bg-mint/60 p-2 ring-1 ring-edge">
      <div className="flex items-center gap-3">
        <Portrait speciesId={species.id} className={`size-16 ${locked ? 'opacity-60 grayscale' : ''}`} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate text-base font-extrabold">{defName('species', species.id)}</span>
          <div className="flex flex-wrap gap-1">
            <Chip title={t('card.habitat')}>
              <span className="size-3 rounded-full ring-1 ring-ink/20" style={{ backgroundColor: habitat.groundColor }} />
              <span className="sr-only">{t('card.habitat')}:</span>
              {defName('habitat', habitat.id)}
            </Chip>
            <Chip title={t('card.feed')}>
              <Icon name={stockIcon(species.feed)} className="size-4" />
              <span className="sr-only">{t('card.feed')}:</span>
              {defName('stock', species.feed)}
            </Chip>
          </div>
          {locked ? <Locked level={species.unlockLevel} /> : <Price coins={species.cost} className="text-sm" />}
        </div>
      </div>
      {!locked && children}
    </div>
  );
}
