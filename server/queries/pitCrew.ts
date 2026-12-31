import { SEASON_CACHE_TTL_MS } from '../config';
import { memoize } from '../cache/memo';
import type { PitCrewSeason } from '../schemas/team';
import { median } from './median';
import { prepared } from './prepared';

/**
 * CN-6's query and arithmetic. The definition is on `pitCrewSeasonSchema`.
 *
 * A rank needs every team, so this reads every stop: 13,303 rows, whatever is asked for. The answer
 * is one small table for the whole archive, so it is worked out once an hour and shared.
 */
export const SQL_PIT_STOPS = `
SELECT v.year AS year, v.round_number AS round, v.team_ref AS teamRef, p.duration_ms AS durationMs
FROM pit_stop p
JOIN v_race v ON v.entry_id = p.session_entry_id
WHERE v.round_number IS NOT NULL AND p.duration_ms IS NOT NULL`;

const Q_PIT_STOPS = prepared(SQL_PIT_STOPS);

export interface PitStopTimeRow {
  year: number;
  round: number;
  teamRef: string;
  durationMs: number;
}

/** Longer than this is a red flag or a repair, not a tyre change. */
export const LONGEST_STOP_MS = 60_000;

/** Every team's seasons: by team reference, then by year. */
export type PitCrewTable = ReadonlyMap<string, ReadonlyMap<number, PitCrewSeason>>;

function push<K, V>(groups: Map<K, V[]>, key: K, value: V): void {
  const group = groups.get(key);
  if (group === undefined) groups.set(key, [value]);
  else group.push(value);
}

export function rankPitCrews(rows: readonly PitStopTimeRow[]): PitCrewTable {
  const stops = rows.filter((row) => row.durationMs <= LONGEST_STOP_MS);
  const raceOf = (row: PitStopTimeRow) => `${String(row.year)}:${String(row.round)}`;

  const byRace = new Map<string, number[]>();
  for (const stop of stops) push(byRace, raceOf(stop), stop.durationMs);
  const typical = new Map([...byRace].map(([race, times]) => [race, median(times)]));

  const bySeason = new Map<number, Map<string, number[]>>();
  for (const stop of stops) {
    const teams = bySeason.get(stop.year) ?? new Map<string, number[]>();
    bySeason.set(stop.year, teams);
    push(teams, stop.teamRef, ((typical.get(raceOf(stop)) ?? 0) - stop.durationMs) / 1000);
  }

  const table = new Map<string, Map<number, PitCrewSeason>>();
  for (const [year, teams] of bySeason) {
    const crews = [...teams].map(([teamRef, gains]) => ({
      teamRef,
      stops: gains.length,
      secondsGained: median(gains),
    }));
    for (const { teamRef, ...crew } of crews) {
      const seasons = table.get(teamRef) ?? new Map<number, PitCrewSeason>();
      table.set(teamRef, seasons);
      seasons.set(year, {
        ...crew,
        rank: 1 + crews.filter((other) => other.secondsGained > crew.secondsGained).length,
        teams: crews.length,
      });
    }
  }
  return table;
}

export function readPitCrews(): PitCrewTable {
  return memoize('pit-crews', SEASON_CACHE_TTL_MS, () =>
    rankPitCrews(Q_PIT_STOPS().all() as PitStopTimeRow[]),
  );
}
