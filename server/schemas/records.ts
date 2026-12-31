import { z } from 'zod';
import { isoDateSchema, seasonYearSchema } from './meta';
import { entityRefSchema, roundNumberSchema } from './season';

/**
 * `GET /api/records` — the response contract for F8, shared with the client via
 * `@schemas/records`.
 *
 * This module may import **only** `zod` and its sibling schema modules (ARCHITECTURE.md §3).
 *
 * ================================================================== what a record is here
 *
 * **Records are discovered, not listed.** The engine (`server/records/engine.ts`) is given
 * *dimensions* — five achievements, six superlatives, six scopes — and walks every race in
 * date order keeping the holder of every (achievement × superlative × scope) cell. A
 * `RecordEvent` is one moment a cell changed hands, was equalled, or was filled for the
 * first time. Nobody chose which records exist, so a new race appended upstream produces new
 * records without anything here changing.
 *
 * **These are structured fields, never sentences.** The designer composes the sentence.
 * Every field below exists because a sentence a person would actually say needs it:
 *
 *   "Antonelli — the first Italian to win at Spa since Alberto Ascari in 1953, 73 years ago."
 *    holder        kind+scope+achievement                   displaced.holder / since / gapYears
 *
 *   "Antonelli, at 19 years 202 days, is the youngest polesitter since qualifying records
 *    begin in 2003 — Vettel's mark had stood 17.5 years."
 *    value.ageParts                        coverage.since                displaced.stoodYears
 *
 * ================================================================== field semantics by kind
 *
 * | `kind` | `value` | `displaced` | extra |
 * |---|---|---|---|
 * | `youngest` / `oldest` | the holder's age that day | the previous holder, their age, when **they took** it, how long it stood | `achievers` |
 * | `most` | the holder's count after this race | the previous holder and **their count when passed** | `achievers` |
 * | `equal` | the count that draws level | **the holder being equalled, who still holds it** — the field name is the contract's, the meaning is "level with" | `achievers` |
 * | `first-ever` | `{}` | `null` | `racesWithout` — the scope's races before this one |
 * | `first-since` | `{}` | the last driver to do it in this scope, and when | `gapYears`, `racesWithout` |
 *
 * `displaced.since` is the date the displaced holder **took** the record, not the date of
 * their latest addition to it — the prototype reset it on every increment and so reported
 * Hamilton's most-wins record as 0.1 years old, when he took it from Schumacher in 2020.
 *
 * ================================================================================ coverage
 *
 * **A windowed achievement carries its window as data, and the window is part of the
 * claim, not a footnote.** Measured per year against the archive (DATABASE.md trap 24):
 *
 * | achievement | window | why |
 * |---|---|---|
 * | `win`, `podium`, `start` | none — `coverage: null` | race classifications are complete from 1950 |
 * | `pole` | none | `v_pole` has one for every race run |
 * | `fastest-lap` | **2004+** | the flag is an island — 1958–59, nothing 1960–2003, then complete. The 1958–59 island is **excluded**, not merely caveated: kept, it would make 2004 read as "the first British fastest lap since 1959" |
 *
 * So the prototype's "youngest fastest lap in F1 history" is, honestly, "youngest since
 * 2004", and every event for it says so in `coverage`.
 *
 * ======================================================= what is deliberately not here
 *
 * - **`front-row`.** In the prototype; withdrawn. "Grid 1 or 2" is a modern definition —
 *   1950s front rows held three or four cars — and `grid` is the post-penalty slot, not the
 *   qualifying result (trap 23). It was also the largest single source of implied duplicates.
 * - **Laps led.** It needs the 717,764-row `lap` table and changes the counting unit from
 *   races to laps. Deferred, with reasons, in ARCHITECTURE.md §10.
 * - **Points of any kind** — 24 scoring systems (trap 4). A "most points" cell would be a
 *   sum across eras, which is a defect, not a record.
 */

/** A slug and the name a reader sees. Identity is the slug; never an internal id (trap 11). */
export const recordRefSchema = z.strictObject({
  ref: entityRefSchema,
  name: z.string().min(1),
});
export type RecordRef = z.infer<typeof recordRefSchema>;

/** A numbered round with results, or the next one without. Never a cancelled round (trap 15). */
export const recordRaceSchema = z.strictObject({
  year: seasonYearSchema,
  round: roundNumberSchema,
  /** The Grand Prix's own name — `"Belgian Grand Prix"`. */
  name: z.string().min(1),
  date: isoDateSchema,
  circuit: recordRefSchema,
});
export type RecordRace = z.infer<typeof recordRaceSchema>;

export const recordAchievementSchema = z.enum(['win', 'podium', 'pole', 'fastest-lap', 'start']);
export type RecordAchievement = z.infer<typeof recordAchievementSchema>;

