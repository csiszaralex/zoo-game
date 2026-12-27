import { CARE_SCALE_STEPS, type CareType } from '../data';
import { isUrgentStep } from '../game';
import { t } from '../i18n/t';
import { Sign } from './Sign';

/** Fill colour of each care meter; the same hues as the care icons (--color-care-*, src/index.css). */
export const METER_FILL: Record<CareType, string> = {
  feed: 'bg-care-feed',
  water: 'bg-care-water',
  groom: 'bg-care-groom',
  cuddle: 'bg-care-cuddle',
};

/** A care meter as CARE_SCALE_STEPS segments, the first `step` of them filled; an urgent step gets a red track and a "!". */
export function MeterSteps({ care, step }: { care: CareType; step: number }) {
  const urgent = isUrgentStep(step);
  return (
    <div className="flex flex-1 items-center gap-1" role="img" aria-label={t('meter.steps', { step, max: CARE_SCALE_STEPS })}>
      {Array.from({ length: CARE_SCALE_STEPS }, (_, i) => (
        <span
          key={i}
          className={`h-3.5 flex-1 rounded-full ${i < step ? METER_FILL[care] : urgent ? 'bg-berry-soft' : 'bg-white ring-1 ring-edge'}`}
        />
      ))}
      {urgent && <Sign bad className="-my-1" />}
    </div>
  );
}
