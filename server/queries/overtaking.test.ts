import { existsSync } from 'node:fs';
import { afterAll, describe, expect, it } from 'vitest';
import { invalidateMemo } from '../cache/memo';
import { DB_PATH } from '../config';
import { __resetDb, getDb } from '../db';
import {
  SQL_RACE_LAP_ORDER,
  countPasses,
  rankCircuits,
  readCircuitOvertaking,
  type LapOrderRow,
} from './overtaking';

/** One car's laps from lap 2: its place on each, and `[place, seconds]` for a slow one. */
function car(id: number, laps: readonly (number | readonly [number, number])[]): LapOrderRow[] {
  return laps.map((lap, i) => {
    const [position, seconds] = typeof lap === 'number' ? [lap, 90] : lap;
    return { car: id, lap: i + 2, position, timeMs: seconds * 1000 };
  });
}

describe('countPasses — CI-4', () => {
  it('counts each time one car gets ahead of another', () => {
    expect(countPasses([...car(1, [1, 2, 1, 1]), ...car(2, [2, 1, 2, 2])])).toBe(2);
  });

  it('counts two passes when a car gets by two others in one lap', () => {
    expect(countPasses([...car(1, [3, 1, 1]), ...car(2, [1, 2, 2]), ...car(3, [2, 3, 3])])).toBe(2);
  });

  it('does not count a place gained while the other car was in the pits', () => {
    const stopping = car(1, [1, 1, [2, 110], [2, 100], 2, 2]);
    expect(countPasses([...stopping, ...car(2, [2, 2, 1, 1, 1, 1])])).toBe(0);
  });

  it('does not count a place gained because a car ahead retired', () => {
    expect(countPasses([...car(1, [1, 1]), ...car(2, [2, 2, 1, 1]), ...car(3, [3, 3, 2, 2])])).toBe(
      0,
    );
  });
});

describe('rankCircuits', () => {
  const races = (circuitRef: string, year: number, passes: readonly number[]) =>
    passes.map((count, i) => ({ circuitRef, year, round: i + 1, passes: count }));

  it('compares each race with its own season, so an old circuit is not dull for being old', () => {
    const table = rankCircuits([
      ...races('old', 2008, [30, 30, 30]),
      ...races('other', 2008, [10, 10, 10]),
      ...races('new', 2012, [60, 60, 60]),
      ...races('another', 2012, [60, 60, 60]),
    ]);
    expect(table.get('old')).toMatchObject({ index: 1.5, rank: 1, ranked: 4 });
    expect(table.get('new')).toMatchObject({ index: 1, rank: 2 });
    expect(table.get('other')).toMatchObject({ index: 0.5, rank: 4 });
  });

  it('gives a circuit with two races an index and no rank', () => {
    const table = rankCircuits([
      ...races('wet', 2007, [90, 90]),
      ...races('dry', 2007, [10, 10, 10]),
    ]);
    expect(table.get('wet')).toMatchObject({ rank: null, ranked: 1 });
    expect(table.get('dry')?.rank).toBe(1);
  });
});

describe.skipIf(!existsSync(DB_PATH))('readCircuitOvertaking against the live database', () => {
  afterAll(() => {
    __resetDb();
    invalidateMemo();
  });

  it('puts Monaco last, and starts in 1996', () => {
    const monaco = readCircuitOvertaking('monaco');
    expect(monaco?.rank).toBe(monaco?.ranked);
    expect(monaco?.races[0]?.year).toBe(1996);
  });

  it('tells a circuit with no lap times from one that does not exist', () => {
    expect(readCircuitOvertaking('brands_hatch')).toMatchObject({
      index: null,
      rank: null,
      races: [],
    });
    expect(readCircuitOvertaking('nowhere')).toBeNull();
  });

  it('reads laps through a race’s entries and never scans the lap table', () => {
    const plan = getDb()
      .prepare(`EXPLAIN QUERY PLAN ${SQL_RACE_LAP_ORDER}`)
      .all({ sessionId: 1 }) as { detail: string }[];
    expect(plan.map((step) => step.detail).join(' | ')).not.toMatch(/SCAN/);
  });
});
