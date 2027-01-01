import type { RedFlag } from '../schemas/race';
import { median } from './median';

/**
 * **Where a race was stopped.** The database has no red flag, so this is worked out from what a red
 * flag does: much of the field waits for many minutes at the same point of the race.
 *
 * From 2016 the wait is recorded as a pit stop, and the lap is exact. Before that only the lap time
 * shows it, and the lap can be one late. `server/redFlags.test.ts` checks every race from 2016 on
 * against the published list.
 *
 * **It cannot see a race that ended under a red flag.** Nobody restarted, so nobody waited: Belgium
 * 2021, and Japan 2014 after its second stoppage.
 */

export interface LapTime {
  driverRef: string;
  lap: number;
  timeMs: number | null;
}

export interface StopTime {
  driverRef: string;
  lap: number;
  durationMs: number | null;
}

/** No tyre change and no safety car costs four minutes. */
const WAIT_MS = 240_000;

/** One or two cars can be in the garage for a repair. A third of the field cannot. */
const FIELD_SHARE = 0.3;

/** Laps next to each other are one stoppage: lapped cars meet it on an earlier lap. */
function groupAdjacent(laps: readonly number[]): number[][] {
  const groups: number[][] = [];
  for (const lap of [...new Set(laps)].sort((a, b) => a - b)) {
    const last = groups.at(-1);
    if (last !== undefined && last.at(-1) === lap - 1) last.push(lap);
    else groups.push([lap]);
  }
  return groups;
}

export function findRedFlags(laps: readonly LapTime[], stops: readonly StopTime[]): RedFlag[] {
  const byLap = new Map<number, LapTime[]>();
  for (const row of laps) byLap.set(row.lap, [...(byLap.get(row.lap) ?? []), row]);
  const isMuchOfField = (cars: number, lap: number) =>
    cars >= FIELD_SHARE * (byLap.get(lap)?.length ?? Infinity);

  const waits = stops.filter((stop) => (stop.durationMs ?? 0) > WAIT_MS);
  const fromStops = groupAdjacent(waits.map((stop) => stop.lap))
    .filter((group) =>
      isMuchOfField(waits.filter((stop) => group.includes(stop.lap)).length, group[0] ?? 0),
    )
    .map((group) => ({ lap: group.at(-1) ?? 0, isExact: true }));

  const timesOf = (rows: readonly LapTime[]) =>
    rows.map((row) => row.timeMs).filter((ms): ms is number => ms !== null);
  const typical = median(
    [...byLap.values()]
      .map(timesOf)
      .filter((t) => t.length > 0)
      .map(median),
  );
  const fromTimes = groupAdjacent(
    [...byLap]
      .filter(([lap, rows]) =>
        isMuchOfField(timesOf(rows).filter((ms) => ms > typical + WAIT_MS).length, lap),
      )
      .map(([lap]) => lap),
  )
    .map((group) => ({ lap: group[0] ?? 0, isExact: false }))
    /* The wait lands on the lap of the stop, or the one after. */
    .filter(({ lap }) => !fromStops.some((flag) => Math.abs(flag.lap - lap) <= 1));

  return [...fromStops, ...fromTimes].sort((a, b) => a.lap - b.lap);
}
