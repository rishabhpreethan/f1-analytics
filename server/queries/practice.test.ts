import { existsSync } from 'node:fs';
import { afterAll, describe, expect, it } from 'vitest';
import { DB_PATH } from '../config';
import { __resetDb, getDb } from '../db';
import { racePracticeSchema } from '../schemas/race';
import { buildPractice, readRacePractice, SQL_RACE_PRACTICE, type PracticeRow } from './practice';

/** One result row from a complete, valid base — 2026 R1's fastest car in first practice. */
const row = (over: Partial<PracticeRow> = {}): PracticeRow => ({
  type: 'FP1',
  driverRef: 'leclerc',
  code: 'LEC',
  forename: 'Charles',
  surname: 'Leclerc',
  teamRef: 'ferrari',
  teamName: 'Ferrari',
  carNumber: 16,
  position: 1,
  bestLapMs: 80_267,
  laps: 33,
  ...over,
});

describe('buildPractice', () => {
  it('groups the rows by session, in weekend order', () => {
    const practice = buildPractice(
      2026,
      1,
      ['FP1', 'FP2'],
      [row(), row({ type: 'FP2', driverRef: 'piastri', bestLapMs: 79_729 })],
    );
    expect(practice.sessions.map((s) => [s.type, s.results.map((r) => r.driverRef)])).toEqual([
      ['FP1', ['leclerc']],
      ['FP2', ['piastri']],
    ]);
  });

  it('keeps a session the data has nothing for, so the page can name it', () => {
    const practice = buildPractice(2026, 21, ['FP1', 'FP2'], [row({ type: 'FP2' })]);
    expect(practice.sessions[0]).toEqual({ type: 'FP1', results: [] });
    expect(practice.sessions[1]?.results).toHaveLength(1);
  });

  it('keeps a driver who set no time, with null and never 0', () => {
    const [session] = buildPractice(
      2026,
      1,
      ['FP1'],
      [row(), row({ driverRef: 'sainz', position: 21, bestLapMs: null, laps: 1 })],
    ).sessions;
    expect(session?.results[1]).toMatchObject({ driverRef: 'sainz', bestLapMs: null, laps: 1 });
  });

  /** Before 2025 a few sessions hold a handful of places and no lap: that is not a result list. */
  it('reads a session with places and no lap time at all as having no results', () => {
    const [session] = buildPractice(2010, 1, ['FP1'], [row({ bestLapMs: null })]).sessions;
    expect(session?.results).toEqual([]);
  });
});

describe.skipIf(!existsSync(DB_PATH))('practice against the live database', () => {
  afterAll(() => {
    __resetDb();
  });

  it('2026 R1 — three sessions, and the payload satisfies its own schema', () => {
    const practice = readRacePractice(2026, 1);
    expect(racePracticeSchema.safeParse(practice).error?.issues ?? []).toEqual([]);
    expect(
      practice?.sessions.map((s) => [
        s.type,
        s.results.length,
        s.results[0]?.driverRef,
        s.results[0]?.bestLapMs,
        s.results[0]?.laps,
      ]),
    ).toEqual([
      ['FP1', 21, 'leclerc', 80_267, 33],
      ['FP2', 22, 'piastri', 79_729, 26],
      ['FP3', 21, 'russell', 79_053, 23],
    ]);
  });

  /** Verstappen's quickest lap of the session, 1:35.860, was deleted. */
  it('2026 R18 FP1 — a deleted lap is never a driver’s fastest', () => {
    const fp1 = readRacePractice(2026, 18)?.sessions.find((s) => s.type === 'FP1');
    expect(fp1?.results.find((r) => r.driverRef === 'max_verstappen')?.bestLapMs).toBe(96_136);
  });

  /**
   * A lap can have a time and still not count. formula1.com shows no time for Lawson here, and
   * +40.416 for Albon at Austin, where a quicker lap of his is in the data and is not marked deleted.
   * Read on formula1.com on 2026-12-31.
   */
  it('takes the lap the source calls the fastest, and never works one out', () => {
    const timeOf = (year: number, round: number, type: string, driver: string) =>
      readRacePractice(year, round)
        ?.sessions.find((s) => s.type === type)
        ?.results.find((r) => r.driverRef === driver)?.bestLapMs;
    expect(timeOf(2025, 1, 'FP3', 'lawson')).toBeNull();
    expect(timeOf(2025, 10, 'FP2', 'stroll')).toBeNull();
    expect(timeOf(2025, 18, 'FP1', 'albon')).toBeNull();
    expect(timeOf(2026, 1, 'FP2', 'perez')).toBeNull();
    expect(timeOf(2026, 14, 'FP2', 'norris')).toBeNull();
    expect(timeOf(2026, 18, 'FP1', 'albon')).toBe(96_052 + 40_416);
  });

  it('2026 R21 — first practice was held and is not in the data', () => {
    expect(readRacePractice(2026, 21)?.sessions.map((s) => [s.type, s.results.length])).toEqual([
      ['FP1', 0],
      ['FP2', 22],
      ['FP3', 22],
    ]);
  });

  it('a sprint weekend has one practice session', () => {
    expect(readRacePractice(2026, 2)?.sessions.map((s) => s.type)).toEqual(['FP1']);
  });

  it('1988 R1 — no practice in the data, and a round that does not exist is null', () => {
    expect(readRacePractice(1988, 1)?.sessions.every((s) => s.results.length === 0)).toBe(true);
    expect(readRacePractice(2026, 40)).toBeNull();
  });

  /**
   * The place and the fastest lap are two separate fields of the source, so each checks the other: a
   * lap that did not count, or a refresh that lost laps, would break the order somewhere.
   */
  it('every session in the archive — the places are the order of the fastest laps', () => {
    const races = getDb()
      .prepare(
        `SELECT DISTINCT year, round_number AS round FROM v_entry ve
         WHERE session_type IN ('FP1', 'FP2', 'FP3') AND round_number IS NOT NULL
           AND EXISTS (SELECT 1 FROM lap l WHERE l.session_entry_id = ve.entry_id)`,
      )
      .all() as { year: number; round: number }[];

    let sessions = 0;
    for (const { year, round } of races) {
      for (const session of readRacePractice(year, round)?.sessions ?? []) {
        if (session.results.length === 0) continue;
        sessions += 1;
        const label = `${String(year)} R${String(round)} ${session.type}`;
        const refs = session.results.map((r) => r.driverRef);
        expect(new Set(refs).size, label).toBe(refs.length);
        expect(
          session.results.map((r) => r.position),
          label,
        ).toEqual(refs.map((_, i) => i + 1));
        const times = session.results.map((r) => r.bestLapMs ?? Infinity);
        expect(times, label).toEqual([...times].sort((a, b) => a - b));
      }
    }
    expect(sessions).toBeGreaterThanOrEqual(119);
  });

  it('reaches lap through its index, and scans nothing', () => {
    const plan = getDb()
      .prepare(`EXPLAIN QUERY PLAN ${SQL_RACE_PRACTICE}`)
      .all({ year: 2026, round: 1 }) as { detail: string }[];
    const details = plan.map((step) => step.detail);
    expect(details.some((d) => /SEARCH l USING .*idx_lap_entry/.test(d))).toBe(true);
    expect(details.filter((d) => d.startsWith('SCAN '))).toEqual([]);
  });
});
