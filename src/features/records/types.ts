/**
 * The `/records` view types — `DESIGN_SYSTEM.md` §6.6.7.
 *
 * ⚠ **A mirror of the engineer's contract, not the contract.** `GET /api/records` is owned by the
 * engineer in `server/schemas/records.ts` and imported as `@schemas/records`. That module did not
 * exist when the surface was built, so the surface was built against this mirror and a fixture
 * made from verified archive output (`fixture.ts`). When the schema lands, this file becomes a
 * re-export of it and every field marked **REQUESTED** below is either published by it or deleted
 * here — never kept as a local invention.
 *
 * Every REQUESTED field is optional, and the surface renders correctly without each one: it says
 * less, it never says something false. That is the permissive branch §1.0 asks for — *absent means
 * not stated*, never the worst case.
 */

export interface Ref {
  ref: string;
  name: string;
}

export interface RecordValue {
  /** Fractional years. The contract's own field. */
  age?: number;
  count?: number;
  /**
   * REQUESTED — the age as a person states it: `{ years: 19, days: 328 }`. A fractional year cannot
   * be turned back into days without the birth date (leap years), and "19 years, 328 days" is how
   * every record book prints an age. Without it the surface prints `aged 19.9`.
   */
  ageExact?: { years: number; days: number };
}

export type RecordKind = 'youngest' | 'oldest' | 'most' | 'first-ever' | 'first-since' | 'equal';

export type ScopeKind =
  | 'all-time'
  | 'nationality'
  | 'team'
  | 'circuit'
  | 'nationality-circuit'
  | 'team-circuit';

export interface RecordScope {
  kind: ScopeKind;
  nationality?: string;
  team?: Ref;
  circuit?: Ref;
}

export interface Holder extends Ref {
  /**
   * REQUESTED — the team the holder drove for **when the record was set**. It is the only hue on a
   * monochrome page (§1.1): the identity cap that marks where a reign ended, and the portrait's
   * leading bar. Without it both render in ink.
   */
  team?: Ref;
}

export interface Displaced {
  holder: Holder;
  value: RecordValue;
  /** ISO date the displaced record was set. */
  since: string;
  stoodYears: number;
}

export interface RecordEvent {
  id: string;
  kind: RecordKind;
  achievement: string;
  scope: RecordScope;
  holder: Holder;
  value: RecordValue;
  displaced: Displaced | null;
  /** first-since only. */
  gapYears?: number;
  /** `null` = the whole archive. Non-null = **the window is part of the claim** (rule 2). */
  coverage: { since: number; note: string } | null;
  significance: number;
  /**
   * REQUESTED, `first-ever` only — the year the scope opened (a circuit's first Grand Prix, a team's
   * debut). It is what lets a first-ever be drawn as *nobody, in N years* instead of as a bare flag.
   */
  scopeSince?: number;
}

export interface RaceRef {
  year: number;
  round: number;
  date: string;
  circuit: Ref;
  /** REQUESTED — `Belgian Grand Prix`. The masthead's title. Falls back to the circuit. */
  name?: string;
  /** REQUESTED — `round.race_number`, 1159 for Spa 2026. The edition number. Omitted if absent. */
  raceNumber?: number;
}

export type StakeOutcome = 'win' | 'pole' | 'podium';

export interface StakeEntry {
  driver: Ref;
  outcome: StakeOutcome;
  record: RecordEvent;
}

export interface RecordsPayload {
  asOf: RaceRef;
  latest: RecordEvent[];
  atStake: {
    race: RaceRef | null;
    entries: StakeEntry[];
    /**
     * REQUESTED — every driver on the current grid with their team, so a driver with **nothing**
     * at stake still appears. Without it the surface can only show the drivers who have something.
     */
    grid?: { driver: Ref; team: Ref }[];
  };
  standing: (RecordEvent & { lineageLength: number })[];
  excludedNoBirthDate: number;
}