export const recordKindSchema = z.enum([
  'youngest',
  'oldest',
  'most',
  'first-ever',
  'first-since',
  'equal',
]);
export type RecordKind = z.infer<typeof recordKindSchema>;

export const recordScopeKindSchema = z.enum([
  'all-time',
  'nationality',
  'team',
  'circuit',
  'nationality-circuit',
  'team-circuit',
]);
export type RecordScopeKind = z.infer<typeof recordScopeKindSchema>;

/**
 * Where the record holds. Exactly the fields the `kind` names are present — `team` on
 * `team` and `team-circuit`, `circuit` on `circuit`, `nationality-circuit` and
 * `team-circuit`, `nationality` on the two nationality scopes. The refinement enforces it,
 * so a sentence-builder can rely on the field rather than guard for it.
 *
 * `nationality` is the archive's own adjective (`"Italian"`, `"New Zealander"`,
 * `"Argentine"`), so "the first {nationality} driver to win" reads correctly without a
 * lookup table. `countryCode` is the driver's ISO code where the archive has one.
 *
 * `team` is the **entrant identity of that season** (`team.reference`): Toro Rosso, AlphaTauri
 * and RB are three teams here, because the archive holds no lineage (trap 5).
 */
export const recordScopeSchema = z
  .strictObject({
    kind: recordScopeKindSchema,
    nationality: z.string().min(1).optional(),
    countryCode: z.string().min(1).nullable().optional(),
    team: recordRefSchema.optional(),
    circuit: recordRefSchema.optional(),
  })
  .refine(
    (scope) => {
      const wantsNationality = scope.kind === 'nationality' || scope.kind === 'nationality-circuit';
      const wantsTeam = scope.kind === 'team' || scope.kind === 'team-circuit';
      const wantsCircuit =
        scope.kind === 'circuit' ||
        scope.kind === 'nationality-circuit' ||
        scope.kind === 'team-circuit';
      return (
        (scope.nationality !== undefined) === wantsNationality &&
        (scope.team !== undefined) === wantsTeam &&
        (scope.circuit !== undefined) === wantsCircuit
      );
    },
    { message: 'scope fields must match scope.kind exactly' },
  );
export type RecordScope = z.infer<typeof recordScopeSchema>;

/**
 * A magnitude. `age` is decimal years (3 dp) for sorting and scaling; `ageParts` is the
 * exact completed-years-plus-days a broadcaster reads out ("19 years 202 days"), computed
 * from the two dates rather than from the decimal, which cannot round-trip it.
 */
export const recordValueSchema = z.strictObject({
  age: z.number().positive().optional(),
  ageParts: z
    .strictObject({
      years: z.number().int().nonnegative(),
      days: z.number().int().nonnegative().max(365),
    })
    .optional(),
  count: z.number().int().positive().optional(),
});
export type RecordValue = z.infer<typeof recordValueSchema>;

export const recordDisplacedSchema = z.strictObject({
  holder: recordRefSchema,
  value: recordValueSchema,
  /** When the displaced holder **took** the record (or, for `first-since`, last achieved it). */
  since: isoDateSchema,
  /** Years between `since` and this event's race, 1 dp. For `first-since` this equals `gapYears`. */
  stoodYears: z.number().nonnegative(),
});
export type RecordDisplaced = z.infer<typeof recordDisplacedSchema>;

/**
 * `null` = the full archive. Otherwise the first season the achievement is measurable, and a
 * sentence fragment naming the source — `"qualifying records begin in 2003"` — that a
 * surface may use verbatim. The claim must be phrased **inside** the window ("youngest since
 * 2003"), never "in history".
 */
export const recordCoverageSchema = z
  .strictObject({
    since: seasonYearSchema,
    note: z.string().min(1),
  })
  .nullable();
export type RecordCoverage = z.infer<typeof recordCoverageSchema>;

