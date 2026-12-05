import { useEffect, useState, type ReactNode } from 'react';
import { MAX_NAME_LENGTH, getSpecies, liveGenesOf } from '../data';
import { animalResale, type HabitatObj } from '../game';
import { defName, t } from '../i18n/t';
import { setHighlight } from '../render/highlight';
import { now, useGameStore } from '../store/gameStore';
import { ageText, leavesNoPair, moveTargets } from './animalInfo';
import { Button } from './Button';
import { Portrait, Price } from './Cards';
import { runCommand } from './command';
import { Icon } from './Icon';
import { KIND_ICON, sexIcon } from './icons';
import { Panel, PanelSection } from './Panel';

interface AnimalPanelProps {
  habitatId: number;
  animalId: number;
  onBack: () => void;
  onClose: () => void;
}

/**
 * Sheet of one animal: portrait, editable name, sex, age and origin, moving it to another habitat, selling it.
 * App keeps `habitatId` current when the animal moves and returns to the habitat panel when it is sold.
 */
export function AnimalPanel({ habitatId, animalId, onBack, onClose }: AnimalPanelProps) {
  const state = useGameStore((s) => s.state);
  const h = state.objects.find((o): o is HabitatObj => o.id === habitatId && o.kind === 'habitat');
  const animal = h?.animals.find((a) => a.id === animalId);
  const [draft, setDraft] = useState(animal?.name ?? '');
  // A move target under the pointer (or keyboard focus) is lit up on the map; nothing stays lit once the sheet closes.
  useEffect(() => () => setHighlight(null), []);
  // App switches away once the animal is gone; until then render nothing.
  if (!h || !animal) return null;

  const species = getSpecies(animal.speciesId);
  const targets = moveTargets(state, h.id, animal.id);

  // A refused name (empty or too long) shows its error as a toast and the old name comes back.
  const rename = () => {
    if (draft.trim() === animal.name) setDraft(animal.name);
    else if (!runCommand({ type: 'renameAnimal', habitatId: h.id, animalId: animal.id, name: draft })) setDraft(animal.name);
    else setDraft(draft.trim());
  };

  return (
    <Panel title={animal.name} icon="paw" onClose={onClose}>
      <Button onClick={onBack} className="self-start">
        <span className="flex items-center gap-1.5">
          <Icon name={KIND_ICON.habitat} className="size-5" />
          {t('animalPanel.back')}
        </span>
      </Button>

      <div className="flex items-center gap-3">
        <Portrait speciesId={animal.speciesId} className="size-24" />
        <span className="text-lg font-extrabold">{defName('species', animal.speciesId)}</span>
      </div>

      <label className="flex flex-col gap-1 text-sm font-bold">
        {t('animalPanel.name')}
        <input
          value={draft}
          maxLength={MAX_NAME_LENGTH}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={rename}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
          }}
          className="rounded-card bg-white px-3 py-2 text-base font-semibold ring-2 ring-edge outline-none focus:ring-leaf"
        />
      </label>

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-card bg-mint/60 p-2.5 text-sm ring-1 ring-edge">
        <Fact label={t('animalPanel.sex')}>
          <Icon name={sexIcon(animal.sex)} className="size-4" />
          {t(`sex.${animal.sex}`)}
        </Fact>
        <Fact label={t('animalPanel.age')}>{ageText(animal.bornAt, now())}</Fact>
        <Fact label={t('animalPanel.origin')}>{t('animalPanel.bought')}</Fact>
      </dl>

      <PanelSection title={t('animalPanel.move')}>
        {targets.length === 0 ? (
          <p className="text-sm font-semibold text-ink-soft">{t('animalPanel.noTarget')}</p>
        ) : (
          targets.map((target) => (
            <div
              key={target.id}
              className="flex flex-col"
              onPointerEnter={() => setHighlight(target.id)}
              onPointerLeave={() => setHighlight(null)}
              onFocus={() => setHighlight(target.id)}
              onBlur={() => setHighlight(null)}
            >
              <Button
                onClick={() => {
                  // The target leaves the list after the move, so no pointerleave would clear it.
                  setHighlight(null);
                  runCommand({ type: 'moveAnimal', fromHabitatId: h.id, animalId: animal.id, toHabitatId: target.id });
                }}
              >
                <span className="flex w-full items-center gap-1.5">
                  <Icon name={KIND_ICON.habitat} className="size-5" />
                  <span className="flex-1 text-left">{defName('habitat', target.defId)}</span>
                  <span className="text-xs font-semibold text-ink-soft tabular-nums">
                    {t('animalPanel.targetCount', { count: target.animals.length, max: species.maxAdults })}
                  </span>
                </span>
              </Button>
            </div>
          ))
        )}
      </PanelSection>

      {leavesNoPair(h, animal.id) && <p className="rounded-card bg-sun-soft p-2.5 text-sm font-semibold">{t('animalPanel.noPairWarning')}</p>}
      <Button variant="danger" onClick={() => runCommand({ type: 'sellAnimal', habitatId: h.id, animalId: animal.id })}>
        <span className="flex items-center gap-1.5">
          {t('animalPanel.sell')}
          <Price coins={animalResale(animal, liveGenesOf(animal.speciesId))} gain />
        </span>
      </Button>
    </Panel>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="font-bold text-ink-soft">{label}</dt>
      <dd className="flex items-center gap-1 font-semibold">{children}</dd>
    </>
  );
}
