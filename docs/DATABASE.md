# Database Reference

**Authoritative schema reference for all agents.** If a query or feature contradicts this
document, this document wins — or the document is wrong and must be corrected in the same PR.

`data/f1.db` — SQLite, **69.7 MB**, 18 tables, seasons **1950–2026**, complete through the 2026
finale (6 December). Loaded from the dump of 2026-12-11.

> **Counts quoted in code comments are from the July 2026 data** (2026 round 10) unless they say
> otherwise. They explain why the code is shaped as it is and are not kept current; this document
> and the tests are.
DDL lives in `db/schema.sql`. The database is **read-only at runtime** and **never committed**.

---

## 1. Mental model

The schema is **session-centric**. There is no `race_results` table, no `qualifying_results` table,
no `sprint_results` table. Every on-track classification is one row in `session_entry`, and you
discriminate by `session.type`.

```
season ──┬── round ──┬── session ──── session_entry ──┬── lap ──── pit_stop
         │           │      │                         │
         │           │      └── point_system          └── (points, position, grid, status)
         │           │
         │           └── round_entry ──── team_driver ──┬── driver
         │                                              └── team
         └── championship_system

driver_championship / team_championship  ← standings snapshots (denormalized, query directly)
```

**The single most important consequence:** getting from a lap to a driver name is a five-join path.

```sql
lap → session_entry → round_entry → team_driver → driver
```

Do not rediscover this per feature. Use the canonical views in §6.

---

## 2. Table reference

### 2.1 Rule systems

These exist so cross-era comparison is *exact* rather than hand-coded. See §5.

#### `championship_system` — 11 rows
| Column | Type | Notes |
|---|---|---|
| `id` | INTEGER PK | |
| `api_id`, `name`, `reference` | TEXT | |
| `driver_best_results` | INTEGER | **`> 0`** = only that many results counted. **`-1`** = all count. **`-2`** = split season. |
| `driver_season_split`, `team_best_results`, `team_points_per_session`, `team_season_split` | INTEGER | |
| `eligibility` | INTEGER | enum, meaning not in data |

Actual values — **required reading before writing any career aggregate**:

| Era | `driver_best_results` |
|---|---|
| 1950–1953 | 4 |
| 1954–1957 | 5 |
| 1958, 1960, 1963–65 | 6 |
| 1959, 1961, 1962, 1966 | 5 |
| 1967–1978 | `-2` (split season) |
| 1979 | 4 |
| 1980 | 5 |
| 1981–1990 | 11 |
| 1991–2001, 2002–2025, 2026– | `-1` (all count) |

#### `point_system` — 24 rows
Per-session scoring rules. `driver_position_points` is an encoded per-position award table;
`driver_fastest_lap` is the fastest-lap bonus; `is_double_points` covers the 2014 finale.
Joined via `session.point_system_id`.

### 2.2 Dimensions

#### `season` — 77 rows
`id`, `api_id`, `year` (unique), `championship_system_id`, `wikipedia`.

#### `circuit` — 78 rows
`id`, `api_id`, `reference` (slug), `name`, `locality`, `country`, `country_code`,
`latitude`, `longitude`, `altitude`, `wikipedia`.

#### `driver` — 886 rows
`id`, `api_id`, `reference` (slug — `max_verstappen`), `forename`, `surname`, `abbreviation`
(`VER`), `permanent_car_number`, `date_of_birth`, `nationality`, `country_code`, `wikipedia`.

> **`reference` is the URL slug.** Never put `driver.id` in a route.

#### `team` — 214 rows
`id`, `api_id`, `reference`, `name`, `base_team_id`, `nationality`, `country_code`,
`primary_color`, `wikipedia`.

- **`primary_color` is populated for only 12 of 214 teams** (current grid). Everything else is
  NULL — the design system supplies a fallback ramp. See `docs/DESIGN_SYSTEM.md`.
- **`base_team_id`** links successive identities of one organisation (Minardi → Toro Rosso →
  AlphaTauri → RB). `base_team` itself is **empty (0 rows)**, so the ids do not resolve — treat
  lineage as unavailable and do not build features on it.

#### `team_driver` — 3,640 rows
`id`, `api_id`, `season_id`, `team_id`, `driver_id`, `role`. Resolves driver↔team↔season,
including mid-season team changes. `role` is an undocumented enum — do not display it.

### 2.3 Events

#### `round` — 1,173 rows
`id`, `api_id`, `season_id`, `circuit_id`, `number`, `race_number`, `name`, `date`,
`is_cancelled`, `wikipedia`.

- `number` is the round number within the season. `date` is the race date (ISO text).
- **`is_cancelled = 1` is not a data gap.** Never render it as "missing results".

#### `session` — 5,130 rows
`id`, `api_id`, `round_id`, `type`, `number`, `point_system_id`, `scheduled_laps`,
`timestamp`, `timezone`, `has_time_data`, `is_cancelled`.

`type` values:

| Type | Meaning | Sessions | Entries | With laps | Years |
|---|---|---|---|---|---|
| `R` | Race | 1,173 | 26,379 | **591** | 1950–2026 |
| `QB` | Legacy single qualifying | 1,325 | 2,488 | 112 | 1950–2005 |
| `Q1` `Q2` `Q3` | Modern qualifying segments | 423 each | 8,872 / 6,481 / 4,112 | 421 / 421 / 420 | 2006–2026 |
| `SR` | Sprint race | 30 | 612 | 30 | 2021–2026 |
| `SQ1` `SQ2` `SQ3` | Sprint qualifying | 24 each | 469 / 352 / 230 | 23 each | 2023–2026 |
| `QA` | 2005 aggregate qualifying | 12 | 223 | 12 | 2005 |
| `QO` | 2003–04 one-lap qualifying | 34 | **0** | 0 | 2003–2004 |
| `FP1` `FP2` `FP3` | Practice | 423 / 399 / 393 | **982 / 749 / 753** | **47 / 36 / 36** | 2006–2026 |

> ### ⚠ `has_time_data` IS UNRELIABLE
> It disagrees with reality in **both** directions: `R` is flagged on 442 sessions but **591**
> actually have lap rows; `FP1` is flagged on 116 but only **47** do.
>
> **Never gate a feature on this flag.** Test for the existence of `lap` rows instead
> (`EXISTS (SELECT 1 FROM lap …)`).

> ### ⚠ PRACTICE IS USABLE FOR 2025 AND 2026 ONLY
> 423 FP1 sessions hold **982 entries between them**, and `session_entry.time_ms` is **NULL for
> every practice row**. Before 2025 that leaves a few places with no times, so there is nothing to
> show; one weekend of 2023 (Mexico City) is the exception.
>
> **2025 and 2026 have laps**: all 60 sessions of 2025, and 56 of the 57 run in 2026 — first
> practice at Las Vegas is missing. The race page shows those, closed until clicked (Rishabh,
> 2026-12-31). A driver's time comes from `lap`, by trap 32's rule. There are no tyres and no fuel,
> so practice says nothing about race pace.

