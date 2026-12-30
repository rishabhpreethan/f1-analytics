import { existsSync } from 'node:fs';
import { afterAll, describe, expect, it } from 'vitest';
import { DB_PATH } from '../config';
import { __resetDb, getDb } from '../db';
import { metaSchema } from '../schemas/meta';
import {
  readLatestCompletedRound,
  readLatestSeasonProgress,
  readMeta,
  readNextScheduledRound,
  readSeasonRange,
} from './meta';

const hasDatabase = existsSync(DB_PATH);

describe.skipIf(!hasDatabase)('server/queries/meta', () => {
  afterAll(() => {
    __resetDb();
  });

  it('reports the season range 1950 / 2026 / 77', () => {
    expect(readSeasonRange()).toEqual({ firstYear: 1950, latestYear: 2026, count: 77 });
  });

  it('reports the latest completed round as 2026 R23 at yas_marina', () => {
    expect(readLatestCompletedRound()).toEqual({
      year: 2026,
      round: 23,
      roundName: 'Abu Dhabi Grand Prix',
      date: '2026-12-06',
      circuitRef: 'yas_marina',
      circuitName: 'Yas Marina Circuit',
    });
  });

  it('reports latest-season progress as 23 scheduled / 1 cancelled / 23 completed', () => {
    expect(readLatestSeasonProgress(2026)).toEqual({
      year: 2026,
      scheduledRounds: 23,
      cancelledRounds: 1,
      completedRounds: 23,
      isComplete: true,
    });
  });

  /** Between seasons. A season with rounds still to run is `partRunSeason.test.ts`. */
  it('reports no next round once the last season in the data is over', () => {
    expect(readNextScheduledRound()).toBeNull();
  });

  it('exposes no integer id in any returned row (DL-3)', () => {
    const keys = Object.keys(readLatestCompletedRound() ?? {});
    expect(keys).toEqual(['year', 'round', 'roundName', 'date', 'circuitRef', 'circuitName']);
    for (const key of keys) {
      expect(key).not.toMatch(/(^|_)id$|Id$/);
    }
    const meta = readMeta();
    expect(JSON.stringify(meta)).not.toMatch(/"[a-zA-Z]*[iI]d"\s*:/);
  });

  /** The "next" half needs a round still to run, so it is in `partRunSeason.test.ts`. */
  it('never selects a cancelled round as the latest', () => {
    const cancelled = getDb()
      .prepare(
        `SELECT r.name AS name, r.date AS date FROM round r
         JOIN season s ON s.id = r.season_id
         WHERE r.is_cancelled = 1`,
      )
      .all() as { name: string; date: string }[];
    expect(cancelled.length).toBeGreaterThan(0);

    const names = new Set(cancelled.map((r) => r.name));
    const dates = new Set(cancelled.map((r) => r.date));
    const latest = readLatestCompletedRound();
    expect(latest).not.toBeNull();
    expect(names.has(latest?.roundName ?? '')).toBe(false);
    expect(dates.has(latest?.date ?? '')).toBe(false);

    // Trap 15 in both directions — the equivalence that licenses the number filter.
    const counts = getDb()
      .prepare(
        `SELECT (SELECT count(*) FROM round WHERE is_cancelled = 1 AND number IS NOT NULL) AS cancelledButNumbered,
                (SELECT count(*) FROM round WHERE is_cancelled = 0 AND number IS NULL)      AS numberedGap,
                (SELECT count(*) FROM round WHERE is_cancelled IS NULL)                     AS cancelledUnknown`,
      )
      .get() as { cancelledButNumbered: number; numberedGap: number; cancelledUnknown: number };
    expect(counts).toEqual({ cancelledButNumbered: 0, numberedGap: 0, cancelledUnknown: 0 });
  });

  it('produces a payload that satisfies metaSchema', () => {
    const parsed = metaSchema.safeParse(readMeta());
    expect(parsed.success).toBe(true);
  });
});
