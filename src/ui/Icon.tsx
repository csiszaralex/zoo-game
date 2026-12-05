import { iconUrl, type IconName } from './icons';

/**
 * One icon from public/icons. Decorative: the text next to it (or an sr-only label) names the thing.
 * `className` replaces the default size (size-5, 20 px).
 */
export function Icon({ name, className = 'size-5' }: { name: IconName; className?: string }) {
  return <img src={iconUrl(name)} alt="" aria-hidden draggable={false} className={`inline-block shrink-0 ${className}`} />;
}