#### `round_entry` — 27,847 rows
`id`, `api_id`, `round_id`, `team_driver_id`, `car_number`. A car's entry into a weekend.

#### `session_entry` — 52,702 rows — **the central fact table**
| Column | Notes |
|---|---|
| `id`, `api_id` | |
| `session_id` | → `session` |
| `round_entry_id` | → `round_entry` (the path to driver and team) |
| `position` | finishing position when classified. ⚠ **Never NULL on a race row** — on the 9,728 unclassified ones it is the order the cars *stopped*, minimum 5. Gate on `is_classified`; see trap 27, which this row's earlier wording caused |
| `grid` | starting position; `0` means pit-lane start |
| `points` | points from **this session** |
| `laps_completed` | |
| `status` | integer enum — decoded in §3 |
| `detail` | human-readable status (138 distinct values) — **use this for display** |
| `fastest_lap_rank` | `1` = fastest lap of the session |
| `is_classified` | **the canonical finisher flag** — do not infer from `position IS NULL` |
| `is_eligible_for_points` | some entries scored nothing by rule |
| `time_str`, `time_ms` | total session time; `time_ms` pre-parsed |

### 2.4 Lap level

#### `lap` — 756,296 rows — **the largest table**
| Column | Notes |
|---|---|
| `id`, `api_id` | |
| `session_entry_id` | → `session_entry` |
| `number` | lap number |
| `position` | position **on that lap** — the basis of the position chart |
| `time_str`, `time_ms` | lap time; `time_ms` pre-parsed integer |
| `average_speed` | per-lap average (not a telemetry trace) |
| `is_entry_fastest_lap` | this driver's own fastest lap in the session |
| `is_deleted` | **lap invalidated** — MUST be excluded from every pace metric |

> **Every query touching `lap` must be bounded** by session, driver, or lap range. Index is
> `(session_entry_id, number)`. An unbounded scan of 756k rows is a defect.

#### `pit_stop` — 13,303 rows
`id`, `api_id`, `session_entry_id`, `lap_id`, `number`, `duration_str`, `duration_ms`,
`local_timestamp`.

Joins to a specific `lap` row, not a lap number. **Every duration is the whole trip through the pit
lane**, not the tyre change: the shortest in each season, 2011 to 2026, is 12 to 17 seconds. Pit lanes
differ in length, so compare a stop only with others in the same race. **634 stops last over a minute,
and 577 of those over five:** cars waiting for a stopped race to restart. Leave them out of any
average. Measured 2026-12-31; `queries/pitCrew.ts` does both.

### 2.5 Championships

#### `driver_championship` — 37,365 rows · `team_championship` — 14,799 rows
`id`, `driver_id`|`team_id`, `season_id`, `round_id`, `session_id`, `year`, `round_number`,
`session_number`, `points`, `position`, `win_count`, `highest_finish`, `is_eligible`,
`adjustment_type`.

**Standings snapshot after each points-scoring session.** `year`, `round_number` and
`session_number` are denormalized, so championship progression needs **no joins** — this is the
cheapest table in the schema and the right source for any standings chart.

To get final standings for a season, take the max `(round_number, session_number)` pair — see §6.

> ⚠ **"After each points-scoring session" understates it.** From 2026 the table carries a snapshot
> after **Q1, Q2 and Q3 as well**, which change nothing: 2,236 rows for 2026 against 527 driver-rounds.
> A per-round progression must take `max(session_number)` **within each round** — §6.5. Verified by
> query: `session_id → session.type` maps to `R` (35,147 rows), `SR` (643) and `Q1`/`Q2`/`Q3`
> (525 each, all 2026).

**`is_eligible = 0` means the entity holds no ranked position**, not that it was ineligible to
score. It is exactly co-extensive with `position IS NULL` on 13,702 of the 13,719 null-position
rows; the other 17 are 1997 Michael Schumacher, excluded by adjustment while `is_eligible` stayed 1.
Every `is_eligible = 0` row carries `points = 0`.

#### `championship_adjustment` — 3 rows
Points penalties and championship exclusions. Effectively unpopulated as a *table* — but the
adjustments it records **are already applied in the `driver_championship` / `team_championship`
snapshots**, and that is the load-bearing fact. Verified row by row:

| Season | Entity | `adjustment` | Effect visible in the snapshot |
|---|---|---|---|
| 1997 | `michael_schumacher` | `101` | 17 driver rows with `adjustment_type = 101`; keeps 78 points, `position` is NULL |
| 2007 | `mclaren` | `102` | 17 team rows with `adjustment_type = 102`; 0 points beside 8 wins, `position` is NULL |
| 2020 | `racing_point` | `1`, `points 15` | 17 team rows with `adjustment_type = 1`; reads **195**, the post-deduction figure in the record |

**Therefore: annotate, never re-apply.** Subtracting the penalty again would double-count it —
2020 Racing Point would read 180. Do not join this table to compute a standing; join it, if at
all, only to explain one. `adjustment_type` itself is an undocumented enum (trap 14) and must not
be displayed; derive `excluded` (adjusted **and** `position IS NULL`) versus `adjusted` from the
row instead. Note that `position IS NULL` **on its own is not an adjustment** — 13,702 rows have
one simply because the entity scored nothing.

### 2.6 Empty tables

`base_team` (0) and `penalty` (0) are defined but hold no rows. **No feature may depend on them.**

---

## 3. The `status` enum — decoded

Not documented in the data. Decoded here by grouping `status` against `detail` across all 52,702
entries. **Use `detail` for display; use `status` for grouping.**

| `status` | Meaning | Rows | Representative `detail` values |
|---|---|---|---|
| `0` | **Finished** (full distance) | 12,186 | `Finished` |
| `1` | **Lapped** (classified, down laps) | 7,906 | `+1 Lap`, `+2 Laps`, `+3 Laps` … |
| `10` | **Accident / collision** | 2,690 | `Accident`, `Collision`, `Spun off`, `Collision damage` |
| `11` | **Mechanical retirement** | 7,076 | `Engine`, `Gearbox`, `Suspension`, `Retired`, +86 more |
| `20` | **Disqualified** | 178 | `Disqualified`, `Excluded`, `Underweight` |
| `30` | **Did not start / withdrew** | 373 | `Withdrew`, `Did not start` |
| `40` | **Did not qualify** | 8 | `Did not qualify`, `107% Rule` |

