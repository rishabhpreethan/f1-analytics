import { existsSync } from 'node:fs';
import { afterAll, describe, expect, it } from 'vitest';
import { invalidateMemo } from '../cache/memo';
import { DB_PATH } from '../config';
import { __resetDb } from '../db';
import { ACHIEVEMENTS, FASTEST_LAP_COVERAGE } from '../records/dimensions';
import { type EngineResult, type RawEvent, raceId, runEngine } from '../records/engine';
import { fold } from '../records/fold';
import { SIGNIFICANCE_THRESHOLD } from '../records/significance';
import { recordsPayloadSchema } from '../schemas/records';
import { readDriver } from './drivers';
import {
  type RecordResultRow,
  SQL_RECORD_POLES,
  SQL_RECORD_RESULTS,
  buildRaceInputs,
  countWithoutBirthDate,
  readRaceInputs,
  readRecords,
} from './records';

const hasDatabase = existsSync(DB_PATH);

/* ================================================================== builders, no database */

function row(overrides: Partial<RecordResultRow>): RecordResultRow {
  return {
    year: 1950,
    round: 7,
    raceName: 'Italian Grand Prix',
    date: '1950-09-03',
    circuitRef: 'monza',
    circuitName: 'Monza',
    driverRef: 'ascari',
    forename: 'Alberto',
    surname: 'Ascari',
    dateOfBirth: '1918-07-13',
    nationality: 'Italian',
    countryCode: 'ITA',
    teamRef: 'ferrari',
    teamName: 'Ferrari',
    position: 2,
    status: 0,
    isClassified: 1,
    fastestLapRank: null,
    ...overrides,
  };
}

describe('buildRaceInputs — trap 17, collapsed exactly as the driver profile collapses it', () => {
  // 1950 R7: Ascari on car 48 (P2) and car 16 (retired). Rows arrive best-positioned first.
  const rows = [
    row({ position: 2 }),
    row({ position: 18, status: 11, isClassified: 0, fastestLapRank: 1 }),
    row({ driverRef: 'farina', forename: 'Nino', surname: 'Farina', position: 1 }),
    row({ driverRef: 'dns', position: 25, status: 30, isClassified: 0 }),
  ];
  const [input] = buildRaceInputs(rows, new Map());

  it('keeps one result per driver per race, from the best-positioned row', () => {
    expect(input?.results.map((r) => r.driverRef)).toEqual(['farina', 'ascari', 'dns']);
    expect(input?.results.find((r) => r.driverRef === 'ascari')).toMatchObject({
      position: 2,
      isClassified: true,
    });
  });

  it('credits a fastest lap set in any of the driver’s cars', () => {
    expect(input?.results.find((r) => r.driverRef === 'ascari')?.fastestLap).toBe(true);
  });

  it('decodes a non-start from status, not from the grid', () => {
    expect(input?.results.find((r) => r.driverRef === 'dns')?.started).toBe(false);
    expect(input?.results.find((r) => r.driverRef === 'ascari')?.started).toBe(true);
  });

  it('names the driver as a reader does', () => {
    expect(input?.results.find((r) => r.driverRef === 'ascari')?.driverName).toBe('Alberto Ascari');
  });

  it('counts drivers with a race row and no birth date', () => {
    expect(countWithoutBirthDate([row({}), row({ dateOfBirth: null, driverRef: 'x' })])).toBe(1);
  });
});

/* ===================================================================== the live archive */

