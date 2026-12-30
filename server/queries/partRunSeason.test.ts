import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { invalidateMemo } from '../cache/memo';
import type * as Config from '../config';
import { __resetDb } from '../db';
import { buildArchive, readCompare } from './compare';
import { readCompareSeasons } from './compareSeason';
import { readDriverIndex, readTeamIndex } from './directory';
import { readDriver } from './drivers';
import { readLatestCompletedRound, readLatestSeasonProgress, readNextScheduledRound } from './meta';
import { writePartRunSeasonDatabase } from './partRunSeason.fixture';
import { readNextRound } from './records';
import { raceSchema } from '../schemas/race';
import { readRace } from './race';
import { readSeason, readSeasonList, readStandingsProgression } from './seasons';
import { readTeam } from './teams';

/**
 * What the site says while a season is being run.
 *
 * The live database cannot test this from December until the next calendar is published, so
 * these cases read a small database whose latest season has 2 of 4 rounds run and one
 * cancelled. It is a real file opened by the real `getDb()`, and it needs no `data/f1.db`, so
 * unlike the live suites this one also runs in CI.
 */

const fixture = vi.hoisted(() => ({ dir: '' }));

// `config.ts` reads `F1_DB_PATH` once at load, so the path is replaced there and nothing else is.
vi.mock('../config', async (importOriginal) => ({
  ...(await importOriginal<typeof Config>()),
  get DB_PATH() {
    return `${fixture.dir}/part-run.db`;
  },
}));

beforeAll(() => {
  fixture.dir = mkdtempSync(path.join(tmpdir(), 'f1-part-run-'));
  writePartRunSeasonDatabase(path.join(fixture.dir, 'part-run.db'));
  invalidateMemo();
});

afterAll(() => {
  __resetDb();
  invalidateMemo();
  rmSync(fixture.dir, { recursive: true, force: true });
});

describe('the calendar of a season in progress', () => {
  it('reports the last round run and the next one, passing over the cancelled round', () => {
    expect(readLatestCompletedRound()).toMatchObject({ year: 2002, round: 2, date: '2002-03-17' });
    // "Called Off" is dated 31 March, before Third: ordering by date would name it.
    expect(readNextScheduledRound()).toEqual({
      year: 2002,
      round: 3,
      roundName: 'Third',
      date: '2002-04-14',
      circuitRef: 'ring',
      circuitName: 'The Ring',
    });
  });

  it('counts 4 scheduled, 2 completed and 1 cancelled, and is not complete', () => {
    expect(readLatestSeasonProgress(2002)).toEqual({
      year: 2002,
      scheduledRounds: 4,
      completedRounds: 2,
      cancelledRounds: 1,
      isComplete: false,
    });
    expect(readSeasonList().seasons).toMatchObject([
      { year: 2002, rounds: 4, completedRounds: 2, cancelledRounds: 1, isComplete: false },
      { year: 2001, rounds: 2, completedRounds: 2, cancelledRounds: 0, isComplete: true },
    ]);
  });

  it('shows a future round as scheduled, not as missing data', () => {
    const season = readSeason(2002);
    expect(season?.rounds.map((r) => [r.round, r.hasResults])).toEqual([
      [1, true],
      [2, true],
      [3, false],
      [4, false],
    ]);
    expect(season?.rounds[2]).toMatchObject({ name: 'Third', hasLapData: false, winners: [] });
    expect(season?.cancelledRounds.map((r) => r.name)).toEqual(['Called Off']);
  });

  it('opens a future race with no results rather than an empty classification', () => {
    const race = readRace(2002, 3);
    expect(race).toMatchObject({ hasResults: false, classification: [], raceLaps: null });
    expect(raceSchema.safeParse(race).error?.issues ?? []).toEqual([]);
  });
});

describe('the race a record preview is about', () => {
  it('is the next one of the season in progress', () => {
    expect(readNextRound({ year: 2002, round: 2 })).toMatchObject({
      year: 2002,
      round: 3,
      name: 'Third',
    });
  });

  /* After a finale the next race is in the next season. Asked only of the season just finished,
   * the preview would stay empty from the last race of one year to the first of the next, even
   * with the new calendar loaded. 2001 round 2 is that finale here. */
  it('is found across the end of a season', () => {
    expect(readNextRound({ year: 2001, round: 2 })).toMatchObject({ year: 2002, round: 3 });
  });

  it('is nothing after the last race the archive holds', () => {
    expect(readNextRound({ year: 2002, round: 4 })).toBeNull();
  });
});

describe('the standings of a season in progress', () => {
  it('stops the progression at the last round run, one point per round', () => {
    const progression = readStandingsProgression(2002);
    expect(progression?.rounds.map((r) => r.round)).toEqual([1, 2]);
    expect(
      progression?.drivers.map((d) => [d.driverRef, d.progression.map((p) => p.points)]),
    ).toEqual([
      ['bold', [10, 20]],
      ['able', [6, 12]],
    ]);
  });

  it('leaves the rounds not yet run as nulls in the season comparison', () => {
    const lens = readCompareSeasons(['bold'])?.seasons.find((season) => season.year === 2002);
    expect(lens?.complete).toBe(false);
    expect(lens?.rounds).toHaveLength(4);
    expect(lens?.entrants[0]?.points).toEqual([10, 20, null, null]);
  });

  it('marks the position held so far as not final in the career comparison', () => {
    const seasons = readCompare(['bold'])?.entities[0]?.seasons;
    expect(seasons?.map((s) => [s.year, s.championshipPositionIsFinal])).toEqual([
      [2001, true],
      [2002, false],
    ]);
    expect(buildArchive().map((s) => [s.year, s.isComplete])).toEqual([
      [2001, true],
      [2002, false],
    ]);
  });
});

/**
 * Trap 25. Bold and Blue lead 2002 and have won nothing; Able and Red won 2001. Every surface that
 * counts titles is asked, because each one reads the standings with its own SQL.
 */
describe('a championship leader is not a champion', () => {
  it('holds on the driver and team pages', () => {
    const bold = readDriver('bold');
    expect(bold?.seasons.find((s) => s.year === 2002)).toMatchObject({
      position: 1,
      isSeasonComplete: false,
      isChampion: false,
    });
    expect(bold?.totals.championships).toBe(0);
    expect(readDriver('able')?.totals.championships).toBe(1);
    expect(readTeam('blue')?.totals.championships).toBe(0);
    expect(readTeam('red')?.totals.championships).toBe(1);
  });

  it('holds in the driver and team lists', () => {
    const titles = (rows: readonly { ref: string; championships: number }[]) =>
      Object.fromEntries(rows.map((row) => [row.ref, row.championships]));
    expect(titles(readDriverIndex().drivers)).toEqual({ able: 1, bold: 0 });
    expect(titles(readTeamIndex().teams)).toEqual({ red: 1, blue: 0 });
  });

  it('holds in the comparison', () => {
    const entities = readCompare(['able', 'bold'])?.entities ?? [];
    expect(entities.map((e) => [e.identity.ref, e.totals.championships])).toEqual([
      ['able', 1],
      ['bold', 0],
    ]);
  });
});