Derived groupings the app should use:

- **Classified finish** → `status IN (0, 1)` (equivalently `is_classified = 1`)
- **DNF** → `status IN (10, 11)`
- **Mechanical DNF** (reliability metrics) → `status = 11`
- **Driver-error / incident DNF** → `status = 10`
- **Never started** → `status IN (30, 40)` — **exclude from "starts" counts**

> This table was reverse-engineered from data, not from a specification. Re-verify after any
> database refresh. `status = 20` contains 4 rows whose `detail` is `Finished` — disqualification
> after classification. Treat `status` as authoritative over `detail` for grouping.

---

## 4. Coverage — what exists, when

| Data | Usable from | Detail |
|---|---|---|
| Race results | **1950** | all rounds |
| Qualifying positions | **1994** | `QB` sessions exist from 1950 but hold **zero entries before 1990** |
| Q1/Q2/Q3 segments | **2006** | |
| **Lap times / positions** | **1996** | see below |
| **Pit stops** | **2011** | |
| Sprint | **2021** | |
| Sprint qualifying | **2023** | |
| Practice | **2025** | and one weekend of 2023 (§2.3) |

**Race lap coverage by decade** — the constraint on the flagship features:

| Decade | Races | With lap data |
|---|---|---|
| 1950s–1980s | 484 | **0** |
| 1990s | 162 | 65 (from 1996) |
| 2000s | 174 | **174** |
| 2010s | 198 | **198** |
| 2020s | 155 | 154 (the other is the cancelled 2026 Saudi Arabian Grand Prix) |

**Requirement:** every lap-dependent surface must detect absence and explain it, never render an
empty chart. See `REQUIREMENTS.md` NV-8.

---

## 5. Cross-era correctness — non-negotiable

**Summing `session_entry.points` across seasons is a defect, not an approximation.**

Three independent reasons:
1. **24 different point systems.** A 1960 win paid 8; a 2026 win pays 25.
2. **Best-N-results rules.** In 1950–53 only a driver's best 4 results counted toward the
   championship. Their championship total is *not* the sum of their race points.
3. **Season length varies 7 → 24 races.**

**Therefore:**
- For a **season** total, read `driver_championship` / `team_championship` — those already apply
  the era's rules.
- For **cross-era** comparison, use rate- or share-based metrics: win rate, podium rate, points as
  a share of the maximum available, mean finishing position.
- Any cross-era surface must **display the normalization it used**.
- Never present a raw all-time points leaderboard.

---

## 6. Canonical query patterns

Implement these **once** in the query layer. Feature code must not re-derive join paths.

### 6.1 Recommended views

Created as **`CREATE TEMP VIEW`** at connection bootstrap (`server/views.ts`), because the
connection is opened read-only. The DDL of `v_entry` and `v_race` below is the authority; the code
mirrors it verbatim. **`session_entry` and `v_pole` hold corrections, and for those two the code is
the authority**: their lists of races live in `server/views.ts` and nowhere else.
After the views are created the connection latches `PRAGMA query_only = 1`. See
`ARCHITECTURE.md` §10 #7.

```sql
-- v_entry: session_entry flattened to human-meaningful columns.
-- The join path every feature needs; define it once.
CREATE VIEW IF NOT EXISTS v_entry AS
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
JOIN team        t   ON t.id   = td.team_id;

-- v_race: races only. Most features want this, not v_entry.
CREATE VIEW IF NOT EXISTS v_race AS
SELECT * FROM v_entry WHERE session_type = 'R';

-- v_pole: the pole of every race, exactly one row each (trap 29).
-- First place on the grid, less eleven rows whose driver did not take it: NOT_THE_POLE.
CREATE VIEW IF NOT EXISTS v_pole AS
SELECT round_id, year, round_number, driver_ref, driver_code, forename, surname
FROM v_race WHERE grid = 1 AND round_number IS NOT NULL AND NOT (…);
```

**`session_entry` in a query is a view, not the table.** SQLite looks in `temp` first, so the
application reads corrected outcomes (trap 30). A tool that opens `data/f1.db` itself does not: it
sees the raw table, and its counts of starts, retirements and poles will differ from the site's.

### 6.2 Race classification for one round

```sql
SELECT driver_code, surname, team_name, team_color, grid, position, detail, points, time_ms
FROM v_race
WHERE year = ? AND round_number = ?
ORDER BY (position IS NULL), position;   -- unclassified last
```

### 6.3 Lap traces for a race — bounded, invalid laps excluded

```sql
SELECT ve.driver_ref, ve.driver_code, ve.team_color, l.number AS lap, l.position, l.time_ms
FROM v_race ve
JOIN lap l ON l.session_entry_id = ve.entry_id
WHERE ve.year = ? AND ve.round_number = ?
  AND l.is_deleted = 0            -- DL-6
ORDER BY ve.driver_ref, l.number;
```

### 6.4 Does this race have lap data? (never trust `has_time_data`)

```sql
SELECT EXISTS (
  SELECT 1 FROM v_race ve
  JOIN lap l ON l.session_entry_id = ve.entry_id
  WHERE ve.year = ? AND ve.round_number = ?
) AS has_laps;
```

### 6.4a A session's fastest lap — from `lap`, never from `fastest_lap_rank`

**Trap 18.** The flag is absent on 133 race sessions that have lap rows and disagrees with the
lap table on 5 more, so it cannot be the source. The fastest lap is a **pace metric**, so
`is_deleted = 0` is mandatory (trap 8), and the tie-break is explicit so the answer does not
depend on row order.

```sql
SELECT ve.driver_ref, l.number AS lap, l.time_ms
FROM v_race ve
JOIN lap l ON l.session_entry_id = ve.entry_id
WHERE ve.year = ? AND ve.round_number = ?
  AND l.is_deleted = 0 AND l.time_ms IS NOT NULL
ORDER BY l.time_ms ASC, l.number ASC
LIMIT 1;
```

**This is a property of the session, not of a selection**, and the distinction is load-bearing
for any chart that scales an axis by it (`DESIGN_SYSTEM.md` §6.3 clips a lap-time axis at
`fastest × 1.5`). A ceiling derived from the four drivers a reader has selected moves when the
fourth is toggled, so the same race would show two different axes on its two lap charts. In
practice `server/queries/race.ts` computes this **in the same pass as the traces**, from one
query's rows, so the summary and the series cannot disagree — a stronger guarantee than two
statements agreeing by rule.

### 6.5 Championship progression for a season

**One point per round, and the `last_of_round` CTE is what makes it one.** A bare
`WHERE dc.year = ?` returns every snapshot the season wrote, and from 2026 that includes Q1, Q2
and Q3 rows that carry the same totals as each other — 962 rows for 2026 where the progression
has ~484. Plotting them produces flat repeats between rounds and a category axis with four entries
per race.

