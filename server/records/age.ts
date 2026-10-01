/**
 * Calendar arithmetic for the records engine. Pure, UTC, day-granular.
 *
 * Every date in the archive is an ISO `YYYY-MM-DD` with no time component (`round.date`,
 * `driver.date_of_birth`, both measured at length 10 on every row), so a day number is
 * exact and no time zone can move an age across midnight.
 */

const MS_PER_DAY = 86_400_000;
/** The Gregorian mean year. A display unit only — no comparison below uses it. */
const DAYS_PER_YEAR = 365.2425;

/**
 * Memoised: the walk asks for the same ~2,000 dates (1,173 race days, 865 birthdays) a few
 * hundred thousand times. Bounded by the archive's distinct dates, never by a request.
 */
const dayNumbers = new Map<string, number>();

export function dayNumber(iso: string): number {
  const hit = dayNumbers.get(iso);
  if (hit !== undefined) return hit;
  const value =
    Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) /
    MS_PER_DAY;
  dayNumbers.set(iso, value);
  return value;
}

export function yearsBetween(from: string, to: string): number {
  return (dayNumber(to) - dayNumber(from)) / DAYS_PER_YEAR;
}

/** One decimal place, for `stoodYears` and `gapYears`. */
export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export interface Age {
  /** Days alive on the day. **This is what every youngest/oldest comparison uses.** */
  days: number;
  /** Decimal years, 3 dp — for sorting and display magnitude only. */
  decimal: number;
  /** Completed years and the days since the last birthday — "19 years 201 days". */
  years: number;
  daysSinceBirthday: number;
}

/**
 * Age on a date, or `null` without a birth date (or for a date before the birth, which
 * would be a data error and must not become a negative "youngest").
 *
 * A 29 February birthday is taken as 1 March in a common year — `Date.UTC` rolls day 29
 * of February forward, and the month-day comparison treats 02-28 as before the birthday.
 * One driver in the archive is affected (`gregory`, 1932-02-29) and the convention is the
 * one that keeps `daysSinceBirthday` within 0–365.
 */
export function ageOn(dateOfBirth: string | null, on: string): Age | null {
  if (dateOfBirth === null) return null;
  const days = dayNumber(on) - dayNumber(dateOfBirth);
  if (!Number.isFinite(days) || days < 0) return null;

  const bornYear = Number(dateOfBirth.slice(0, 4));
  const bornMonth = Number(dateOfBirth.slice(5, 7));
  const bornDay = Number(dateOfBirth.slice(8, 10));
  const hadBirthday = on.slice(5, 10) >= dateOfBirth.slice(5, 10);
  const years = Number(on.slice(0, 4)) - bornYear - (hadBirthday ? 0 : 1);
  const lastBirthday = Date.UTC(bornYear + years, bornMonth - 1, bornDay) / MS_PER_DAY;

  return {
    days,
    decimal: Math.round((days / DAYS_PER_YEAR) * 1000) / 1000,
    years,
    daysSinceBirthday: dayNumber(on) - lastBirthday,
  };
}
