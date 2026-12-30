import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { afterAll, describe, expect, it } from 'vitest';
import { DB_PATH } from './config';
import { __resetDb, getDb, openDatabaseAt } from './db';
import { invalidateMemo } from './cache/memo';
import { readDriver } from './queries/drivers';
import { readRecords } from './queries/records';
import { writePartRunSeasonDatabase } from './queries/partRunSeason.fixture';

/**
 * **What the site counts is what Formula 1 counts.** Two facts are not in the database as the sport
 * records them: who is credited with a pole, and three groups of race starts. `server/views.ts`
 * corrects both, and this file holds it to F1's published numbers.
 */

/* ==================================================================================
 * The rules, on a small written database — these run in CI, which has no `data/f1.db`.
 * ================================================================================== */

describe('the corrections, on a written database', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'f1-official-'));
  let db: Database.Database;

  /** One race of the fixture, moved to a real place in history. Round ids 1–4 have results. */
  const stage = (
    file: string,
    roundId: number,
    at: { season: 1 | 2; year: number; number: number },
    entries: readonly { driver: 1 | 2; set: string }[],
  ) => {
    const write = new Database(file);
    write.exec(`UPDATE season SET year = ${String(at.year)} WHERE id = ${String(at.season)};
                UPDATE round SET number = ${String(at.number)} WHERE id = ${String(roundId)};`);
    for (const { driver, set } of entries) {
      write.exec(`UPDATE session_entry SET ${set}
                  WHERE round_entry_id = ${String(roundId * 10 + driver)};`);
    }
    write.close();
  };
  const open = (name: string, prepare: (file: string) => void) => {
    const file = path.join(dir, `${name}.db`);
    writePartRunSeasonDatabase(file);
    prepare(file);
    db = openDatabaseAt(file);
    return db;
  };
  const poles = () =>
    db.prepare('SELECT year, round_number AS round, driver_ref AS ref FROM v_pole').all();
  const entry = (roundId: number, driver: 1 | 2) =>
    db
      .prepare('SELECT status, detail FROM session_entry WHERE round_entry_id = ?')
      .get(roundId * 10 + driver);

  afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('gives a pole to whoever starts first, one a race', () => {
    open('plain', () => undefined);
    expect(poles()).toHaveLength(4);
    expect(poles()).toContainEqual({ year: 2001, round: 1, ref: 'able' });
    db.close();
  });

  it('leaves out a driver who only took the car over later (Italy 1956, Castellotti)', () => {
    open('shared', (file) => {
      stage(file, 1, { season: 1, year: 1956, number: 8 }, [{ driver: 2, set: 'grid = 1' }]);
      const write = new Database(file);
      write.exec(`UPDATE driver SET reference = 'castellotti' WHERE id = 2;
                  UPDATE round_entry SET car_number = 22 WHERE round_id = 1;`);
      write.close();
    });
    expect(poles().filter((p) => (p as { round: number }).round === 8)).toEqual([
      { year: 1956, round: 8, ref: 'able' },
    ]);
    db.close();
  });

  it('calls a car that ran laps and was withdrawn a retirement (Lauda, Japan 1976)', () => {
    open('withdrew', (file) => {
      stage(file, 1, { season: 1, year: 1976, number: 16 }, [
        { driver: 1, set: `status = 30, detail = 'Withdrew', laps_completed = 2` },
        { driver: 2, set: `status = 30, detail = 'Withdrew', laps_completed = 0` },
      ]);
    });
    expect(entry(1, 1)).toEqual({ status: 11, detail: 'Withdrew' });
    // …and one that never ran is still not a start.
    expect(entry(1, 2)).toEqual({ status: 30, detail: 'Withdrew' });
    db.close();
  });

  it('counts the 2005 United States Grand Prix withdrawals as retirements, that race only', () => {
    const withdrawn = [{ driver: 1, set: `status = 30, laps_completed = 0` }] as const;
    open('indy', (file) => {
      stage(file, 1, { season: 1, year: 2005, number: 9 }, withdrawn);
      stage(file, 2, { season: 1, year: 2005, number: 10 }, withdrawn);
    });
    expect(entry(1, 1)).toMatchObject({ status: 11 });
    expect(entry(2, 1)).toMatchObject({ status: 30 });
    db.close();
  });

  it('counts a car that broke before the start as a race not started, that driver only', () => {
    open('hadjar', (file) => {
      const retired = `status = 11, detail = 'Retired', laps_completed = 0`;
      stage(file, 1, { season: 1, year: 2025, number: 1 }, [
        { driver: 1, set: retired },
        { driver: 2, set: retired },
      ]);
      const write = new Database(file);
      write.exec(`UPDATE driver SET reference = 'hadjar' WHERE id = 1`);
      write.close();
    });
    expect(entry(1, 1)).toEqual({ status: 30, detail: 'Did not start' });
    expect(entry(1, 2)).toEqual({ status: 11, detail: 'Retired' });
    db.close();
  });
});

