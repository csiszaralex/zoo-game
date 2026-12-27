import { useMemo } from 'react';
import { holidayAt } from '../data';
import { now, useGameStore } from '../store/gameStore';
import { holidayDress } from './dressLayout';
import { PropGroups } from './PropInstances';

/** The entrance and the main building dressed up for the holiday that is on (holidayDress); it goes by itself, as the game's clock ticks. */
export function HolidayDress() {
  const holiday = useGameStore(() => holidayAt(now()));
  const level = useGameStore((s) => s.state.level);
  const groups = useMemo(() => (holiday ? holidayDress(holiday, level) : null), [holiday, level]);
  return groups && <PropGroups groups={groups} onPieceClick={undefined} />;
}
