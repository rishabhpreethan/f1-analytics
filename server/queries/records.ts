import { memoize } from '../cache/memo';
import { SEASON_CACHE_TTL_MS } from '../config';
import { DatabaseUnavailableError } from '../db';
import { POLE_COVERAGE, type DriverResult, type RaceInput } from '../records/dimensions';
import { runEngine } from '../records/engine';
import { buildRecordsPayload } from '../records/payload';
import type { RecordRace, RecordsPayload } from '../schemas/records';
import { pickQualifying } from './drivers';
import { prepared } from './prepared';
import { decodeOutcome } from './race';

/**
 * ALL SQL for `GET /api/records` (ARCHITECTURE.md §3), plus the row → engine-input builders,
 * exported so CI — which has no database — exercises the collapse rather than skipping it.
 *
 * ========================================================================== S-10, the bound
 *
 * **No statement here reads `lap` or `pit_stop`.** The engine needs one pass over every race
 * classification — 26,093 rows, a whole-relation, **parameterless** read — which is the
 * posture of the directory and teammate-graph queries: no request can make it larger, and it
 * runs once per memo TTL rather than once per request. The qualifying statement takes one
 * parameter, the window's first year, which is a server constant and never a request value.
 * The next-round lookup returns one row, after the `(year, round)` taken from the data.
 *
 * Laps led would need `lap` (717,764 rows). Deferred — ARCHITECTURE.md §10.
 *
 * ===================================================== the collapse, and why it is this one
 *
 * Trap 17: 83 (driver, race) pairs hold two or three classification rows. **The rule here is
 * `collapseRaces`' rule in `queries/drivers.ts`, row for row**, because records must not
 * disagree with numbers already on the driver page:
 *
 * - the result row is the best-positioned one (`ORDER BY … (position IS NULL), position`);
 * - `started` is that row's outcome, through the same `decodeOutcome`;
 * - a fastest lap on **any** of the driver's rows counts (the profile's `hasFastestLap`);
 * - pole is `pickQualifying(...).position === 1` — the profile's function, imported, not
 *   re-derived — and like the profile it is a property of a race the driver has a row in.
 *
 * `queries/records.test.ts` asserts the engine's final counts equal `buildTotals` for six
 * careers, so the two cannot drift apart silently. Measured on the live archive: of the 83
 * multi-row pairs, **none** has its best-positioned row unclassified while another row is
 * classified, so ordering by position and ordering by classification agree today.
 */

/* ------------------------------------------------------------------------------- SQL */

/** Every race classification row, in race order, best-positioned row first per driver. */
export const SQL_RECORD_RESULTS = `
SELECT v.year            AS year,
       v.round_number    AS round,
       v.round_name      AS raceName,
       v.round_date      AS date,
       v.circuit_ref     AS circuitRef,
       v.circuit_name    AS circuitName,
       v.driver_ref      AS driverRef,
       v.forename        AS forename,
       v.surname         AS surname,
       d.date_of_birth   AS dateOfBirth,
       d.nationality     AS nationality,
       d.country_code    AS countryCode,
       v.team_ref        AS teamRef,
       v.team_name       AS teamName,
       v.position        AS position,
       v.status          AS status,
       v.is_classified   AS isClassified,
       v.fastest_lap_rank AS fastestLapRank
FROM v_race v
JOIN driver d ON d.id = v.driver_id
WHERE v.round_number IS NOT NULL
ORDER BY v.round_date, v.year, v.round_number, v.driver_ref, (v.position IS NULL), v.position`;

/**
 * Qualifying classifications from the pole window's first year. The five types are
 * `pickQualifying`'s; sprint qualifying sets the sprint grid and is not a pole.
 */
export const SQL_RECORD_QUALIFYING = `
SELECT v.year         AS year,
       v.round_number AS round,
       v.driver_ref   AS driverRef,
       v.session_type AS sessionType,
       v.position     AS position
FROM v_entry v
WHERE v.session_type IN ('Q1','Q2','Q3','QA','QB')
  AND v.year >= @fromYear
  AND v.round_number IS NOT NULL
  AND v.position IS NOT NULL`;

/**
 * The next numbered round after a race with no race classification, in that season or a later one:
 * after a finale the next race is the next season's first. `has_results` is the
 * definition of "run" (DATABASE.md §6.7a) — never a date comparison, because the archive
 * lags the calendar by about two weeks.
 */
export const SQL_RECORD_NEXT_ROUND = `
SELECT s.year      AS year,
       r.number    AS round,
       r.name      AS raceName,
       r.date      AS date,
       c.reference AS circuitRef,
       c.name      AS circuitName
FROM round r
JOIN season s       ON s.id = r.season_id
LEFT JOIN circuit c ON c.id = r.circuit_id
WHERE r.number IS NOT NULL
  AND (s.year > @year OR (s.year = @year AND r.number > @round))
  AND NOT EXISTS (SELECT 1 FROM session ses
                  JOIN session_entry se ON se.session_id = ses.id
                  WHERE ses.round_id = r.id AND ses.type = 'R')
ORDER BY s.year, r.number
LIMIT 1`;

const Q_RESULTS = prepared(SQL_RECORD_RESULTS);
const Q_QUALIFYING = prepared(SQL_RECORD_QUALIFYING);
const Q_NEXT_ROUND = prepared(SQL_RECORD_NEXT_ROUND);

/* ------------------------------------------------------------------------------- rows */

export interface RecordResultRow {
  year: number;
  round: number;
  raceName: string;
  date: string;
  circuitRef: string | null;
  circuitName: string | null;
  driverRef: string;
  forename: string;
  surname: string;
  dateOfBirth: string | null;
  nationality: string | null;
  countryCode: string | null;
  teamRef: string;
  teamName: string;
  position: number | null;
  status: number;
  isClassified: number;
  fastestLapRank: number | null;
}

