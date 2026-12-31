import { z } from 'zod';
import { seasonYearSchema } from './meta';
import { entityRefSchema, roundNumberSchema } from './season';

/**
 * `GET /api/drivers/:reference/pace/:year` — DR-9: one driver's race pace, race by race.
 *
 * Lap times cannot be compared between circuits, so each race is measured against its own field.
 *
 * - **A clean lap** is within 107% of the driver's own median lap of that race, and is not lap 1.
 *   That leaves out pit-stop and safety-car laps in every era; stops are recorded only from 2011.
 * - **A driver's pace** is the median of their clean laps. They need clean laps for half the race
 *   distance, so a few laps on low fuel do not count as a race.
 * - **`percent`** is how much quicker that is than the median driver's pace. Positive is quicker.
 */
export const driverPaceSchema = z.strictObject({
  driverRef: entityRefSchema,
  year: seasonYearSchema,
  /** Ascending by round. Empty for a season with no lap times, or one the driver did not race. */
  races: z.array(
    z.strictObject({
      round: roundNumberSchema,
      name: z.string().min(1),
      teamRef: entityRefSchema,
      percent: z.number(),
      cleanLaps: z.number().int().positive(),
      /** How many drivers the median is taken over, this one included. */
      driversCompared: z.number().int().positive(),
    }),
  ),
  /** Races where the driver set lap times, but too few clean ones to be measured. */
  tooFewLaps: z.number().int().nonnegative(),
});

export type DriverPace = z.infer<typeof driverPaceSchema>;
