/**
 * The canonical flattened entry views.
 *
 * The DDL below mirrors `docs/DATABASE.md` §6.1 verbatim, changed only from
 * `CREATE VIEW IF NOT EXISTS` to `CREATE TEMP VIEW`: the connection is opened
 * read-only (DL-1), so a permanent view cannot be created, and the database is an
 * input supplied separately, so no view may be assumed present in the file.
 *
 * They are created once at connection bootstrap and the connection then latches
 * `PRAGMA query_only = 1`, which blocks all further DDL including temp objects.
 * See `ARCHITECTURE.md` §10 #7.
 *
 * `docs/DATABASE.md` §6.1 is the authority. If it changes, this file changes with it.
 *
 * Two of the four correct the data to what Formula 1 publishes, here and nowhere else, so that no
 * page can disagree with another. `official.test.ts` holds them to formula1.com's own totals.
 */

type SessionType = 'R' | 'SR';

/** One round's race or sprint, as a subquery. `CROSS JOIN` keeps SQLite entering by season. */
const sessionOf = (year: number, round: number, type: SessionType = 'R'): string =>
  `(SELECT x.id FROM season xs
    CROSS JOIN round xr ON xr.season_id = xs.id AND xr.number = ${String(round)}
    CROSS JOIN session x ON x.round_id = xr.id AND x.type = '${type}'
    WHERE xs.year = ${String(year)})`;

/** One driver's entry in one race or sprint, as a condition on `se`. */
const isEntry = (year: number, round: number, type: SessionType, ref: string): string =>
  `(se.session_id = ${sessionOf(year, round, type)}
      AND se.round_entry_id IN (SELECT xe.id FROM round_entry xe
        JOIN team_driver xt ON xt.id = xe.team_driver_id
        JOIN driver xd ON xd.id = xt.driver_id WHERE xd.reference = '${ref}'))`;

/** Out before the start, and recorded as retirements. formula1.com lists each as DNS. */
const NEVER_STARTED = [
  isEntry(2017, 15, 'R', 'raikkonen'),
  isEntry(2025, 1, 'R', 'hadjar'),
  isEntry(2022, 11, 'SR', 'alonso'),
  isEntry(2025, 6, 'SR', 'leclerc'),
].join(' OR ');

/** Tenth, a lap down, and DNF: formula1.com lists him as both. */
const RETIRED_TENTH = isEntry(2014, 15, 'R', 'perez');

/** Ninth on the lead lap, with a finishing time, and recorded as out with a broken power unit. */
const FINISHED_NINTH = isEntry(2015, 11, 'R', 'bottas');

/**
 * `session_entry`, with the outcome of 42 race and sprint entries put right. **It takes the
 * table's name on purpose:** SQLite resolves an unqualified name in `temp` first, so every query
 * reads the corrected rows without having to know about them. The table is `main.session_entry`.
 *
 * | Entries | The data says | They are | Why |
 * |---|---|---|---|
 * | withdrawn after running laps (22) | did not start | retired | Lauda drove two laps at Fuji in 1976 |
 * | United States 2005, the Michelin cars (14) | did not start | retired | formula1.com lists each as DNF |
 * | Räikkönen, Malaysia 2017; Hadjar, Australia 2025 | retired | did not start | out before the start; formula1.com lists DNS |
 * | sprints: Alonso, Austria 2022; Leclerc, Miami 2025 | retired | did not start | the same |
 * | Pérez, Japan 2014 | finished tenth | retired, still tenth | formula1.com lists 10th and DNF |
 * | Bottas, Belgium 2015 | retired | finished | ninth on the lead lap, 61 seconds behind |
 *
 * The subqueries take no outer column, so each runs once per statement rather than once per row.
 */
export const SESSION_ENTRY_DDL = `CREATE TEMP VIEW session_entry AS
SELECT
  se.id, se.api_id, se.session_id, se.round_entry_id, se.position, se.grid, se.points,
  se.laps_completed,
  CASE
    WHEN se.status = 30 AND se.laps_completed > 0 THEN 11
    WHEN se.status = 30 AND se.session_id = ${sessionOf(2005, 9)} THEN 11
    WHEN se.status = 11 AND (${NEVER_STARTED}) THEN 30
    WHEN se.status = 11 AND ${FINISHED_NINTH} THEN 0
    WHEN se.status = 1 AND ${RETIRED_TENTH} THEN 11
    ELSE se.status
  END AS status,
  CASE
    WHEN se.detail = 'Retired' AND (${NEVER_STARTED}) THEN 'Did not start'
    WHEN se.detail = 'Power Unit' AND ${FINISHED_NINTH} THEN 'Finished'
    WHEN se.detail = '+1 Lap' AND ${RETIRED_TENTH} THEN 'Retired'
    ELSE se.detail
  END AS detail,
  se.fastest_lap_rank, se.is_classified, se.is_eligible_for_points, se.time_str, se.time_ms
FROM main.session_entry se`;