export const recordEventSchema = z.strictObject({
  /** Stable across requests on the same archive: race, driver, achievement, kind, scope. */
  id: z.string().min(1),
  kind: recordKindSchema,
  achievement: recordAchievementSchema,
  scope: recordScopeSchema,
  /** The race where it happened. For an `atStake` record this is the hypothetical race. */
  race: recordRaceSchema,
  /** Who set it; the best finisher among them when several drivers did it in the same race. */
  holder: recordRefSchema,
  /**
   * Everybody else who did the same thing in the same race, best finisher first. Never on an age
   * record, which has one youngest and one oldest. On a standing record it says who took it
   * alongside the holder; `coHolders` says who is level today.
   */
  sharedWith: z.array(recordRefSchema),
  /** The holder's team **in that race**. */
  team: recordRefSchema,
  value: recordValueSchema,
  displaced: recordDisplacedSchema.nullable(),
  /** `first-since` only: years since the scope last saw this achievement, 1 dp. */
  gapYears: z.number().positive().optional(),
  /**
   * `first-ever` and `first-since`: the scope's races **without** this achievement before
   * this one — "at their 87th attempt". A drought of 20 years during which nobody of that
   * nationality raced at all is a weaker drought, and this is the field that says so.
   */
  racesWithout: z.number().int().nonnegative().optional(),
  /**
   * `youngest`, `oldest`, `most`, `equal`: distinct drivers who had achieved this in this
   * scope before this race, the holder excluded. "Youngest of 116 winners" — and beating the
   * sole previous holder (1) is a weaker record than beating one of 116.
   */
  achievers: z.number().int().nonnegative().optional(),
  coverage: recordCoverageSchema,
  /**
   * Weaker facts this event implies and absorbed: a youngest win is also the youngest podium
   * and start in that scope, and the youngest winner in history is also the youngest Dutch
   * winner. Listed rather than dropped so a surface can say "and the youngest ever podium".
   */
  implies: z.array(
    z.strictObject({ achievement: recordAchievementSchema, scope: recordScopeSchema }),
  ),
  /** 0–100. The formula and its rationale are in `server/records/significance.ts`. */
  significance: z.number().min(0).max(100),
});
export type RecordEvent = z.infer<typeof recordEventSchema>;

export const recordOutcomeSchema = z.enum(['win', 'pole', 'podium']);
export type RecordOutcome = z.infer<typeof recordOutcomeSchema>;

export const recordStakeSchema = z.strictObject({
  driver: recordRefSchema,
  outcome: recordOutcomeSchema,
  record: recordEventSchema,
});
export type RecordStake = z.infer<typeof recordStakeSchema>;

export const standingRecordSchema = recordEventSchema.extend({
  /**
   * How many drivers have held this record **outright**, the current one included. A driver counts
   * when they are alone at the top once a race is over, so a tie is nobody's and **0 means the
   * record has only ever been shared**. It counted drivers mid-race until 2026-12-30, which made
   * Alonso the 25th holder of the most starts; the answer is 11.
   */
  lineageLength: z.number().int().nonnegative(),
  /** `most` only: drivers level with the holder today. Empty when the holder is alone. */
  coHolders: z.array(recordRefSchema),
});
export type StandingRecord = z.infer<typeof standingRecordSchema>;

export const recordsPayloadSchema = z.strictObject({
  /** The latest race with results — what "latest" means everywhere below. */
  asOf: recordRaceSchema,
  /** The latest race's records: deduplicated, ranked by significance, thresholded. */
  latest: z.array(recordEventSchema),
  /**
   * How the latest race's list was cut, so a surface can say "41 records changed hands; 7
   * are worth reading" rather than implying the list is everything.
   */
  latestCounts: z.strictObject({
    /** Every cell that changed at that race, before anything was folded. */
    raw: z.number().int().nonnegative(),
    /** After implied duplicates were folded into the strongest fact. */
    distinct: z.number().int().nonnegative(),
    /** After the significance threshold — `latest.length`. */
    shown: z.number().int().nonnegative(),
  }),
  /** The significance floor applied to `latest` and `atStake`. */
  threshold: z.number().min(0).max(100),
  atStake: z.strictObject({
    /**
     * The next numbered round after `asOf` that has no results, in that season or the next.
     * **`null` when the archive holds no later round** — after a finale, until the new calendar
     * is loaded. A designed state, not an error.
     */
    race: recordRaceSchema.nullable(),
    /**
     * Everyone the stakes were judged for: the drivers entered in the `asOf` race, each with their
     * team there. A driver here and not in `entries` has nothing at stake above `threshold`. When
     * `race.year` is later than `asOf.year` this is last season's grid, not the new one. Empty
     * when `race` is null.
     */
    grid: z.array(z.strictObject({ driver: recordRefSchema, team: recordRefSchema })),
    /**
     * For each driver entered in the `asOf` race and each outcome, every distinct record
     * that outcome would set above `threshold`, ranked by significance — so a (driver,
     * outcome) pair can appear more than once. Empty when `race` is null.
     */
    entries: z.array(recordStakeSchema),
  }),
  /** Every all-time youngest / oldest / most record as it stands today, oldest first. */
  standing: z.array(standingRecordSchema),
  /**
   * Drivers with a race classification and no date of birth — excluded from every
   * youngest/oldest cell by construction. **0 on the present archive**: the 16 drivers
   * without a birth date have no race entry. Published so a surface can say so if it changes.
   */
  excludedNoBirthDate: z.number().int().nonnegative(),
});
export type RecordsPayload = z.infer<typeof recordsPayloadSchema>;
