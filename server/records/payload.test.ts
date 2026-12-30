import { describe, expect, it } from 'vitest';
import { recordsPayloadSchema } from '../schemas/records';
import { runEngine } from './engine';
import { type DriverSpec, result, won } from './fixture';
import { buildRecordsPayload, hypothetical } from './payload';
import { SIGNIFICANCE_THRESHOLD } from './significance';

const lawson: DriverSpec = { ref: 'lawson', dob: '2002-02-11', nationality: 'New Zealander' };
const hulme: DriverSpec = { ref: 'hulme', dob: '1936-06-18', nationality: 'New Zealander' };
const field: DriverSpec[] = Array.from({ length: 30 }, (_, i) => ({
  ref: `d${String(i)}`,
  dob: '1960-01-01',
  nationality: 'British',
}));

const history = [
  won('1974-01-13', hulme, [lawson.ref === 'x' ? hulme : (field[0] ?? hulme)]),
  ...field.map((d, i) =>
    won(`${String(1975 + i)}-06-01`, d, [lawson, field[(i + 1) % field.length] ?? d]),
  ),
];

const next = {
  year: 2026,
  round: 11,
  name: 'Hungarian Grand Prix',
  date: '2026-07-26',
  circuit: { ref: 'hungaroring', name: 'Hungaroring' },
};

describe('buildRecordsPayload', () => {
  const engine = runEngine(history);

  it('produces a payload its own schema accepts', () => {
    const payload = buildRecordsPayload(engine, next, 0);
    expect(recordsPayloadSchema.safeParse(payload).success).toBe(true);
  });

  it('accounts for every cut: raw ≥ distinct ≥ shown, and shown is the list', () => {
    const { latest, latestCounts, threshold } = buildRecordsPayload(engine, next, 0);
    expect(latestCounts.raw).toBeGreaterThanOrEqual(latestCounts.distinct);
    expect(latestCounts.distinct).toBeGreaterThanOrEqual(latestCounts.shown);
    expect(latest).toHaveLength(latestCounts.shown);
    expect(threshold).toBe(SIGNIFICANCE_THRESHOLD);
    for (const e of latest) expect(e.significance).toBeGreaterThanOrEqual(threshold);
  });

  it('finds the record a hypothetical would set, without the archive being replayed', () => {
    const { atStake } = buildRecordsPayload(engine, next, 0);
    expect(atStake.race).toEqual(next);
    const lawsonWin = atStake.entries.find(
      (s) => s.driver.ref === 'lawson' && s.outcome === 'win' && s.record.kind === 'first-since',
    );
    expect(lawsonWin?.record.displaced?.holder.ref).toBe('hulme');
    expect(lawsonWin?.record.race).toEqual(next);
  });

  it('ranks at-stake records by significance, all above the threshold', () => {
    const { atStake } = buildRecordsPayload(engine, next, 0);
    const sig = atStake.entries.map((s) => s.record.significance);
    expect([...sig].sort((a, b) => b - a)).toEqual(sig);
    for (const s of sig) expect(s).toBeGreaterThanOrEqual(SIGNIFICANCE_THRESHOLD);
  });

  it('designs the between-seasons state: no next race is a null race and no entries, not an error', () => {
    const { atStake } = buildRecordsPayload(engine, null, 0);
    expect(atStake).toEqual({ race: null, grid: [], entries: [] });
  });

  /* A driver with nothing at stake is said, not dropped, so the payload names everyone judged. */
  it('names every driver judged, with their team, whether or not they have a stake', () => {
    const { atStake } = buildRecordsPayload(engine, next, 0);
    const entered = engine.races.at(-1)?.results.map((r) => r.driverRef);
    expect(atStake.grid.map((g) => g.driver.ref)).toEqual(entered);
    expect(atStake.grid[0]?.team).toEqual({ ref: 'ferrari', name: 'FERRARI' });
    for (const { driver } of atStake.entries) expect(entered).toContain(driver.ref);
  });

  it('lists the standing records oldest first', () => {
    const { standing } = buildRecordsPayload(engine, next, 0);
    const dates = standing.map((s) => s.race.date);
    expect([...dates].sort()).toEqual(dates);
    for (const s of standing) expect(s.scope.kind).toBe('all-time');
  });

  it('passes the excluded-birth-date count through', () => {
    expect(buildRecordsPayload(engine, next, 3).excludedNoBirthDate).toBe(3);
  });

  it('refuses an archive with no race rather than inventing an asOf', () => {
    expect(() => buildRecordsPayload(runEngine([]), null, 0)).toThrow(/no race/);
  });
});

describe('hypothetical', () => {
  const base = result(lawson, { position: 14, pole: true, fastestLap: true });

  it('makes a win a classified P1 that is not also a pole or a fastest lap', () => {
    expect(hypothetical(base, 'win')).toMatchObject({
      position: 1,
      isClassified: true,
      started: true,
      pole: false,
      fastestLap: false,
    });
  });

  it('makes a podium a classified P3 — a podium, not a win', () => {
    expect(hypothetical(base, 'podium')).toMatchObject({ position: 3, isClassified: true });
  });

  it('makes a pole a start with no classified result', () => {
    expect(hypothetical(base, 'pole')).toMatchObject({ pole: true, isClassified: false });
  });

  it('keeps the driver’s identity', () => {
    expect(hypothetical(base, 'win')).toMatchObject({
      driverRef: 'lawson',
      nationality: 'New Zealander',
      dateOfBirth: '2002-02-11',
    });
  });
});
