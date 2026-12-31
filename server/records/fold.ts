import type { RecordEvent } from '../schemas/records';
import { achievementImplies, scopeContains } from './dimensions';
import { type RawEvent, raceId } from './engine';
import { significance } from './significance';

/**
 * Implied duplicates, folded into the strongest fact.
 *
 * A youngest win is also a youngest podium and a youngest start for the same driver in the
 * same race and scope; the youngest winner in history is also the youngest Dutch winner and
 * the youngest winner at that circuit. The prototype listed all of them, and at Spa its top
 * five lines were near-copies of one fact. **One moment, one line** — with the absorbed facts
 * kept in `implies` rather than thrown away.
 *
 * ======================================================================== the relation
 *
 * `p` absorbs `e` when, in the same race and for the same `kind`, everybody named by `e` is also
 * named by `p` (a podium two drivers shared is not swallowed by one of them winning), and:
 *
 * 1. `p`'s achievement implies `e`'s (a win is a podium; everything is a start), **and**
 * 2. `p`'s scope contains `e`'s (all-time contains Dutch; Dutch contains Dutch-at-Catalunya),
 * 3. `p`'s window is at least as wide as `e`'s — a pole record "since 2003" does **not**
 *    absorb a start record measured from 1950, because it does not imply it, and
 * 4. `p` is at least as significant as `e`.
 *
 * Condition 4 is the one that keeps a **different, bigger** record visible. The youngest win
 * in a scope and the youngest podium in it are usually one story; but if the podium mark
 * being beaten had stood thirty years and the win mark two, the podium is the headline and
 * must not be buried under the win. Processing in descending significance makes condition 4
 * hold by construction: anything still standing when `e` is reached is at least as strong.
 *
 * Different kinds never fold — "the first Dutch winner" and "the youngest winner in history"
 * are two facts. Different achievements across chains never fold — a youngest pole and a
 * youngest win are two facts, even when they were set the same afternoon.
 */

export interface Scored extends RawEvent {
  significance: number;
  implies: RecordEvent['implies'];
}

export function score(event: RawEvent): Scored {
  return { ...event, significance: significance(event), implies: [] };
}

function namesAll(p: Scored, e: Scored): boolean {
  const named = [p.holder, ...p.sharedWith];
  return [e.holder, ...e.sharedWith].every((d) => named.some((n) => n.ref === d.ref));
}

function absorbs(p: Scored, e: Scored): boolean {
  if (p.kind !== e.kind || raceId(p.race) !== raceId(e.race)) return false;
  if (!namesAll(p, e)) return false;
  if (p.achievement === e.achievement && p.scopeKind === e.scopeKind) return false;
  if (!achievementImplies(p.achievement, e.achievement)) return false;
  if (!scopeContains(p.scopeKind, e.scopeKind)) return false;
  return (p.coverage?.since ?? 0) <= (e.coverage?.since ?? 0);
}

/** Descending significance; ties broken so the output never depends on input order. */
export function compareScored(a: Scored, b: Scored): number {
  return (
    b.significance - a.significance ||
    a.race.date.localeCompare(b.race.date) ||
    a.holder.ref.localeCompare(b.holder.ref) ||
    a.achievement.localeCompare(b.achievement) ||
    a.kind.localeCompare(b.kind) ||
    a.scopeKey.localeCompare(b.scopeKey)
  );
}

export function fold(events: readonly RawEvent[]): Scored[] {
  const ordered = events.map(score).sort(compareScored);
  const kept: Scored[] = [];
  for (const e of ordered) {
    const into = kept.find((p) => absorbs(p, e));
    if (into === undefined) {
      kept.push(e);
    } else {
      into.implies.push({ achievement: e.achievement, scope: e.scope }, ...e.implies);
    }
  }
  return kept;
}

export function eventId(event: RawEvent): string {
  return [raceId(event.race), event.holder.ref, event.achievement, event.kind, event.scopeKey].join(
    ':',
  );
}

/** The public shape. Only the internal scope bookkeeping is dropped. */
export function toRecordEvent(event: Scored): RecordEvent {
  const out: RecordEvent = {
    id: eventId(event),
    kind: event.kind,
    achievement: event.achievement,
    scope: event.scope,
    race: event.race,
    holder: event.holder,
    sharedWith: event.sharedWith,
    team: event.team,
    value: event.value,
    displaced: event.displaced,
    coverage: event.coverage,
    implies: event.implies,
    significance: event.significance,
  };
  if (event.gapYears !== undefined) out.gapYears = event.gapYears;
  if (event.racesWithout !== undefined) out.racesWithout = event.racesWithout;
  if (event.achievers !== undefined) out.achievers = event.achievers;
  return out;
}
