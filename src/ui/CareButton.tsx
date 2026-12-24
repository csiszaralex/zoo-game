import { FIRST_CARE_OF_DAY_FACTOR, type CareType, type SpeciesDef } from '../data';
import { applyCommand, careStockNeed, firstCareOfDay, meterStep, stockCost, waitMs, type GameState, type HabitatObj } from '../game';
import { defName, t } from '../i18n/t';
import { whenText } from './animalInfo';
import { Button } from './Button';
import { Price } from './Cards';
import { careState } from './careState';
import { usePointed } from './firstSteps';
import { runCommand } from './command';
import { Icon } from './Icon';
import { careIcon, stockIcon } from './icons';
import { MeterSteps } from './MeterSteps';

interface CareButtonProps {
  state: GameState;
  habitat: HabitatObj;
  /** The species living in `habitat` (its first animal's). */
  species: SpeciesDef;
  care: CareType;
  /** The meter's emptiness at `at` (habitatNeeds). */
  emptiness: number;
  at: number;
  /** Shows the meter on the care scale (MeterSteps) between the name and the dose: the ring menu has no meters of its own. */
  withMeter?: boolean;
  className?: string;
}

/**
 * One care of a habitat (the habitat panel and the map's ring menu): it runs the `care` command, is enabled only when the
 * care can be done now (careState 'ready'), and shows the stock dose (careStockNeed) or, while the care is not needed yet,
 * when it will be. The day's first care of its kind (firstCareOfDay) says that it pays more. Units the stock lacks are bought with the same click, at the price the button shows.
 */
export function CareButton({ state, habitat, species, care, emptiness, at, withMeter = false, className = '' }: CareButtonProps) {
  const need = careStockNeed(species, habitat.animals.length, care, emptiness);
  const missing = need ? Math.max(0, need.units - state.stock[need.item]) : 0;
  const cmd = { type: 'care', habitatId: habitat.id, care, buyMissing: true } as const;
  const result = applyCommand(state, cmd, at);
  const look = careState(result);
  const wait = look === 'notNeeded' ? waitMs(state, cmd, at) : null;
  const feed = usePointed('care:feed');
  const water = usePointed('care:water');
  const pointed = look === 'ready' && ((care === 'feed' && feed) || (care === 'water' && water));
  // The name line and the dose line (cut to one line) are always there, so a button keeps its height in every state.
  return (
    <Button
      onClick={() => runCommand(cmd)}
      disabled={look !== 'ready'}
      pointed={pointed}
      className={`relative ${look === 'short' ? 'ring-2 ring-sun disabled:opacity-90' : ''} ${className}`}
    >
      {look !== 'notNeeded' && firstCareOfDay(habitat, care, at) && (
        <span className="absolute -top-2 right-1 rounded-full bg-sun px-1.5 text-[10px] leading-4 font-extrabold text-ink ring-1 ring-white">
          {t('care.firstOfDay', { factor: FIRST_CARE_OF_DAY_FACTOR })}
        </span>
      )}
      <span className="flex items-center gap-1.5">
        <Icon name={careIcon(care)} className="size-7" />
        {t(`care.${care}`)}
      </span>
      {withMeter && (
        <span className="flex w-full">
          <MeterSteps care={care} step={meterStep(1 - emptiness)} />
        </span>
      )}
      <span className={`flex h-4 items-center gap-1 truncate text-xs font-semibold ${look === 'short' ? 'text-ink' : 'text-ink-soft'}`}>
        {wait !== null && whenText(wait)}
        {wait === null && need && (
          <>
            <Icon name={stockIcon(need.item)} className="size-4 shrink-0" />
            <span className="truncate">
              {missing > 0
                ? t('habitatPanel.careBuy', { amount: missing, item: defName('stock', need.item) })
                : t('common.amount', { amount: need.units, item: defName('stock', need.item) })}
            </span>
            {missing > 0 && <Price coins={stockCost(need.item, missing)} />}
          </>
        )}
      </span>
    </Button>
  );
}
