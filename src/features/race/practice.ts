import type { PracticeSession, PracticeType, Race } from '@schemas/race';
import { formatDuration, formatGap } from '@/lib/format';

/** Pure selectors for the practice section. */

export const PRACTICE_LABEL: Record<PracticeType, string> = {
  FP1: 'Practice 1',
  FP2: 'Practice 2',
  FP3: 'Practice 3',
};

/** Whether the weekend has a practice session with laps, read from the race itself. */
export function hasPractice(race: Race): boolean {
  return race.weekend.some((session) => session.type in PRACTICE_LABEL && session.hasLapData);
}

export interface PracticeRowView {
  driverRef: string;
  name: string;
  teamRef: string;
  teamName: string;
  position: string;
  best: string;
  /** To the fastest driver. A dash for that driver, and for one with no time. */
  gap: string;
  laps: number;
}

export function selectPracticeRows(session: PracticeSession): PracticeRowView[] {
  const fastest = session.results[0]?.bestLapMs ?? null;
  return session.results.map((r, index) => ({
    driverRef: r.driverRef,
    name: `${r.forename} ${r.surname}`,
    teamRef: r.teamRef,
    teamName: r.teamName,
    position: String(r.position).padStart(2, '0'),
    best: r.bestLapMs === null ? 'No time' : formatDuration(r.bestLapMs),
    gap:
      index === 0 || r.bestLapMs === null || fastest === null
        ? '—'
        : formatGap(r.bestLapMs - fastest),
    laps: r.laps,
  }));
}