This is **not** §6.6's key. §6.6 takes the global maximum of `(round_number, session_number)` and
answers "where did the season end up"; this takes the maximum *within each round* and answers
"how did it get there".

```sql
WITH last_of_round AS (
  SELECT round_number, max(session_number) AS session_number
  FROM driver_championship WHERE year = ? GROUP BY round_number
)
SELECT dc.round_number, d.reference AS driver_ref, d.abbreviation,
       dc.points, dc.position, dc.adjustment_type
FROM driver_championship dc
JOIN last_of_round lr
  ON lr.round_number = dc.round_number AND lr.session_number = dc.session_number
JOIN driver d ON d.id = dc.driver_id
WHERE dc.year = ?
ORDER BY dc.round_number;
```

`team_championship` takes the identical shape. A round with no snapshot is a race that has not
happened — **absent from the axis, never a null point**, because a gap in a line reads as missing
data (`REQUIREMENTS.md` §2.2).

### 6.6 Final standings for a season

```sql
WITH last_snapshot AS (
  SELECT max(round_number * 1000 + session_number) AS k
  FROM driver_championship WHERE year = ?
)
SELECT dc.position, d.reference, d.forename, d.surname, dc.points, dc.win_count
FROM driver_championship dc
JOIN driver d ON d.id = dc.driver_id
JOIN last_snapshot ls ON (dc.round_number * 1000 + dc.session_number) = ls.k
WHERE dc.year = ?
ORDER BY dc.position;
```

### 6.6a Career titles, for every entity at once

The index endpoints need "how many championships has each driver won" across the whole archive.
**Do not write `WHERE position = 1` against these tables** — that is trap 25, and it answers a
different question (who has ever *led* a championship: 66 drivers, not 36).

Take every season's final snapshot, return the placings, and apply the completeness gate **in
application code**, because whether a season is finished is not in this table:

```sql
WITH last_snapshot AS (
  SELECT year, max(round_number * 1000 + session_number) AS k
  FROM driver_championship
  GROUP BY year                 -- per year, unlike §6.6, which fixes one season
)
SELECT d.reference AS ref, dc.year, dc.position
FROM driver_championship dc
JOIN last_snapshot ls
  ON ls.year = dc.year AND (dc.round_number * 1000 + dc.session_number) = ls.k
JOIN driver d ON d.id = dc.driver_id
WHERE dc.position IS NOT NULL;  -- 1,667 rows of 3,131; a null placing is neither a title
                                -- nor a career best
```

`team_championship` takes the identical shape and returns 712 rows. Then, per reference:
`championships` is the count of rows with `position = 1` **whose year is a complete season**, and
`bestChampionshipPosition` is `min(position)` over the same filtered rows. Dropping the
completeness filter is not a rounding error — it awards the current season's leader a title.

Verified: 36 drivers and 17 teams, matching `totals.championships` on every profile endpoint.

### 6.7 Stints from pit stops

```sql
SELECT ve.driver_ref, ps.number AS stop, l.number AS pit_lap, ps.duration_ms
FROM v_race ve
JOIN pit_stop ps ON ps.session_entry_id = ve.entry_id
LEFT JOIN lap l  ON l.id = ps.lap_id
WHERE ve.year = ? AND ve.round_number = ?
ORDER BY ve.driver_ref, ps.number;
```

Stint boundaries are derived in application code: `[1 … pit₁]`, `(pit₁ … pit₂]`, … `(pitₙ … end]`.

### 6.7a Season calendar, with winners and lap availability

The season hub's calendar. Two queries rather than one correlated subquery per column, because the
winner is **not one row** — trap 16.

```sql
-- Numbered rounds. `r.number IS NOT NULL` is the partition, not `is_cancelled` (trap 15):
-- it makes the numbered and unnumbered lists a *total* partition of the season's rounds,
-- so no round can be dropped from both if that equivalence ever stops holding.
SELECT r.number, r.name, r.date, c.reference AS circuit_ref, c.name AS circuit_name,
       EXISTS (SELECT 1 FROM session ses JOIN session_entry se ON se.session_id = ses.id
               WHERE ses.round_id = r.id AND ses.type = 'R')  AS has_results,
       EXISTS (SELECT 1 FROM session ses
               WHERE ses.round_id = r.id AND ses.type = 'SR') AS has_sprint,
       EXISTS (SELECT 1 FROM session ses JOIN session_entry se ON se.session_id = ses.id
               JOIN lap l ON l.session_entry_id = se.id
               WHERE ses.round_id = r.id AND ses.type = 'R')  AS has_lap_data
FROM round r
JOIN season s ON s.id = r.season_id
LEFT JOIN circuit c ON c.id = r.circuit_id
WHERE s.year = ? AND r.number IS NOT NULL
ORDER BY r.number;

-- Winners. One row per round, except the three shared drives (trap 16), which return two.
SELECT round_number, driver_ref, driver_code, forename, surname, team_ref, team_name, points
FROM v_race
WHERE year = ? AND round_number IS NOT NULL AND position = 1
ORDER BY round_number, points DESC, surname;
```

`has_results` is what "completed" means — **never a comparison of `r.date` against today**. The
dump can lag the real calendar by ~2 weeks, so a date test reports a race as run with nothing in
it (`REQUIREMENTS.md` §2.5). `has_lap_data` is §6.4's rule per round and is the only `lap` access
on this surface: bounded to one round's session entries, resolved through `idx_lap_entry`, and
short-circuited by `EXISTS` (trap 7).

### 6.8 Teammate head-to-head — the fairest comparison available

```sql
SELECT a.year, a.round_number, a.driver_ref AS d1, b.driver_ref AS d2,
       a.position AS p1, b.position AS p2, a.grid AS g1, b.grid AS g2
FROM v_race a
JOIN v_race b
  ON a.session_id = b.session_id AND a.team_id = b.team_id AND a.driver_id < b.driver_id
WHERE a.year BETWEEN ? AND ?
ORDER BY a.year, a.round_number;
```

### 6.9 Clean laps for pace analysis

A "clean lap" excludes lap 1, in/out laps around a stop, invalidated laps, and inferred
safety-car laps.

```sql
WITH pit_laps AS (
  SELECT ps.session_entry_id, l.number AS n
  FROM pit_stop ps JOIN lap l ON l.id = ps.lap_id
)
SELECT l.session_entry_id, l.number, l.time_ms
FROM lap l
WHERE l.session_entry_id IN (SELECT entry_id FROM v_race WHERE year = ? AND round_number = ?)
  AND l.is_deleted = 0
  AND l.number > 1
  AND NOT EXISTS (
    SELECT 1 FROM pit_laps p
    WHERE p.session_entry_id = l.session_entry_id
      AND l.number BETWEEN p.n AND p.n + 1     -- in-lap and out-lap
  );
```

