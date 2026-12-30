import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';

/**
 * A two-season database, written to a real file from `db/schema.sql`.
 *
 * It exists because the live database only sometimes holds a season in progress. From the
 * finale until the next calendar is published every season in it is complete, and the rules
 * that matter most mid-season — no title for a leader, a future round is not missing data, a
 * cancelled round is never "next" — would then be tested by nothing.
 *
 * | Season | Rounds | State |
 * |---|---|---|
 * | 2001 | 1–2 | complete; Ada Able and Red are champions |
 * | 2002 | 1–4, and one cancelled between 2 and 3 | 1 and 2 are run; Ben Bold and Blue lead |
 */

const SCHEMA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../db/schema.sql');

const DRIVERS = [
  { id: 1, ref: 'able', forename: 'Ada', surname: 'Able' },
  { id: 2, ref: 'bold', forename: 'Ben', surname: 'Bold' },
] as const;

const TEAMS = [
  { id: 1, ref: 'red', name: 'Red' },
  { id: 2, ref: 'blue', name: 'Blue' },
] as const;

interface RoundSpec {
  id: number;
  season: 1 | 2;
  number: number | null;
  name: string;
  date: string;
  /** Driver ids in finishing order. Absent for a round that has not been run. */
  result?: readonly [number, number];
}

const ROUNDS: readonly RoundSpec[] = [
  { id: 1, season: 1, number: 1, name: 'First', date: '2001-03-04', result: [1, 2] },
  { id: 2, season: 1, number: 2, name: 'Second', date: '2001-10-14', result: [1, 2] },
  { id: 3, season: 2, number: 1, name: 'First', date: '2002-03-03', result: [2, 1] },
  { id: 4, season: 2, number: 2, name: 'Second', date: '2002-03-17', result: [2, 1] },
  { id: 5, season: 2, number: null, name: 'Called Off', date: '2002-03-31' },
  { id: 6, season: 2, number: 3, name: 'Third', date: '2002-04-14' },
  { id: 7, season: 2, number: 4, name: 'Fourth', date: '2002-10-13' },
];

const POINTS = [10, 6] as const;

/** Creates the database at `file`. The caller owns the file and removes it. */
export function writePartRunSeasonDatabase(file: string): void {
  const db = new Database(file);
  try {
    db.exec(readFileSync(SCHEMA, 'utf8'));
    db.exec(`
      INSERT INTO championship_system (id, name, reference, driver_best_results, team_best_results)
        VALUES (1, 'All results count', 'all', -1, -1);
      INSERT INTO season (id, year, championship_system_id) VALUES (1, 2001, 1), (2, 2002, 1);
      INSERT INTO circuit (id, reference, name, country) VALUES (1, 'ring', 'The Ring', 'Nowhere');
    `);

    const addDriver = db.prepare(
      `INSERT INTO driver (id, reference, forename, surname, date_of_birth) VALUES (?, ?, ?, ?, '1975-01-01')`,
    );
    for (const d of DRIVERS) addDriver.run(d.id, d.ref, d.forename, d.surname);
    const addTeam = db.prepare(`INSERT INTO team (id, reference, name) VALUES (?, ?, ?)`);
    for (const t of TEAMS) addTeam.run(t.id, t.ref, t.name);

    // Driver n drives for team n in both seasons: `team_driver.id` is season * 10 + driver.
    const addSeat = db.prepare(
      `INSERT INTO team_driver (id, season_id, team_id, driver_id) VALUES (?, ?, ?, ?)`,
    );
    for (const season of [1, 2]) {
      for (const d of DRIVERS) addSeat.run(season * 10 + d.id, season, d.id, d.id);
    }

    const addRound = db.prepare(
      `INSERT INTO round (id, season_id, circuit_id, number, name, date, is_cancelled)
       VALUES (?, ?, 1, ?, ?, ?, ?)`,
    );
    const addSession = db.prepare(
      `INSERT INTO session (id, round_id, type, number, timestamp, timezone) VALUES (?, ?, ?, ?, ?, 'UTC')`,
    );
    const addEntry = db.prepare(
      `INSERT INTO round_entry (id, round_id, team_driver_id, car_number) VALUES (?, ?, ?, ?)`,
    );
    const addResult = db.prepare(
      `INSERT INTO session_entry (session_id, round_entry_id, position, grid, points, laps_completed,
         status, detail, is_classified, is_eligible_for_points, time_ms)
       VALUES (?, ?, ?, ?, ?, 50, 0, 'Finished', 1, 1, ?)`,
    );
    const snapshot = (table: 'driver' | 'team') =>
      db.prepare(
        `INSERT INTO ${table}_championship (${table}_id, round_id, year, round_number,
           session_number, points, position, win_count, highest_finish, adjustment_type)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      );
    const addDriverStanding = snapshot('driver');
    const addTeamStanding = snapshot('team');

    const total = new Map<string, { points: number; wins: number }>();
    for (const r of ROUNDS) {
      const year = r.season === 1 ? 2001 : 2002;
      addRound.run(r.id, r.season, r.number, r.name, r.date, r.number === null ? 1 : 0);

      // Every round has its sessions on the calendar, whether run, still to come or cancelled.
      const qualifying = r.id * 10 + 1;
      const race = r.id * 10 + 2;
      addSession.run(qualifying, r.id, 'Q1', 1, `${r.date} 00:00:00+00:00`);
      addSession.run(race, r.id, 'R', 2, `${r.date} 00:00:00+00:00`);
      if (r.number === null || r.result === undefined) continue;

      r.result.forEach((driver, index) => {
        const entry = r.id * 10 + driver;
        addEntry.run(entry, r.id, r.season * 10 + driver, driver);
        addResult.run(race, entry, index + 1, index + 1, POINTS[index], 5_000_000 + index * 1_000);
      });

      // Two snapshots a round, as the live data has: one after qualifying, one after the race.
      for (const session of [1, 2]) {
        if (session === 2) {
          r.result.forEach((driver, index) => {
            const key = `${String(year)} ${String(driver)}`;
            const held = total.get(key) ?? { points: 0, wins: 0 };
            total.set(key, {
              points: held.points + (POINTS[index] ?? 0),
              wins: held.wins + (index === 0 ? 1 : 0),
            });
          });
        }
        // The same driver wins every round of a season, so the finishing order is the standing.
        r.result.forEach((driver, index) => {
          const held = total.get(`${String(year)} ${String(driver)}`) ?? { points: 0, wins: 0 };
          for (const add of [addDriverStanding, addTeamStanding]) {
            add.run(
              driver,
              r.id,
              year,
              r.number,
              session,
              held.points,
              index + 1,
              held.wins,
              index + 1,
            );
          }
        });
      }
    }
  } finally {
    db.close();
  }
}
