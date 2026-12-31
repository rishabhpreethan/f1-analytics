import type { DriverPace } from '../schemas/driverPace';
import { driverExists } from './drivers';
import { prepared } from './prepared';

/**
 * DR-9's query and arithmetic. The definitions are on `driverPaceSchema`.
 *
 * It reads a season of laps for the **whole field**, because a race is measured against the field:
 * at most 27,000 rows and about 10 ms, entered by season and bounded by it (trap 7).
 */
export const SQL_SEASON_RACE_LAPS = `
SELECT r.number     AS round,
       r.name       AS name,
       d.reference  AS driverRef,
       t.reference  AS teamRef,
       l.number     AS lap,
       l.time_ms    AS timeMs
FROM season s
JOIN round r          ON r.season_id = s.id AND r.number IS NOT NULL
JOIN session ses      ON ses.round_id = r.id AND ses.type = 'R'
JOIN session_entry se ON se.session_id = ses.id
JOIN round_entry re   ON re.id = se.round_entry_id
JOIN team_driver td   ON td.id = re.team_driver_id
JOIN driver d         ON d.id = td.driver_id
JOIN team t           ON t.id = td.team_id
JOIN lap l            ON l.session_entry_id = se.id
WHERE s.year = @year AND l.is_deleted = 0 AND l.time_ms IS NOT NULL`;

const Q_SEASON_RACE_LAPS = prepared(SQL_SEASON_RACE_LAPS);

export interface PaceLapRow {
  round: number;
  name: string;
  driverRef: string;
  teamRef: string;
  lap: number;
  timeMs: number;
}

const CLEAN_LAP_LIMIT = 1.07;
const LEAST_SHARE_OF_RACE = 0.5;

/** The middle value, or the mean of the middle two. `NaN` for an empty list. */
export function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const upper = sorted[sorted.length >> 1] ?? Number.NaN;
  const lower = sorted[(sorted.length - 1) >> 1] ?? Number.NaN;
  return (lower + upper) / 2;
}

function cleanLaps(times: readonly number[]): number[] {
  const limit = median(times) * CLEAN_LAP_LIMIT;
  return times.filter((time) => time <= limit);
}

export function buildDriverPace(
  driverRef: string,
  year: number,
  rows: readonly PaceLapRow[],
): DriverPace {
  interface RaceLaps {
    round: number;
    name: string;
    distance: number;
    drivers: Map<string, { teamRef: string; times: number[] }>;
  }

  const races = new Map<number, RaceLaps>();
  for (const row of rows) {
    let race = races.get(row.round);
    if (race === undefined) {
      race = { round: row.round, name: row.name, distance: 0, drivers: new Map() };
      races.set(row.round, race);
    }
    race.distance = Math.max(race.distance, row.lap);
    let driver = race.drivers.get(row.driverRef);
    if (driver === undefined) {
      driver = { teamRef: row.teamRef, times: [] };
      race.drivers.set(row.driverRef, driver);
    }
    if (row.lap > 1) driver.times.push(row.timeMs);
  }

  const measured: DriverPace['races'] = [];
  let tooFewLaps = 0;

  for (const race of [...races.values()].sort((a, b) => a.round - b.round)) {
    const self = race.drivers.get(driverRef);
    if (self === undefined) continue;

    const enough = (laps: readonly number[]): boolean =>
      laps.length > 0 && laps.length >= race.distance * LEAST_SHARE_OF_RACE;

    const own = cleanLaps(self.times);
    if (!enough(own)) {
      tooFewLaps += 1;
      continue;
    }

    const field = [...race.drivers.values()]
      .map((driver) => cleanLaps(driver.times))
      .filter(enough)
      .map(median);
    const middle = median(field);

    measured.push({
      round: race.round,
      name: race.name,
      teamRef: self.teamRef,
      percent: ((middle - median(own)) / middle) * 100,
      cleanLaps: own.length,
      driversCompared: field.length,
    });
  }

  return { driverRef, year, races: measured, tooFewLaps };
}

/** `GET /api/drivers/:reference/pace/:year`, or null when the archive has no such driver. */
export function readDriverPace(reference: string, year: number): DriverPace | null {
  if (!driverExists(reference)) return null;
  return buildDriverPace(reference, year, Q_SEASON_RACE_LAPS().all({ year }) as PaceLapRow[]);
}
