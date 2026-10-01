import type { RecordAchievement, RecordKind, RecordScopeKind } from '../schemas/records';
import type { RawEvent } from './engine';

/**
 * How much a record matters, 0–100. **Every weight here is a judgement, and is written down
 * so it can be argued with** — the test file pins the consequences that make it right or
 * wrong, not the constants.
 *
 *     significance = 100 × breadth(scope) × weight(achievement) × weight(kind) × magnitude
 *
 * The first three say what kind of record it is; `magnitude` (0–1) says how big *this one*
 * is, from the four things the brief named and the prototype lacked:
 *
 * | kind | magnitude is the product of |
 * |---|---|
 * | `youngest` `oldest` | how long the displaced mark **stood** · how many had **achieved** it |
 * | `most` `equal` | stood · achieved · the **count** itself |
 * | `first-ever` | the scope's races **without** it before now |
 * | `first-since` | the **gap** in years · the scope's races without it in that gap |
 *
 * Each factor is `saturate(x, k)` = log(1 + x) / log(1 + k), capped at 1: logarithmic
 * because the first years a record stands say more than the fortieth, saturating so no
 * single factor can carry a record on its own. Most factors keep a floor (0.25–0.4) so a
 * record that is strong on one axis is damped, not erased, by being weak on another.
 *
 * ============================================================== why `achievers` matters
 *
 * Beating the **sole** previous holder is a weaker record than beating one of two hundred.
 * Antonelli became the youngest Italian to win at Spa by displacing Ascari — who was the
 * *only* Italian ever to have won there. That is the same fact as "the first Italian win at
 * Spa since Ascari", said worse, and the `achievers` floor is what ranks it below that.
 *
 * ================================================================= why `racesWithout`
 *
 * A gap measured only in years overstates a drought during which the scope barely raced:
 * twenty years without a Dutch podium means less if there were few Dutch starts in them.
 * `first-since` multiplies the gap by the races the scope actually ran without it.
 */

const BREADTH: Readonly<Record<RecordScopeKind, number>> = {
  'all-time': 1,
  nationality: 0.55,
  team: 0.5,
  circuit: 0.45,
  'nationality-circuit': 0.4,
  'team-circuit': 0.3,
};

const ACHIEVEMENT_WEIGHT: Readonly<Record<RecordAchievement, number>> = {
  win: 1,
  pole: 0.8,
  podium: 0.65,
  start: 0.6,
  'fastest-lap': 0.45,
};

const KIND_WEIGHT: Readonly<Record<RecordKind, number>> = {
  youngest: 1,
  most: 1,
  'first-ever': 1,
  'first-since': 0.9,
  oldest: 0.85,
  equal: 0.7,
};

/** log(1 + x) / log(1 + k), clamped to [0, 1]. */
export function saturate(x: number, k: number): number {
  if (x <= 0) return 0;
  return Math.min(1, Math.log1p(x) / Math.log1p(k));
}

const floored = (floor: number, x: number): number => floor + (1 - floor) * x;

/** A record that stood 25 years is as old as this scale can say. */
const STOOD_SATURATES_AT = 25;
/** Fifty prior achievers is a deep field; beyond it, depth stops mattering. */
const ACHIEVERS_SATURATE_AT = 50;
const COUNT_SATURATES_AT = 20;
/** A hundred races in a scope without a first is as long a wait as a scope has. */
const FIRST_EVER_SATURATES_AT = 100;
const GAP_SATURATES_AT = 40;
const DROUGHT_SATURATES_AT = 50;

export function magnitude(event: RawEvent): number {
  const stood = floored(0.25, saturate(event.displaced?.stoodYears ?? 0, STOOD_SATURATES_AT));
  const field = floored(0.25, saturate(event.achievers ?? 0, ACHIEVERS_SATURATE_AT));
  switch (event.kind) {
    case 'youngest':
    case 'oldest':
      return stood * field;
    case 'most':
    case 'equal':
      return stood * field * floored(0.4, saturate(event.value.count ?? 0, COUNT_SATURATES_AT));
    case 'first-ever':
      return saturate(event.racesWithout ?? 0, FIRST_EVER_SATURATES_AT);
    case 'first-since':
      return (
        saturate(event.gapYears ?? 0, GAP_SATURATES_AT) *
        floored(0.3, saturate(event.racesWithout ?? 0, DROUGHT_SATURATES_AT))
      );
  }
}

/**
 * A claim the window truncates is a smaller claim, and is ranked as one. "Youngest
 * polesitter since 2003" is true and is not "youngest polesitter"; and a truncated
 * `first-ever` is weaker still, because it is really a `first-since` whose gap the archive
 * cannot measure — the first French pole *in the record* is the first since Alesi in 1994
 * in fact. Untruncated events (`coverage: null`) are not discounted.
 */
export function coverageFactor(event: RawEvent): number {
  if (event.coverage === null) return 1;
  return event.kind === 'first-ever' ? 0.5 : 0.75;
}

export function significance(event: RawEvent): number {
  const raw =
    100 *
    BREADTH[event.scopeKind] *
    ACHIEVEMENT_WEIGHT[event.achievement] *
    KIND_WEIGHT[event.kind] *
    coverageFactor(event) *
    magnitude(event);
  return Math.round(raw * 10) / 10;
}

/**
 * The floor for a record to be shown. **Set from what it must admit and what it must
 * refuse**, both pinned in `significance.test.ts` against the live archive:
 *
 * - it must admit every all-time youngest/most record of a win or a pole that displaced a
 *   mark standing a year or more from a field of ten — the records a broadcaster reads out;
 * - it must admit a scope's first win after decades — Antonelli at Spa, 73 years after
 *   Ascari, in a scope as narrow as nationality-at-circuit;
 * - it must refuse a narrow-scope count passed after a year or two in a field of three,
 *   which is most of what the prototype's median of 25 events per race was.
 *
 * The number is chosen inside the interval those constraints leave, and the median count
 * per race it produces is asserted to stay in a band, so a change to any weight that
 * floods or empties the list fails a test rather than a reader.
 */
export const SIGNIFICANCE_THRESHOLD = 12;