/* ==================================================================================
 * F1's own figures, against the archive.
 * ================================================================================== */

/**
 * Career totals as published on each driver's page at formula1.com, read on 2026-12-30, after the
 * 2026 finale: *Grands Prix entered* (which counts races started) and *pole positions*. Every
 * driver on the 2026 grid.
 */
const PUBLISHED: Readonly<Record<string, { starts: number; poles: number }>> = {
  albon: { starts: 149, poles: 0 },
  alonso: { starts: 450, poles: 22 },
  antonelli: { starts: 47, poles: 7 },
  arvid_lindblad: { starts: 22, poles: 0 },
  bearman: { starts: 50, poles: 0 },
  bortoleto: { starts: 46, poles: 0 },
  bottas: { starts: 268, poles: 20 },
  colapinto: { starts: 49, poles: 0 },
  gasly: { starts: 200, poles: 1 },
  hadjar: { starts: 43, poles: 1 },
  hamilton: { starts: 403, poles: 105 },
  hulkenberg: { starts: 272, poles: 1 },
  lawson: { starts: 58, poles: 0 },
  leclerc: { starts: 194, poles: 27 },
  max_verstappen: { starts: 256, poles: 51 },
  norris: { starts: 174, poles: 20 },
  perez: { starts: 304, poles: 3 },
  piastri: { starts: 91, poles: 6 },
  russell: { starts: 175, poles: 14 },
  sainz: { starts: 252, poles: 6 },
  stroll: { starts: 212, poles: 1 },
};

/** Retired drivers' poles, from formula1.com articles. All but Vettel's reach back past 2003. */
const PUBLISHED_POLES: Readonly<Record<string, number>> = {
  michael_schumacher: 68,
  senna: 65,
  vettel: 57,
  prost: 33,
};

const hasDatabase = existsSync(DB_PATH);

describe.skipIf(!hasDatabase)('the archive against formula1.com', () => {
  afterAll(() => {
    invalidateMemo();
    __resetDb();
  });

  /** Bounded at 2026 so that the next season's races do not move a number published before them. */
  const upTo2026 = (ref: string) =>
    (readDriver(ref)?.races ?? []).filter((race) => race.year <= 2026);

  it.each(Object.entries(PUBLISHED))('%s: starts and poles', (ref, published) => {
    const races = upTo2026(ref);
    expect({
      starts: races.filter((r) => r.outcome !== 'didNotStart' && r.outcome !== 'didNotQualify')
        .length,
      poles: races.filter((r) => r.isPole).length,
    }).toEqual(published);
  });

  it.each(Object.entries(PUBLISHED_POLES))('%s: %i poles', (ref, published) => {
    expect(readDriver(ref)?.totals.poles).toBe(published);
  });

  it('has exactly one pole for every race with a result, back to 1950', () => {
    const wrong = getDb()
      .prepare(
        `SELECT v.year, v.round_number, (SELECT count(*) FROM v_pole p WHERE p.round_id = v.round_id) AS n
         FROM v_race v WHERE v.round_number IS NOT NULL
         GROUP BY v.round_id HAVING n <> 1`,
      )
      .all();
    expect(wrong).toEqual([]);
  });

  /** formula1.com: Alonso's Singapore start in 2022 "would take the outright record from Räikkönen". */
  it('dates Alonso’s record for starts to Singapore 2022, as F1 does', () => {
    const record = readRecords().standing.find(
      (r) => r.achievement === 'start' && r.kind === 'most',
    );
    expect(record).toMatchObject({
      holder: { ref: 'alonso' },
      displaced: { holder: { ref: 'raikkonen' } },
      race: { year: 2022, name: 'Singapore Grand Prix' },
    });
  });

  /** formula1.com: Hamilton passed Schumacher's 68 at the 2017 Italian Grand Prix. */
  it('dates Hamilton’s record for poles to Italy 2017, as F1 does', () => {
    const record = readRecords().standing.find(
      (r) => r.achievement === 'pole' && r.kind === 'most',
    );
    expect(record).toMatchObject({
      holder: { ref: 'hamilton' },
      displaced: { holder: { ref: 'michael_schumacher' } },
      race: { year: 2017, name: 'Italian Grand Prix' },
    });
  });

  /** The races where the fastest qualifier started elsewhere. Each read on formula1.com. */
  it.each([
    [1952, 8, 'ascari'],
    [1957, 5, 'moss'],
    [2005, 15, 'montoya'],
    [2007, 11, 'hamilton'],
    [2012, 5, 'maldonado'],
    [2012, 6, 'webber'],
    [2019, 18, 'leclerc'],
    [2021, 10, 'max_verstappen'],
    [2021, 19, 'bottas'],
    [2024, 23, 'russell'],
    [2026, 21, 'max_verstappen'],
  ])('%i round %i: pole to %s', (year, round, ref) => {
    expect(
      getDb()
        .prepare('SELECT driver_ref AS ref FROM v_pole WHERE year = ? AND round_number = ?')
        .all(year, round),
    ).toEqual([{ ref }]);
  });
});