Safety-car laps have **no flag in the data**. Detect candidates as laps where the field-wide median
lap time inflates beyond a threshold, and **label them inferred** — never as fact.

**Red flags have no flag either, and can be found.** From 2016 the wait is stored as a pit stop: a third
of the field with a stop over four minutes on the same lap, or on laps next to each other. Before that
only the lap time shows it, and the lap can be one out. `server/redFlags.test.ts` holds every race from 2016 to the published list.
One or two cars with a very long stop is a repair: 2026 R1 had two, of 16 and 18 minutes, and no red flag.

---

## 7. Traps — read before writing any query

**There are 31** (`CLAUDE.md` was corrected to match on 2026-12-31); `.claude/agents/*.md` may still say "the 14 traps". This table is the
authority. Trap 16 was found in F2 by querying rather than by reading, **traps 17–21 were found
in F3**, the first feature to touch `lap` and `pit_stop` in anger, **trap 22 was found by a
shipped display defect**, **traps 23–24 were found in F4**, the first feature to ask a
career-length question, **trap 25 was found during the index redesign**, the first work to count titles across the
whole archive at once, **trap 26 was found in F7** while building the comparison workspace's
season lens, **trap 27 was found by a shipped arithmetic defect** while extending that
workspace, and **trap 28 was found in F8** when two surfaces were about to publish different largest fields — every one of them by running a query rather than by reading this
document. `CLAUDE.md` and `PLAN.md` said 27 as of 2026-09-12 and need correcting to 28; the agent definitions may not agree either. **Never trust a trap
count quoted outside this table** — read §7 itself.

