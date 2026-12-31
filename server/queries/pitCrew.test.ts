import { existsSync } from 'node:fs';
import { afterAll, describe, expect, it } from 'vitest';
import { DB_PATH } from '../config';
import { __resetDb } from '../db';
import { invalidateMemo } from '../cache/memo';
import { rankPitCrews, readPitCrews, type PitStopTimeRow } from './pitCrew';

const stops = (round: number, teamRef: string, seconds: readonly number[], year = 2019) =>
  seconds.map((s): PitStopTimeRow => ({ year, round, teamRef, durationMs: s * 1000 }));

describe('rankPitCrews — each stop against its own race', () => {
  it('is positive for a crew quicker than the race’s median stop, and ranks it first', () => {
    const table = rankPitCrews([
      ...stops(1, 'quick', [21]),
      ...stops(1, 'typical', [22]),
      ...stops(1, 'slow', [24]),
    ]);
    expect(table.get('quick')?.get(2019)).toEqual({
      secondsGained: 1,
      stops: 1,
      rank: 1,
      teams: 3,
    });
    expect(table.get('typical')?.get(2019)).toMatchObject({ secondsGained: 0, rank: 2 });
    expect(table.get('slow')?.get(2019)).toMatchObject({ secondsGained: -2, rank: 3 });
  });

  /* Only `long` stopped in the race with the 30-second pit lane. Its raw times are the slowest. */
  it('does not punish a team for stopping where the pit lane is long', () => {
    const table = rankPitCrews([
      ...stops(1, 'long', [21, 21]),
      ...stops(1, 'short', [22, 22]),
      ...stops(2, 'long', [30, 30, 30]),
      ...stops(2, 'short', [31]),
    ]);
    expect(table.get('long')?.get(2019)?.rank).toBe(1);
  });

  it('leaves out a red flag, for the team and for the race', () => {
    const table = rankPitCrews([
      ...stops(1, 'quick', [21, 1500]),
      ...stops(1, 'typical', [22, 1501]),
      ...stops(1, 'slow', [23, 1502]),
    ]);
    expect(table.get('quick')?.get(2019)).toMatchObject({ secondsGained: 1, stops: 1 });
  });

  it('ranks each season on its own', () => {
    const table = rankPitCrews([
      ...stops(1, 'a', [21]),
      ...stops(1, 'b', [23]),
      ...stops(1, 'a', [25], 2020),
      ...stops(1, 'b', [23], 2020),
    ]);
    expect([2019, 2020].map((year) => table.get('a')?.get(year)?.rank)).toEqual([1, 2]);
  });
});

describe.skipIf(!existsSync(DB_PATH))('readPitCrews against the live database', () => {
  afterAll(() => {
    __resetDb();
    invalidateMemo();
  });

  it('begins in 2011, and ranks every team of a season once', () => {
    const table = readPitCrews();
    const years = [...table.values()].flatMap((seasons) => [...seasons.keys()]);
    expect(Math.min(...years)).toBe(2011);
    const ranks = [...table.values()].flatMap((seasons) => seasons.get(2019)?.rank ?? []);
    expect(ranks.sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });
});
