import type { AreaId } from '../data';
import { AREA_PICTURE, decorUrl, defIcon, equipmentUrl, iconUrl, type IconName } from './icons';

/**
 * One icon from public/icons. Decorative: the text next to it (or an sr-only label) names the thing.
 * `className` replaces the default size (size-5, 20 px).
 */
export function Icon({ name, className = 'size-5' }: { name: IconName; className?: string }) {
  return <img src={iconUrl(name)} alt="" aria-hidden draggable={false} className={`inline-block shrink-0 ${className}`} />;
}

/** The picture of a catalog definition: a decoration or a piece of equipment as it looks on the map, an area by its AREA_PICTURE, anything else its icon (defIcon). */
export function DefPicture({ kind, id, className }: { kind: Parameters<typeof defIcon>[0] | 'decor' | 'equipment' | 'area'; id: string; className: string }) {
  if (kind === 'area') return <DefPicture kind="decor" id={AREA_PICTURE[id as AreaId]} className={className} />;
  if (kind !== 'decor' && kind !== 'equipment') return <Icon name={defIcon(kind, id)} className={className} />;
  return <img src={kind === 'decor' ? decorUrl(id) : equipmentUrl(id)} alt="" aria-hidden draggable={false} loading="lazy" className={`inline-block shrink-0 object-contain ${className}`} />;
}