| # | Trap | Rule |
|---|---|---|
| 1 | `has_time_data` is wrong in both directions | Test for `lap` rows (§6.4) |
| 2 | Practice looks available from 2006 and is empty before 2025 | Test for `lap` rows per session (§2.3) |
| 3 | `position IS NULL` ≠ DNF | Use `is_classified` / `status` (§3). **On a race row it is stronger than that — see trap 27**: `position` is never NULL there at all, so the NULL test is not merely wrong, it is unreachable |
| 4 | Summing points across eras | Use `driver_championship`, or rate metrics (§5) |
| 5 | `base_team` and `penalty` are empty | No lineage or penalty features |
| 6 | `primary_color` NULL for 202 of 214 teams | Design-system fallback required |
| 7 | Unbounded `lap` scans | Always filter by session/driver/range |
| 8 | `is_deleted` laps in pace metrics | Always `AND l.is_deleted = 0` |
| 9 | `grid = 0` means pit-lane start | Exclude from "positions gained" |
| 10 | Pit durations are not comparable between races, and 577 are stoppages, not stops | Compare with the same race's median, and leave out stops over a minute (§2.4) |
| 11 | Internal `id` in a URL | Use `reference` slugs |
| 12 | `is_cancelled` rounds | Not a data gap; render distinctly |
| 13 | Future rounds in the current season | Not missing data; render as scheduled |
| 14 | Undocumented enums (`role`, `eligibility`, `adjustment_type`) | Do not display |
| 15 | Cancelled rounds have `round.number IS NULL` | All `is_cancelled = 1` rounds (1 row, 2026) carry a NULL `number`, so `ORDER BY r.number` sorts them **first** and they are not addressable by round number. Every round-number query needs `AND r.number IS NOT NULL`. A season's numbered-round count is `max(number)`, not `count(*)` — 2026 has 24 `round` rows but 23 numbered rounds. **A round number is not stable while its season is being run**: Bahrain was cancelled in April 2026, then run at Sepang on 4 October as round 16, which moved every later round up one. **On the data as it stands the equivalence is exact in both directions** — 0 rounds are cancelled-and-numbered, 0 are uncancelled-and-unnumbered, and `is_cancelled` is non-NULL on all 1,173 rows — so `AND r.number IS NOT NULL` excludes **exactly** the cancelled rounds and a redundant `AND r.is_cancelled = 0` is unnecessary. **Nothing in the schema enforces this**, so verify it after every refresh (§9) before relying on the number filter alone. |
| 16 | **`position = 1` is not unique within a race** | **Three races have two winners**, and a query written as `... AND position = 1` with `.get()` instead of `.all()` silently keeps whichever row the planner returned first. They are shared drives, where two drivers shared one car and both were classified P1 with the win's points split between them: **1951 R4 French GP** (Fangio 5, Fagioli 4), **1956 R1 Argentine GP** (Fangio 5, Musso 4), **1957 R5 British GP** (Moss 5, Brooks 4). Counted directly: `GROUP BY round_id HAVING count(*) > 1` over `position = 1` returns exactly three `round_id` values across all 1,172 races run. Any "winner of this round" field is therefore a **list**, and any per-race win tally must decide explicitly whether a shared drive is one win or two. The same shape can apply to any position, so a "who finished Nth" lookup carries the same rule. |
| 17 | **`driver.reference` is not unique within a race either** | Trap 16's root cause with a different consequence, and it bites a **key** rather than a query. 40 races between 1950 and 1964 classify the same driver **twice or three times** — 1950 R7 lists Ascari twice, 1953 R2 lists Linden and Stevenson three times each — so `key={row.driverRef}` in a React list is wrong on 40 pages and renders fine on every other one. Counted directly, **`(driver_ref, car_number)` is unique in all 1,173 races** while `driver_ref` alone is not, so that pair is the identity of a classification row. **None of the 40 races has a `lap` row**, verified by query, which is what makes it safe for a lap-scale payload to key by `driver_ref` alone — and that safety is a fact about the dump, so re-verify it after a refresh rather than inferring it from the 1996 lap boundary. |
| 18 | **`fastest_lap_rank` is incomplete _and_ disagrees with `lap`** | Do not use it to find a session's fastest lap; take `min(l.time_ms)` over `l.is_deleted = 0`. Measured: **591** race sessions hold lap rows but only **478** carry an entry with `fastest_lap_rank = 1`, so **133 sessions with lap data have no flagged fastest lap at all**, and 20 carry the flag with no lap rows. Worse, on **5 of the 458** sessions where both exist, the flagged driver's own fastest lap is **not** the session minimum — 2011 R9 by 1.517 s, 2015 R9 by 0.483 s, 2025 R2 by 0.385 s, 2012 R9 by 0.053 s, 2021 R3 by 0.016 s. `lap.is_entry_fastest_lap` is likewise absent on 2,787 race entries that have lap rows. The `lap` table is the authority; the flags are not. |
| 19 | **`lap.is_deleted` is empty on every race lap — the filter is a no-op today** | `is_deleted = 1` on **3,306 of 756,296** lap rows and on **none of the 642,571 race lap rows**; all 3,306 are practice and qualifying, 2023 onward. So `AND l.is_deleted = 0` (trap 8) currently changes no race result, and **that is exactly why it must stay in every pace metric**: it is a no-op that one refresh can make load-bearing, and a metric that has to remember to add it later will not. It also means any UI that promises to mark invalidated laps will show nothing on a race page — state that rather than implying the feature works. |
| 20 | **`session.timestamp` carries a midnight-UTC placeholder, not a time** | Every one of the 5,130 `session` rows has a non-NULL `timestamp`, and **before 2005 every one is exactly `00:00:00+00:00`** — a date with a zero time. Through 2021 only the **race** carries a real time (2010: 19 of 19 races do, 0 of 19 FP1s do); **from 2022 all 860 sessions do.** So publishing the raw value prints "FP1 · 00:00" on every practice session before 2022. Test the time component (`substr(timestamp, 12, 8) = '00:00:00'` → unknown) rather than a year threshold, which would be wrong in the other direction for 2005–2021. The test is a heuristic: a session that genuinely began at midnight UTC would read as unknown, and none exists in the data (0 of 860 in 2022–2026, where every time is real). |
| 21 | **`laps_completed` and `scheduled_laps` are both unreliable for a lap count** | `session.scheduled_laps` is the distance **planned**, not run: it equals `max(laps_completed)` on 1,121 of 1,172 races and is longer on the other 51, by up to 67 laps, because those races were cut short. The race distance is `max(laps_completed)` over the classification. (The column was filled on only 24 races before the dump of 2026-12-11; it is now filled on all 1,173.) And `session_entry.laps_completed` disagrees with `max(lap.number)` for that entry on **96 of 12,002** race entries with lap data, by up to **57 laps in either direction**; a **disqualified** entry reads `laps_completed = 0` while holding a pit stop on lap 29 (2024 R21 Hülkenberg, 2025 R2 Leclerc / Hamilton / Gasly, 2025 R4 Hülkenberg). So anything that must close a range at a driver's last lap — a stint, a trace's right edge — uses `max(lap.number)`, never `laps_completed`. Relatedly, **`pit_stop.number` disagrees with lap order on 3 race entries**, so order stops by the joined `lap.number` and treat `pit_stop.number` as a label. |
| 22 | **`session_entry.detail` changes wording mid-archive, and stops stating the lap deficit in 2023** | §3 says *"use `detail` for display"* and that stands — but **`detail` is not a stable vocabulary across eras**, so a surface that renders it verbatim renders two different things either side of a boundary that belongs to the dataset rather than to the sport. Measured on `status = 1` (classified, down laps) in race sessions: `detail` reads **`+N Laps` on 7,279 rows, every one of them 2022 or earlier**, and the bare word **`Lapped` on 443 rows, every one of them 2023–2026** — a clean split at 2023 with no overlap in either direction. A further 172 rows read `Not classified`, all 2009 or earlier. **The 443 are almost exactly the 444 lapped finishers that carry a `time_ms`**, which is what made this a defect rather than a curiosity: the modern rows are both the ones with a usable time *and* the ones whose `detail` no longer states the deficit, so code that fell back to `detail` for a lap-down car produced `+1 Lap` on 1988 and the word `Lapped` on eleven consecutive rows of 2026 R1. **If a deficit must be shown for those rows it has to be derived**, and the derivation is `max(laps_completed) − laps_completed`: verified against the `lap` table on the 443, where the winner's `laps_completed` equals their `max(lap.number)` on **443 of 443** and the deficit agrees both ways on **442 of 443** (the exception is 2026 R9 Sainz, `laps_completed = 51` against 52 lap rows — trap 21's unreliability, reaching one row). **Prefer the recorded wording over the derivation wherever `detail` states a figure**: the two disagree on **23 of the 7,279** rows that state one, and `laps_completed` is the unreliable half. Do not extend the derivation to a row with `is_classified = 0` — a deficit relative to the winner is a claim about a car that holds a position, and 171 of the 172 `Not classified` rows are unclassified. **And never render `detail` verbatim when it is silent on the figure**, which is the trap's sharpest edge: for `status = 1` the shapes are a closed set of three against two `is_classified` values, and one of the six pairs — `detail = 'Lapped'` with `is_classified = 0`, **2 rows, 2026 R1 Stroll and 2026 R7 Albon** — has no figure and no classified position, so a fallback to `detail` prints the **`status` category's own name** where a magnitude belongs. Those two are genuinely unclassified (43 of 58 laps = 74.1% and 55 of 66 = 83.3%, both under the sport's 90% threshold), so **`is_classified` is the field to trust where it disagrees with `status = 1`'s "classified, down laps"**, and the display for that state is the data's own older wording, `Not classified` — used verbatim on 171 rows from 1950 to 2004. The six pairs and their counts are pinned in `server/queries/race.test.ts`, so a refresh introducing a fourth shape fails a test instead of reaching a screen. |
| 23 | **The qualifying window is a hole, not a boundary** — for a qualifying *result*. Poles no longer depend on it (trap 29) | §4 says qualifying positions are usable from **1994**, which is true of the first row and false of everything a career metric needs. Counted per year — rounds holding **any** qualifying classification (`QB`, `QA`, `Q1`–`Q3` with a non-NULL position) against rounds with a race: **1994 15/16 · 1995 17/17 · 1996 7/16 · 1997 10/17 · 1998 7/16 · 1999 3/16 · 2000 4/17 · 2001 1/17 · 2002 2/17 · 2003 onward complete.** Before 1994 there are none at all: 0 of the 484 races in the 1950s–80s and 0 across 1990–1993, so §4's note that `QB` sessions "hold zero entries before 1990" understates it by four seasons — the earliest `QB` **entry** is 1994. Consequence that bites: **any qualifying-delta figure must publish the number of races it could have been measured on** (`racesWithQualifying`). Poles were counted from this until 2026-12-30, which gave Senna 0. **The 2006+ segments need one more rule**: `Q1`, `Q2` and `Q3` each rank *everyone who took part in that segment*, so a driver's overall qualifying position is the one from the **highest segment they reached** — Verstappen is 3rd in 2024 R1's Q1 and on pole. Reading Q1 for everybody is a different, meaningless number. |
| 24 | **`fastest_lap_rank` is an island, not a window** | §5.1 of `REQUIREMENTS.md` says fastest laps are "2004+ only" and that is right about the modern boundary and silent about the rest. Counted by year, race sessions carrying an entry with `fastest_lap_rank = 1`: **1958 11/11 and 1959 9/9**, then **zero for every season from 1960 to 2003**, then complete from **2004** onward bar one race in the 2020s. So a career total spanning the gap is not a measurement of anything — Clark reads 0 against a record of 28 — and the figure must travel with the count of the driver's races that carry the flag at all (`server/schemas/driver.ts`, `racesWithFastestLapData`). This is a **different** defect from trap 18, which is about the flag disagreeing with the `lap` table *where both exist*; the `lap` table is the better authority for one session and is unusable for a 438-race career, because answering it there means aggregating over hundreds of thousands of lap rows on a profile request (DL-5, S-10). |
| 25 | **`driver_championship` / `team_championship` are per-round snapshots, so `WHERE position = 1` finds every championship *leader*, not every champion** | `SELECT count(DISTINCT driver_id) FROM driver_championship WHERE position = 1` returns **66**. The number of drivers who have won a title is **36**; the same query against `team_championship` returns **24** teams where the answer is **17**. The table carries one row per entity **per round**, so anyone who topped the standings after any round of any season satisfies `position = 1` — the 30 who satisfy it without a title include Moss, Massa, Coulthard, Webber, Bottas, Leclerc, Piastri and Russell. **Two filters are needed and both are easy to forget.** First, take only the season's **final** snapshot, §6.6's `last_snapshot` key — this alone takes 66 down to 36. Second, **exclude seasons that are not finished**: the final snapshot of an in-progress season is a live standing. **On the present data every season is finished, so leaving this filter out changes nothing and no live test would notice.** On the July 2026 data (10 of 22 rounds) it handed Antonelli a title and Mercedes a ninth, five months before either was won. `server/queries/partRunSeason.test.ts` holds this rule on a small database with a season in progress, whatever the live data says. Completeness is *not* in these tables — it is `max(round.number)` numbered rounds all holding race classification rows (trap 15, §6.7a) — so the gate has to come from outside the query, which is why `server/queries/directory.ts` takes the season-completeness map as a **required argument** rather than looking it up. The canonical shape is §6.6a. |
| 26 | **`driver_championship.season_id` is NULL on 91.6 % of rows, and the natural join through it fails _silently and plausibly_** | Counted: **34,234 of 37,365** driver-championship rows carry no `season_id`, and the same shape holds on `team_championship`. The obvious way to attach a snapshot to its season is `JOIN season s ON s.id = dc.season_id`, and it does not error, return nothing, or look wrong — it returns the **3,131 rows that do carry one**, which happen to be the seasons' *final* snapshots. So the query answers a different question with a plausible-looking result: it gave 36 champions on a first attempt, which is the right answer by luck, and would give a per-round progression with exactly one point per season. **`year`, `round_number` and `session_number` are the reliable columns** — they are denormalized precisely so no join is needed (§2.5) — and every canonical query in §6.5, §6.6 and §6.6a already uses them. The rule: **never join these two tables on `season_id`**, and never filter on it either. `server/queries/compare.test.ts` and `server/queries/compareSeason.test.ts` assert the absence of the string `season_id` in their statements, which is a blunt test and the right one — the failure mode is a join that works. |
| 27 | **`session_entry.position` is never NULL on a race row, so every `position IS NULL` guard is dead code — and on an unclassified row the value is a _retirement order_ with a plausible magnitude** | Trap 3 says `position IS NULL ≠ DNF`, which reads as advice about a NULL that turns up. It does not turn up: counted, `position` is non-NULL on **all 26,379 race rows**, 9,728 of them `is_classified = 0`. So a guard written `position === null` to mean "did not finish" never fires, and the branch behind it is unreachable — while the value that flows past it is the order the cars **stopped**, not a result. **The minimum position on an unclassified row is 5**, which is what makes this silent in both directions: it is small enough to look like a finishing place in any arithmetic, and large enough that `position <= 3` and `position = 1` can never see it, so win and podium counts are safe and every *difference* is not. Two career metrics shipped wrong on this: `grid - position` gave Senna **−4.99** mean places lost per race against an honest **−0.30** over the 108 races he was classified in, and the exclusion counter beside it (`gridVsFinish.excluded.unclassified`) read **0 for every driver with a race** while the driver page rendered it in a sentence. The rule: **`is_classified` gates every metric derived from `position`, and `position IS NULL` gates nothing.** Also live at the time of writing and *not* fixed with it — `bestFinish` derived from `min(position)`, which is contaminated on **648 driver-seasons** (`queries/teams.ts` twice, `queries/circuits.ts` once; `queries/drivers.ts` was corrected). `driver_championship.position` is a different column on a different table and **is** genuinely nullable — trap 25's rules apply there, not this one.
| 28 | **A race's classification rows are not its field, and `car_number` alone is not a car** | Counted per race session: the most rows is **55** (1954 Indianapolis 500), and they are **42 drivers in 33 cars** — relief drivers shared cars through the 1950s (trap 17's root), so a row count over-states the field by two-thirds. The most **cars that took the start** is **34** (1953 German Grand Prix); every Indianapolis 500 of 1950–60 started exactly 33. And a car is **(team, `car_number`)**, not the number: **8** (race, `car_number`) pairs belong to two different teams, all pre-numbering-standardisation. So "the largest field" is `count(DISTINCT team_id, car_number)` over rows with `status NOT IN (30, 40)` — never `count(*)`, never `count(DISTINCT car_number)`, never `count(DISTINCT driver_id)` (that is "drivers who took part", a different and also-true figure). `ARCHITECTURE.md` §10 #46 records which claim each surface may make. |
| 29 | **Fastest in qualifying is not pole** | Formula 1 credits pole to whoever starts first, so a grid penalty or a sprint moves it: at Monaco in 2012 Michael Schumacher was 1st in `Q3` and Webber has the pole. **Read `v_pole`, never `Q3` position 1 and never a bare `grid = 1`**: nine races hold two or three `grid = 1` rows. Checked on 2026-12-30 against formula1.com: career totals for all 21 current drivers with a race (Hamilton 105, Verstappen 51), 25 races from 1953 to 2001, the nine shared rows, and every race from 2003 where the two differ. **São Paulo 2022 is Russell's here**, who won the sprint, because formula1.com's total for him counts it, though its report of that Friday gives Magnussen the pole |
| 30 | **`status` is wrong about how 42 entries ended** | 22 are "did not start" after running laps (Lauda, two at Fuji in 1976; Norris, 48 in Mexico in 2019). 14 are the Michelin cars at Indianapolis in 2005, which formula1.com lists as DNF. Two are the reverse: Räikkönen in Malaysia 2017 and Hadjar in Australia 2025 are "retired" and never started. Two sprints are the same: Alonso in Austria 2022 and Leclerc in Miami 2025. Pérez was tenth at Japan 2014 *and* a DNF on formula1.com. Bottas at Belgium 2015 is "Power Unit" and finished ninth on the lead lap. The temp view `session_entry` corrects all 42. **What is not checked:** a retired driver's DNS recorded as a lap-0 retirement, where formula1.com publishes no career total to catch it. **formula1.com's *DNF* totals count sprints, and its race starts do not.** Races and sprints with `status IN (10, 11)`, added together, equal its figure for all 21 current drivers (read 2026-12-30) |
| 31 | **From 2023 the source does not say why a car retired** | 246 of the 249 race retirements from 2023 to 2026 read just `Retired`, all but one under `status = 11`, the mechanical code. Crashes are in there: Pérez, Hülkenberg, Magnussen and Ocon at Monaco in 2024. So a mechanical count from `status = 11` blames the car for every recent accident. **Read `retirementCause(status, detail)`** (`server/queries/race.ts`), which answers `unrecorded` where `detail` names no cause. It also keeps apart 47 entries where the driver was hurt or unwell, which carry the mechanical code too |
| 32 | **A practice lap can have a time, not be deleted, and still not count** | Nine practice results show it. Eight drivers have one timed lap and no fastest lap at all (Lawson, Australia 2025 FP3: 1:46.861); formula1.com shows no time for the five that were looked up. Albon, Austin 2026 FP1, has a 1:42.316 that did not count and a 2:16.468 that did; formula1.com has him 40.416 s behind, which is the second. **Take the lap with `is_entry_fastest_lap = 1`, never `min(time_ms)`.** With that rule, times and places agree in all 119 sessions; without it they do not |

