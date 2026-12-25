import { decorUrl, defIcon, iconUrl, type IconName } from './icons';

/**
 * One icon from public/icons. Decorative: the text next to it (or an sr-only label) names the thing.
 * `className` replaces the default size (size-5, 20 px).
 */
export function Icon({ name, className = 'size-5' }: { name: IconName; className?: string }) {
  return <img src={iconUrl(name)} alt="" aria-hidden draggable={false} className={`inline-block shrink-0 ${className}`} />;
}

/** The picture of a catalog definition: a decoration as it looks on the map (decorUrl), anything else its icon (defIcon). */
export function DefPicture({ kind, id, className }: { kind: Parameters<typeof defIcon>[0] | 'decor'; id: string; className: string }) {
  if (kind !== 'decor') return <Icon name={defIcon(kind, id)} className={className} />;
  return <img src={decorUrl(id)} alt="" aria-hidden draggable={false} loading="lazy" className={`inline-block shrink-0 object-contain ${className}`} />;
}
