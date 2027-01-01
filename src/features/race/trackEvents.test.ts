import { describe, expect, it } from 'vitest';
import { laps2026Fixture } from '@schemas/race.fixture';
import type { RaceLaps } from '@schemas/race';
import { lapHeading, mergeAdjacent, selectTrackEvents, trackEventsNote } from './trackEvents';

describe('mergeAdjacent', () => {
  it('makes laps next to each other one run — five laps behind a safety car are one safety car', () => {
    expect(mergeAdjacent([12, 13, 14, 15, 16])).toEqual([{ from: 12, to: 16 }]);
  });

  it('keeps a lap on its own, and two periods with racing between them apart', () => {
    expect(mergeAdjacent([5, 7, 20, 21])).toEqual([
      { from: 5, to: 5 },
      { from: 7, to: 7 },
      { from: 20, to: 21 },
    ]);
  });

  it('takes laps in any order, twice over, without changing the caller’s list', () => {
    const laps = [14, 12, 13, 12];
    expect(mergeAdjacent(laps)).toEqual([{ from: 12, to: 14 }]);
    expect(laps).toEqual([14, 12, 13, 12]);
  });

  it('has nothing to say about a race that was never slowed', () => {
    expect(mergeAdjacent([])).toEqual([]);
  });
});

/** Two cars, ten laps: 90 s each, except laps 5 and 6 at 130 s. */
const SLOWED: RaceLaps = {
  ...laps2026Fixture,
  redFlags: [{ lap: 3, isExact: true }],
  drivers: laps2026Fixture.drivers.slice(0, 2).map((driver) => ({
    ...driver,
    laps: Array.from({ length: 10 }, (_, i) => ({
      lap: i + 1,
      position: 1,
      timeMs: i === 4 || i === 5 ? 130_000 : 90_000,
      isDeleted: false,
    })),
  })),
};

describe('selectTrackEvents', () => {
  const events = selectTrackEvents(SLOWED);

  it('gives each red flag one lap and each slow period its first and last', () => {
    expect(events).toEqual([
      { key: 'slow-5', kind: 'slow', from: 5, to: 6 },
      { key: 'red-3', kind: 'redFlag', from: 3, to: 3, isApproximate: false },
    ]);
  });

  it('puts what happened in a tooltip’s heading, and only on its laps', () => {
    expect([2, 3, 4, 5, 6, 7].map((lap) => lapHeading(events, lap))).toEqual([
      'Lap 2',
      'Lap 3 · red flag',
      'Lap 4',
      'Lap 5 · likely safety car',
      'Lap 6 · likely safety car',
      'Lap 7',
    ]);
  });
});

describe('trackEventsNote', () => {
  const [slow, red] = selectTrackEvents(SLOWED);
  if (slow === undefined || red === undefined) throw new Error('the race has one of each');

  it('says the data records neither, and how each was worked out', () => {
    expect(trackEventsNote([slow, red])).toMatch(/does not record/);
    expect(trackEventsNote([slow, red])).toMatch(/pit stops and lap times/);
  });

  it('warns about rain and a missed virtual safety car only where slow laps are marked', () => {
    expect(trackEventsNote([slow])).toMatch(/heavy rain.*short virtual safety car/i);
    expect(trackEventsNote([red])).not.toMatch(/rain|virtual/i);
  });

  it('says nothing about a race with nothing marked', () => {
    expect(trackEventsNote([])).toBe('');
  });
});