---

## 8. Performance notes

- **`lap` dominates.** 756,296 rows of the 69.7 MB total. Every access path goes through
  `idx_lap_entry (session_entry_id, number)`.
- `driver_championship` is denormalized and cheap — prefer it over aggregating `session_entry`.
- Career and all-time aggregates must be **precomputed** (materialized tables refreshed with the
  database) or cached, never computed per request. See `REQUIREMENTS.md` NF-3.
- Open the connection **read-only** and reuse it; SQLite handles concurrent readers well.
- `PRAGMA journal_mode` is already WAL from the load step.

---

## 9. Maintenance

**Load a new dump into a new file, then swap the file in.** The loader skips any row whose id it
already has, so loading over the existing database keeps its old values: the dump of 2026-12-11
corrected the 2026 Monaco classification and replaced 7,105 qualifying laps, and loading on top
would have dropped both without an error. Keep the old file until the checks below pass.

After any database refresh:

1. Re-run integrity checks — foreign keys, parse coverage, row-count reconciliation.
2. Re-verify the coverage tables in §2.3 and §4, and the `status` decode in §3.
3. Update the row counts in this document and `REQUIREMENTS.md` §2.1. Four pages print an archive
   count as text and no test pins it: `DriverPage` (drivers), `TeamPage` (teams), `CircuitPage`
   (venues) and `RateRailBoard` (rounds per season).
