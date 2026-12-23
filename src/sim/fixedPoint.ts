const rateAt = (t: readonly number[], level: number): number => t[Math.min(level, t.length) - 1] as number;

/** The level whose rate is off the most between two tables, and by what share; a table goes on flat after its end. */
export function tableDrift(measured: readonly number[], table: readonly number[]): { share: number; level: number } {
  let worst = { share: 0, level: 1 };
  for (let level = 1; level <= Math.max(measured.length, table.length); level++) {
    const share = Math.abs(rateAt(measured, level) / rateAt(table, level) - 1);
    if (share > worst.share) worst = { share, level };
  }
  return worst;
}

/** The mean rate of several tables at every level of the longest, rounded like a measured table. */
function meanTable(tables: readonly (readonly number[])[]): number[] {
  const length = Math.max(...tables.map((t) => t.length));
  return Array.from({ length }, (_, i) => {
    const mean = tables.reduce((sum, t) => sum + rateAt(t, i + 1), 0) / tables.length;
    return Math.round(mean * 10) / 10;
  });
}

export interface FixedPointRound {
  round: number;
  /** The table measured in this round. */
  measured: readonly number[];
  drift: { share: number; level: number };
  /** The table the next round measures with, or null when this round's own table is stable. */
  next: readonly number[] | null;
}

interface FixedPointOptions {
  /** A table is stable when its own measurement is off by at most this share at every level. */
  tolerance: number;
  maxRounds: number;
  onRound?: (r: FixedPointRound) => void;
}

/**
 * Looks for a table that the measurement made with it agrees with. The measured rate feeds back into the level curve
 * and jumps by several percent for a tiny change of the table, so following the last measurement never settles. Every
 * round therefore measures with the mean of the later half of the measurements so far: the jumps average out, and the
 * early measurements, made with tables that were still far off, drop out. Without a stable table in `maxRounds` the
 * closest one is given.
 */
export async function findStableTable(
  start: readonly number[],
  measure: (table: readonly number[]) => readonly number[] | Promise<readonly number[]>,
  { tolerance, maxRounds, onRound }: FixedPointOptions,
): Promise<{ converged: boolean; table: readonly number[] }> {
  let table = start;
  let best = { share: Infinity, table: start };
  const measurements: (readonly number[])[] = [];
  for (let round = 1; round <= maxRounds; round++) {
    const measured = await measure(table);
    const drift = tableDrift(measured, table);
    if (drift.share <= tolerance) {
      onRound?.({ round, measured, drift, next: null });
      return { converged: true, table };
    }
    if (drift.share < best.share) best = { share: drift.share, table };
    measurements.push(measured);
    table = meanTable(measurements.slice(Math.floor(measurements.length / 2)));
    onRound?.({ round, measured, drift, next: table });
  }
  return { converged: false, table: best.table };
}
