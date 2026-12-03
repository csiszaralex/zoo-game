import { useEffect, useState } from 'react';
import { ALL_SPECIES, CARE_TYPES, getHabitat, getSpecies, type Sex, type SpeciesDef } from '../data';
import { careStockNeed, habitatNeeds, type HabitatObj } from '../game';
import { defName, t } from '../i18n/t';
import { hasModel } from '../render/models';
import { now, useGameStore } from '../store/gameStore';
import { Button } from './Button';
import { blockedReason, runCommand } from './command';
import { Panel } from './Panel';

/** Meter bars and care buttons depend on time; the panel re-reads the clock this often. */
const TICK_MS = 1000;
const SEXES: readonly Sex[] = ['m', 'f'];

/** now(), refreshed every TICK_MS while the component is mounted. */
function useNow(): number {
  const [time, setTime] = useState(now);
  useEffect(() => {
    const timer = setInterval(() => setTime(now()), TICK_MS);
    return () => clearInterval(timer);
  }, []);
  return time;
}

/** Panel of one habitat: four meters, care buttons, the animals with sell buttons, buying animals, selling the habitat. */
export function HabitatPanel({ habitatId, onClose }: { habitatId: number; onClose: () => void }) {
  const state = useGameStore((s) => s.state);
  const at = useNow();
  const h = state.objects.find((o): o is HabitatObj => o.id === habitatId && o.kind === 'habitat');
  // App closes the panel once the habitat is gone; until then render nothing.
  if (!h) return null;

  const def = getHabitat(h.defId);
  const first = h.animals[0];
  const species = first ? getSpecies(first.speciesId) : null;
  const needs = habitatNeeds(h, at);
  // An occupied habitat takes only its own species; an empty one any species that has a model.
  const buyable: readonly SpeciesDef[] = species ? [species] : ALL_SPECIES.filter((s) => hasModel(s.id));
  const sellCmd = { type: 'sell', id: h.id } as const;

  return (
    <Panel title={defName('habitat', h.defId)} onClose={onClose}>
      {species ? (
        <>
          <section className="flex flex-col gap-1">
            {CARE_TYPES.map((c) => (
              <Meter key={c} label={t(`meter.${c}`)} fullness={1 - needs[c]} />
            ))}
          </section>
          <section className="grid grid-cols-2 gap-2">
            {CARE_TYPES.map((c) => {
              const need = careStockNeed(species, h.animals.length, c);
              const cmd = { type: 'care', habitatId: h.id, care: c } as const;
              return (
                <Button key={c} onClick={() => runCommand(cmd)} reason={blockedReason(state, cmd, at)}>
                  <span className="block">{t(`care.${c}`)}</span>
                  {need && (
                    <span className="block text-xs text-stone-500">
                      {t('common.amount', { amount: need.units, item: defName('stock', need.item) })}
                    </span>
                  )}
                </Button>
              );
            })}
          </section>
        </>
      ) : (
        <p className="text-sm text-stone-600">{t('habitatPanel.empty')}</p>
      )}

      {species && (
        <section className="flex flex-col gap-2">
          <h3 className="font-semibold">
            {t('habitatPanel.animals', { count: h.animals.length, max: species.maxAdults })}
          </h3>
          {h.animals.map((a) => (
            <div key={a.id} className="flex items-center justify-between gap-2">
              <span>
                {defName('species', a.speciesId)}, {t(`sex.${a.sex}`)}
              </span>
              <Button onClick={() => runCommand({ type: 'sellAnimal', habitatId: h.id, animalId: a.id })}>
                {t('habitatPanel.sellAnimal', { coins: getSpecies(a.speciesId).resale })}
              </Button>
            </div>
          ))}
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h3 className="font-semibold">{t('habitatPanel.buy')}</h3>
        {buyable.map((s) => (
          <div key={s.id} className="flex flex-col gap-1">
            <div className="flex justify-between text-sm">
              <span className="font-medium">{defName('species', s.id)}</span>
              <span className="text-stone-500">
                {s.unlockLevel > state.level
                  ? t('build.unlockAt', { level: s.unlockLevel })
                  : t('common.coins', { coins: s.cost })}
              </span>
            </div>
            {s.unlockLevel <= state.level && (
              <div className="flex gap-2">
                {SEXES.map((sex) => {
                  const cmd = { type: 'buyAnimal', habitatId: h.id, speciesId: s.id, sex } as const;
                  return (
                    <Button key={sex} className="flex-1" onClick={() => runCommand(cmd)} reason={blockedReason(state, cmd, at)}>
                      {t(`sex.${sex}`)}
                    </Button>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </section>

      <Button
        onClick={() => runCommand(sellCmd)}
        reason={blockedReason(state, sellCmd, at)}
      >
        {t('habitatPanel.sellHabitat', { coins: def.resale })}
      </Button>
    </Panel>
  );
}

function Meter({ label, fullness }: { label: string; fullness: number }) {
  const pct = Math.round(fullness * 100);
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="w-20">{label}</span>
      <div className="h-3 flex-1 overflow-hidden rounded-full bg-stone-200">
        <div
          className={`h-full ${pct < 30 ? 'bg-red-500' : pct < 60 ? 'bg-amber-400' : 'bg-green-500'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="w-10 text-right tabular-nums">{pct}%</span>
    </div>
  );
}
