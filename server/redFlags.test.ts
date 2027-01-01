import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DB_PATH } from './config';
import { getDb } from './db';
import { readRaceLaps } from './queries/race';
import { findRedFlags, type LapTime, type StopTime } from './queries/redFlags';

/**
 * The database does not record red flags. `findRedFlags` works them out, and this file holds it to
 * the published list: https://en.wikipedia.org/wiki/List_of_red-flagged_Formula_One_races
 */

const CARS = ['a', 'b', 'c', 'd', 'e', 'f'];
const LAP = 90_000;
const HALF_AN_HOUR = 1_800_000;

/** Six cars, ten laps of 90 s. */
const laps = (slow: Record<number, number> = {}, cars = CARS): LapTime[] =>
  Array.from({ length: 10 }, (_, i) => i + 1).flatMap((lap) =>
    CARS.map((driverRef) => ({
      driverRef,
      lap,
      timeMs: cars.includes(driverRef) ? (slow[lap] ?? LAP) : LAP,
    })),
  );
const stops = (lap: number, cars: string[], durationMs: number): StopTime[] =>
  cars.map((driverRef) => ({ driverRef, lap, durationMs }));

describe('findRedFlags', () => {
  it('finds one where the field waits in the pit lane', () => {
    expect(findRedFlags(laps({ 4: HALF_AN_HOUR }), stops(3, CARS, HALF_AN_HOUR))).toEqual([
      { lap: 3, isExact: true },
    ]);
  });

  it('counts one stoppage once when lapped cars stop a lap earlier, and names the leader’s lap', () => {
    const waits = [
      ...stops(5, ['e', 'f'], HALF_AN_HOUR),
      ...stops(6, ['a', 'b', 'c', 'd'], HALF_AN_HOUR),
    ];
    expect(findRedFlags(laps(), waits)).toEqual([{ lap: 6, isExact: true }]);
  });

  it('keeps two stoppages apart when a lap was raced between them', () => {
    const waits = [...stops(4, CARS, HALF_AN_HOUR), ...stops(6, CARS, HALF_AN_HOUR)];
    expect(findRedFlags(laps(), waits).map((flag) => flag.lap)).toEqual([4, 6]);
  });

  it('does not take a long repair for a red flag', () => {
    expect(findRedFlags(laps({ 4: HALF_AN_HOUR }, ['a']), stops(3, ['a'], HALF_AN_HOUR))).toEqual(
      [],
    );
  });

  it('does not take ordinary stops, or a safety car, for a red flag', () => {
    expect(findRedFlags(laps({ 4: 140_000, 5: 150_000 }), stops(4, CARS, 20_000))).toEqual([]);
  });

  it('falls back to lap times where no stop was recorded, and says the lap is not exact', () => {
    expect(findRedFlags(laps({ 4: HALF_AN_HOUR }), [])).toEqual([{ lap: 4, isExact: false }]);
  });

  it('finds nothing in a race with no laps', () => {
    expect(findRedFlags([], [])).toEqual([]);
  });
});

/**
 * `year-round`: the laps as published, for every race stopped and restarted from 2016 on. Read on
 * 2027-01-01: 2020 on from the list, 2016 and 2017 from each race's own article. The article on
 * Brazil 2016 says there were two stoppages but not on which laps, so those two laps are our own.
 * Belgium 2021 is on the list and not here: it never restarted.
 */
const PUBLISHED: Record<string, number[]> = {
  '2016-1': [18],
  '2016-13': [9],
  '2016-20': [20, 28],
  '2017-8': [22],
  '2020-8': [27],
  '2020-9': [9, 46],
  '2020-15': [1],
  '2021-2': [33],
  '2021-6': [48],
  '2021-10': [2],
  '2021-11': [2],
  '2021-21': [13, 15],
  '2022-7': [30],
  '2022-10': [1],
  '2022-18': [2],
  '2023-3': [8, 55, 57],
  '2023-13': [64],
  '2023-19': [34],
  '2023-20': [2],
  '2024-4': [1],
  '2024-8': [1],
  '2024-21': [32],
  '2026-6': [68],
  '2026-12': [2],
  '2026-13': [3],
  '2026-19': [45],
};

describe.skipIf(!existsSync(DB_PATH))('every race from 2016 on, against the published list', () => {
  it('finds each red flag, and no other', () => {
    const races = getDb()
      .prepare(
        `SELECT y.year AS year, r.number AS round FROM round r JOIN season y ON y.id = r.season_id
         WHERE y.year >= 2016 AND r.number IS NOT NULL ORDER BY y.year, r.number`,
      )
      .all() as { year: number; round: number }[];
    expect(races.length).toBeGreaterThan(200);

    /* A car stops at the end of a lap and the list may name the next one, so one lap is allowed. */
    const found: Record<string, number[]> = {};
    for (const { year, round } of races) {
      const flags = readRaceLaps(year, round)?.redFlags ?? [];
      if (flags.length > 0) found[`${String(year)}-${String(round)}`] = flags.map((f) => f.lap);
    }
    expect(Object.keys(found)).toEqual(Object.keys(PUBLISHED));
    const apart = Object.entries(PUBLISHED).flatMap(([race, laps]) => {
      expect(found[race], race).toHaveLength(laps.length);
      return laps.map((lap, i) => Math.abs(lap - (found[race]?.[i] ?? Infinity)));
    });
    expect(Math.max(...apart)).toBeLessThanOrEqual(1);
    /* 31 stoppages: 28 on the published lap, and Italy and Tuscany (two) of 2020 one lap before. */
    expect(apart.filter((difference) => difference === 0)).toHaveLength(28);
  });
});