export interface RecordQualifyingRow {
  year: number;
  round: number;
  driverRef: string;
  sessionType: string;
  position: number;
}

interface RoundRow {
  year: number;
  round: number;
  raceName: string;
  date: string;
  circuitRef: string | null;
  circuitName: string | null;
}

/* --------------------------------------------------------------------------- builders */

const raceKey = (year: number, round: number): string => `${String(year)}-${String(round)}`;

/**
 * A round's identity. A round with no circuit cannot be placed in any circuit scope, and
 * none exists (`round.circuit_id` is non-NULL on all 1,173 rows) — so it is a database
 * without the expected content, not a row to drop quietly.
 */
function toRace(row: RoundRow): RecordRace {
  if (row.circuitRef === null || row.circuitName === null) {
    throw new DatabaseUnavailableError('schema');
  }
  return {
    year: row.year,
    round: row.round,
    name: row.raceName,
    date: row.date,
    circuit: { ref: row.circuitRef, name: row.circuitName },
  };
}

/** `(year-round)` → drivers whose overall qualifying position was 1. */
export function polesByRace(rows: readonly RecordQualifyingRow[]): Map<string, Set<string>> {
  const byEntry = new Map<string, RecordQualifyingRow[]>();
  for (const row of rows) {
    const key = `${raceKey(row.year, row.round)}|${row.driverRef}`;
    const list = byEntry.get(key) ?? [];
    list.push(row);
    byEntry.set(key, list);
  }
  const poles = new Map<string, Set<string>>();
  for (const list of byEntry.values()) {
    const first = list[0];
    if (first === undefined) continue;
    if (pickQualifying(list)?.position !== 1) continue;
    const key = raceKey(first.year, first.round);
    const set = poles.get(key) ?? new Set<string>();
    set.add(first.driverRef);
    poles.set(key, set);
  }
  return poles;
}

/**
 * Rows → one `RaceInput` per race, one `DriverResult` per (race, driver). The rows must
 * arrive in `SQL_RECORD_RESULTS` order; the first row seen for a (race, driver) is the
 * result row and later ones only contribute a fastest lap.
 */
export function buildRaceInputs(
  rows: readonly RecordResultRow[],
  poles: ReadonlyMap<string, ReadonlySet<string>>,
): RaceInput[] {
  const races: { race: RecordRace; results: Map<string, DriverResult> }[] = [];
  let current: (typeof races)[number] | undefined;

  for (const row of rows) {
    const key = raceKey(row.year, row.round);
    if (current === undefined || raceKey(current.race.year, current.race.round) !== key) {
      current = { race: toRace(row), results: new Map() };
      races.push(current);
    }
    const existing = current.results.get(row.driverRef);
    if (existing !== undefined) {
      existing.fastestLap = existing.fastestLap || row.fastestLapRank === 1;
      continue;
    }
    const outcome = decodeOutcome(row.status);
    current.results.set(row.driverRef, {
      driverRef: row.driverRef,
      driverName: `${row.forename} ${row.surname}`,
      dateOfBirth: row.dateOfBirth,
      nationality: row.nationality,
      countryCode: row.countryCode,
      teamRef: row.teamRef,
      teamName: row.teamName,
      // Never NULL on a race row (trap 27); 999 only keeps the type total.
      position: row.position ?? 999,
      isClassified: row.isClassified === 1,
      started: outcome !== 'didNotStart' && outcome !== 'didNotQualify',
      fastestLap: row.fastestLapRank === 1,
      pole: poles.get(key)?.has(row.driverRef) ?? false,
    });
  }

  return races.map(({ race, results }) => ({
    race,
    // Classified first, best position first — so a "first since" goes to the higher finisher.
    results: [...results.values()].sort(
      (a, b) =>
        Number(b.isClassified) - Number(a.isClassified) ||
        a.position - b.position ||
        a.driverRef.localeCompare(b.driverRef),
    ),
  }));
}

/** Drivers with a race classification and no birth date — 0 on the present archive. */
export function countWithoutBirthDate(rows: readonly RecordResultRow[]): number {
  const refs = new Set<string>();
  for (const row of rows) if (row.dateOfBirth === null) refs.add(row.driverRef);
  return refs.size;
}

/* ------------------------------------------------------------------------------ reads */

export function readRaceInputs(): { races: RaceInput[]; excludedNoBirthDate: number } {
  const rows = Q_RESULTS().all() as RecordResultRow[];
  const quali = Q_QUALIFYING().all({ fromYear: POLE_COVERAGE.since }) as RecordQualifyingRow[];
  return {
    races: buildRaceInputs(rows, polesByRace(quali)),
    excludedNoBirthDate: countWithoutBirthDate(rows),
  };
}

export function readNextRound(after: Pick<RecordRace, 'year' | 'round'>): RecordRace | null {
  const row = Q_NEXT_ROUND().get({ year: after.year, round: after.round }) as RoundRow | undefined;
  return row === undefined ? null : toRace(row);
}

/**
 * `GET /api/records`. Memoised for the season TTL: the payload is global, ~tens of KB, and
 * a pure function of an archive that only changes on refresh (ARCHITECTURE.md §6
 * convention 4). The engine is stateless with respect to the database — no table is
 * written, no job runs; a refreshed archive simply produces a different payload at the
 * next expiry.
 */
export function readRecords(): RecordsPayload {
  return memoize('records', SEASON_CACHE_TTL_MS, () => {
    const { races, excludedNoBirthDate } = readRaceInputs();
    const engine = runEngine(races);
    const last = races.at(-1);
    const next = last === undefined ? null : readNextRound(last.race);
    return buildRecordsPayload(engine, next, excludedNoBirthDate);
  });
}
