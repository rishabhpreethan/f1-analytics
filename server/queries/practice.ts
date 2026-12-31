import type { PracticeResult, PracticeType, RacePractice } from '../schemas/race';
import { prepared } from './prepared';
import { roundExists } from './race';

/**
 * Practice results for one race weekend.
 *
 * Practice has no session time in the data (trap 2), so a driver's time is the lap the source marks
 * with `is_entry_fastest_lap`. **It is never worked out as the quickest lap**: nine results have a
 * quicker one, or their only one, that did not count and is not marked deleted, and formula1.com
 * leaves those out too (trap 32). `practice.test.ts` holds times to places on every session.
 *
 * **`laps_completed`, not a count of lap rows**: a driver's first lap out of the garage is not timed,
 * so the rows are always at least one short.
 *
 * Bounded by one round: at most three sessions, and 1,782 lap rows on the busiest weekend.
 */
export const SQL_RACE_PRACTICE = `
SELECT ve.session_type   AS type,
       ve.driver_ref     AS driverRef,
       ve.driver_code    AS code,
       ve.forename       AS forename,
       ve.surname        AS surname,
       ve.team_ref       AS teamRef,
       ve.team_name      AS teamName,
       ve.car_number     AS carNumber,
       ve.position       AS position,
       ve.laps_completed AS laps,
       (SELECT min(l.time_ms) FROM lap l
        WHERE l.session_entry_id = ve.entry_id AND l.is_entry_fastest_lap = 1
          AND l.is_deleted = 0) AS bestLapMs
FROM v_entry ve
WHERE ve.year = @year AND ve.round_number = @round AND ve.session_type IN ('FP1', 'FP2', 'FP3')
ORDER BY ve.position`;

/**
 * The sessions that were held, results or not. Its own statement: a `LEFT JOIN` to `v_entry` reads
 * every entry in the archive, at 60 ms against 2.
 */
const SQL_PRACTICE_SESSIONS = `
SELECT ses.type AS type
FROM season s
JOIN round r ON r.season_id = s.id
JOIN session ses ON ses.round_id = r.id
WHERE s.year = @year AND r.number = @round AND ses.type IN ('FP1', 'FP2', 'FP3')
ORDER BY ses.type`;

const Q_RACE_PRACTICE = prepared(SQL_RACE_PRACTICE);
const Q_PRACTICE_SESSIONS = prepared(SQL_PRACTICE_SESSIONS);

export type PracticeRow = PracticeResult & { type: PracticeType };

export function buildPractice(
  year: number,
  round: number,
  held: readonly PracticeType[],
  rows: readonly PracticeRow[],
): RacePractice {
  return {
    year,
    round,
    sessions: held.map((session) => {
      const results = rows.flatMap(({ type, ...result }) => (type === session ? [result] : []));
      return { type: session, results: results.some((r) => r.bestLapMs !== null) ? results : [] };
    }),
  };
}

export function readRacePractice(year: number, round: number): RacePractice | null {
  if (!roundExists(year, round)) return null;
  const held = Q_PRACTICE_SESSIONS().all({ year, round }) as { type: PracticeType }[];
  return buildPractice(
    year,
    round,
    held.map((session) => session.type),
    Q_RACE_PRACTICE().all({ year, round }) as PracticeRow[],
  );
}
