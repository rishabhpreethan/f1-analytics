import type {
  RecordAchievement,
  RecordCoverage,
  RecordRace,
  RecordScope,
  RecordScopeKind,
} from '../schemas/records';

/**
 * The engine's dimensions — the only thing in F8 anybody chose. Everything a reader sees
 * as "a record" is a cell of (achievement × superlative × scope) that one of these produced.
 *
 * Pure: no database, no clock. The input rows are built by `server/queries/records.ts`.
 */

/**
 * One driver's result in one race, **after** trap 17's collapse to one row per (race,
 * driver) — so nothing here can count a shared drive twice.
 */
export interface DriverResult {
  driverRef: string;
  driverName: string;
  dateOfBirth: string | null;
  nationality: string | null;
  countryCode: string | null;
  teamRef: string;
  teamName: string;
  /** `session_entry.position` of the result row. Gated by `isClassified` (trap 27). */
  position: number;
  isClassified: boolean;
  /** `status` not in (30, 40) — `DATABASE.md` §3's "never started" excluded. */
  started: boolean;
  /** `fastest_lap_rank = 1` on any of the driver's rows that race (the profile's rule). */
  fastestLap: boolean;
  /** Overall qualifying P1, highest segment reached (`pickQualifying`, the profile's rule). */
  pole: boolean;
}

export interface RaceInput {
  race: RecordRace;
  /** Ordered best-placed first, so a "first since" goes to the higher finisher. */
  results: readonly DriverResult[];
}

export interface AchievementDef {
  id: RecordAchievement;
  test: (result: DriverResult) => boolean;
  /** `null` = measurable across the whole archive. */
  coverage: RecordCoverage;
}

/**
 * The measured windows (DATABASE.md traps 23 and 24, re-counted for F8 on 2026-10-01):
 *
 * - **Pole, 2003.** Rounds holding any qualifying classification against rounds with a
 *   race: 0 before 1994, 1994 15/16, 1995 17/17, then **1996 7/16 · 1997 10/17 · 1998
 *   7/16 · 1999 3/16 · 2000 4/17 · 2001 1/17 · 2002 2/17**, then complete from 2003. A
 *   window opening in 1994 would let a missing 1999 pole hold — or fail to hold — a record
 *   nobody can see, so the window opens where the data stops having holes.
 * - **Fastest lap, 2004.** 1958 11/11 and 1959 9/9, **zero 1960–2003**, complete from
 *   2004 bar one race in 2021. The 1958–59 island is excluded rather than kept: a record
 *   cell spanning a 44-year hole would make 2004 "the first British fastest lap since 1959".
 *
 * `grid = 1` is **not** used for pole at any date (trap 23): it is the post-penalty slot,
 * and 9 races carry more than one `grid = 1` row.
 */
export const POLE_COVERAGE = {
  since: 2003,
  note: 'qualifying records are complete from 2003',
} as const;
export const FASTEST_LAP_COVERAGE = {
  since: 2004,
  note: 'fastest-lap records are complete from 2004',
} as const;

/**
 * Win and podium gate on `isClassified` as well as position. On the present archive the
 * gate changes nothing — the lowest position on an unclassified race row is 5 — and that is
 * exactly why it is here: trap 27 says `is_classified` gates every metric derived from
 * `position`, and a guard that is a no-op today is the one a refresh can make load-bearing.
 * `queries/records.test.ts` asserts the counts equal the driver profile's.
 */
export const ACHIEVEMENTS: readonly AchievementDef[] = [
  { id: 'win', test: (r) => r.isClassified && r.position === 1, coverage: null },
  { id: 'podium', test: (r) => r.isClassified && r.position <= 3, coverage: null },
  { id: 'pole', test: (r) => r.pole, coverage: POLE_COVERAGE },
  { id: 'fastest-lap', test: (r) => r.fastestLap, coverage: FASTEST_LAP_COVERAGE },
  { id: 'start', test: (r) => r.started, coverage: null },
];

export function achievementDef(id: RecordAchievement): AchievementDef {
  const def = ACHIEVEMENTS.find((a) => a.id === id);
  if (def === undefined) throw new Error(`unknown achievement ${id}`);
  return def;
}

/** The first season an achievement can be measured in. */
export function windowStart(def: AchievementDef): number {
  return def.coverage?.since ?? 0;
}

/**
 * Strength order, used to decide which of two facts about one moment absorbs the other.
 * Only the chain relation below implies anything; this order breaks ties across chains.
 */
export const ACHIEVEMENT_RANK: Readonly<Record<RecordAchievement, number>> = {
  win: 0,
  pole: 1,
  podium: 2,
  'fastest-lap': 3,
  start: 4,
};

/** `a` implies `b` as an achievement: a win is a podium and a start, and so on. */
export function achievementImplies(a: RecordAchievement, b: RecordAchievement): boolean {
  if (a === b) return true;
  if (b === 'start') return true; // every achievement here requires taking the start
  return a === 'win' && b === 'podium';
}

export interface ScopeDef {
  kind: RecordScopeKind;
  key: (result: DriverResult, race: RecordRace) => string | null;
  describe: (result: DriverResult, race: RecordRace) => RecordScope;
}

const nationalityKey = (r: DriverResult): string | null =>
  r.nationality === null || r.nationality === '' ? null : `nat=${r.nationality}`;

export const SCOPES: readonly ScopeDef[] = [
  {
    kind: 'all-time',
    key: () => 'all',
    describe: () => ({ kind: 'all-time' }),
  },
  {
    kind: 'nationality',
    key: (r) => nationalityKey(r),
    describe: (r) => ({
      kind: 'nationality',
      nationality: r.nationality ?? '',
      countryCode: r.countryCode,
    }),
  },
  {
    kind: 'team',
    key: (r) => `team=${r.teamRef}`,
    describe: (r) => ({ kind: 'team', team: { ref: r.teamRef, name: r.teamName } }),
  },
  {
    kind: 'circuit',
    key: (_r, race) => `circuit=${race.circuit.ref}`,
    describe: (_r, race) => ({ kind: 'circuit', circuit: race.circuit }),
  },
  {
    kind: 'nationality-circuit',
    key: (r, race) => {
      const nat = nationalityKey(r);
      return nat === null ? null : `${nat}|circuit=${race.circuit.ref}`;
    },
    describe: (r, race) => ({
      kind: 'nationality-circuit',
      nationality: r.nationality ?? '',
      countryCode: r.countryCode,
      circuit: race.circuit,
    }),
  },
  {
    kind: 'team-circuit',
    key: (r, race) => `team=${r.teamRef}|circuit=${race.circuit.ref}`,
    describe: (r, race) => ({
      kind: 'team-circuit',
      team: { ref: r.teamRef, name: r.teamName },
      circuit: race.circuit,
    }),
  },
];

/**
 * `a` contains `b`: every driver-race in scope `b` is in scope `a`. For one driver in one
 * race the scope *values* are fixed (their nationality, their team, that circuit), so
 * containment between kinds is containment between the scopes.
 */
export function scopeContains(a: RecordScopeKind, b: RecordScopeKind): boolean {
  if (a === b) return true;
  if (a === 'all-time') return true;
  if (a === 'nationality') return b === 'nationality-circuit';
  if (a === 'team') return b === 'team-circuit';
  if (a === 'circuit') return b === 'nationality-circuit' || b === 'team-circuit';
  return false;
}
