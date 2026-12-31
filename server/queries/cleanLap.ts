import { median } from './median';

/**
 * The slowest a lap can be and still be racing speed: 7% over the driver's typical lap in the race.
 * A pit stop, a safety car or a slow puncture is slower than that.
 */
export const cleanLapLimit = (times: readonly number[]): number => median(times) * 1.07;
