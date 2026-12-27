import { albumOf, newBirthday } from '../game';
import { formatNumber, t } from '../i18n/t';
import type { Placement } from '../render/Scene';
import { useGameStore } from '../store/gameStore';
import { CakePicture } from './Cards';
import { useCelebrationStore } from './celebration';
import { runCommand } from './command';
import { ConfettiBurst } from './ConfettiBurst';
import { Dialog } from './Dialog';
import { useLevelUpStore } from './levelUp';
import { Fact } from './Panel';
import { useNow } from './useNow';

/** The placement of the cake of birthday `year`. */
export const cakePlacement = (year: number): Placement => ({ kind: 'birthday', defId: String(year), size: 1 });

const see = () => void runCommand({ type: 'seeBirthday' });

/** The park's birthday (newBirthday): what it has reached so far, and its cake to put down. The other dialogs go first. */
export function BirthdayDialog({ onPlace }: { onPlace: (p: Placement) => void }) {
  const state = useGameStore((s) => s.state);
  const away = useGameStore((s) => s.away !== null);
  const levelUp = useLevelUpStore((s) => s.summary !== null);
  const celebration = useCelebrationStore((s) => s.queue.length > 0);
  const year = newBirthday(state, useNow());
  if (year === null || away || levelUp || celebration) return null;

  const { species, variants } = albumOf(state);
  const records = [...species.values()];
  const sum = (of: 'had' | 'born') => records.reduce((n, r) => n + r[of], 0);
  return (
    <Dialog
      id="birthday-title"
      title={t('birthday.title')}
      badge={<p className="text-sm font-bold">{t('birthday.age', { year })}</p>}
      okLabel={t('birthday.later')}
      action={{
        label: t('birthday.place'),
        reason: null,
        onClick: () => {
          see();
          onPlace(cakePlacement(year));
        },
      }}
      onClose={see}
      over={<ConfettiBurst />}
    >
      <div className="flex flex-col items-center gap-3 text-center">
        <CakePicture className="size-40" />
        <p className="text-sm font-semibold text-ink-soft">{t('birthday.text')}</p>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-card bg-mint/60 p-2.5 text-sm ring-1 ring-edge">
        <Fact label={t('birthday.had')}>{formatNumber(sum('had'))}</Fact>
        <Fact label={t('birthday.born')}>{formatNumber(sum('born'))}</Fact>
        <Fact label={t('birthday.species')}>{species.size}</Fact>
        <Fact label={t('birthday.variants')}>{variants.size}</Fact>
      </dl>
    </Dialog>
  );
}
