import { existsSync } from 'node:fs';
import { afterAll, describe, expect, it } from 'vitest';
import { DB_PATH } from '../config';
import { __resetDb } from '../db';
import { invalidateMemo } from '../cache/memo';
import { driverPaceSchema } from '../schemas/driverPace';
import { buildDriverPace, median, readDriverPace, type PaceLapRow } from './driverPace';

/** One driver's race: lap 1 at `opening`, then the given laps. */
const laps = (driverRef: string, times: readonly number[], round = 1): PaceLapRow[] =>
  [150_000, ...times].map((timeMs, i) => ({
    round,
    name: `Race ${String(round)}`,
    driverRef,
    teamRef: `${driverRef}-team`,
    lap: i + 1,
    timeMs,
  }));

const steady = (ms: number, count = 10): number[] => Array.from({ length: count }, () => ms);

describe('median', () => {
  it('is the middle value, or the mean of the middle two', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });
});

describe('buildDriverPace — a race measured against its own field', () => {
  const field = [
    ...laps('fast', steady(99_000)),
    ...laps('middle', steady(100_000)),
    ...laps('slow', steady(102_000)),
  ];

  it('is positive for a driver quicker than the middle of the field, negative for a slower one', () => {
    const percent = (ref: string) => buildDriverPace(ref, 2024, field).races[0]?.percent;
    expect(percent('fast')).toBeCloseTo(1, 10);
    expect(percent('middle')).toBe(0);
    expect(percent('slow')).toBeCloseTo(-2, 10);
  });

  it('leaves out lap 1, the pit stop and the safety car', () => {
    const interrupted = [...steady(99_000, 7), 120_000, 140_000, 141_000];
    const [race] = buildDriverPace('fast', 2024, [
      ...laps('fast', interrupted),
      ...laps('middle', steady(100_000)),
      ...laps('slow', steady(102_000)),
    ]).races;
    expect(race?.cleanLaps).toBe(7);
    expect(race?.percent).toBeCloseTo(1, 10);
  });

  it('does not measure a driver who ran under half the race, or let one move the middle', () => {
    const rows = [...field, ...laps('brief', steady(90_000, 3))];
    expect(buildDriverPace('brief', 2024, rows)).toMatchObject({ races: [], tooFewLaps: 1 });
    expect(buildDriverPace('middle', 2024, rows).races[0]).toMatchObject({
      percent: 0,
      driversCompared: 3,
    });
  });

  it('lists only the races the driver was in, in order', () => {
    const rows = [
      ...laps('fast', steady(80_000), 2),
      ...laps('other', steady(80_000), 3),
      ...field,
    ];
    const pace = buildDriverPace('fast', 2024, rows);
    expect(pace.races.map((race) => race.round)).toEqual([1, 2]);
    expect(pace.tooFewLaps).toBe(0);
  });
});

describe.skipIf(!existsSync(DB_PATH))('readDriverPace against the live database', () => {
  afterAll(() => {
    __resetDb();
    invalidateMemo();
  });

  it('is null for a driver the archive does not hold', () => {
    expect(readDriverPace('nobody', 2024)).toBeNull();
  });

  it('is empty before lap times begin, and for a season the driver did not race', () => {
    expect(readDriverPace('senna', 1990)?.races).toEqual([]);
    expect(readDriverPace('alonso', 2019)?.races).toEqual([]);
  });

  it('passes its schema', () => {
    expect(driverPaceSchema.safeParse(readDriverPace('hamilton', 2007)).success).toBe(true);
  });
});