4. Confirm the data-vintage indicator (NV-9) reflects the new snapshot.
5. Re-verify `server/coverage.ts` against §4.
6. Re-verify **trap 15 in both directions** — a NULL count alone is not enough, because it cannot
   detect a *numbered* cancelled round appearing, which would silently downgrade
   `AND r.number IS NOT NULL` from a complete filter to a partial one:

   ```sql
   SELECT (SELECT count(*) FROM round WHERE is_cancelled = 1 AND number IS NOT NULL) AS cancelled_but_numbered,
          (SELECT count(*) FROM round WHERE is_cancelled = 0 AND number IS NULL)      AS numbered_gap,
          (SELECT count(*) FROM round WHERE is_cancelled IS NULL)                     AS cancelled_unknown;
   ```

   **All three must be 0.** The third is not optional: if `is_cancelled` were ever NULL, the second
   count would skip those rows and appear to pass. If any is non-zero, every round-number query
   must add `AND r.is_cancelled = 0` and trap 15's text must be corrected before shipping.

7. **Re-verify traps 17–21**, which are all counts this document asserts and F3's code relies on.
   `server/queries/race.test.ts` asserts the first four against the live database, so running the
   suite with `data/f1.db` present is the check — but the query is written out here because a
   refresh may arrive before anyone runs it:

   ```sql
   SELECT
     -- trap 17: no race with a repeated driver_ref may have a lap row
     (SELECT count(*) FROM (SELECT session_id FROM v_race
        GROUP BY session_id, driver_ref HAVING count(*) > 1) d
      WHERE EXISTS (SELECT 1 FROM v_race ve JOIN lap l ON l.session_entry_id = ve.entry_id
                    WHERE ve.session_id = d.session_id))                AS dup_driver_with_laps,
     -- trap 19: race laps that are deleted, and race laps with no time
     (SELECT count(*) FROM lap l JOIN session_entry se ON se.id = l.session_entry_id
      JOIN session ses ON ses.id = se.session_id
      WHERE ses.type = 'R' AND l.is_deleted = 1)                        AS deleted_race_laps,
     (SELECT count(*) FROM lap l JOIN session_entry se ON se.id = l.session_entry_id
      JOIN session ses ON ses.id = se.session_id
      WHERE ses.type = 'R' AND l.time_ms IS NULL)                       AS untimed_race_laps,
     -- trap 9 / the three-state grid: a NULL grid would read as a pit-lane start
     (SELECT count(*) FROM session_entry se JOIN session ses ON ses.id = se.session_id
      WHERE ses.type = 'R' AND se.grid IS NULL)                         AS null_grid,
     -- trap 20: a session with a real time must never sit at exactly midnight UTC
     (SELECT count(*) FROM session ses JOIN round r ON r.id = ses.round_id
      JOIN season s ON s.id = r.season_id
      WHERE s.year >= 2022 AND substr(ses.timestamp, 12, 8) = '00:00:00') AS midnight_modern;
   ```

   **All five must be 0.** `deleted_race_laps` becoming non-zero is the good case — it means trap
   19's no-op has become load-bearing and the invalidated-lap states can finally render — but the
   figures quoted in trap 19 and in `server/schemas/race.ts` need correcting when it happens.
   `midnight_modern` becoming non-zero means trap 20's discriminator has a false positive and a
   real session time is being discarded.

8. Re-verify the percentile figures pinned in `server/queries/race.test.ts` (2026 R1's
   82,091 / 85,228 / 98,755 / 122,340 / 1,168,144 ms). They are what `DESIGN_SYSTEM.md` §6.3's
   axis-ceiling rule was derived from, so if they move, that section's arithmetic is stale.
