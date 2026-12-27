import { TRAIT_CHOICES, TRAIT_SWAP_HOURS, type TraitChoice, type TraitId } from '../data';
import { pickedTrait, traitCost, visitorsPerHour } from '../game';
import { t } from '../i18n/t';
import { useGameStore } from '../store/gameStore';
import { Button } from './Button';
import { Locked, Price } from './Cards';
import { blockedReason, runCommand } from './command';
import { Icon } from './Icon';
import { Panel, PanelSection } from './Panel';
import { Sign } from './Sign';
import { TRAIT_ICON, traitText } from './traits';
import { useNow } from './useNow';

/** The park's traits: every choice with its three options, the picked one marked, the others for a price. */
export function TraitsPanel({ onClose }: { onClose: () => void }) {
  const level = useGameStore((s) => s.state.level);
  return (
    <Panel title={t('traits.title')} icon="trait" onClose={onClose}>
      <p className="text-sm font-semibold text-ink-soft">{t('traits.intro', { hours: TRAIT_SWAP_HOURS })}</p>
      {TRAIT_CHOICES.map((choice) => (
        <PanelSection key={choice.level} title={t(`traits.choice.${choice.level}` as 'traits.choice.35')}>
          {level < choice.level && <Locked level={choice.level} />}
          {choice.traits.map((id) => (
            <Trait key={id} id={id} choice={choice} open={level >= choice.level} />
          ))}
        </PanelSection>
      ))}
    </Panel>
  );
}

function Trait({ id, choice, open }: { id: TraitId; choice: TraitChoice; open: boolean }) {
  const state = useGameStore((s) => s.state);
  const at = useNow();
  const picked = pickedTrait(state, choice);
  const cost = traitCost(state, id, visitorsPerHour(state, at));
  const cmd = { type: 'pickTrait', trait: id } as const;
  return (
    <div className={`flex flex-col gap-2 rounded-card p-2.5 ${picked === id ? 'bg-leaf-soft ring-2 ring-leaf' : 'bg-mint/60 ring-1 ring-edge'}`}>
      <div className="flex items-start gap-2.5">
        <Icon name={TRAIT_ICON[id]} className="size-8" />
        <div className="flex min-w-0 flex-1 flex-col">
          <h4 className="font-extrabold">{t(`trait.${id}`)}</h4>
          <p className="text-sm font-semibold text-ink-soft">{traitText(id)}</p>
        </div>
      </div>
      {picked === id && (
        <p className="flex items-center gap-1.5 text-sm font-extrabold">
          <Sign bad={false} />
          {t('traits.yours')}
        </p>
      )}
      {open && picked !== id && (
        <Button variant={picked ? 'plain' : 'primary'} onClick={() => runCommand(cmd)} reason={blockedReason(state, cmd, at)}>
          <span className="flex items-center gap-2">
            {t(picked ? 'traits.swap' : 'traits.pick')}
            {picked && <Price coins={cost} />}
          </span>
        </Button>
      )}
    </div>
  );
}