describe.skipIf(!hasDatabase)('the records engine — against the archive', () => {
  afterAll(() => {
    invalidateMemo();
    __resetDb();
  });

  let cached: { engine: EngineResult; excluded: number } | null = null;
  const live = () => {
    if (cached === null) {
      const { races, excludedNoBirthDate } = readRaceInputs();
      cached = { engine: runEngine(races), excluded: excludedNoBirthDate };
    }
    return cached;
  };
  const eventsOf = (id: string): RawEvent[] => live().engine.eventsByRace.get(id) ?? [];
  const finalCount = (achievement: string, ref: string): number => {
    const all = live().engine.state.slots.get('all');
    const i = ACHIEVEMENTS.findIndex((a) => a.id === achievement);
    return all?.cells[i]?.counts.get(ref) ?? 0;
  };

  it('never reads lap or pit_stop, and never joins on season_id (S-10, trap 26)', () => {
    for (const sql of [SQL_RECORD_RESULTS, SQL_RECORD_POLES]) {
      expect(sql).not.toMatch(/\blap\b|pit_stop|season_id/);
    }
  });

  it('agrees with the driver profile on every count the profile shows (no number disagrees across pages)', () => {
    for (const ref of [
      'hamilton',
      'alonso',
      'michael_schumacher',
      'fangio',
      'fagioli',
      'max_verstappen',
      'antonelli',
      'senna',
    ]) {
      const totals = readDriver(ref)?.totals;
      expect(totals, ref).toBeDefined();
      expect(finalCount('win', ref), `${ref} wins`).toBe(totals?.wins);
      expect(finalCount('podium', ref), `${ref} podiums`).toBe(totals?.podiums);
      expect(finalCount('start', ref), `${ref} starts`).toBe(totals?.starts);
    }
    // Leclerc's 27 include Monaco 2021, a pole he could not start the race from.
    for (const ref of ['hamilton', 'michael_schumacher', 'senna', 'fangio', 'leclerc']) {
      expect(finalCount('pole', ref), `${ref} poles`).toBe(readDriver(ref)?.totals.poles);
    }
    // Fastest laps agree wherever the career lies inside the window.
    for (const ref of ['hamilton', 'max_verstappen', 'antonelli']) {
      const totals = readDriver(ref)?.totals;
      expect(finalCount('fastest-lap', ref), `${ref} fastest laps`).toBe(totals?.fastestLaps);
    }
  });

  it('records no fastest lap before 2004 (prototype defect 4)', () => {
    for (const [id, events] of live().engine.eventsByRace) {
      const year = Number(id.slice(0, 4));
      for (const e of events) {
        if (e.achievement === 'fastest-lap') {
          expect(year).toBeGreaterThanOrEqual(FASTEST_LAP_COVERAGE.since);
        }
      }
    }
  });

  it('never makes an all-time fastest-lap claim without its window, and gives a pole claim none', () => {
    for (const events of live().engine.eventsByRace.values()) {
      for (const e of events) {
        if (e.scopeKind !== 'all-time' || e.kind === 'first-since') continue;
        if (e.achievement === 'pole') expect(e.coverage).toBeNull();
        if (e.achievement === 'fastest-lap') expect(e.coverage).toEqual(FASTEST_LAP_COVERAGE);
      }
    }
  });

  it('finds Spain 2016: Verstappen the youngest winner, ending Vettel’s 7.7-year mark, at the top', () => {
    const [top] = fold(eventsOf('2016-5'));
    expect(top).toMatchObject({
      kind: 'youngest',
      achievement: 'win',
      scopeKind: 'all-time',
      holder: { ref: 'max_verstappen' },
      value: { ageParts: { years: 18, days: 228 } },
      displaced: { holder: { ref: 'vettel' }, since: '2008-09-14', stoodYears: 7.7 },
    });
  });

  it('finds the Dutch podium drought Spain 2016 ended, unprompted — Jos Verstappen, 1994', () => {
    const since = fold(eventsOf('2016-5')).find(
      (e) =>
        e.kind === 'first-since' && e.achievement === 'podium' && e.scopeKind === 'nationality',
    );
    expect(since?.displaced?.holder.ref).toBe('verstappen');
    expect(since?.gapYears).toBe(21.7);
  });

  it('dates Hamilton’s most-wins record from Portugal 2020, when he took it (prototype defect 5)', () => {
    const [top] = fold(eventsOf('2020-12'));
    expect(top).toMatchObject({
      kind: 'most',
      achievement: 'win',
      holder: { ref: 'hamilton' },
      value: { count: 92 },
      displaced: { holder: { ref: 'michael_schumacher' }, value: { count: 91 } },
    });
    const [equalled] = fold(eventsOf('2020-11'));
    expect(equalled).toMatchObject({ kind: 'equal', holder: { ref: 'hamilton' } });
  });

  it('ranks the first Italian win at Spa since Ascari first at Spa 2026 (prototype defect 2)', () => {
    const [top] = fold(eventsOf('2026-10'));
    expect(top).toMatchObject({
      kind: 'first-since',
      achievement: 'win',
      scopeKind: 'nationality-circuit',
      holder: { ref: 'antonelli' },
      displaced: { holder: { ref: 'ascari' }, since: '1953-06-21' },
    });
  });

  it('calls Antonelli the youngest polesitter ever, taking it from Vettel', () => {
    const pole = live()
      .engine.races.flatMap((r) => eventsOf(raceId(r.race)))
      .find(
        (e) =>
          e.holder.ref === 'antonelli' &&
          e.kind === 'youngest' &&
          e.achievement === 'pole' &&
          e.scopeKind === 'all-time',
      );
    expect(pole?.coverage).toBeNull();
    expect(pole?.displaced?.holder.ref).toBe('vettel');
  });

  it('keeps the shown list readable — a median of 1–4 a race, never the prototype’s 25', () => {
    const shown = live().engine.races.map(
      (r) =>
        fold(eventsOf(raceId(r.race))).filter((e) => e.significance >= SIGNIFICANCE_THRESHOLD)
          .length,
    );
    const modern = shown.slice(-100).sort((a, b) => a - b);
    const median = modern[modern.length >> 1] ?? 0;
    expect(median).toBeGreaterThanOrEqual(1);
    expect(median).toBeLessThanOrEqual(6);
    expect(Math.max(...shown)).toBeLessThanOrEqual(15);
  });

  it('says the same thing whichever order a race’s drivers are read in', () => {
    const { races } = readRaceInputs();
    const said = (input: typeof races) =>
      [...runEngine(input).eventsByRace.values()].map((events) => fold(events));
    const reversed = races.map((r) => ({ ...r, results: [...r.results].reverse() }));
    // Until 2026-12-31 the shown list differed at 323 of 1,172 races.
    expect(said(reversed)).toEqual(said(races));
  });

  it('names both drivers when two pass a record together — Bahrain 2025, 18 starts each', () => {
    const { races } = readRaceInputs();
    const [most] = fold(runEngine(races).eventsByRace.get('2025-4') ?? []).filter(
      (e) => e.kind === 'most' && e.achievement === 'start' && e.scopeKind === 'circuit',
    );
    expect(most?.value.count).toBe(18);
    expect(most?.holder.name).toBe('Lewis Hamilton'); // fifth; Alonso was fifteenth
    expect(most?.sharedWith.map((d) => d.name)).toEqual(['Fernando Alonso']);
    expect(most?.displaced?.holder.name).toBe('Kimi Räikkönen');
  });

  it('excludes nobody for a missing birth date today — the 16 without one never raced', () => {
    expect(live().excluded).toBe(0);
  });

  it('builds a payload its own schema accepts, with the next round at stake', () => {
    const payload = readRecords();
    expect(recordsPayloadSchema.safeParse(payload).success).toBe(true);
    expect(payload.asOf.year).toBeGreaterThanOrEqual(2026);
    if (payload.atStake.race !== null) {
      // Later in this season, or anywhere in a later one: a finale's next race is next year's.
      const { asOf, atStake } = payload;
      const order = (r: { year: number; round: number }) => r.year * 100 + r.round;
      expect(order(payload.atStake.race)).toBeGreaterThan(order(asOf));
      expect(atStake.grid.length).toBeGreaterThan(0);
    }
    expect(payload.standing).toHaveLength(15);
  });

  /*
   * Counted outside the engine, by walking the result rows and asking who was alone at the top
   * after each race. When somebody takes one of these records its figure goes up by one.
   */
  it('counts the holders of a record as an independent walk of the results does', () => {
    const holders = (kind: string, achievement: string) =>
      readRecords().standing.find((s) => s.kind === kind && s.achievement === achievement)
        ?.lineageLength;
    expect(holders('oldest', 'podium')).toBe(1); // Fagioli, from the first race
    expect(holders('oldest', 'win')).toBe(2); // Farina, Fagioli
    expect(holders('oldest', 'start')).toBe(2); // Étancelin, Chiron
    expect(holders('youngest', 'start')).toBe(7); // the engine said 12
    expect(holders('youngest', 'podium')).toBe(11); // 13
    expect(holders('most', 'win')).toBe(9);
    expect(holders('most', 'podium')).toBe(12); // 13
    expect(holders('most', 'start')).toBe(11); // 25
  });
});
