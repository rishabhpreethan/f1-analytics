import type {
  RecordOutcome,
  RecordRace,
  RecordStake,
  RecordsPayload,
  StandingRecord,
} from '../schemas/records';
import type { DriverResult } from './dimensions';
import { type EngineResult, raceId, standingRecords, whatIf } from './engine';
import { compareScored, fold, score, toRecordEvent } from './fold';
import { SIGNIFICANCE_THRESHOLD } from './significance';

/**
 * Engine result → `GET /api/records`. Pure.
 *
 * ======================================================================== the grid
 *
 * `atStake` is evaluated for the drivers **entered in the `asOf` race**, each with the team
 * they drove for there. The brief said "the drivers in the latest season", and that is
 * wrong in one specific way: a driver dropped mid-season is in the latest season and cannot
 * win the next round. The latest race's entry list is the grid as the archive last saw it.
 * It is published as `atStake.grid`, because it is an assumption: at a season's first race it is
 * the previous year's drivers, and a surface has to be able to say so.
 *
 * ================================================================== one outcome, one record
 *
 * Each hypothetical is judged on **its own achievement only** — a win as a win, not also as
 * the podium and start it implies, because "if Lawson podiums" is evaluated separately and
 * the start would happen anyway. Its events are folded exactly as a real race's are, and
 * **every** distinct record clearing the threshold `latest` uses is listed — so one
 * (driver, outcome) can carry several: a Colapinto win would be both the first Argentine
 * win since Reutemann and the youngest Argentine winner. The list is flat and ranked; a
 * surface that wants one line per driver takes the first per driver.
 */

const OUTCOMES: readonly RecordOutcome[] = ['win', 'pole', 'podium'];

/** The result a hypothetical outcome stands for, carrying the driver's identity unchanged. */
export function hypothetical(base: DriverResult, outcome: RecordOutcome): DriverResult {
  const neutral = { ...base, started: true, fastestLap: false, pole: false };
  switch (outcome) {
    case 'win':
      return { ...neutral, position: 1, isClassified: true };
    case 'podium':
      return { ...neutral, position: 3, isClassified: true };
    case 'pole':
      return { ...neutral, position: 99, isClassified: false, pole: true };
  }
}

export function buildAtStake(
  engine: EngineResult,
  next: RecordRace | null,
): RecordsPayload['atStake'] {
  const last = engine.races.at(-1);
  if (next === null || last === undefined) return { race: null, grid: [], entries: [] };

  const entries: (RecordStake & { sig: ReturnType<typeof score> })[] = [];
  for (const driver of last.results) {
    for (const outcome of OUTCOMES) {
      const found = fold(whatIf(engine.state, next, hypothetical(driver, outcome), outcome));
      for (const record of found) {
        if (record.significance < SIGNIFICANCE_THRESHOLD) continue;
        entries.push({
          driver: { ref: driver.driverRef, name: driver.driverName },
          outcome,
          record: toRecordEvent(record),
          sig: record,
        });
      }
    }
  }
  entries.sort((a, b) => compareScored(a.sig, b.sig));
  return {
    race: next,
    grid: last.results.map((r) => ({
      driver: { ref: r.driverRef, name: r.driverName },
      team: { ref: r.teamRef, name: r.teamName },
    })),
    entries: entries.map(({ driver, outcome, record }) => ({ driver, outcome, record })),
  };
}

export function buildStanding(engine: EngineResult): StandingRecord[] {
  return standingRecords(engine.state)
    .map((s) => ({
      ...toRecordEvent(score(s.event)),
      lineageLength: s.lineageLength,
      coHolders: s.coHolders,
    }))
    .sort(
      (a, b) =>
        a.race.date.localeCompare(b.race.date) ||
        a.achievement.localeCompare(b.achievement) ||
        a.kind.localeCompare(b.kind),
    );
}

export function buildRecordsPayload(
  engine: EngineResult,
  next: RecordRace | null,
  excludedNoBirthDate: number,
): RecordsPayload {
  const last = engine.races.at(-1);
  if (last === undefined) throw new Error('records engine: no race with results');

  const raw = engine.eventsByRace.get(raceId(last.race)) ?? [];
  const distinct = fold(raw);
  const shown = distinct.filter((e) => e.significance >= SIGNIFICANCE_THRESHOLD);

  return {
    asOf: last.race,
    latest: shown.map(toRecordEvent),
    latestCounts: { raw: raw.length, distinct: distinct.length, shown: shown.length },
    threshold: SIGNIFICANCE_THRESHOLD,
    atStake: buildAtStake(engine, next),
    standing: buildStanding(engine),
    excludedNoBirthDate,
  };
}
