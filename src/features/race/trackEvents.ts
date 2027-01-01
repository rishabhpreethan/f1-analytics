import type { TrackEvent } from '@/components/charts';
import type { RaceLaps } from '@schemas/race';
import { selectInferredSafetyCarLaps } from './pace';

/** Runs of laps next to each other, first and last included: one safety car is one run. */
export function mergeAdjacent(laps: readonly number[]): { from: number; to: number }[] {
  const runs: { from: number; to: number }[] = [];
  for (const lap of [...new Set(laps)].sort((a, b) => a - b)) {
    const last = runs.at(-1);
    if (last?.to === lap - 1) last.to = lap;
    else runs.push({ from: lap, to: lap });
  }
  return runs;
}

/**
 * What stopped or slowed the whole field, for every lap chart on the race page.
 *
 * Neither is recorded in the data. A red flag is worked out by the server and checked against the
 * published list (`server/redFlags.test.ts`). Slow laps are a rule about lap times. Against the
 * reports of eight 2023 races it found all five safety cars and none of four short virtual ones, and
 * rain sets it off too, which is why the key says "likely".
 */
export function selectTrackEvents(laps: RaceLaps): TrackEvent[] {
  const redFlags = laps.redFlags.map(({ lap, isExact }): TrackEvent => ({
    key: `red-${String(lap)}`,
    kind: 'redFlag',
    from: lap,
    to: lap,
    isApproximate: !isExact,
  }));
  const slow = mergeAdjacent(selectInferredSafetyCarLaps(laps).map((lap) => lap.lap)).map(
    (run): TrackEvent => ({ key: `slow-${String(run.from)}`, kind: 'slow', ...run }),
  );
  return [...slow, ...redFlags];
}

/** A tooltip's heading: the lap, and what happened on it. */
export function lapHeading(events: readonly TrackEvent[], lap: number): string {
  const on = events.filter((event) => event.from <= lap && lap <= event.to);
  const what = on.some((event) => event.kind === 'redFlag')
    ? ' · red flag'
    : on.length > 0
      ? ' · likely safety car'
      : '';
  return `Lap ${String(lap)}${what}`;
}

/** Where the marks come from, said once, under the first chart that has them. */
export function trackEventsNote(events: readonly TrackEvent[]): string {
  if (events.length === 0) return '';
  const source =
    'The data does not record red flags or safety cars, so they are worked out from pit stops and lap times.';
  return events.some((event) => event.kind === 'slow')
    ? `${source} Heavy rain can look like a safety car, and a short virtual safety car is usually missed.`
    : source;
}