/** v_entry: session_entry flattened to human-meaningful columns. */
export const V_ENTRY_DDL = `CREATE TEMP VIEW v_entry AS
SELECT
  se.id            AS entry_id,
  se.session_id,
  ses.type         AS session_type,
  ses.round_id,
  r.number         AS round_number,
  r.name           AS round_name,
  r.date           AS round_date,
  s.year,
  s.id             AS season_id,
  c.id             AS circuit_id,
  c.reference      AS circuit_ref,
  c.name           AS circuit_name,
  d.id             AS driver_id,
  d.reference      AS driver_ref,
  d.abbreviation   AS driver_code,
  d.forename, d.surname,
  t.id             AS team_id,
  t.reference      AS team_ref,
  t.name           AS team_name,
  t.primary_color  AS team_color,
  re.car_number,
  se.position, se.grid, se.points, se.laps_completed,
  se.status, se.detail, se.fastest_lap_rank,
  se.is_classified, se.is_eligible_for_points,
  se.time_ms
FROM session_entry se
JOIN session     ses ON ses.id = se.session_id
JOIN round       r   ON r.id   = ses.round_id
JOIN season      s   ON s.id   = r.season_id
LEFT JOIN circuit c  ON c.id   = r.circuit_id
JOIN round_entry re  ON re.id  = se.round_entry_id
JOIN team_driver td  ON td.id  = re.team_driver_id
JOIN driver      d   ON d.id   = td.driver_id
JOIN team        t   ON t.id   = td.team_id`;

/** v_race: races only. Most features want this, not v_entry. */
export const V_RACE_DDL = `CREATE TEMP VIEW v_race AS
SELECT * FROM v_entry WHERE session_type = 'R'`;

/**
 * Race rows at grid slot 1 whose driver did not take the pole, as `(year, round, driver, car)`.
 * Ten share a car with whoever qualified it and drove it later in the race; Moss's 1952 row is a
 * second car in slot 1. Who did take each pole was read on formula1.com's starting grids.
 */
const NOT_THE_POLE = [
  [1951, 4, 'fagioli', 24],
  [1952, 8, 'moss', 32],
  [1953, 7, 'villoresi', 1],
  [1953, 8, 'bonetto', 32],
  [1955, 1, 'farina', 12],
  [1955, 1, 'trintignant', 12],
  [1956, 2, 'castellotti', 20],
  [1956, 8, 'castellotti', 22],
  [1957, 5, 'brooks', 18],
  [1964, 9, 'clark', 2],
  [1964, 9, 'spence', 2],
] as const;

/**
 * v_pole: the pole of every race — exactly one row each. **First place on the grid**, which is what
 * formula1.com's totals count: a grid penalty or a sprint moves the pole with it, so it is not
 * always the fastest qualifier's (Monaco 2012 is Webber's, not Schumacher's).
 */
export const V_POLE_DDL = `CREATE TEMP VIEW v_pole AS
SELECT round_id, year, round_number, driver_ref, driver_code, forename, surname
FROM v_race
WHERE grid = 1
  AND round_number IS NOT NULL
  AND NOT (${NOT_THE_POLE.map(
    ([year, round, ref, car]) =>
      `(year = ${String(year)} AND round_number = ${String(round)} AND driver_ref = '${ref}' AND car_number = ${String(car)})`,
  ).join(' OR ')})`;

/** Created in order — each depends on the ones before it. */
export const CANONICAL_VIEWS = [SESSION_ENTRY_DDL, V_ENTRY_DDL, V_RACE_DDL, V_POLE_DDL] as const;

/** The names the bootstrap creates, for the readiness sentinel and for tests. */
export const CANONICAL_VIEW_NAMES = ['session_entry', 'v_entry', 'v_race', 'v_pole'] as const;
