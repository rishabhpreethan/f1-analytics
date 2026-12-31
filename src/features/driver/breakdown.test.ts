import { describe, expect, it } from 'vitest';
import type { DriverRace } from '@schemas/driver';
import { causeTiles, circuitForm, reliabilityBySeason, teamHistory, yearSpans } from './breakdown';

function race(over: Partial<DriverRace>): DriverRace {
  return {
    year: 2004,
    round: 1,
    name: 'Australian Grand Prix',
    date: '2004-03-07',
    circuitRef: 'albert_park',
    circuitName: 'Albert Park',
    teamRef: 'renault',
    teamName: 'Renault',
    carNumber: 8,
    entries: 1,
    gridPosition: 5,
    gridStatus: 'grid',
    position: 3,
    outcome: 'finished',
    retirementCause: null,
    detail: 'Finished',
    isClassified: true,
    points: 6,
    lapsCompleted: 58,
    qualifyingPosition: 5,
    qualifyingSession: 'QB',
    roundHasQualifying: true,
    isPole: false,
    hasFastestLap: false,
    roundHasFastestLapData: true,
    positionsGained: 2,
    ...over,
  };
}

/** A retirement still holds a `position`, the order the cars stopped (trap 27). */
const retired = (over: Partial<DriverRace>) =>
  race({
    position: 18,
    isClassified: false,
    outcome: 'mechanical',
    retirementCause: 'mechanical',
    ...over,
  });

const absent = (over: Partial<DriverRace>) =>
  race({ position: 20, isClassified: false, outcome: 'didNotStart', ...over });

describe('yearSpans', () => {
  it('joins consecutive years and keeps a gap', () => {
    expect(yearSpans([2008, 2003, 2004, 2004, 2005])).toEqual(['2003–2005', '2008']);
    expect(yearSpans([1994])).toEqual(['1994']);
  });
});

describe('teamHistory — DR-6', () => {
  const alonso = [
    race({ year: 2003, position: 1 }),
    race({ year: 2004 }),
    race({ year: 2007, teamRef: 'mclaren', teamName: 'McLaren', position: 1 }),
    race({ year: 2008, position: 4 }),
    retired({ year: 2009 }),
  ];

  it('is one row per team, with both spells, the most recent team first', () => {
    expect(teamHistory(alonso).map(({ key, years }) => [key, years])).toEqual([
      ['renault', ['2003–2004', '2008–2009']],
      ['mclaren', ['2007']],
    ]);
  });

  it('counts a retirement as a start and leaves it out of the finishing figures', () => {
    expect(teamHistory(alonso)[0]).toMatchObject({
      starts: 4,
      wins: 1,
      podiums: 2,
      best: 1,
      average: 8 / 3,
    });
  });

  it('keeps a team the driver was entered by and never started for', () => {
    expect(teamHistory([absent({})])[0]).toMatchObject({ starts: 0, best: null, average: null });
  });
});

describe('circuitForm — DR-7', () => {
  it('puts wins first, then podiums, then the better average', () => {
    const at = (circuitRef: string, position: number) =>
      race({ circuitRef, circuitName: circuitRef, position });
    const rows = circuitForm([
      at('steady', 4),
      at('podium', 3),
      at('podium', 15),
      at('winner', 1),
      at('winner', 19),
      at('weak', 9),
    ]);
    expect(rows.map((row) => row.key)).toEqual(['winner', 'podium', 'steady', 'weak']);
  });

  it('puts a circuit never finished at last, with no average rather than a number', () => {
    const rows = circuitForm([retired({ circuitRef: 'imola' }), race({ position: 17 })]);
    expect(rows.map(({ key, average }) => [key, average])).toEqual([
      ['albert_park', 17],
      ['imola', null],
    ]);
  });

  it('leaves out a circuit where the driver never started', () => {
    expect(circuitForm([absent({})])).toEqual([]);
  });
});

describe('reliabilityBySeason — DR-8', () => {
  it('counts retirements against starts, and keeps a season without one', () => {
    const rows = reliabilityBySeason([
      race({ year: 2005 }),
      race({ year: 2004 }),
      retired({ year: 2004, round: 2 }),
      absent({ year: 2004, round: 3 }),
    ]);
    expect(rows.map(({ year, starts, retirements }) => [year, starts, retirements])).toEqual([
      [2004, 2, 1],
      [2005, 1, 0],
    ]);
  });
});

describe('causeTiles', () => {
  it('always shows the car and accidents, and the other two only when they happened', () => {
    const labels = (driver: number, unrecorded: number) =>
      causeTiles({ mechanical: 0, accident: 0, driver, unrecorded }).map((tile) => tile.label);
    expect(labels(0, 0)).toEqual(['Car trouble', 'Accidents']);
    expect(labels(1, 1)).toEqual([
      'Car trouble',
      'Accidents',
      'Driver unwell or hurt',
      'Cause not recorded',
    ]);
  });
});
