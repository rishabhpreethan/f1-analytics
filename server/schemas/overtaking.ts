import { z } from 'zod';
import { seasonYearSchema } from './meta';
import { entityRefSchema, roundNumberSchema } from './season';

/**
 * `GET /api/circuits/:reference/overtaking` — CI-4.
 *
 * **A pass is counted when two cars swap places from one lap to the next and both are at racing
 * speed on both laps** (`cleanLapLimit`, the rule race pace uses). Without that, the count is mostly
 * pit stops and retirements: Monaco reads 78 a race instead of 6. The start is left out too. It is
 * still an estimate: a car that passes and is passed back within a lap counts as nothing.
 *
 * **Each race is compared with the average race of its own season**, because passing nearly doubled in 2011
 * when the movable rear wing arrived. Otherwise a circuit last used in 2008 could only look dull.
 *
 * Every figure needs lap times, so it starts in 1996.
 */
export const circuitOvertakingSchema = z.strictObject({
  circuitRef: entityRefSchema,
  /** The mean over its races of passes ÷ the season's average. 1 is typical. Null with no laps. */
  index: z.number().nonnegative().nullable(),
  /** 1 is the most passing. Null with fewer than `fewestRaces` races: one wet race decides it. */
  rank: z.number().int().positive().nullable(),
  /** How many circuits have a rank. */
  ranked: z.number().int().nonnegative(),
  fewestRaces: z.number().int().positive(),
  /** Oldest first. */
  races: z.array(
    z.strictObject({
      year: seasonYearSchema,
      round: roundNumberSchema,
      passes: z.number().int().nonnegative(),
      seasonAverage: z.number().positive(),
    }),
  ),
});

export type CircuitOvertaking = z.infer<typeof circuitOvertakingSchema>;
