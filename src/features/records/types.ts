/**
 * The `/records` view types — `DESIGN_SYSTEM.md` §6.6.7.
 *
 * **The engineer's contract, re-exported, and nothing invented beside it.** `GET /api/records` is
 * owned in `server/schemas/records.ts`. The first build of this surface ran against a local mirror
 * carrying four requested fields; the schema landed the same afternoon with three of them under
 * other names (`team` on the event rather than the holder, `ageParts` rather than `ageExact`, the
 * race `name` on every race) and one not at all (the race number). This file became a re-export so
 * the surface cannot drift from the contract again.
 *
 * Type-only: `import type` is erased, so no `zod` reaches the client bundle through here.
 */

export type {
  RecordAchievement,
  RecordCoverage,
  RecordDisplaced,
  RecordEvent,
  RecordKind,
  RecordOutcome,
  RecordRace,
  RecordRef,
  RecordScope,
  RecordScopeKind,
  RecordStake,
  RecordValue,
  RecordsPayload,
  StandingRecord,
} from '@schemas/records';
